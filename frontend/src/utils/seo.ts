const BASE_ORIGIN = "https://taras-bel.github.io";

function ensureMeta(attr: "name" | "property", key: string): HTMLMetaElement {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  return el;
}

export function applySeo(opts: { title: string; description: string; path: string; schema?: Record<string, unknown> | Record<string, unknown>[] }) {
  document.title = opts.title;
  ensureMeta("name", "description").setAttribute("content", opts.description);
  ensureMeta("property", "og:title").setAttribute("content", opts.title);
  ensureMeta("property", "og:description").setAttribute("content", opts.description);
  ensureMeta("property", "og:type").setAttribute("content", opts.path === "/" || opts.path === "/roadmap" ? "website" : "product");
  ensureMeta("property", "og:site_name").setAttribute("content", "Mineral Stack — Onyxine, Rosa, Opaline");
  ensureMeta("property", "og:locale").setAttribute("content", "ru_RU");
  const isLocal = window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost";
  const base = isLocal ? window.location.origin : (window.location.origin === "http://127.0.0.1" ? BASE_ORIGIN : window.location.origin);
  const clean = opts.path === "/" ? "/" : opts.path.replace(/\/$/, "");
  const url = clean === "/" ? `${base}/` : `${base}${clean}`;
  ensureMeta("property", "og:url").setAttribute("content", url);
  ensureMeta("property", "og:image").setAttribute("content", `${base}/og-banner.png`);
  ensureMeta("name", "twitter:card").setAttribute("content", "summary_large_image");
  ensureMeta("name", "twitter:title").setAttribute("content", opts.title);
  ensureMeta("name", "twitter:description").setAttribute("content", opts.description);
  ensureMeta("name", "twitter:image").setAttribute("content", `${base}/og-banner.png`);

  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = url;

  if (opts.schema) {
    let script = document.head.querySelector<HTMLScriptElement>("script[data-page-jsonld='1']");
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute("data-page-jsonld", "1");
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(opts.schema).replace(/</g, "\\u003c");
  }
}
