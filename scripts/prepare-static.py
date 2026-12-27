#!/usr/bin/env python3
"""Prepare support snapshot (prebuild) and static route pages for GitHub Pages (postbuild).

Usage:
  python scripts/prepare-static.py --mode prebuild
  python scripts/prepare-static.py --mode postbuild [--site-url https://taras-bel.github.io]
"""
import argparse
import html
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ROUTE_META = {
    "/": (
        "Onyxine · Rosa · Opaline — локальный ИИ-стек на Rust",
        "Три слоя локального ИИ на Rust: Onyxine (GGUF MoE-движок с ярусами VRAM, RAM и NVMe), Rosa (гибридная модель с агентами кодом) и Opaline (нативная агентная среда с проверкой результата). Живая дорожная карта и релизный статус.",
        "website",
    ),
    "/onyxine": (
        "Onyxine — локальный GGUF MoE-движок на Rust (VRAM, RAM, NVMe)",
        "Onyxine (ранее TensorHive) запускает большие MoE-модели без необходимости целиком помещать их в VRAM: трёхъярусный стриминг экспертов VRAM, RAM и NVMe, нативный GUI и OpenAI-совместимый сервер на Rust.",
        "product",
    ),
    "/rosa": (
        "Rosa — гибридная модель KDA + MLA + Engram, пишущая агентов кодом",
        "Rosa — исследовательская гибридная архитектура на Rust и PyTorch: 3:1 KDA и MLA, Engram память, MoE, MTP, формат квантования RQT1 и парадигма компилируемых агентов на Rust.",
        "product",
    ),
    "/opaline": (
        "Opaline — нативная агентная среда на Rust: Fleet, менторы и проверка",
        "Opaline — нативный агентный workbench на Rust с GUI на cpui и CLI без Electron: параллельный флот в git worktree, до 17 менторов из CLI, Vault память, скиллы и студии с визуальной проверкой результата.",
        "product",
    ),
    "/roadmap": (
        "Дорожная карта Onyxine, Rosa и Opaline — живой прогресс задач",
        "Актуальный прогресс разработки Onyxine, Rosa и Opaline по их EXECUTION_PLAN.md: закрытые задачи, фазы, целевые конфигурации и релизный статус без ложных процентов.",
        "website",
    ),
}


def is_b58(s: str) -> bool:
    return bool(s) and all(c.isalnum() and c not in "0OIl" for c in s)


def is_valid_wallet(key: str, a: str) -> bool:
    a = a.strip()
    if not a or any(ch.isspace() for ch in a) or "..." in a:
        return False
    low = a.lower()
    if "your" in low or "example" in low or "placeholder" in low:
        return False
    if key == "btc":
        if low.startswith("bc1"):
            return 39 <= len(a) <= 62 and a.isalnum()
        return a[0] in "13" and 26 <= len(a) <= 35 and is_b58(a)
    if key in ("eth", "usdt_erc20", "bsc"):
        return len(a) == 42 and a.startswith("0x") and all(ch in "0123456789abcdefABCDEF" for ch in a[2:])
    if key == "usdt_trc20":
        return a.startswith("T") and len(a) == 34 and is_b58(a)
    if key == "sol":
        return 32 <= len(a) <= 44 and is_b58(a)
    if key == "ton":
        if a[:2] in ("UQ", "EQ") and len(a) == 48:
            return all(ch.isalnum() or ch in "_-" for ch in a)
        return len(a) == 66 and a.startswith("0:") and all(ch in "0123456789abcdefABCDEF" for ch in a[2:])
    if key == "ltc":
        if low.startswith("ltc1"):
            return 39 <= len(a) <= 62 and a.isalnum()
        return a[0] in "LM" and 26 <= len(a) <= 35 and is_b58(a)
    return False


def valid_https(s: str):
    t = (s or "").strip()
    if not t.startswith("https://") or any(ch.isspace() for ch in t) or "<" in t or '"' in t:
        return None
    return t


def valid_qr(s: str):
    u = valid_https(s)
    if u:
        return u
    t = (s or "").strip()
    if t.startswith("/") and not t.startswith("//") and ".." not in t and "<" not in t and " " not in t:
        return t
    return None


def is_valid_card(s: str) -> bool:
    d = (s or "").strip()
    if not (13 <= len(d) <= 19) or not d.isascii() or not d.isdigit():
        return False
    if len(set(d)) == 1:
        return False
    total = 0
    for i, ch in enumerate(reversed(d)):
        v = int(ch)
        if i % 2 == 1:
            v *= 2
            if v >= 10:
                v -= 9
        total += v
    return total % 10 == 0


def format_card(d: str) -> str:
    return " ".join(d[i:i + 4] for i in range(0, len(d), 4))


def mask_card(d: str) -> str:
    return f"{d[:4]} •••• •••• {d[-4:]}"


def build_support_snapshot():
    cfg_path = ROOT / "config" / "donations.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
    specs = [
        ("btc", "BTC", "Bitcoin", "Bitcoin · on-chain", "Только основная сеть Bitcoin (SegWit / on-chain). Не отправлять WBTC или BTC в сети BNB Smart Chain.", "#f7931a", "bitcoin:", "/support/qr-btc.png"),
        ("usdt_trc20", "TRX", "Сеть TRON (TRX и токены TRC-20)", "TRON · TRC-20", "Только сеть TRON (TRC-20): принимаются TRX и токены сети TRON, включая USDT TRC-20. Не отправлять в сетях Ethereum (ERC-20) или BNB Chain (BEP-20).", "#eb0029", "", "/support/qr-tron.png"),
        ("eth", "ETH", "Ethereum", "Ethereum · Mainnet (ERC-20)", "Только сеть Ethereum Mainnet (ERC-20): ETH и токены ERC-20. Для перевода в сети BNB Smart Chain используйте вкладку BSC.", "#8c9eff", "", "/support/qr-eth.png"),
        ("bsc", "BSC", "BNB Smart Chain (BEP-20)", "BNB Smart Chain · BEP-20", "Только сеть BNB Smart Chain (BEP-20): BNB и токены BEP-20. Не отправлять через Ethereum Mainnet (ERC-20) — средства будут потеряны.", "#f0b90b", "", "/support/qr-bsc.png"),
        ("sol", "SOL", "Solana", "Solana · SPL", "Только сеть Solana: SOL и токены в сети Solana.", "#a882ff", "", "/support/qr-sol.png"),
        ("usdt_erc20", "USDT", "Tether USD (ERC-20)", "Ethereum · ERC-20", "Только сеть Ethereum (ERC-20). Учтите комиссию сети — она заметно выше, чем в TRC-20.", "#26a17b", "", ""),
        ("ton", "TON", "Toncoin", "TON", "Только нативный TON в сети TON (не токены-обёртки в BSC/ETH).", "#0098ea", "", ""),
        ("ltc", "LTC", "Litecoin", "Litecoin", "Только основная сеть Litecoin (LTC).", "#6b93d6", "", ""),
    ]
    wallets = []
    for key, sym, name, net, warn, color, scheme, qr_path in specs:
        raw = (cfg.get(key) or "").strip()
        ok = is_valid_wallet(key, raw)
        addr = raw if ok else None
        wallets.append({
            "key": key, "symbol": sym, "name": name, "network": net, "warning": warn, "color": color,
            "qr_payload": (scheme + raw) if ok else "", "qr_image": (qr_path if ok and qr_path else None),
            "address": addr, "configured": ok,
        })
    card_specs = [
        ("card_rub", "Перевод в рублях (RUB)", "Банковская карта для переводов в российских рублях", "RUB"),
        ("card_byn", "Перевод в BYN, USD или EUR", "Карта для переводов в белорусских рублях, долларах США и евро", "BYN · USD · EUR"),
    ]
    cards = []
    for key, title, sub, tag in card_specs:
        raw = (cfg.get(key) or "").strip()
        ok = is_valid_card(raw)
        cards.append({
            "key": key, "title": title, "subtitle": sub, "tag": tag,
            "masked": mask_card(raw) if ok else "", "formatted": format_card(raw) if ok else "",
            "number": raw if ok else None, "configured": ok,
        })
    links = {
        "boosty_url": valid_https(cfg.get("boosty_url", "")),
        "donationalerts_url": valid_https(cfg.get("donationalerts_url", "")),
        "card_checkout_url": valid_https(cfg.get("card_checkout_url", "")),
        "sbp_link": valid_https(cfg.get("sbp_link", "")),
        "sbp_qr_url": valid_qr(cfg.get("sbp_qr_url", "")),
    }
    out = {
        "wallets": wallets,
        "cards": cards,
        "links": links,
        "any_wallet_configured": any(w["configured"] for w in wallets),
        "any_card_configured": any(c["configured"] for c in cards),
        "any_link_configured": any(v is not None for v in links.values()),
    }
    out_path = ROOT / "frontend" / "src" / "data" / "supportSnapshot.json"
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Wrote", out_path)


def make_head_tags(path: str, base_url: str) -> str:
    base = base_url.rstrip("/")
    clean = path.rstrip("/") or "/"
    title, desc, og_type = ROUTE_META.get(path, ROUTE_META["/"])
    url = f"{base}/" if clean == "/" else f"{base}{clean}"
    img = f"{base}/og-banner.png"
    repo_url = {"/onyxine": "https://github.com/taras-bel/onyxine", "/rosa": "https://github.com/taras-bel/rosa", "/opaline": "https://github.com/taras-bel/opaline"}.get(clean)
    lic_url = {"/onyxine": "https://www.gnu.org/licenses/gpl-3.0.html", "/rosa": "https://opensource.org/licenses/MIT", "/opaline": "https://opensource.org/licenses/MIT"}.get(clean)
    if clean == "/":
        schema = {
            "@context": "https://schema.org", "@type": "WebSite", "name": "Onyxine · Rosa · Opaline — Mineral Stack",
            "url": f"{base}/", "inLanguage": "ru", "author": {"@type": "Person", "name": "taras-bel", "url": "https://github.com/taras-bel"},
        }
    elif clean == "/roadmap":
        schema = {
            "@context": "https://schema.org", "@type": "WebPage", "name": title, "url": url, "inLanguage": "ru",
            "author": {"@type": "Person", "name": "taras-bel", "url": "https://github.com/taras-bel"},
        }
    else:
        schema = {
            "@context": "https://schema.org", "@type": "SoftwareSourceCode", "name": title.split(" — ")[0],
            "description": desc, "url": url, "programmingLanguage": "Rust", "applicationCategory": "DeveloperApplication",
            "operatingSystem": "Windows, Linux, macOS", "inLanguage": "ru",
            "author": {"@type": "Person", "name": "taras-bel", "url": "https://github.com/taras-bel"},
        }
        if repo_url:
            schema["codeRepository"] = repo_url
        if lic_url:
            schema["license"] = lic_url
    ld = json.dumps(schema, ensure_ascii=False).replace("<", "\\u003c")
    e = lambda s: html.escape(s, quote=True)
    return (
        f'<title>{e(title)}</title>\n'
        f'<meta name="description" content="{e(desc)}" />\n'
        f'<link rel="canonical" href="{e(url)}" />\n'
        f'<meta property="og:locale" content="ru_RU" />\n'
        f'<meta property="og:type" content="{e(og_type)}" />\n'
        f'<meta property="og:site_name" content="Mineral Stack — Onyxine, Rosa, Opaline" />\n'
        f'<meta property="og:title" content="{e(title)}" />\n'
        f'<meta property="og:description" content="{e(desc)}" />\n'
        f'<meta property="og:url" content="{e(url)}" />\n'
        f'<meta property="og:image" content="{e(img)}" />\n'
        f'<meta property="og:image:width" content="1200" />\n'
        f'<meta property="og:image:height" content="630" />\n'
        f'<meta name="twitter:card" content="summary_large_image" />\n'
        f'<meta name="twitter:title" content="{e(title)}" />\n'
        f'<meta name="twitter:description" content="{e(desc)}" />\n'
        f'<meta name="twitter:image" content="{e(img)}" />\n'
        f'<script type="application/ld+json">{ld}</script>'
    )


def inject_head(template: str, tags: str) -> str:
    block = f"<!-- HEAD_META_START -->\n    {tags}\n    <!-- HEAD_META_END -->"
    s_tag, e_tag = "<!-- HEAD_META_START -->", "<!-- HEAD_META_END -->"
    if s_tag in template and e_tag in template[s_tag:]:
        i = template.index(s_tag)
        j = template.index(e_tag, i) + len(e_tag)
        return template[:i] + block + template[j:]
    marker = "<!-- HEAD_META -->"
    if marker in template:
        return template.replace(marker, block, 1)
    return template.replace("</head>", block + "\n</head>", 1)


def postbuild(site_url: str):
    dist = ROOT / "frontend" / "dist"
    template = (dist / "index.html").read_text(encoding="utf-8")
    for path in ROUTE_META:
        tags = make_head_tags(path, site_url)
        page = inject_head(template, tags)
        if path == "/":
            (dist / "index.html").write_text(page, encoding="utf-8")
            (dist / "404.html").write_text(page, encoding="utf-8")
        else:
            sub = dist / path.lstrip("/")
            sub.mkdir(parents=True, exist_ok=True)
            (sub / "index.html").write_text(page, encoding="utf-8")
    base = site_url.rstrip("/")
    (dist / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: {base}/sitemap.xml\n",
        encoding="utf-8",
    )
    items = [("/" , "daily", "1.0"), ("/onyxine/", "weekly", "0.9"), ("/opaline/", "weekly", "0.9"), ("/rosa/", "weekly", "0.8"), ("/roadmap/", "daily", "0.8")]
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for p, freq, prio in items:
        xml.append(f"  <url><loc>{html.escape(base + p)}</loc><changefreq>{freq}</changefreq><priority>{prio}</priority></url>")
    xml.append("</urlset>")
    (dist / "sitemap.xml").write_text("\n".join(xml) + "\n", encoding="utf-8")
    (dist / ".nojekyll").write_text("", encoding="utf-8")
    domain = os.environ.get("SITE_DOMAIN", "").strip()
    if domain:
        if all(ch.isalnum() or ch in ".-" for ch in domain):
            (dist / "CNAME").write_text(domain + "\n", encoding="utf-8")
        else:
            print("WARN: SITE_DOMAIN contains invalid characters, skipped CNAME")
    # Clean-URL HTML entry for non-trailing slash requests (useful outside Pages too)
    print("Postbuild static routes and SEO files prepared in", dist)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["prebuild", "postbuild"], required=True)
    ap.add_argument("--site-url", default=os.environ.get("SITE_PUBLIC_URL", "https://taras-bel.github.io"))
    args = ap.parse_args()
    if args.mode == "prebuild":
        build_support_snapshot()
    else:
        build_support_snapshot()  # refresh snapshot pre/post for consistency
        postbuild(args.site_url)
