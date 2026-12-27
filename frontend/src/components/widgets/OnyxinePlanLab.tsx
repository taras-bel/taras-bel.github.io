import { createEffect, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { api } from "../../api";
import type { PlanOutput } from "../../types";
import { CopyBlock } from "../CopyBlock";

const SEG_COLORS: Record<string, string> = {
  dense: "#dce6f5",
  vram: "#ffc44d",
  ram: "#f97316",
  nvme: "#8a431e",
  spill: "#f43f5e",
};

export function OnyxinePlanLab() {
  const [vram, setVram] = createSignal(16);
  const [ram, setRam] = createSignal(32);
  const [model, setModel] = createSignal(33);
  const [dense, setDense] = createSignal(4.5);
  const [reserve, setReserve] = createSignal(4096);

  const [plan, setPlan] = createSignal<PlanOutput | null>(null);
  const [err, setErr] = createSignal<string | null>(null);
  const [updating, setUpdating] = createSignal(false);

  let timer: ReturnType<typeof setTimeout> | undefined;
  let ctrl: AbortController | undefined;

  const runFetch = async () => {
    ctrl?.abort();
    const ac = new AbortController();
    ctrl = ac;
    setUpdating(true);
    try {
      const p = await api.planOnyxine(
        { model_gib: model(), vram_gib: vram(), ram_gib: ram(), dense_gib: dense(), slab_reserve_mb: reserve() },
        ac.signal,
      );
      setPlan(p);
      setErr(null);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setErr(e instanceof Error ? e.message : "Ошибка расчёта на сервере");
    } finally {
      if (ctrl === ac) setUpdating(false);
    }
  };

  onMount(() => { void runFetch(); });

  createEffect(() => {
    // Subscribe to all five inputs for debounced live server calculation.
    vram(); ram(); model(); dense(); reserve();
    if (!plan()) return;
    clearTimeout(timer);
    timer = setTimeout(() => { void runFetch(); }, 110);
  });

  onCleanup(() => {
    clearTimeout(timer);
    ctrl?.abort();
  });

  const presets = [
    { label: "Qwen4-35B-A3B · 33 ГиБ", model: 33, dense: 4.5, ram: 32, vram: 16 },
    { label: "VRAM 12 ГиБ / RAM 64 ГиБ", model: 33, dense: 4.5, ram: 64, vram: 12 },
    { label: "Маленькая MoE · 14 ГиБ", model: 14, dense: 2.2, ram: 24, vram: 8 },
    { label: "Мощная карта 48 ГиБ VRAM", model: 33, dense: 4.5, ram: 64, vram: 48 },
  ];

  const applyPreset = (p: { model: number; dense: number; ram: number; vram: number }) => {
    setModel(p.model);
    setDense(p.dense);
    setRam(p.ram);
    setVram(p.vram);
  };

  return (
    <div class="lab-shell" style={{ "--accent": "#ffb340", "--accent2": "#ff6b2c" }} data-testid="onyxine-lab">
      <div class="lab-head">
        <div>
          <h3>Калькулятор размещения по ярусам памяти</h3>
          <p>Двигайте параметры машины — расчёт идёт по правилам бюджетов Onyxine (через Rust API или локально на статическом хостинге).</p>
        </div>
        <span class="chip chip-accent">{updating() ? "пересчёт…" : "План памяти"}</span>
      </div>

      <div class="preset-row">
        <For each={presets}>
          {(p) => (
            <button type="button" class="preset-btn" onClick={() => applyPreset(p)}>{p.label}</button>
          )}
        </For>
      </div>

      <div class="sliders-grid">
        <div class="slider-box">
          <div class="slider-label">
            <span>VRAM видеокарты</span>
            <span class="slider-value">{vram()} ГиБ</span>
          </div>
          <input aria-label="VRAM видеокарты" type="range" min="0" max="96" step="1" value={vram()} onInput={(e) => setVram(Number(e.currentTarget.value))} />
        </div>
        <div class="slider-box">
          <div class="slider-label">
            <span>Оперативная память (RAM)</span>
            <span class="slider-value">{ram()} ГиБ</span>
          </div>
          <input aria-label="Оперативная память" type="range" min="8" max="256" step="4" value={ram()} onInput={(e) => setRam(Number(e.currentTarget.value))} />
        </div>
        <div class="slider-box">
          <div class="slider-label">
            <span>Общий размер GGUF модели</span>
            <span class="slider-value">{model()} ГиБ</span>
          </div>
          <input aria-label="Размер модели" type="range" min="4" max="120" step="1" value={model()} onInput={(e) => { const v = Number(e.currentTarget.value); setModel(v); if (dense() > v) setDense(Math.max(0.5, v * 0.15)); }} />
        </div>
        <div class="slider-box">
          <div class="slider-label">
            <span>Dense-часть (не эксперты)</span>
            <span class="slider-value">{dense().toFixed(1)} ГиБ</span>
          </div>
          <input aria-label="Dense часть" type="range" min="0.5" max={Math.min(30, model())} step="0.5" value={dense()} onInput={(e) => setDense(Number(e.currentTarget.value))} />
        </div>
      </div>

      <Show when={err()}>
        <div class="form-msg err mt-24">{err()}</div>
      </Show>

      <Show when={plan()} fallback={<p class="muted mt-24">Запрашиваем расчёт у сервера…</p>}>
        {(p) => (
          <div class="mt-32">
            <div class="tier-bar" role="img" aria-label="Распределение памяти модели">
              <For each={p().segments}>
                {(s) => (
                  <div
                    class="tier-seg"
                    title={`${s.label}: ${s.gib} ГиБ (${s.percent}%)`}
                    style={{
                      width: `${s.percent}%`,
                      background: SEG_COLORS[s.color_key] ?? "#64748b",
                      color: s.color_key === "nvme" || s.color_key === "ram" ? "#fff8f1" : "#0b0d12",
                    }}
                  >
                    {s.percent >= 9 ? `${s.percent}%` : ""}
                  </div>
                )}
              </For>
            </div>

            <div class="tier-legend">
              <For each={p().segments}>
                {(s) => (
                  <div class="legend-item">
                    <span class="legend-swatch" style={{ background: SEG_COLORS[s.color_key] ?? "#64748b" }} />
                    <span>{s.label.split("(")[0].split("экспертов")[0].trim() || s.label} — <strong class="mono">{s.gib} ГиБ</strong></span>
                  </div>
                )}
              </For>
            </div>

            <div class="stat-cards">
              <div class="stat-card">
                <div class="num">{p().expert_vram_gib}<span style={{ "font-size": "0.85rem" }}> ГиБ</span></div>
                <div class="lbl">Экспертов в горячем VRAM</div>
              </div>
              <div class="stat-card">
                <div class="num">{p().expert_ram_gib}<span style={{ "font-size": "0.85rem" }}> ГиБ</span></div>
                <div class="lbl">Экспертов в RAM-пласте</div>
              </div>
              <div class="stat-card">
                <div class="num">{p().expert_nvme_gib}<span style={{ "font-size": "0.85rem" }}> ГиБ</span></div>
                <div class="lbl">Экспертов на NVMe</div>
              </div>
              <div class="stat-card">
                <div class="num">{p().expert_vram_residency_pct}<span style={{ "font-size": "0.85rem" }}>%</span></div>
                <div class="lbl">Весов экспертов в VRAM</div>
              </div>
            </div>

            <div class="honest-box mb-24">
              <h4>Что это значит</h4>
              <p style={{ "margin-bottom": "10px" }}>{p().headline}</p>
              <ul class="note-list" style={{ "margin-bottom": "0" }}>
                <For each={p().notes}>{(n) => <li>{n}</li>}</For>
              </ul>
            </div>

            <CopyBlock title={p().cli_check} code={p().env_example} compact />
            <p class="small muted mt-24">{p().honest_disclaimer}</p>
          </div>
        )}
      </Show>
    </div>
  );
}
