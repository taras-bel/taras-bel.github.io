use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode, Uri},
    response::{IntoResponse, Json, Response},
};
use std::path::{Path, PathBuf};
use std::sync::Arc;

use crate::{head_meta, support, AppState};

fn clean_public_base(raw: &str) -> String {
    raw.trim().trim_end_matches('/').to_string()
}

fn resolve_base_url(headers: &HeaderMap) -> String {
    if let Ok(v) = std::env::var("SITE_PUBLIC_URL") {
        let b = clean_public_base(&v);
        if b.starts_with("http://") || b.starts_with("https://") {
            return b;
        }
    }
    let host_raw = headers.get(header::HOST).and_then(|h| h.to_str().ok()).unwrap_or("127.0.0.1:8787");
    let host_ok = !host_raw.is_empty()
        && host_raw.len() < 100
        && host_raw.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-' || b == b':');
    let host = if host_ok { host_raw } else { "127.0.0.1:8787" };
    let is_local = host.starts_with("127.0.0.1") || host.starts_with("localhost");
    let forwarded_proto = headers.get("x-forwarded-proto").and_then(|h| h.to_str().ok()).unwrap_or("");
    let scheme = if is_local {
        "http"
    } else if forwarded_proto.eq_ignore_ascii_case("https") {
        "https"
    } else {
        "http"
    };
    format!("{scheme}://{host}")
}

pub async fn api_support(State(st): State<Arc<AppState>>) -> Json<support::SupportOut> {
    let cfg_path = st.donations_config.clone();
    let cfg = tokio::task::spawn_blocking(move || support::load_config(&cfg_path))
        .await
        .unwrap_or_default();
    Json(support::build_support(&cfg))
}

pub async fn robots_txt(headers: HeaderMap) -> Response {
    let base = resolve_base_url(&headers);
    let body = format!(
        "User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: {base}/sitemap.xml\n"
    );
    ([(header::CONTENT_TYPE, "text/plain; charset=utf-8")], body).into_response()
}

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

pub async fn sitemap_xml(headers: HeaderMap) -> Response {
    let base = resolve_base_url(&headers);
    let urls = [
        ("/", "daily", "1.0"),
        ("/onyxine", "weekly", "0.9"),
        ("/opaline", "weekly", "0.9"),
        ("/rosa", "weekly", "0.8"),
        ("/roadmap", "daily", "0.8"),
    ];
    let mut xml = String::from("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
    for (p, freq, prio) in urls {
        let loc = if p == "/" { format!("{base}/") } else { format!("{base}{p}") };
        xml.push_str(&format!("  <url><loc>{}</loc><changefreq>{freq}</changefreq><priority>{prio}</priority></url>\n", xml_escape(&loc)));
    }
    xml.push_str("</urlset>\n");
    ([(header::CONTENT_TYPE, "application/xml; charset=utf-8")], xml).into_response()
}

fn mime_for_path(p: &Path) -> &'static str {
    match p.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "ico" => "image/x-icon",
        "json" => "application/json; charset=utf-8",
        "webp" => "image/webp",
        "jpg" | "jpeg" => "image/jpeg",
        "woff2" => "font/woff2",
        "txt" => "text/plain; charset=utf-8",
        "xml" => "application/xml; charset=utf-8",
        "md" => "text/markdown; charset=utf-8",
        _ => "application/octet-stream",
    }
}

pub async fn spa_or_static(State(st): State<Arc<AppState>>, headers: HeaderMap, uri: Uri) -> Response {
    let raw_path = uri.path();
    if raw_path.starts_with("/api/") {
        return (StatusCode::NOT_FOUND, Json(serde_json::json!({ "error": "API endpoint не найден" }))).into_response();
    }
    let rel = raw_path.trim_start_matches('/');
    let safe_rel = !rel.is_empty()
        && rel.split('/').all(|seg| seg != ".." && !seg.starts_with('.') && !seg.is_empty());
    let dist_canon = st.dist_dir.canonicalize().ok();

    if safe_rel {
        if let Some(dir_c) = &dist_canon {
            let cand: PathBuf = dir_c.join(rel);
            if cand.is_file() {
                if let Ok(canon_f) = cand.canonicalize() {
                    if canon_f.starts_with(dir_c) {
                        if let Ok(bytes) = tokio::fs::read(&canon_f).await {
                            let mime = mime_for_path(&canon_f);
                            let cache = if raw_path.starts_with("/assets/") {
                                "public, max-age=31536000, immutable"
                            } else {
                                "public, max-age=3600"
                            };
                            return ([(header::CONTENT_TYPE, mime), (header::CACHE_CONTROL, cache)], bytes).into_response();
                        }
                    }
                }
            }
        }
    }

    let template = match tokio::fs::read_to_string(st.dist_dir.join("index.html")).await {
        Ok(t) => t,
        Err(_) => {
            return (StatusCode::SERVICE_UNAVAILABLE, [(header::CONTENT_TYPE, "text/plain; charset=utf-8")],
                "Frontend не собран: выполните npm run build в папке frontend/").into_response();
        }
    };
    let base = resolve_base_url(&headers);
    let html = head_meta::render_index_html(&template, raw_path, &base);
    ([
        (header::CONTENT_TYPE, "text/html; charset=utf-8"),
        (header::CACHE_CONTROL, "no-cache"),
    ], html).into_response()
}
