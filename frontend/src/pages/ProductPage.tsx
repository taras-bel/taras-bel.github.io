import { A } from "@solidjs/router";
import { createEffect, createResource, For, onCleanup, Show } from "solid-js";
import { useApp } from "../context";
import { api } from "../api";
import { applySeo } from "../utils/seo";
import type { Product } from "../types";
import { Reveal } from "../components/Reveal";
import { CopyBlock } from "../components/CopyBlock";
import { NotifyForm } from "../components/NotifyForm";
import { OnyxinePlanLab } from "../components/widgets/OnyxinePlanLab";
import { RosaArchLab } from "../components/widgets/RosaArchLab";
import { OpalineLoopLab } from "../components/widgets/OpalineLoopLab";
import { RoadmapView } from "../components/RoadmapView";
import { CraftRoadmapCard } from "../components/CraftRoadmapCard";

export function ProductPage(props: { slug: string }) {
  const app = useApp();
  const [remote] = createResource(() => props.slug, (slug) => api.project(slug));

  const product = (): Product | undefined => app.bySlug(props.slug) ?? remote();

  createEffect(() => {
    const p = product();
    if (p) {
      applySeo({
        title: `${p.name} — ${p.role} · Mineral Stack`,
        description: p.hero_lead.slice(0, 220),
        path: `/${p.slug}`,
        schema: {
          "@context": "https://schema.org",
          "@type": "SoftwareSourceCode",
          name: p.name,
          description: p.tagline,
          programmingLanguage: "Rust",
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Windows, Linux, macOS",
          license: p.slug === "onyxine" ? "https://www.gnu.org/licenses/gpl-3.0.html" : "https://opensource.org/licenses/MIT",
          ...(p.repo_url ? { codeRepository: p.repo_url } : {}),
          author: { "@type": "Person", name: "taras-bel", url: "https://github.com/taras-bel" },
        },
      });
    }
  });

  onCleanup(() => {
    document.title = "Onyxine · Rosa · Opaline — стек локального ИИ на Rust";
  });

  return (
    <Show when={product()} fallback={<div class="container section"><p class="muted">Загружаем страницу продукта…</p></div>}>
      {(p) => (
        <div style={{ "--accent": p().accent, "--accent2": p().accent2 }}>
          <section class="hero" style={{ "padding-bottom": "40px" }}>
            <div class="hero-glow" style={{ background: `radial-gradient(ellipse at 50% 40%, color-mix(in srgb, ${p().accent} 14%, transparent), transparent 65%)` }} />
            <div class="container">
              <div class="mb-24 mono small muted">
                <A href="/" style={{ color: "var(--text-soft)" }}>Обзор</A> &nbsp;/&nbsp; <span style={{ color: p().accent }}>{p().name}</span>
              </div>

              <div class="hero-grid">
                <div>
                  <div class="hero-actions" style={{ "margin-bottom": "18px", gap: "8px" }}>
                    <span class="chip chip-accent">{p().stack_layer}</span>
                    <span class="chip">{p().license}</span>
                    <Show when={p().former_name}>
                      <span class="chip">{p().former_name}</span>
                    </Show>
                  </div>
                  <h1 style={{ "font-size": "clamp(1.9rem, 8vw, 3.65rem)" }}>{p().hero_title}</h1>
                  <p class="hero-lead" style={{ "max-width": "620px" }}>{p().hero_lead}</p>

                  <div class="hero-actions">
                    <button type="button" class="btn btn-primary" onClick={() => app.openNotify(p().notify_product)}>
                      Уведомить о релизе {p().name}
                    </button>
                    <Show when={p().repo_url} fallback={
                      <a href={p().author_github_url} target="_blank" rel="noopener noreferrer" class="btn btn-ghost">GitHub автора ↗</a>
                    }>
                      {(url) => <a href={url()} target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Репозиторий на GitHub ↗</a>}
                    </Show>
                    <a href="#lab" class="btn btn-ghost">Интерактив ↓</a>
                  </div>
                  <div class="hero-footnote">
                    <span style={{ color: p().accent }}>●</span>
                    <span><strong>{p().status_label}</strong> — {p().release_note}</span>
                  </div>
                </div>

                <div>
                  <div class="trio-panel" style={{ "text-align": "center" }}>
                    <div class="trio-hero-icon">
                      <img src={p().icon_url} alt={`Иконка ${p().name}`} />
                    </div>
                    <div class="trio-role">{p().name}</div>
                    <p class="trio-desc" style={{ "margin-bottom": "16px" }}>{p().tagline}</p>
                    <table class="spec-table" style={{ "text-align": "left" }}>
                    <tbody>
                      <For each={p().specs.slice(0, 4)}>
                        {(s) => (
                          <tr>
                            <td style={{ padding: "10px 12px", "font-size": "clamp(0.74rem, 3vw, 0.8rem)" }}>{s.label}</td>
                            <td style={{ padding: "10px 12px", "font-size": "clamp(0.74rem, 3vw, 0.8rem)" }}>{s.value}</td>
                          </tr>
                        )}
                      </For>
                                        </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section class="section" id="lab" style={{ "padding-top": "20px" }}>
            <div class="container">
              <Show when={props.slug === "onyxine"}><OnyxinePlanLab /></Show>
              <Show when={props.slug === "rosa"}><RosaArchLab /></Show>
              <Show when={props.slug === "opaline"}><OpalineLoopLab /></Show>
            </div>
          </section>

          <section class="section">
            <div class="container">
              <Reveal>
                <div class="section-head">
                  <div class="section-kicker">Почему это важно</div>
                  <h2>Что даёт {p().name}</h2>
                </div>
                <div class="pillars-grid">
                  <For each={p().pillars}>
                    {(pl) => (
                      <div class="pillar-card">
                        <span class="chip chip-accent">{pl.tag}</span>
                        <h3>{pl.title}</h3>
                        <p>{pl.text}</p>
                      </div>
                    )}
                  </For>
                </div>
              </Reveal>
            </div>
          </section>

          <section class="section" style={{ "padding-top": "12px" }}>
            <div class="container">
              <div class="section-head">
                <div class="section-kicker">Целевая картина из execution-плана</div>
                <h2>К чему продукт идёт по итогу</h2>
                <p class="section-sub">Мы сверились с живым EXECUTION_PLAN.md проекта — вот какая конечная конфигурация зашита в план фаз и ворот приёмки.</p>
              </div>
              <div class="targets-grid">
                <For each={p().targets}>
                  {(t) => (
                    <div class={`target-card tone-${t.tone}`}>
                      <div class="horizon">{t.horizon}</div>
                      <h4>{t.title}</h4>
                      <p>{t.outcome}</p>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </section>

          <section class="section" style={{ "padding-top": "12px" }}>
            <div class="container">
              <div class="section-head">
                <div class="section-kicker">Образ готовности</div>
                <h2>{props.slug === "rosa" ? "Роза растёт по мере плана" : "Камень точится по мере плана"}</h2>
                <p class="section-sub">Текущее состояние ниже соответствует доле закрытых задач EXECUTION_PLAN.md — без опережения графика.</p>
              </div>
              <div style={{ "max-width": "500px", margin: "0 auto" }}>
                <CraftRoadmapCard slug={props.slug as "onyxine" | "rosa" | "opaline"} />
              </div>
            </div>
          </section>

          <section class="section">
            <div class="container">
              <div class="spec-grid" style={{ display: "grid", "grid-template-columns": "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: "28px", "align-items": "start" }}>
                <div>
                  <h3 class="mb-24" style={{ "font-size": "1.45rem" }}>Технический паспорт</h3>
                  <table class="spec-table">
                    <tbody>
                    <For each={p().specs}>
                      {(s) => (
                        <tr>
                          <td>{s.label}</td>
                          <td>{s.value}</td>
                        </tr>
                      )}
                    </For>
                    <tr>
                      <td>Лицензионная заметка</td>
                      <td>{p().license_note}</td>
                    </tr>
                                      </tbody>
                    </table>
                </div>
                <div style={{ display: "grid", gap: "20px" }}>
                  <h3 class="mb-16" style={{ "font-size": "1.45rem" }}>Как этим пользоваться</h3>
                  <For each={p().samples}>
                    {(s) => <CopyBlock title={s.title} code={s.code} />}
                  </For>
                  <div class="honest-box">
                    <h4>Честная рамка продукта</h4>
                    <p>{p().honest_boundary}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section class="section" style={{ "padding-top": "12px" }}>
            <div class="container">
              <div class="section-head">
                <div class="section-kicker">Прогресс фаз</div>
                <h2>{p().name} в цифрах трекера</h2>
              </div>
              <RoadmapView slug={p().slug} />
            </div>
          </section>

          <section class="section" style={{ "padding-top": "12px" }}>
            <div class="container">
              <div class="spotlight" style={{ margin: "0" }}>
                <div>
                  <h3 style={{ "font-size": "1.85rem" }}>Не пропустить релиз {p().name}</h3>
                  <p class="lead">Пока прямые загрузки закрыты, вы можете следить за кодом или оставить почту — пришлём уведомление о первой стабильной поставке.</p>
                </div>
                <div>
                  <NotifyForm initialProduct={p().notify_product} />
                </div>
              </div>
            </div>
          </section>

          <section class="section" style={{ "padding-top": "0" }}>
            <div class="container">
              <div class="mono small muted mb-16">ДРУГИЕ СЛОИ СТЕКА</div>
              <div class="sliders-grid">
                <For each={app.products().filter((x) => x.slug !== props.slug)}>
                  {(other) => (
                    <A href={`/${other.slug}`} class="card" style={{ "--accent": other.accent, display: "flex", gap: "16px", "align-items": "center" }}>
                      <img src={other.icon_url} alt={other.name} style={{ width: "64px", height: "64px", "border-radius": "16px" }} />
                      <div>
                        <div class="mono small" style={{ color: other.accent }}>{other.stack_layer}</div>
                        <strong style={{ "font-size": "1.2rem" }}>{other.name}</strong>
                        <p class="small muted" style={{ margin: "4px 0 0" }}>{other.tagline}</p>
                      </div>
                    </A>
                  )}
                </For>
              </div>
            </div>
          </section>
        </div>
      )}
    </Show>
  );
}
