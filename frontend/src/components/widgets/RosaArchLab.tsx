import { createResource, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { api } from "../../api";
import type { RosaSpec } from "../../types";
import { CopyBlock } from "../CopyBlock";

export function RosaArchLab() {
  const [layers, setLayers] = createSignal(24);
  const [selected, setSelected] = createSignal(3);
  const [compId, setCompId] = createSignal("mla");
  const [kvMax, setKvMax] = createSignal(32768);
  const [showAssumptions, setShowAssumptions] = createSignal(false);

  const [arch] = createResource(layers, (n) => api.rosaArchitecture(n));
  const [kv] = createResource(kvMax, (n) => api.rosaKvCurve(n));

  const [specModal, setSpecModal] = createSignal(false);
  const [spec, setSpec] = createSignal<RosaSpec | null>(null);

  const openSpec = async () => {
    setSpecModal(true);
    if (!spec()) {
      try {
        setSpec(await api.rosaSpec());
      } catch {
        setSpec(null);
      }
    }
  };

  onMount(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSpecModal(false); };
    window.addEventListener("keydown", onKey);
    onCleanup(() => window.removeEventListener("keydown", onKey));
  });

  const activeComp = () => {
    const a = arch();
    if (!a) return undefined;
    return a.components.find((c) => c.id === compId()) ?? a.components[0];
  };

  const activeLayer = () => arch()?.layer_blocks[selected()];

  const chartPaths = () => {
    const k = kv();
    if (!k || k.points.length === 0) return { full: "", hybrid: "", area: "", yTicks: [] as { y: number; label: string }[], xTicks: [] as { x: number; label: string }[], maxY: 1, maxX: 1 };
    const W = 760, H = 270;
    const padL = 66, padR = 22, padT = 20, padB = 42;
    const maxX = k.points[k.points.length - 1].tokens || 1;
    const maxY = k.points[k.points.length - 1].full_kv_units || 1;
    const px = (t: number) => padL + (t / maxX) * (W - padL - padR);
    const py = (v: number) => H - padB - (v / maxY) * (H - padT - padB);
    const line = (key: "full_kv_units" | "hybrid_kv_units") =>
      k.points.map((p, i) => `${i === 0 ? "M" : "L"} ${px(p.tokens).toFixed(1)} ${py(p[key]).toFixed(1)}`).join(" ");
    const full = line("full_kv_units");
    const hybrid = line("hybrid_kv_units");
    const last = k.points[k.points.length - 1];
    const area = `${full} L ${px(last.tokens).toFixed(1)} ${py(0).toFixed(1)} L ${px(0).toFixed(1)} ${py(0).toFixed(1)} Z`;
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ y: py(maxY * f), label: Math.round(maxY * f).toString() }));
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ x: px(maxX * f), label: `${Math.round((maxX * f) / 1024)}k` }));
    return { full, hybrid, area, yTicks, xTicks, maxY, maxX };
  };

  return (
    <div class="lab-shell" style={{ "--accent": "#ff6b9d", "--accent2": "#b85dff" }} data-testid="rosa-lab">
      <div class="lab-head" style={{ "flex-wrap": "wrap" }}>
        <div>
          <h3>Лаборатория архитектуры Rosa</h3>
          <p>Нажимайте на слои: каждый четвёртый — MLA, остальные три — рекуррентный KDA. Схема слоёв приходит с Rust API.</p>
        </div>
        <div style={{ display: "flex", gap: "10px", "flex-wrap": "wrap" }}>
          <div class="seg-tabs">
            <For each={[12, 24, 32, 48]}>
              {(n) => (
                <button
                  type="button"
                  class={`seg-tab ${layers() === n ? "active" : ""}`}
                  onClick={() => { setLayers(n); setSelected(Math.min(selected(), n - 1)); }}
                >
                  {n} слоёв
                </button>
              )}
            </For>
          </div>
          <button type="button" class="btn btn-sm btn-outline-accent" onClick={openSpec}>Инженерная сводка</button>
        </div>
      </div>

      <Show when={arch()} fallback={<p class="muted">Загружаем схему слоёв…</p>}>
        {(a) => (
          <>
            <div style={{ display: "flex", "justify-content": "space-between", "flex-wrap": "wrap", gap: "8px", "margin-bottom": "4px" }}>
              <span class="mono small" style={{ color: "#ff9ec0" }}>
                {a().pattern_label} · KDA: {a().kda_count} · MLA: {a().mla_count}
              </span>
              <span class="small muted">
                <span style={{ color: "#ff6b9d" }}>■</span> KDA &nbsp; <span style={{ color: "#c77dff" }}>■</span> MLA
              </span>
            </div>
            <div class="layer-grid">
              <For each={a().layer_blocks}>
                {(b, i) => (
                  <button
                    type="button"
                    title={`Слой ${b.index}: ${b.kind}`}
                    class={`layer-cell ${b.kind === "KDA" ? "kda" : "mla"} ${selected() === i() ? "selected" : ""}`}
                    onClick={() => { setSelected(i()); setCompId(b.kind === "KDA" ? "kda" : "mla"); }}
                    data-testid={`layer-${b.index}`}
                  >
                    {b.index}
                  </button>
                )}
              </For>
            </div>

            <Show when={activeLayer()}>
              {(l) => (
                <div class="detail-panel">
                  <div style={{ display: "flex", "justify-content": "space-between", "flex-wrap": "wrap", gap: "8px", "align-items": "center" }}>
                    <strong>Слой #{l().index} — {l().kind} ({l().attention === "recurrent" ? "линейное рекуррентное" : "полное латентное"} внимание)</strong>
                    <span class="chip" style={{ color: l().kind === "KDA" ? "#ff6b9d" : "#d896ff" }}>{l().kind}</span>
                  </div>
                  <p class="small muted" style={{ margin: "8px 0 0" }}>{l().summary}</p>
                </div>
              )}
            </Show>

            <div class="seg-tabs mb-24">
              <For each={a().components}>
                {(c) => (
                  <button
                    type="button"
                    class={`seg-tab ${activeComp()?.id === c.id ? "active" : ""}`}
                    onClick={() => setCompId(c.id)}
                  >
                    {c.id.toUpperCase()}
                  </button>
                )}
              </For>
            </div>

            <Show when={activeComp()}>
              {(c) => (
                <div class="detail-panel">
                  <div style={{ display: "flex", "justify-content": "space-between", gap: "10px", "flex-wrap": "wrap" }}>
                    <h4 style={{ margin: "0", "font-size": "1.15rem" }}>{c().title}</h4>
                    <span class="chip">{c().badge}</span>
                  </div>
                  <div class="formula-box">{c().formula}</div>
                  <p style={{ color: "var(--text-soft)", margin: "0 0 12px" }}>{c().description}</p>
                  <ul class="note-list" style={{ "margin-bottom": "0" }}>
                    <For each={c().points}>{(pt) => <li>{pt}</li>}</For>
                  </ul>
                </div>
              )}
            </Show>
          </>
        )}
      </Show>

      <div class="chart-wrap">
        <div style={{ display: "flex", "justify-content": "space-between", "flex-wrap": "wrap", gap: "12px", "align-items": "center", "margin-bottom": "8px" }}>
          <div>
            <strong>Почему постоянное состояние важно на длинном контексте</strong>
            <div class="small muted">Относительный объём памяти под кэш по сравнению с чистым полным вниманием</div>
          </div>
          <div class="seg-tabs">
            <For each={[8192, 32768, 65536]}>
              {(m) => (
                <button type="button" class={`seg-tab ${kvMax() === m ? "active" : ""}`} onClick={() => setKvMax(m)}>
                  {m / 1024}k токенов
                </button>
              )}
            </For>
          </div>
        </div>

        <Show when={kv()}>
          {(k) => {
            const p = () => chartPaths();
            return (
              <>
                <div style={{ display: "flex", gap: "18px", "flex-wrap": "wrap", "align-items": "center", "margin": "10px 0" }}>
                  <span class="small"><span style={{ color: "#8b98b3" }}>━━</span> Только полное внимание (24 слоя MHA)</span>
                  <span class="small"><span style={{ color: "#ff6b9d" }}>━━</span> Гибрид 18 KDA + 6 MLA</span>
                  <span class="chip chip-accent">~{k().end_ratio_pct}% от полного кэша на выбранном окне</span>
                </div>
                <div class="chart-scroll" style={{ "overflow-x": "auto", "max-width": "100%" }}>
                <svg viewBox="0 0 760 270" style={{ width: "100%", height: "auto", display: "block" }} role="img" aria-label="График роста кэша внимания">
                  <defs>
                    <linearGradient id="rosaArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#ff6b9d" stop-opacity="0.22" />
                      <stop offset="100%" stop-color="#ff6b9d" stop-opacity="0.03" />
                    </linearGradient>
                  </defs>
                  <For each={p().yTicks}>
                    {(t) => (
                      <g>
                        <line x1="66" y1={t.y} x2="738" y2={t.y} stroke="rgba(255,255,255,0.07)" stroke-width="1" />
                        <text x="58" y={t.y + 4} text-anchor="end" fill="#7e8ba4" font-size="11" font-family="monospace">{t.label}</text>
                      </g>
                    )}
                  </For>
                  <For each={p().xTicks}>
                    {(t) => (
                      <text x={t.x} y="252" text-anchor="middle" fill="#7e8ba4" font-size="11" font-family="monospace">{t.label}</text>
                    )}
                  </For>
                  <path d={p().area} fill="url(#rosaArea)" />
                  <path d={p().full} fill="none" stroke="#8b98b3" stroke-width="3" />
                  <path d={p().hybrid} fill="none" stroke="#ff6b9d" stroke-width="3.5" />
                </svg>
                </div>
                <button type="button" class="copy-btn mt-24" onClick={() => setShowAssumptions(!showAssumptions())}>
                  {showAssumptions() ? "Скрыть допущения модели" : "Как считается эта кривая (честные допущения)"}
                </button>
                <Show when={showAssumptions()}>
                  <ul class="note-list mt-24">
                    <For each={k().assumptions}>{(a) => <li>{a}</li>}</For>
                  </ul>
                </Show>
              </>
            );
          }}
        </Show>
      </div>

      <div class="mt-24">
        <CopyBlock
          title="Парадигма agent_tools — модель порождает Rust-программу"
          lang="rust"
          code={`// Шесть аудируемых функций рантайма:\n// t.shell(cmd) -> stdout+stderr   t.read(path) -> String\n// t.write(path, s) -> ()          t.list(dir) -> Vec<String>\n// t.http_get(url) -> String       t.http_post(url, body) -> String\n\nuse agent_tools::{Tools, ToolError};\n\nfn main() -> Result<(), ToolError> {\n    let mut t = Tools::new(\"./agent-workspace\")?;\n    let files = t.list(\"src\").map_err(|e| ToolError::Io(e.to_string()))?;\n    t.write(\"files.txt\", &files.join(\"\\n\")).map_err(|e| ToolError::Io(e.to_string()))?;\n    Ok(())\n}`}
          compact
        />
      </div>

      <Show when={specModal()}>
        <div class="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setSpecModal(false); }}>
          <div class="modal spec-modal" role="dialog" aria-modal="true" aria-label="Инженерная сводка Rosa">
            <button type="button" class="modal-close" aria-label="Закрыть" onClick={() => setSpecModal(false)}>×</button>
            <Show when={spec()} fallback={<p class="muted">Загружаем сводку…</p>}>
              {(s) => (
                <>
                  <h3>{s().title}</h3>
                  <p class="sub">{s().status}</p>
                  <For each={s().sections}>
                    {(sec) => (
                      <div class="spec-section">
                        <h4>{sec.h}</h4>
                        <p>{sec.body}</p>
                      </div>
                    )}
                  </For>
                </>
              )}
            </Show>
          </div>
        </div>
      </Show>
    </div>
  );
}
