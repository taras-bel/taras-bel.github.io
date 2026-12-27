import { createMemo, createSignal, For, Show } from "solid-js";
import { A, useLocation } from "@solidjs/router";
import { useApp } from "../context";
import { BASE_LANGS, isTranslating, lang, setLanguage } from "../i18n/autoTranslate";

export function Navbar() {
  const app = useApp();
  const loc = useLocation();
  const [open, setOpen] = createSignal(false);

  const langOptions = createMemo(() => {
    const list = [...BASE_LANGS];
    const cur = lang();
    if (cur && !list.some((o) => o.code === cur)) {
      list.push({ code: cur, short: cur.toUpperCase(), name: cur.toUpperCase() });
    }
    return list;
  });

  const links = [
    { href: "/", label: "Обзор", icon: "" },
    { href: "/onyxine", label: "Onyxine", icon: "/brand/onyxine-icon.svg" },
    { href: "/opaline", label: "Opaline", icon: "/brand/opaline-icon.svg" },
    { href: "/rosa", label: "Rosa", icon: "/brand/rosa-icon.svg" },
    { href: "/roadmap", label: "Дорожная карта", icon: "" },
  ];

  const isActive = (href: string) => {
    if (href === "/") return loc.pathname === "/";
    return loc.pathname.startsWith(href);
  };

  return (
    <header class="nav">
      <div class="container nav-inner">
        <A href="/" class="brand" onClick={() => setOpen(false)}>
          <span class="brand-gems">
            <img src="/brand/onyxine-icon.svg" alt="Onyxine" />
            <img src="/brand/rosa-icon.svg" alt="Rosa" />
            <img src="/brand/opaline-icon.svg" alt="Opaline" />
          </span>
          <span>Mineral Stack</span>
          <span class="brand-sub">· Rust AI</span>
        </A>

        <nav class={`nav-links ${open() ? "open" : ""}`} aria-label="Основная навигация">
          <For each={links}>
            {(l) => (
              <A
                href={l.href}
                class={`nav-link ${isActive(l.href) ? "active" : ""}`}
                onClick={() => setOpen(false)}
              >
                <Show when={l.icon}>
                  <img src={l.icon} alt="" />
                </Show>
                {l.label}
              </A>
            )}
          </For>
          <button
            type="button"
            class="btn btn-primary nav-mobile-cta"
            onClick={() => { setOpen(false); app.openNotify("all"); }}
          >
            Уведомить о релизе
          </button>
        </nav>

        <div class="nav-actions">
          <label class={`lang-switch ${isTranslating() ? "translating" : ""}`} title="Язык сайта / Site language" data-testid="lang-switch">
            <svg class="lang-globe" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3c2.5 2.4 3.8 5.4 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3z" />
            </svg>
            <select
              class="lang-select"
              aria-label="Язык сайта / Site language"
              value={lang()}
              onChange={(e) => setLanguage(e.currentTarget.value)}
              data-testid="lang-select"
            >
              <For each={langOptions()}>
                {(o) => <option value={o.code} selected={lang() === o.code}>{o.short}</option>}
              </For>
            </select>
          </label>
          <button type="button" class="btn btn-sm btn-ghost nav-status-btn" onClick={() => app.openNotify("all")}>
            Статус релизов
          </button>
          <button type="button" class="btn btn-sm btn-primary nav-cta-btn" onClick={() => app.openNotify("all")}>
            Уведомить о релизе
          </button>
          <button
            type="button"
            class="burger"
            aria-label="Меню"
            aria-expanded={open()}
            onClick={() => setOpen(!open())}
          >
            ☰
          </button>
        </div>
      </div>
    </header>
  );
}
