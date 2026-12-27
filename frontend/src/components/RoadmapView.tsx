import { createResource, createSignal, For, Show } from "solid-js";
import { A } from "@solidjs/router";
import { api } from "../api";
import { effectivePhaseStatus, type ProjectRoadmap } from "../types";

const ICONS: Record<string, string> = {
  onyxine: "/brand/onyxine-icon.svg",
  rosa: "/brand/rosa-icon.svg",
  opaline: "/brand/opaline-icon.svg",
};

function statusLabel(st: string) {
  if (st === "done") return "закрыта";
  if (st === "in_progress") return "в работе";
  if (st === "blocked") return "блокер";
  return "впереди";
}

export function RoadmapView(props: { slug?: string; full?: boolean }) {
  const [roadmap, { refetch }] = createResource(() => api.roadmap());

  return (
    <div>
      <Show when={roadmap.loading && !roadmap()}>
        <p class="muted">Читаем трекеры разработки…</p>
      </Show>
      <Show when={roadmap.error}>
        <div class="error-box">
          Не удалось получить дорожную карту с сервера.{" "}
          <button type="button" class="btn btn-sm btn-ghost" onClick={() => void refetch()}>Повторить</button>
        </div>
      </Show>

      <Show when={roadmap()}>
        {(items) => {
          const filtered = () => props.slug ? items().filter((i) => i.slug === props.slug) : items();
          return (
            <>
              <div class={`rm-summary-grid ${props.slug ? "" : ""}`} style={props.slug ? { "grid-template-columns": "1fr" } : undefined}>
                <For each={filtered()}>
                  {(rm: ProjectRoadmap) => {
                    const denom = () => Math.max(1, rm.total_done + rm.total_open + rm.total_doing + rm.total_blocked);
                    const pct = () => Math.round((rm.total_done / denom()) * 100);
                    const live = rm.source === "live-local-file";
                    return (
                      <div class="rm-card" data-testid={`roadmap-summary-${rm.slug}`}>
                        <div class="rm-card-head">
                          <div class="rm-product-name">
                            <img src={ICONS[rm.slug]} alt="" />
                            <span>{rm.slug === "onyxine" ? "Onyxine" : rm.slug === "rosa" ? "Rosa" : "Opaline"}</span>
                          </div>
                          <span class={`chip ${live ? "chip-accent" : ""}`}>
                            {live ? "из файла плана" : "снимок плана"}
                          </span>
                        </div>
                        <div class="rm-totals">
                          <span>Закрыто задач: <strong style={{ color: "#86efac" }}>{rm.total_done}</strong> / {denom()}</span>
                          <span>{pct()}%</span>
                        </div>
                        <div class="rm-bar">
                          <div class="rm-bar-done" style={{ width: `${(rm.total_done / denom()) * 100}%` }} />
                          <div class="rm-bar-doing" style={{ width: `${(rm.total_doing / denom()) * 100}%` }} />
                        </div>
                        <div class="small muted mt-24" style={{ display: "flex", "justify-content": "space-between", gap: "10px", "flex-wrap": "wrap" }}>
                          <span>Открыто: {rm.total_open} · В работе: {rm.total_doing}{rm.total_cancelled ? ` · Снято: ${rm.total_cancelled}` : ""}</span>
                          <Show when={!props.slug}>
                            <A href={`/${rm.slug}`} style={{ color: "var(--accent)" }}>К продукту →</A>
                          </Show>
                        </div>
                      </div>
                    );
                  }}
                </For>
              </div>

              <p class="small muted mt-24 mb-24">
                Источник чисел: верхнеуровневые чекбоксы задач в <span class="mono">EXECUTION_PLAN.md</span> каждого проекта (перечитываются бэкендом каждые 15 секунд; вложенные подпункты и строки журнала не учитываются). Статус фазы в сводной таблице файла иногда обновляется вручную позже — поэтому значок фазы вычисляем по фактическим отметкам задач.
              </p>

              <Show when={props.full}>
                <For each={filtered()}>
                  {(rm) => (
                    <div class="mt-32">
                      <h3 class="mb-16" style={{ display: "flex", "align-items": "center", gap: "10px", "font-size": "1.35rem" }}>
                        <img src={ICONS[rm.slug]} alt="" style={{ width: "32px", height: "32px", "border-radius": "8px" }} />
                        Фазы разработки · {rm.slug === "onyxine" ? "Onyxine (T0–T7)" : rm.slug === "rosa" ? "Rosa (R0–R8)" : "Opaline (O0–O9)"}
                      </h3>
                      <div class="phase-grid">
                        <For each={rm.phases}>
                          {(p) => {
                            const st = () => effectivePhaseStatus(p);
                            const doneDenom = Math.max(1, p.done + p.open + p.doing + p.blocked);
                            return (
                              <div class="phase-card" title={p.phase_status_note !== p.phase_status ? p.phase_status_note : p.title}>
                                <div class="phase-card-top">
                                  <span class="phase-id">{p.id}</span>
                                  <span class={`status-badge status-${st()}`}>{statusLabel(st())}</span>
                                </div>
                                <div class="phase-title">{p.title}</div>
                                <div class="phase-meta">
                                  задач: {p.done}/{doneDenom}
                                  {p.doing > 0 ? ` · в работе ${p.doing}` : ""}
                                  {p.blocked > 0 ? ` · блок ${p.blocked}` : ""}
                                </div>
                                <div class="rm-bar">
                                  <div class="rm-bar-done" style={{ width: `${(p.done / doneDenom) * 100}%` }} />
                                  <div class="rm-bar-doing" style={{ width: `${(p.doing / doneDenom) * 100}%` }} />
                                </div>
                              </div>
                            );
                          }}
                        </For>
                      </div>
                    </div>
                  )}
                </For>
              </Show>
            </>
          );
        }}
      </Show>
    </div>
  );
}
