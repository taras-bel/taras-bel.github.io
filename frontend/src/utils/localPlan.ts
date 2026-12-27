import type { KvCurve, PlanOutput, TierSegment } from "../types";

export interface LocalPlanInput {
  model_gib: number;
  vram_gib: number;
  ram_gib: number;
  dense_gib: number;
  slab_reserve_mb: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

// Mirrors src/plan_math.rs compute_tier_plan so the calculator also works on static hosting.
export function computeLocalPlan(raw: LocalPlanInput): PlanOutput {
  const model = raw.model_gib, vram = raw.vram_gib, ram = raw.ram_gib, dense = raw.dense_gib, reserveMb = raw.slab_reserve_mb;
  if (dense < 0 || dense > model || model < 0.5) {
    throw new Error("Проверьте параметры размера модели и dense-части");
  }
  const vramUsable = Math.max(0, vram * 0.92);
  const denseVram = Math.min(dense, vramUsable);
  const denseSpill = Math.max(0, dense - denseVram);
  const expertTotal = Math.max(0, model - dense);
  const expertVram = Math.min(expertTotal, Math.max(0, vramUsable - denseVram));
  const reserveGib = reserveMb / 1024;
  const ramSlabBudget = Math.max(0, ram - reserveGib);
  const ramForDense = Math.min(ramSlabBudget, denseSpill);
  const ramLeftExperts = Math.max(0, ramSlabBudget - ramForDense);
  const expertRamAvail = expertTotal - expertVram;
  const expertRam = Math.min(expertRamAvail, ramLeftExperts);
  const expertNvme = Math.max(0, expertRamAvail - expertRam);

  const allSegs: [string, string, number, string][] = [
    ["dense_vram", "Dense-ядро в VRAM (внимание, эмбеддинги)", denseVram, "dense"],
    ["expert_vram", "Горячий кэш экспертов в VRAM", expertVram, "vram"],
    ["expert_ram", "Пласт экспертов в оперативной памяти (RAM)", expertRam, "ram"],
    ["expert_nvme", "Холодный ярус экспертов на NVMe", expertNvme, "nvme"],
    ["dense_spill", "Вынос dense-части вне VRAM", denseSpill, "spill"],
  ];
  const rawSegs = allSegs.filter((s) => s[2] > 1e-6);

  const segments: TierSegment[] = [];
  let sumPct = 0;
  rawSegs.forEach(([id, label, gib, colorKey], idx) => {
    let pct = r2((gib / model) * 100);
    if (idx === rawSegs.length - 1) pct = Math.max(0, r2(100 - sumPct));
    sumPct = r2(sumPct + pct);
    segments.push({ id, label, gib: r2(gib), percent: pct, color_key: colorKey });
  });

  const expertResPct = expertTotal > 0 ? r2((expertVram / expertTotal) * 100) : 100;
  const profile = vram < 1 ? "cpu_fallback" : expertNvme <= 0.05 ? "vram_ram_hybrid" : "three_tier_streaming";
  const headline =
    profile === "cpu_fallback"
      ? `VRAM почти не выделена (${vram.toFixed(1)} ГиБ): сработает честный CPU-путь — медленно, но без молчаливого мусора.`
      : profile === "vram_ram_hybrid"
        ? `Вся модель (${model.toFixed(1)} ГиБ) размещается в связке VRAM + RAM без обращений к NVMe на экспертах.`
        : `В горячий кэш VRAM помещается ${Math.round(expertResPct)}% экспертов; остальное движок стримит из RAM и NVMe — поэтому модель работает и без полного объёма в VRAM.`;

  const notes = [
    `Под буферы CUDA и рабочие активации оставлено 8% VRAM: под размещение весов доступно ${vramUsable.toFixed(1)} ГиБ из ${vram.toFixed(1)} ГиБ.`,
    `Резерв ОЗУ под систему — ${reserveGib.toFixed(1)} ГиБ: под пласт экспертов остаётся ${ramSlabBudget.toFixed(1)} ГиБ.`,
    "За один токен MoE активирует лишь часть экспертов, а соседние токены часто переиспользуют горячий кэш. Точную скорость на вашем ПК покажет только реальный прогон.",
  ];
  const cacheMb = Math.round((expertVram * 1024) / 256) * 256;
  const envExample = `# Пример настройки кэша (движок подбирает автоматически):\n$env:ONYXINE_Q4_EXPCACHE_MB="${cacheMb}"\n$env:ONYXINE_Q4_SLABRESERVE_MB="${Math.round(reserveMb)}"\nonyxine preflight\nonyxine memory-plan --model model.gguf`;

  return {
    model_gib: r2(model), dense_total_gib: r2(dense), expert_total_gib: r2(expertTotal),
    dense_vram_gib: r2(denseVram), dense_spill_gib: r2(denseSpill),
    expert_vram_gib: r2(expertVram), expert_ram_gib: r2(expertRam), expert_nvme_gib: r2(expertNvme),
    expert_vram_residency_pct: expertResPct, ram_slab_budget_gib: r2(ramSlabBudget),
    segments, profile, headline, notes, env_example: envExample, cli_check: "onyxine memory-plan --model model.gguf",
    honest_disclaimer: "Это модель бюджета размещения памяти по весам, а не замер скорости. Настоящий preflight на конкретном ПК выполняется командой onyxine memory-plan.",
  };
}


export function computeLocalKvCurve(maxTokens: number): KvCurve {
  const maxT = Math.min(131072, Math.max(1024, maxTokens));
  const points: KvCurve["points"] = [];
  for (let i = 0; i <= 32; i++) {
    const t = Math.round((maxT * i) / 32);
    points.push({ tokens: t, full_kv_units: Math.round(24 * t * 10) / 10, hybrid_kv_units: Math.round((18 * 64 + 6 * 0.16 * t) * 10) / 10 });
  }
  const last = points[points.length - 1];
  const ratio = Math.round((last.hybrid_kv_units / Math.max(1, last.full_kv_units)) * 1000) / 10;
  return {
    points,
    end_ratio_pct: ratio,
    assumptions: [
      "Схематичная модель относительного объёма кэша, а не замер VRAM на конкретном чекпоинте.",
      "Сравнение: 24 полных слоя внимания против 24 гибридных (18 KDA с постоянным состоянием S и 6 MLA с латентом).",
      "Размер фиксированного состояния одного KDA слоя взят условно равным кэшу 64 токенов стандартного слоя; один MLA-латент — 16% размера полного KV на токен.",
      "Главный вывод графика структурный: при росте контекста основная масса слоёв KDA вообще не растёт — память определяется только латентами MLA.",
    ],
  };
}
