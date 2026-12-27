pub fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

pub fn route_meta(path: &str) -> (&'static str, &'static str, &'static str) {
    let clean = path.trim_end_matches('/');
    match clean {
        "" => (
            "Onyxine · Rosa · Opaline — локальный ИИ-стек на Rust",
            "Три слоя локального ИИ на Rust: Onyxine (GGUF MoE-движок с ярусами VRAM, RAM и NVMe), Rosa (гибридная модель с агентами кодом) и Opaline (нативная агентная среда с проверкой результата). Живая дорожная карта и релизный статус.",
            "website",
        ),
        "/onyxine" => (
            "Onyxine — локальный GGUF MoE-движок на Rust (VRAM, RAM, NVMe)",
            "Onyxine (ранее TensorHive) запускает большие MoE-модели без необходимости целиком помещать их в VRAM: трёхъярусный стриминг экспертов VRAM, RAM и NVMe, нативный GUI и OpenAI-совместимый сервер на Rust.",
            "product",
        ),
        "/rosa" => (
            "Rosa — гибридная модель KDA + MLA + Engram, пишущая агентов кодом",
            "Rosa — исследовательская гибридная архитектура на Rust и PyTorch: 3:1 KDA и MLA, Engram память, MoE, MTP, формат квантования RQT1 и парадигма компилируемых агентов на Rust.",
            "product",
        ),
        "/opaline" => (
            "Opaline — нативная агентная среда на Rust: Fleet, менторы и проверка",
            "Opaline — нативный агентный workbench на Rust с GUI на cpui и CLI без Electron: параллельный флот в git worktree, до 17 менторов из CLI, Vault память, скиллы и студии с визуальной проверкой результата.",
            "product",
        ),
        "/roadmap" => (
            "Дорожная карта Onyxine, Rosa и Opaline — живой прогресс задач",
            "Актуальный прогресс разработки Onyxine, Rosa и Opaline по их EXECUTION_PLAN.md: закрытые задачи, фазы, целевые конфигурации и релизный статус без ложных процентов.",
            "website",
        ),
        _ => (
            "Onyxine · Rosa · Opaline — локальный ИИ-стек на Rust",
            "Локальный ИИ-стек на Rust: движок инференса Onyxine, гибридная модель Rosa и агентная среда Opaline.",
            "website",
        ),
    }
}

fn canonical_path(path: &str) -> String {
    let clean = path.trim_end_matches('/');
    if clean.is_empty() { "/".to_string() } else { clean.to_string() }
}

pub fn render_index_html(template: &str, path: &str, base_url: &str) -> String {
    const MARKER: &str = "<!-- HEAD_META -->";
    let (title, desc, og_type) = route_meta(path);
    let cp = canonical_path(path);
    let url = if cp == "/" { format!("{}/", base_url.trim_end_matches('/')) } else { format!("{}{}", base_url.trim_end_matches('/'), cp) };
    let img = format!("{}/og-banner.png", base_url.trim_end_matches('/'));

    let repo_url = match cp.as_str() {
        "/onyxine" => Some("https://github.com/taras-bel/onyxine"),
        "/rosa" => Some("https://github.com/taras-bel/rosa"),
        "/opaline" => Some("https://github.com/taras-bel/opaline"),
        _ => None,
    };
    let license_url = match cp.as_str() {
        "/onyxine" => Some("https://www.gnu.org/licenses/gpl-3.0.html"),
        "/rosa" | "/opaline" => Some("https://opensource.org/licenses/MIT"),
        _ => None,
    };

    let json_ld = if cp == "/" {
        serde_json::json!([
            {
                "@context": "https://schema.org",
                "@type": "WebSite",
                "name": "Onyxine · Rosa · Opaline — Mineral Stack",
                "url": format!("{}/", base_url.trim_end_matches('/')),
                "inLanguage": "ru",
                "author": { "@type": "Person", "name": "taras-bel", "url": "https://github.com/taras-bel" }
            },
            {
                "@context": "https://schema.org",
                "@type": "ItemList",
                "name": "Стек проектов Mineral Stack",
                "itemListElement": [
                    { "@type": "ListItem", "position": 1, "item": { "@type": "SoftwareSourceCode", "name": "Onyxine", "applicationCategory": "DeveloperApplication", "programmingLanguage": "Rust", "operatingSystem": "Windows, Linux, macOS", "license": "https://www.gnu.org/licenses/gpl-3.0.html", "codeRepository": "https://github.com/taras-bel/onyxine", "author": { "@type": "Person", "name": "taras-bel" } } },
                    { "@type": "ListItem", "position": 2, "item": { "@type": "SoftwareSourceCode", "name": "Rosa", "applicationCategory": "DeveloperApplication", "programmingLanguage": "Rust", "operatingSystem": "Windows, Linux, macOS", "license": "https://opensource.org/licenses/MIT", "codeRepository": "https://github.com/taras-bel/rosa", "author": { "@type": "Person", "name": "taras-bel" } } },
                    { "@type": "ListItem", "position": 3, "item": { "@type": "SoftwareSourceCode", "name": "Opaline", "applicationCategory": "DeveloperApplication", "programmingLanguage": "Rust", "operatingSystem": "Windows, Linux, macOS", "license": "https://opensource.org/licenses/MIT", "codeRepository": "https://github.com/taras-bel/opaline", "author": { "@type": "Person", "name": "taras-bel" } } }
                ]
            }
        ])
    } else {
        let mut obj = serde_json::json!({
            "@context": "https://schema.org",
            "@type": if cp == "/roadmap" { "WebPage" } else { "SoftwareSourceCode" },
            "name": title.split(" — ").next().unwrap_or(title),
            "headline": title,
            "description": desc,
            "url": url,
            "inLanguage": "ru",
            "author": { "@type": "Person", "name": "taras-bel", "url": "https://github.com/taras-bel" }
        });
        if cp != "/roadmap" {
            obj["programmingLanguage"] = serde_json::json!("Rust");
            obj["applicationCategory"] = serde_json::json!("DeveloperApplication");
        }
        if let Some(r) = repo_url { obj["codeRepository"] = serde_json::json!(r); }
        if let Some(l) = license_url { obj["license"] = serde_json::json!(l); }
        if cp != "/roadmap" { obj["operatingSystem"] = serde_json::json!("Windows, Linux, macOS"); }
        obj
    };
    let ld_text = serde_json::to_string(&json_ld).unwrap_or_default().replace("<", "\\u003c");

    let tags = format!(
        "<title>{}</title>\n    <meta name=\"description\" content=\"{}\" />\n    <link rel=\"canonical\" href=\"{}\" />\n    <meta property=\"og:locale\" content=\"ru_RU\" />\n    <meta property=\"og:type\" content=\"{}\" />\n    <meta property=\"og:site_name\" content=\"Mineral Stack — Onyxine, Rosa, Opaline\" />\n    <meta property=\"og:title\" content=\"{}\" />\n    <meta property=\"og:description\" content=\"{}\" />\n    <meta property=\"og:url\" content=\"{}\" />\n    <meta property=\"og:image\" content=\"{}\" />\n    <meta property=\"og:image:width\" content=\"1200\" />\n    <meta property=\"og:image:height\" content=\"630\" />\n    <meta property=\"og:image:alt\" content=\"Onyxine, Rosa и Opaline — стек локального ИИ на Rust\" />\n    <meta name=\"twitter:card\" content=\"summary_large_image\" />\n    <meta name=\"twitter:title\" content=\"{}\" />\n    <meta name=\"twitter:description\" content=\"{}\" />\n    <meta name=\"twitter:image\" content=\"{}\" />\n    <script type=\"application/ld+json\">{}</script>",
        escape_html(title), escape_html(desc), escape_html(&url), og_type,
        escape_html(title), escape_html(desc), escape_html(&url), escape_html(&img),
        escape_html(title), escape_html(desc), escape_html(&img), ld_text
    );

    let block = format!("<!-- HEAD_META_START -->\n    {}\n    <!-- HEAD_META_END -->", tags);
    let start_tag = "<!-- HEAD_META_START -->";
    let end_tag = "<!-- HEAD_META_END -->";
    if let Some(s_idx) = template.find(start_tag) {
        if let Some(rel_e) = template[s_idx..].find(end_tag) {
            let e_idx = s_idx + rel_e + end_tag.len();
            return format!("{}{}{}", &template[..s_idx], block, &template[e_idx..]);
        }
    }
    if template.contains(MARKER) {
        template.replacen(MARKER, &block, 1)
    } else {
        template.replace("</head>", &format!("{}\n</head>", block))
    }
}
