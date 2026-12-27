import { createResource, createSignal, onCleanup, onMount, Show } from "solid-js";
import { A } from "@solidjs/router";
import { fetchRoadmapShared } from "../api";
import type { ProjectRoadmap } from "../types";
import { describeCraftStage, type CraftKind } from "../canvas/craftStages";
import { createGemRenderer, type GemRenderer } from "../canvas/gemCut";
import { createRoseRenderer, type RoseRenderer } from "../canvas/roseGrow";

const META: Record<CraftKind, { name: string; icon: string; craft: string; accent: string; accent2: string; material: string }> = {
  onyxine: {
    name: "Onyxine",
    icon: "/brand/onyxine-icon.svg",
    craft: "Ювелирный круг · оникс",
    accent: "#ffb340",
    accent2: "#ff6b2c",
    material: "Огранка оникса",
  },
  opaline: {
    name: "Opaline",
    icon: "/brand/opaline-icon.svg",
    craft: "Ювелирный круг · опал",
    accent: "#5ef2d6",
    accent2: "#7d8cff",
    material: "Полировка опала",
  },
  rosa: {
    name: "Rosa",
    icon: "/brand/rosa-icon.svg",
    craft: "Садовник и лейка · роза",
    accent: "#ff6b9d",
    accent2: "#b85dff",
    material: "Рост розы",
  },
};

export function CraftRoadmapCard(props: { slug: CraftKind }) {
  const meta = META[props.slug];
  const [rm] = createResource(() => fetchRoadmapShared());
  const entry = (): ProjectRoadmap | undefined => rm()?.find((r) => r.slug === props.slug);

  const activeTotal = () => {
    const r = entry();
    if (!r) return 0;
    return Math.max(0, r.total_done + r.total_open + r.total_doing + r.total_blocked);
  };
  const realP = () => (activeTotal() > 0 ? (entry()!.total_done / activeTotal()) : 0);
  const realPct = () => Math.round(realP() * 100);

  const [overrideP, setOverrideP] = createSignal<number | null>(null);
  const [playing, setPlaying] = createSignal(false);
  const displayP = () => overrideP() ?? realP();
  const isSim = () => {
    const o = overrideP();
    return o !== null && Math.abs(o - realP()) > 0.004;
  };

  let canvasRef: HTMLCanvasElement | undefined;
  let rafId = 0;
  let journeyRaf = 0;
  let journeyToken = 0;

  const stopJourney = () => {
    journeyToken++;
    cancelAnimationFrame(journeyRaf);
    journeyRaf = 0;
    setPlaying(false);
  };

  const playJourney = () => {
    stopJourney();
    const myToken = journeyToken;
    const target = realP();
    setOverrideP(0);
    setPlaying(true);
    const durationMs = 4200;
    const start = performance.now();
    const step = (now: number) => {
      if (myToken !== journeyToken) return;
      const t = Math.min(1, (now - start) / durationMs);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const cur = target * ease;
      setOverrideP(t >= 1 ? null : cur);
      if (t < 1) {
        journeyRaf = requestAnimationFrame(step);
      } else {
        setPlaying(false);
        journeyRaf = 0;
      }
    };
    journeyRaf = requestAnimationFrame(step);
  };

  const resetToReal = () => {
    stopJourney();
    setOverrideP(null);
  };

  onMount(() => {
    if (!canvasRef) return;
    const logicalW = 400;
    const logicalH = props.slug === "rosa" ? 430 : 420;
    canvasRef.logicalW = logicalW;
    canvasRef.logicalH = logicalH;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasRef.width = Math.round(logicalW * dpr);
    canvasRef.height = Math.round(logicalH * dpr);

    const renderer: GemRenderer | RoseRenderer =
      props.slug === "rosa"
        ? createRoseRenderer()
        : createGemRenderer(props.slug === "onyxine" ? "onyx" : "opal", props.slug === "onyxine" ? 17 : 41);

    let smoothP: number | null = null;
    let visible = true;
    let io: IntersectionObserver | undefined;

    if (typeof IntersectionObserver !== "undefined" && canvasRef) {
      io = new IntersectionObserver((es) => {
        visible = es.some((e) => e.isIntersecting);
      });
      io.observe(canvasRef);
    }

    const loop = (timeMs: number) => {
      if (!visible) smoothP = displayP();
      if (canvasRef && visible) {
        const ctx = canvasRef.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const targetP = displayP();
          if (smoothP === null || playing() || Math.abs(targetP - smoothP) > 0.06) {
            smoothP = targetP;
          } else {
            smoothP += (targetP - smoothP) * 0.22;
            if (Math.abs(targetP - smoothP) < 0.0005) smoothP = targetP;
          }
          renderer.draw(ctx, timeMs, smoothP);
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    onCleanup(() => {
      cancelAnimationFrame(rafId);
      stopJourney();
      io?.disconnect();
    });
  });

  const stage = () => describeCraftStage(props.slug, displayP());

  return (
    <article class="craft-card" style={{ "--accent": meta.accent, "--accent2": meta.accent2 }} data-testid={`craft-card-${props.slug}`}>
      <div class="craft-card-head">
        <div class="craft-title-row">
          <img src={meta.icon} alt={meta.name} />
          <div>
            <h3>{meta.name}</h3>
            <span class="mono craft-sub">{meta.craft}</span>
          </div>
        </div>
        <div class="craft-pct-box">
          <div class="craft-pct" style={{ color: meta.accent }} data-testid={`craft-pct-${props.slug}`}>
            {Math.round(displayP() * 100)}%
          </div>
          <div class="mono craft-pct-label">
            {isSim() || playing() ? "симуляция" : "по плану"}
          </div>
        </div>
      </div>

      <div class="craft-canvas-wrap">
        <canvas ref={canvasRef} class="craft-canvas" aria-label={`${meta.name}: визуальное отображение готовности`} />
        <div class="craft-corner-chip mono">
          {entry() ? `${entry()!.total_done} / ${activeTotal()} задач` : "загрузка…"}
        </div>
        <Show when={isSim() || playing()}>
          <div class="craft-sim-banner mono">Симуляция (план: {realPct()}%)</div>
        </Show>
      </div>

      <div class="craft-stage-box" style={{ "border-color": `color-mix(in srgb, ${meta.accent} 24%, transparent)` }}>
        <div class="craft-stage-title">{stage().title}</div>
        <p class="craft-stage-detail">{stage().detail}</p>
      </div>

      <div class="slider-label mt-24">
        <span class="small muted">Проверить стадии вручную</span>
        <span class="mono small" style={{ color: meta.accent }}>{Math.round(displayP() * 100)}%</span>
      </div>
      <input
        aria-label={`Процент готовности ${meta.name}`}
        data-testid={`craft-slider-${props.slug}`}
        type="range"
        min="0"
        max="100"
        step="1"
        value={Math.round(displayP() * 100)}
        onInput={(e) => {
          stopJourney();
          setOverrideP(Number(e.currentTarget.value) / 100);
        }}
      />

      <div class="craft-actions">
        <button type="button" class="btn btn-sm btn-outline-accent" onClick={playJourney} disabled={playing()}>
          {playing() ? `Идём путь 0% → ${realPct()}%…` : `Путь от 0% → ${realPct()}%`}
        </button>
        <Show when={isSim()}>
          <button type="button" class="btn btn-sm btn-ghost" onClick={resetToReal} data-testid={`craft-reset-${props.slug}`}>
            Реальные {realPct()}%
          </button>
        </Show>
      </div>

      <p class="craft-footnote">
        Форма, шероховатость и рост вычисляются напрямую из процента закрытых задач плана — анимация не доходит до 100% раньше плана.{" "}
        <A href={`/${props.slug}`} style={{ color: meta.accent }}>Страница {meta.name} →</A>
      </p>
    </article>
  );
}

export function CraftRoadmapGrid() {
  return (
    <div class="craft-grid">
      <CraftRoadmapCard slug="onyxine" />
      <CraftRoadmapCard slug="opaline" />
      <CraftRoadmapCard slug="rosa" />
    </div>
  );
}
