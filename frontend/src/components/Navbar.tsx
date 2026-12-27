import { createSignal, For, Show } from "solid-js";
import { A, useLocation } from "@solidjs/router";
import { useApp } from "../context";

export function Navbar() {
  const app = useApp();
  const loc = useLocation();
  const [open, setOpen] = createSignal(false);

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
