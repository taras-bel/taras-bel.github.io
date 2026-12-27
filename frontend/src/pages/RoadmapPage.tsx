import { createSignal, For, onCleanup, onMount } from "solid-js";
import { A } from "@solidjs/router";
import { useApp } from "../context";
import { RoadmapView } from "../components/RoadmapView";
import { NotifyForm } from "../components/NotifyForm";
import { applySeo } from "../utils/seo";
import { CraftRoadmapGrid } from "../components/CraftRoadmapCard";

export function RoadmapPage() {
  const app = useApp();
  const [tab, setTab] = createSignal("all");

  onMount(() => { applySeo({ title: "Дорожная карта Onyxine, Rosa и Opaline — живой прогресс задач", description: "Актуальный прогресс разработки Onyxine, Rosa и Opaline по их EXECUTION_PLAN.md: закрытые задачи, фазы и релизный статус.", path: "/roadmap", schema: { "@context": "https://schema.org", "@type": "WebPage", name: "Дорожная карта Onyxine, Rosa и Opaline" } }); });
  onCleanup(() => { document.title = "Onyxine · Rosa · Opaline — стек локального ИИ на Rust"; });

  const order = () => ["onyxine", "rosa", "opaline"].map((s) => app.bySlug(s)).filter(Boolean) as NonNullable<ReturnType<typeof app.bySlug>>[];

  return (
    <div>
      <section class="hero" style={{ "padding-bottom": "30px" }}>
        <div class="hero-glow" />
        <div class="container">
          <div class="eyebrow"><span class="dot" /> Без ложного «95% готово»</div>
          <h1 style={{ "max-width": "880px" }}>Дорожная карта: <span class="grad">куда идём и где мы сейчас</span></h1>
          <p class="hero-lead" style={{ "max-width": "820px" }}>
            На этой странице две правды рядом: <strong>конечная целевая конфигурация</strong> каждого продукта из его execution-плана и <strong>фактический счёт отмеченных задач</strong>, который Rust-бэкенд перечитывает с диска. Ссылки на скачивание намеренно не опубликованы — релизы появятся после ворот.
          </p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" onClick={() => app.openNotify("all")}>Уведомить о выходе релизов</button>
            <a href="https://github.com/taras-bel" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">GitHub автора ↗</a>
          </div>
        </div>
      </section>

      <section class="section" style={{ "padding-top": "12px" }}>
        <div class="container">
          <div class="section-head">
            <div class="section-kicker">Визуальный прогресс</div>
            <h2>Ремесло и время вместо голых цифр</h2>
            <p class="section-sub">Камни ограниваются, роза растёт ровно на столько, на сколько выполнен план. Ползунок позволяет посмотреть любую стадию — оранжевая пометка честно напомнит, когда вы смотрите симуляцию, а не реальный %.</p>
          </div>
          <CraftRoadmapGrid />
        </div>
      </section>

      <section class="section" style={{ "padding-top": "12px" }}>
        <div class="container">
          <div class="section-head">
            <div class="section-kicker">Конечная цель по планам</div>
            <h2>Что должно получиться в итоге</h2>
          </div>
          <div style={{ display: "grid", gap: "22px" }}>
            <For each={order()}>
              {(p) => (
                <div class="card" style={{ "--accent": p.accent, padding: "28px" }}>
                  <div style={{ display: "flex", "justify-content": "space-between", "flex-wrap": "wrap", gap: "12px", "margin-bottom": "20px" }}>
                    <div style={{ display: "flex", gap: "14px", "align-items": "center" }}>
                      <img src={p.icon_url} alt="" style={{ width: "52px", height: "52px", "border-radius": "13px" }} />
                      <div>
                        <h3 style={{ margin: "0", "font-size": "1.4rem" }}>{p.name}</h3>
                        <div class="small" style={{ color: p.accent }}>{p.status_label} · {p.license}</div>
                      </div>
                    </div>
                    <A href={`/${p.slug}`} class="btn btn-sm btn-outline-accent">Страница продукта →</A>
                  </div>
                  <div class="targets-grid">
                    <For each={p.targets}>
                      {(t) => (
                        <div class={`target-card tone-${t.tone}`}>
                          <div class="horizon">{t.horizon}</div>
                          <h4>{t.title}</h4>
                          <p>{t.outcome}</p>
                        </div>
                      )}
                    </For>
                  </div>
                  <p class="small muted" style={{ margin: "16px 0 0" }}><strong style={{ color: p.accent }}>Ворота поставки:</strong> {p.release_note}</p>
                </div>
              )}
            </For>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-head">
            <div class="section-kicker">Текущее состояние задач</div>
            <h2>Фазы и закрытые пункты в реальном времени</h2>
            <p class="section-sub">Переключите фильтр, чтобы посмотреть фазы конкретного проекта или общую сводку.</p>
          </div>
          <div class="seg-tabs mb-24">
            <button type="button" class={`seg-tab ${tab() === "all" ? "active" : ""}`} onClick={() => setTab("all")}>Все три проекта</button>
            <button type="button" class={`seg-tab ${tab() === "onyxine" ? "active" : ""}`} onClick={() => setTab("onyxine")}>Onyxine</button>
            <button type="button" class={`seg-tab ${tab() === "rosa" ? "active" : ""}`} onClick={() => setTab("rosa")}>Rosa</button>
            <button type="button" class={`seg-tab ${tab() === "opaline" ? "active" : ""}`} onClick={() => setTab("opaline")}>Opaline</button>
          </div>
          <RoadmapView slug={tab() === "all" ? undefined : tab()} full={true} />
        </div>
      </section>

      <section class="section" style={{ "padding-top": "0" }}>
        <div class="container">
          <div class="card" style={{ padding: "clamp(18px, 4vw, 32px)", display: "grid", "grid-template-columns": "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: "28px" }}>
            <div>
              <div class="section-kicker">Релизный канал</div>
              <h3 style={{ margin: "0 0 10px", "font-size": "1.6rem" }}>Когда откроются загрузки</h3>
              <p class="muted" style={{ "margin-bottom": "0" }}>
                Ссылки на скачивание появятся в этом блоке автоматически после публикации проверенных сборок. До этого вы можете записаться на уведомление или наблюдать за коммитами на GitHub.
              </p>
            </div>
            <div>
              <NotifyForm initialProduct="all" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
