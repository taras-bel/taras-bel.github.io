pub mod head_meta;
pub mod models;
pub mod plan_math;
pub mod roadmap;
pub mod support;
pub mod web_extra;

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::{IntoResponse, Json, Response},
    routing::{get, post},
    Router,
};
use plan_math::{compute_tier_plan, rosa_architecture, rosa_kv_curve, PlanInput};
use roadmap::ProjectRoadmap;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tower_http::compression::CompressionLayer;
use tower_http::cors::CorsLayer;

pub struct AppState {
    pub roadmap_cache: tokio::sync::RwLock<Option<(Instant, Vec<ProjectRoadmap>)>>,
    pub notify_store: PathBuf,
    pub notify_lock: tokio::sync::Mutex<()>,
    pub dist_dir: PathBuf,
    pub donations_config: PathBuf,
}

pub fn build_router(dist_dir: PathBuf, notify_store: PathBuf) -> Router {
    let cfg_path = std::env::var("DONATIONS_CONFIG")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("config/donations.json"));
    build_router_with_config(dist_dir, notify_store, cfg_path)
}

pub fn build_router_with_config(dist_dir: PathBuf, notify_store: PathBuf, donations_config: PathBuf) -> Router {
    let state = Arc::new(AppState {
        roadmap_cache: tokio::sync::RwLock::new(None),
        notify_store,
        notify_lock: tokio::sync::Mutex::new(()),
        dist_dir,
        donations_config,
    });

    Router::new()
        .route("/api/{*rest}", get(api_not_found))
        .route("/api/health", get(health))
        .route("/api/projects", get(list_projects))
        .route("/api/projects/{slug}", get(get_project))
        .route("/api/roadmap", get(get_roadmap))
        .route("/api/onyxine/plan", get(onyxine_plan_query).post(onyxine_plan_json))
        .route("/api/rosa/architecture", get(rosa_arch))
        .route("/api/rosa/kv-curve", get(rosa_kv))
        .route("/api/rosa/spec", get(rosa_spec))
        .route("/api/notify", post(subscribe_notify))
        .route("/api/support", get(web_extra::api_support))
        .route("/robots.txt", get(web_extra::robots_txt))
        .route("/sitemap.xml", get(web_extra::sitemap_xml))
        .fallback(web_extra::spa_or_static)
        .layer(CompressionLayer::new())
        .layer(CorsLayer::permissive())
        .with_state(state)
}

async fn api_not_found() -> Response {
    (StatusCode::NOT_FOUND, Json(serde_json::json!({ "error": "API endpoint не найден" }))).into_response()
}

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "ok": true,
        "service": "stack-site",
        "version": env!("CARGO_PKG_VERSION"),
        "rust_backend": true
    }))
}

async fn list_projects() -> Json<Vec<models::Product>> {
    Json(models::products())
}

async fn get_project(Path(slug): Path<String>) -> Response {
    match models::products().into_iter().find(|p| p.slug == slug) {
        Some(p) => Json(p).into_response(),
        None => (StatusCode::NOT_FOUND, Json(serde_json::json!({ "error": "Продукт не найден" }))).into_response(),
    }
}

async fn get_roadmap(State(st): State<Arc<AppState>>) -> Json<Vec<ProjectRoadmap>> {
    {
        let guard = st.roadmap_cache.read().await;
        if let Some((ts, items)) = &*guard {
            if ts.elapsed() < Duration::from_secs(15) {
                return Json(items.clone());
            }
        }
    }
    let items = tokio::task::spawn_blocking(roadmap::load_roadmaps)
        .await
        .unwrap_or_default();
    {
        let mut guard = st.roadmap_cache.write().await;
        *guard = Some((Instant::now(), items.clone()));
    }
    Json(items)
}

async fn onyxine_plan_query(Query(input): Query<PlanInput>) -> Response {
    render_plan(input)
}

async fn onyxine_plan_json(Json(input): Json<PlanInput>) -> Response {
    render_plan(input)
}

fn render_plan(input: PlanInput) -> Response {
    match compute_tier_plan(input) {
        Ok(plan) => Json(plan).into_response(),
        Err(msg) => (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": msg }))).into_response(),
    }
}

#[derive(Debug, Deserialize)]
struct RosaArchQuery {
    layers: Option<usize>,
}

async fn rosa_arch(Query(q): Query<RosaArchQuery>) -> Json<plan_math::RosaArchitecture> {
    Json(rosa_architecture(q.layers.unwrap_or(24)))
}

#[derive(Debug, Deserialize)]
struct RosaKvQuery {
    max_tokens: Option<usize>,
}

async fn rosa_kv(Query(q): Query<RosaKvQuery>) -> Json<plan_math::KvCurve> {
    Json(rosa_kv_curve(q.max_tokens.unwrap_or(32768), 32))
}

async fn rosa_spec() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "title": "Rosa — инженерная сводка архитектуры и парадигмы агентов",
        "status": "R&D snapshot · MIT · документ отражает целевое направление, не заявку на готовый продукт",
        "sections": [
            {
                "h": "1. Архитектура блока",
                "body": "Гибридный повтор 3:1 — три слоя KDA (линейное внимание по gated delta rule, per-channel safe-gate, causal depthwise conv1d k=4, L2-нормализация q/k, рекуррентное состояние S фиксированного размера) и каждый четвёртый слой MLA (низкоранговый KV-латент kv_lora_rank, разделённый декоррелированный срез RoPE k_rope, gate на ветку v). FFN — MoE с sigmoid-роутером и noaux-балансировкой через bias-коррекцию top-k, общим shared expert и кастомной активацией SiTU GLU (β=4, λ=25)."
            },
            {
                "h": "2. Память Engram и MTP",
                "body": "Engram — хэш-таблицы биграмм/триграмм (splitmix64, 16 голов, engram_vocab = 50021) с аддитивной инъекцией в эмбеддинг входа. MTP — дополнительный MLA+dense блок, обучаемый предсказывать токен t+2 с весом функции потерь 0.25; на инференсе предназначен для спекулятивного декодирования."
            },
            {
                "h": "3. Мост PyTorch ↔ Rust и численная проверка",
                "body": "Референс и обучение ведутся в PyTorch (rosa_torch), порт — на Rust/candle (src/rosa) с идентичными именами весов. Проверено: 331 из 331 ключей совпадают 1:1. На контрольной CPU-фикстуре послойное расхождение teacher-forced составило 3e-7…2.5e-6 — порядок округления fp32."
            },
            {
                "h": "4. Квантование RQT1",
                "body": "Собственный упакованный формат RQT1 поддерживает GPTQ, imatrix и перестановки столбцов act-order, а также QAT. Принципиальное правило дизайна — синхронизация фильтров QAT и экспорта (включая защиту роутера MoE от некалиброванной низкобитной резки) и оценка каждого пресета по ΔCE и доле совпадения top-1 токенов на отложенной выборке."
            },
            {
                "h": "5. Парадигма агентов: компилируемая программа",
                "body": "По протоколу agent_tools модель генерирует обычный исходник на Rust с шестью операциями: t.shell(cmd), t.read(path), t.write(path, s), t.list(dir), t.http_get(url), t.http_post(url, body) и единым типом ошибки ToolError. Программа компилируется rustc и исполняется в песочнице. Сгенерированный агент — читаемый артефакт, а не непрозрачный prompt-конфиг."
            },
            {
                "h": "6. Ворота масштабирования",
                "body": "Переход из nano (фактически обученный прототип 40,6M параметров) в small (предварительная оценка ~317M total / ~144M active, уточняется скриптом sum(p.numel())) и medium разрешён только после: полного восстановления оптимизатора/шага/LR/RNG на resume, passkey induction gain и associative recall (acc > 0.95), iso-token A/B сравнения с GQA-бейзлайном при равном бюджете активных параметров и токенов, чистки дублей данных и термостабильного прогона. Мультимодальность и реальный computer-use идут последним этапом в изолированной среде с dry_run по умолчанию и release_all()."
            }
        ]
    }))
}

#[derive(Debug, Deserialize)]
pub struct NotifyRequest {
    pub email: String,
    pub product: String,
    pub os: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct StoredNotify {
    email: String,
    product: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    os: Option<String>,
    ts_unix: u64,
}

fn valid_email(raw: &str) -> Option<String> {
    let s = raw.trim().to_lowercase();
    if !(5..=254).contains(&s.len()) || s.chars().any(char::is_whitespace) {
        return None;
    }
    let (local, domain) = s.split_once('@')?;
    if local.is_empty() || domain.is_empty() || local.starts_with('.') || local.ends_with('.') {
        return None;
    }
    let (before_tld, tld) = domain.rsplit_once('.')?;
    if before_tld.is_empty() || tld.len() < 2 || !tld.chars().all(|c| c.is_ascii_alphabetic()) {
        return None;
    }
    if !domain.contains('.') || s.matches('@').count() != 1 {
        return None;
    }
    Some(s)
}

async fn subscribe_notify(
    State(st): State<Arc<AppState>>,
    Json(body): Json<NotifyRequest>,
) -> Response {
    let Some(email) = valid_email(&body.email) else {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Укажите корректный email, например you@example.com" }))).into_response();
    };
    let product = body.product.trim().to_lowercase();
    if !matches!(product.as_str(), "onyxine" | "rosa" | "opaline" | "all") {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Неизвестный продукт в поле product" }))).into_response();
    }
    let os_clean = body.os.as_deref().map(|s| s.trim().chars().take(32).collect::<String>()).filter(|s| !s.is_empty());

    let _guard = st.notify_lock.lock().await;
    if let Some(parent) = st.notify_store.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }

    let existing_text = tokio::fs::read_to_string(&st.notify_store).await.unwrap_or_default();
    let mut existing_keys: Vec<(String, String)> = Vec::new();
    for line in existing_text.lines() {
        if line.trim().is_empty() {
            continue;
        }
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(line) {
            if let (Some(e), Some(p)) = (v.get("email").and_then(|x| x.as_str()), v.get("product").and_then(|x| x.as_str())) {
                existing_keys.push((e.to_string(), p.to_string()));
            }
        }
    }

    let already = existing_keys.iter().any(|(e, p)| e == &email && (p == &product || p == "all"));
    if already {
        return Json(serde_json::json!({
            "ok": true,
            "already_registered": true,
            "position": existing_keys.len(),
            "message": "Вы уже в списке ожидания для этого продукта — повторно записывать не нужно."
        }))
        .into_response();
    }

    let ts = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
    let rec = StoredNotify { email: email.clone(), product: product.clone(), os: os_clean, ts_unix: ts };
    let mut line = serde_json::to_string(&rec).unwrap_or_default();
    line.push('\n');
    use tokio::io::AsyncWriteExt;
    let write_res: std::io::Result<()> = async {
        let mut f = tokio::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&st.notify_store)
            .await?;
        f.write_all(line.as_bytes()).await?;
        f.flush().await?;
        Ok(())
    }
    .await;

    match write_res {
        Ok(()) => Json(serde_json::json!({
            "ok": true,
            "already_registered": false,
            "position": existing_keys.len() + 1,
            "message": "Записал! Заявка сохранена в очередь уведомлений этого сервера."
        }))
        .into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({ "error": format!("Не удалось сохранить заявку: {e}") }))).into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::{to_bytes, Body};
    use axum::http::{Request, StatusCode};
    use tower::ServiceExt;

    fn test_router() -> Router {
        let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let tmp = std::env::temp_dir().join(format!("stack-site-notify-{}-{}.jsonl", std::process::id(), nanos));
        build_router(PathBuf::from("nonexistent-dist-for-tests"), tmp)
    }

    #[tokio::test]
    async fn projects_serve_and_have_no_download_links() {
        let app = test_router();
        let resp = app.oneshot(Request::builder().uri("/api/projects").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let bytes = to_bytes(resp.into_body(), usize::MAX).await.unwrap();
        let text = String::from_utf8(bytes.to_vec()).unwrap();
        let items: Vec<serde_json::Value> = serde_json::from_str(&text).unwrap();
        assert_eq!(items.len(), 3);
        for forbidden in ["releases/download", "browser_download_url", "archive/refs/", "/releases/latest"] {
            assert!(!text.contains(forbidden), "forbidden download link present: {forbidden}");
        }
    }

    #[tokio::test]
    async fn onyxine_plan_and_rosa_endpoints_work() {
        let app = test_router();
        let r = app.clone().oneshot(Request::builder().uri("/api/onyxine/plan").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(r.status(), StatusCode::OK);
        let body = to_bytes(r.into_body(), usize::MAX).await.unwrap();
        let v: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(v["model_gib"], 33.0);

        let bad = app.clone().oneshot(
            Request::builder().method("POST").uri("/api/onyxine/plan").header("content-type", "application/json")
                .body(Body::from(r#"{"model_gib": 0.1}"#)).unwrap(),
        ).await.unwrap();
        assert_eq!(bad.status(), StatusCode::BAD_REQUEST);

        let arch = app.clone().oneshot(Request::builder().uri("/api/rosa/architecture?layers=16").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(arch.status(), StatusCode::OK);
        let b = to_bytes(arch.into_body(), usize::MAX).await.unwrap();
        let av: serde_json::Value = serde_json::from_slice(&b).unwrap();
        assert_eq!(av["kda_count"], 12);
        assert_eq!(av["mla_count"], 4);

        let miss = app.oneshot(Request::builder().uri("/api/projects/unknown").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(miss.status(), StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn spa_deep_links_return_200_html_and_api_404_is_json() {
        let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("stack-site-spa-test-{}-{}", std::process::id(), nanos));
        tokio::fs::create_dir_all(&dir).await.unwrap();
        tokio::fs::write(dir.join("index.html"), b"<html><body>spa</body></html>").await.unwrap();
        let app = build_router(dir.clone(), dir.join("notify.jsonl"));

        let r = app.clone().oneshot(Request::builder().uri("/onyxine").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(r.status(), StatusCode::OK, "SPA deep link must be HTTP 200");

        let api_miss = app.oneshot(Request::builder().uri("/api/does-not-exist").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(api_miss.status(), StatusCode::NOT_FOUND);
        assert!(api_miss.headers().get("content-type").unwrap().to_str().unwrap().contains("application/json"));
        let _ = tokio::fs::remove_dir_all(&dir).await;
    }

    #[tokio::test]
    async fn notify_dedupes_and_validates() {
        let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let tmp = std::env::temp_dir().join(format!("stack-site-notify-dedup-{}-{}.jsonl", std::process::id(), nanos));
        let app = build_router(PathBuf::from("nonexistent-dist-for-tests"), tmp.clone());
        let mk = |email: &str| {
            Request::builder().method("POST").uri("/api/notify").header("content-type", "application/json")
                .body(Body::from(format!(r#"{{"email":"{email}","product":"onyxine"}}"#))).unwrap()
        };
        let r1 = app.clone().oneshot(mk("User@Example.com")).await.unwrap();
        assert_eq!(r1.status(), StatusCode::OK);
        let b1 = to_bytes(r1.into_body(), usize::MAX).await.unwrap();
        let v1: serde_json::Value = serde_json::from_slice(&b1).unwrap();
        assert_eq!(v1["already_registered"], false);

        let r2 = app.clone().oneshot(mk("user@example.com")).await.unwrap();
        assert_eq!(r2.status(), StatusCode::OK);
        let b2 = to_bytes(r2.into_body(), usize::MAX).await.unwrap();
        let v2: serde_json::Value = serde_json::from_slice(&b2).unwrap();
        assert_eq!(v2["already_registered"], true);

        let rb = app.oneshot(mk("not-an-email")).await.unwrap();
        assert_eq!(rb.status(), StatusCode::BAD_REQUEST);

        let content = tokio::fs::read_to_string(&tmp).await.unwrap();
        assert_eq!(content.lines().count(), 1);
        let _ = tokio::fs::remove_file(&tmp).await;
    }
    #[tokio::test]
    async fn seo_meta_robots_sitemap_and_support_config_work() {
        let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        let dir = std::env::temp_dir().join(format!("stack-site-seo-test-{}-{}", std::process::id(), nanos));
        tokio::fs::create_dir_all(dir.join("assets")).await.unwrap();
        tokio::fs::write(dir.join("index.html"), "<html><head><!-- HEAD_META --></head><body>ok</body></html>").await.unwrap();
        tokio::fs::write(dir.join("assets/app.js"), b"console.log(1)").await.unwrap();
        let cfg = dir.join("donations.json");
        tokio::fs::write(&cfg, "{\"btc\":\"bad\",\"boosty_url\":\"https://boosty.to/testuser\"}").await.unwrap();
        let app = build_router_with_config(dir.clone(), dir.join("n.jsonl"), cfg);

        let r = app.clone().oneshot(Request::builder().uri("/onyxine").header("host", "onyxine.example.com").header("x-forwarded-proto", "https").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(r.status(), StatusCode::OK);
        let body = String::from_utf8(to_bytes(r.into_body(), usize::MAX).await.unwrap().to_vec()).unwrap();
        assert!(body.contains("Onyxine — локальный GGUF MoE-движок"));
        assert!(body.contains("https://onyxine.example.com/onyxine"));
        assert!(body.contains("application/ld+json"));
        assert_eq!(body.matches("<title>").count(), 1, "exactly one title tag");
        assert_eq!(body.matches("rel=\"canonical\"").count(), 1, "exactly one canonical link");

        // Rendering twice must not duplicate tags
        let html2 = head_meta::render_index_html(&body, "/onyxine", "http://127.0.0.1:8787");
        assert_eq!(html2.matches("<title>").count(), 1);
        assert_eq!(html2.matches("rel=\"canonical\"").count(), 1);

        let rt = app.clone().oneshot(Request::builder().uri("/robots.txt").header("host", "127.0.0.1:8787").body(Body::empty()).unwrap()).await.unwrap();
        assert_eq!(rt.status(), StatusCode::OK);
        let rtb = String::from_utf8(to_bytes(rt.into_body(), usize::MAX).await.unwrap().to_vec()).unwrap();
        assert!(rtb.contains("Sitemap: http://127.0.0.1:8787/sitemap.xml"));

        let sup = app.clone().oneshot(Request::builder().uri("/api/support").body(Body::empty()).unwrap()).await.unwrap();
        let supj: serde_json::Value = serde_json::from_slice(&to_bytes(sup.into_body(), usize::MAX).await.unwrap()).unwrap();
        assert_eq!(supj["any_wallet_configured"], false);
        assert_eq!(supj["links"]["boosty_url"], "https://boosty.to/testuser");
        let _ = tokio::fs::remove_dir_all(&dir).await;
    }
}
