use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct PlanInput {
    #[serde(default = "default_model")]
    pub model_gib: f64,
    #[serde(default = "default_vram")]
    pub vram_gib: f64,
    #[serde(default = "default_ram")]
    pub ram_gib: f64,
    #[serde(default = "default_dense")]
    pub dense_gib: f64,
    #[serde(default = "default_reserve_mb")]
    pub slab_reserve_mb: f64,
}

fn default_model() -> f64 { 33.0 }
fn default_vram() -> f64 { 16.0 }
fn default_ram() -> f64 { 32.0 }
fn default_dense() -> f64 { 4.5 }
fn default_reserve_mb() -> f64 { 4096.0 }

impl Default for PlanInput {
    fn default() -> Self {
        Self {
            model_gib: default_model(),
            vram_gib: default_vram(),
            ram_gib: default_ram(),
            dense_gib: default_dense(),
            slab_reserve_mb: default_reserve_mb(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TierSegment {
    pub id: String,
    pub label: String,
    pub gib: f64,
    pub percent: f64,
    pub color_key: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlanOutput {
    pub input: PlanInput,
    pub model_gib: f64,
    pub dense_total_gib: f64,
    pub expert_total_gib: f64,
    pub dense_vram_gib: f64,
    pub dense_spill_gib: f64,
    pub expert_vram_gib: f64,
    pub expert_ram_gib: f64,
    pub expert_nvme_gib: f64,
    pub expert_vram_residency_pct: f64,
    pub ram_slab_budget_gib: f64,
    pub segments: Vec<TierSegment>,
    pub profile: String,
    pub headline: String,
    pub notes: Vec<String>,
    pub env_example: String,
    pub cli_check: String,
    pub honest_disclaimer: String,
}

pub fn compute_tier_plan(raw: PlanInput) -> Result<PlanOutput, String> {
    let model = raw.model_gib;
    let vram = raw.vram_gib;
    let ram = raw.ram_gib;
    let dense = raw.dense_gib;
    let reserve_mb = raw.slab_reserve_mb;

    for (name, v) in [("model_gib", model), ("vram_gib", vram), ("ram_gib", ram), ("dense_gib", dense), ("slab_reserve_mb", reserve_mb)] {
        if !v.is_finite() {
            return Err(format!("{name}: значение должно быть конечным числом"));
        }
    }
    if !(0.5..=2048.0).contains(&model) {
        return Err("model_gib: допустимо от 0.5 до 2048 ГиБ".into());
    }
    if !(0.0..=2048.0).contains(&vram) {
        return Err("vram_gib: допустимо от 0 до 2048 ГиБ".into());
    }
    if !(2.0..=4096.0).contains(&ram) {
        return Err("ram_gib: допустимо от 2 до 4096 ГиБ".into());
    }
    if dense < 0.0 || dense > model {
        return Err("dense_gib: доля неслучайных (dense) весов должна быть от 0 до размера модели".into());
    }
    if reserve_mb < 0.0 || reserve_mb > 131072.0 {
        return Err("slab_reserve_mb: допустимо от 0 до 131072 МиБ".into());
    }

    // Keep 8% VRAM headroom for CUDA context, compute buffers and activations.
    let vram_usable = (vram * 0.92).max(0.0);
    let dense_vram = dense.min(vram_usable);
    let dense_spill = (dense - dense_vram).max(0.0);

    let expert_total = (model - dense).max(0.0);
    let expert_vram = expert_total.min((vram_usable - dense_vram).max(0.0));

    let reserve_gib = reserve_mb / 1024.0;
    // RAM reserved for OS/desktop cannot be used by expert slabs.
    let ram_slab_budget = (ram - reserve_gib).max(0.0);
    let ram_needed_for_spill = ram_slab_budget.min(dense_spill);
    let ram_left_for_experts = (ram_slab_budget - ram_needed_for_spill).max(0.0);
    let expert_ram_avail = expert_total - expert_vram;
    let expert_ram = expert_ram_avail.min(ram_left_for_experts);
    let expert_nvme = (expert_ram_avail - expert_ram).max(0.0);

    let r2 = |v: f64| (v * 100.0).round() / 100.0;
    let raw_values = [
        ("dense_vram", "Dense-ядро в VRAM (внимание, эмбеддинги)", dense_vram, "dense"),
        ("expert_vram", "Горячий кэш экспертов в VRAM", expert_vram, "vram"),
        ("expert_ram", "Пласт экспертов в оперативной памяти (RAM)", expert_ram, "ram"),
        ("expert_nvme", "Холодный ярус экспертов на NVMe", expert_nvme, "nvme"),
        ("dense_spill", "Вынос dense-части вне VRAM", dense_spill, "spill"),
    ];
    let mut segments = Vec::new();
    let mut percent_sum = 0.0;
    let nonzero_count = raw_values.iter().filter(|x| x.2 > 1e-6).count();
    let mut seen_nonzero = 0;
    for (id, label, gib, key) in raw_values {
        if gib <= 1e-6 && id != "dense_spill" {
            continue;
        }
        if gib <= 1e-6 {
            continue;
        }
        seen_nonzero += 1;
        let mut pct = r2(gib / model * 100.0);
        if seen_nonzero == nonzero_count {
            pct = r2(100.0 - percent_sum);
            if pct < 0.0 {
                pct = 0.0;
            }
        }
        percent_sum = r2(percent_sum + pct);
        segments.push(TierSegment {
            id: id.into(),
            label: label.into(),
            gib: r2(gib),
            percent: pct,
            color_key: key.into(),
        });
    }

    let expert_vram_residency_pct = if expert_total > 0.0 {
        r2(expert_vram / expert_total * 100.0)
    } else {
        100.0
    };

    let profile = if vram < 1.0 {
        "cpu_fallback"
    } else if expert_nvme <= 0.05 {
        "vram_ram_hybrid"
    } else {
        "three_tier_streaming"
    };

    let headline = match profile {
        "cpu_fallback" => format!(
            "VRAM почти не выделена ({vram:.1} ГиБ): сработает честный CPU-путь — медленно, но без молчаливого мусора."
        ),
        "vram_ram_hybrid" => format!(
            "Вся модель ({model:.1} ГиБ) размещается в связке VRAM + RAM без обращений к NVMe на экспертах."
        ),
        _ => format!(
            "В горячий кэш VRAM помещается {:.0}% экспертов; остальное движок стримит из RAM и NVMe — поэтому модель работает и без {:.0} ГиБ видеопамяти.",
            expert_vram_residency_pct, expert_total
        ),
    };

    let mut notes = Vec::new();
    notes.push(format!(
        "Под буферы CUDA и рабочие активации оставлено 8% VRAM: под размещение весов доступно {:.1} ГиБ из {:.1} ГиБ.",
        vram_usable, vram
    ));
    notes.push(format!(
        "Резерв ОЗУ под систему — {:.1} ГиБ (по умолчанию 4096 МиБ как в движке): под пласт экспертов остаётся {:.1} ГиБ.",
        reserve_gib, ram_slab_budget
    ));
    if dense_spill > 0.05 {
        notes.push(format!(
            "Внимание: свободной VRAM не хватает даже на dense-часть ({dense:.1} ГиБ) — {:.2} ГиБ вынесены в ОЗУ.",
            dense_spill
        ));
    }
    notes.push(
        "Как это влияет на скорость: за один токен MoE активирует лишь часть экспертов, а соседние токены часто переиспользуют горячий кэш. Поэтому высокая доля резидентности в VRAM и RAM снижает нагрузку на диск — но конкретные токены/с движок покажет только реальный прогон."
            .into(),
    );

    let cache_mb = ((expert_vram * 1024.0) / 256.0).round() * 256.0;
    let env_example = format!(
        "# Пример настройки кэша (значения подбираются движком автоматически):\n# PowerShell:\n$env:ONYXINE_Q4_EXPCACHE_MB=\"{}\"\n$env:ONYXINE_Q4_SLABRESERVE_MB=\"{}\"\n# Проверка ядер и плана на реальном железе:\nonyxine preflight\nonyxine memory-plan --model model.gguf",
        cache_mb.round() as u64, reserve_mb.round() as u64
    );

    Ok(PlanOutput {
        input: raw,
        model_gib: r2(model),
        dense_total_gib: r2(dense),
        expert_total_gib: r2(expert_total),
        dense_vram_gib: r2(dense_vram),
        dense_spill_gib: r2(dense_spill),
        expert_vram_gib: r2(expert_vram),
        expert_ram_gib: r2(expert_ram),
        expert_nvme_gib: r2(expert_nvme),
        expert_vram_residency_pct,
        ram_slab_budget_gib: r2(ram_slab_budget),
        segments,
        profile: profile.into(),
        headline,
        notes,
        env_example,
        cli_check: "onyxine memory-plan --model model.gguf".into(),
        honest_disclaimer:
            "Это модель бюджета размещения памяти по весам, а не замер скорости. Настоящий preflight на конкретном ПК выполняется командой onyxine memory-plan."
                .into(),
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayerBlock {
    pub index: usize,
    pub kind: String,
    pub attention: String,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ComponentDetail {
    pub id: String,
    pub title: String,
    pub badge: String,
    pub formula: String,
    pub description: String,
    pub points: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RosaArchitecture {
    pub layers: usize,
    pub kda_count: usize,
    pub mla_count: usize,
    pub pattern_label: String,
    pub layer_blocks: Vec<LayerBlock>,
    pub components: Vec<ComponentDetail>,
}

pub fn rosa_architecture(layers: usize) -> RosaArchitecture {
    let layers = layers.clamp(4, 64);
    let mut layer_blocks = Vec::with_capacity(layers);
    let mut kda_count = 0;
    let mut mla_count = 0;
    for i in 0..layers {
        if i % 4 == 3 {
            mla_count += 1;
            layer_blocks.push(LayerBlock {
                index: i + 1,
                kind: "MLA".into(),
                attention: "full".into(),
                summary: "Multi-head Latent Attention: низкоранговый KV-латент и компрессированный кэш внимания".into(),
            });
        } else {
            kda_count += 1;
            layer_blocks.push(LayerBlock {
                index: i + 1,
                kind: "KDA".into(),
                attention: "recurrent".into(),
                summary: "Линейное внимание по gated delta rule: фиксированное рекуррентное состояние S".into(),
            });
        }
    }

    let components = vec![
        ComponentDetail {
            id: "kda".into(),
            title: "KDA — Key-Dependent Attention".into(),
            badge: "75% слоёв · рекуррентное состояние".into(),
            formula: "S_t = α_t ⊙ S_{t−1} + k_t ⊗ v_t (delta rule)\nгейт: lower_bound · sigmoid(exp(A_log) · (g + dt_bias))".into(),
            description: "Вместо того чтобы хранить ключ и значение каждого прошедшего токена, слой KDA обновляет компактную матрицу состояния S. Её размер не зависит от длины диалога.".into(),
            points: vec![
                "Per-channel safe-gate с нижней границей стабильности".into(),
                "Depthwise causal conv1d с ядром k=4".into(),
                "L2-нормализация q/k и численно устойчивые fp32-острова".into(),
            ],
        },
        ComponentDetail {
            id: "mla".into(),
            title: "MLA — Multi-head Latent Attention".into(),
            badge: "25% слоёв · полная адресация".into(),
            formula: "c_t = W_{dkv} · h_t  (низкоранговый KV-латент)\n[k_t; k_rope] — разделённая декоррелированная RoPE-часть".into(),
            description: "Каждый четвёртый слой оставляет настоящее внимание по контексту, но сжимает кэш в низкоразмерный латент. Это якорь точного доступа к деталям контекста.".into(),
            points: vec![
                "Низкоранговая проекция KV в латентное пространство".into(),
                "Отдельный RoPE-срез k_rope, не смешанный с латентом".into(),
                "Гейт на ветку значений и нормализация q/k в fp32".into(),
            ],
        },
        ComponentDetail {
            id: "moe".into(),
            title: "MoE без aux-loss + SiTU GLU".into(),
            badge: "Разреженная активация экспертов".into(),
            formula: "score_e = sigmoid(x · w_e + b_e)  →  top-k по score\nw_out = act(SiTU GLU)  ·  λ=25, β=4".into(),
            description: "Нагрузка на экспертов балансируется коррекцией bias для выбора top-k без добавочного вспомогательного штрафа в функцию потерь, который искажает обучение языка.".into(),
            points: vec![
                "Bias корректирует только выбор top-k, не веса суммирования".into(),
                "Общий shared expert с сигмоидальным гейтом".into(),
                "Кастомная активация SiTU GLU вместо стандартного SwiGLU".into(),
            ],
        },
        ComponentDetail {
            id: "engram".into(),
            title: "Engram — параметрическая память фрагментов".into(),
            badge: "16 голов · таблица 50 021".into(),
            formula: "h_mem = Σ_{t∈голов} W_{emb}[ hash(n-gram токенов) ]\nенграммы: биграммы и триграммы через splitmix64".into(),
            description: "Отдельный «мгновенный» канал: частотные сочетания токенов достаются прямо из хэш-таблиц векторов и аддитивно подмешиваются к эмбеддингу входа. Это место, где модель хранит локальные языковые паттерны.".into(),
            points: vec![
                "Простое модульное число 50 021 снижает коллизии хэша".into(),
                "Биграммные и триграммные таблицы (8 + 8 голов)".into(),
                "Изолированный канал параметров, подлежащий отдельным абляциям".into(),
            ],
        },
        ComponentDetail {
            id: "mtp".into(),
            title: "MTP — Multi-Token Prediction".into(),
            badge: "Предсказание t+2 · вес 0.25".into(),
            formula: "L_total = L_CE(t+1) + 0.25 · L_CE_mtp(t+2)".into(),
            description: "Дополнительный компактный MLA+dense блок во время обучения учится предсказывать токен через один шаг. На инференсе это основа спекулятивного декодирования: черновой токен проверяется основной моделью.".into(),
            points: vec![
                "Дополнительная обучающая цель без изменения главной цели t+1".into(),
                "В инференсе — путь к спекулятивному принятию токенов".into(),
                "Приёмка спекуляции измеряется acceptance rate, а не угадыванием".into(),
            ],
        },
        ComponentDetail {
            id: "rqt".into(),
            title: "RQT1 — собственный упакованный квант".into(),
            badge: "GPTQ · imatrix · QAT".into(),
            formula: "w ≈ scale(g) · q_int + zero(g)   (блочное квантование)".into(),
            description: "Квантование спроектировано под дискретный MoE: защита роутера от слепой 2-битной резки, калибровка imatrix, перестановки столбцов act-order и QAT с тем же фильтром, что и экспорт.".into(),
            points: vec![
                "Синхронная карта весов Rust↔PyTorch: 331/331 ключ совпадает".into(),
                "GPTQ с act-order и imatrix-калибровкой для важных каналов".into(),
                "Проверка пресетов по ΔCE и top-1 agreement на отложенной выборке".into(),
            ],
        },
    ];

    RosaArchitecture {
        layers,
        kda_count,
        mla_count,
        pattern_label: "Повтор цикла: KDA · KDA · KDA · MLA".into(),
        layer_blocks,
        components,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KvPoint {
    pub tokens: usize,
    pub full_kv_units: f64,
    pub hybrid_kv_units: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KvCurve {
    pub points: Vec<KvPoint>,
    pub end_ratio_pct: f64,
    pub assumptions: Vec<String>,
}

pub fn rosa_kv_curve(max_tokens: usize, points_count: usize) -> KvCurve {
    let max_tokens = max_tokens.clamp(1024, 131_072);
    let points_count = points_count.clamp(8, 64);
    let mut points = Vec::with_capacity(points_count + 1);
    // Units = relative KV memory per layer equivalent.
    // Full 24-layer MHA reference: 24 * 1.0 per token.
    // Hybrid: 18 KDA layers have a fixed state S equivalent to KDA_STATE_TOKEN_EQ units each (not growing with tokens),
    // plus 6 MLA layers with compressed latent KV of MLA_LATENT_RATIO per standard MHA token.
    let full_layers = 24.0;
    let mla_layers = 6.0;
    let mla_latent_ratio = 0.16;
    let kda_state_eq_tokens = 64.0;

    for i in 0..=points_count {
        let t = ((max_tokens as f64) * (i as f64) / (points_count as f64)).round() as usize;
        let full = full_layers * t as f64;
        let kda_fixed = (24.0 - mla_layers) * kda_state_eq_tokens;
        let hybrid = kda_fixed + mla_layers * mla_latent_ratio * t as f64;
        points.push(KvPoint {
            tokens: t,
            full_kv_units: (full * 10.0).round() / 10.0,
            hybrid_kv_units: (hybrid * 10.0).round() / 10.0,
        });
    }
    let last = points.last().unwrap();
    let ratio = if last.full_kv_units > 0.0 {
        ((last.hybrid_kv_units / last.full_kv_units) * 1000.0).round() / 10.0
    } else {
        0.0
    };

    KvCurve {
        points,
        end_ratio_pct: ratio,
        assumptions: vec![
            "Схематичная модель относительного объёма кэша, а не замер VRAM на конкретном чекпоинте.".into(),
            "Сравнение: 24 полных слоя внимания против 24 гибридных (18 KDA с постоянным состоянием S и 6 MLA с латентом).".into(),
            "Размер фиксированного состояния одного KDA слоя взят условно равным кэшу 64 токенов стандартного слоя; один MLA-латент — 16% размера полного KV на токен.".into(),
            "Главный вывод графика структурный: при росте контекста основная масса слоёв KDA вообще не растёт — память определяется только латентами MLA.".into(),
        ],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plan_segments_sum_to_hundred_and_conserve_experts() {
        let inputs = [
            PlanInput::default(),
            PlanInput { model_gib: 33.0, vram_gib: 8.0, ram_gib: 24.0, dense_gib: 4.5, slab_reserve_mb: 4096.0 },
            PlanInput { model_gib: 33.0, vram_gib: 80.0, ram_gib: 64.0, dense_gib: 4.5, slab_reserve_mb: 4096.0 },
            PlanInput { model_gib: 10.0, vram_gib: 0.0, ram_gib: 16.0, dense_gib: 4.5, slab_reserve_mb: 4096.0 },
            PlanInput { model_gib: 100.0, vram_gib: 1.0, ram_gib: 8.0, dense_gib: 6.0, slab_reserve_mb: 8192.0 },
        ];
        for inp in inputs {
            let p = compute_tier_plan(inp).unwrap();
            let sum_pct: f64 = p.segments.iter().map(|s| s.percent).sum();
            assert!((sum_pct - 100.0).abs() < 0.011, "sum pct = {sum_pct}");
            let ex_sum = p.expert_vram_gib + p.expert_ram_gib + p.expert_nvme_gib;
            assert!((ex_sum - p.expert_total_gib).abs() <= 0.02, "expert sum mismatch: {ex_sum} vs {}", p.expert_total_gib);
            assert!(p.expert_ram_gib >= -1e-9 && p.expert_nvme_gib >= -1e-9);
            assert!(p.ram_slab_budget_gib >= 0.0);
        }
    }

    #[test]
    fn plan_rejects_nan_and_out_of_range() {
        assert!(compute_tier_plan(PlanInput { model_gib: f64::NAN, ..Default::default() }).is_err());
        assert!(compute_tier_plan(PlanInput { model_gib: 0.0, ..Default::default() }).is_err());
        assert!(compute_tier_plan(PlanInput { dense_gib: 50.0, model_gib: 30.0, ..Default::default() }).is_err());
    }

    #[test]
    fn rosa_pattern_is_three_kda_one_mla() {
        let a = rosa_architecture(24);
        assert_eq!(a.kda_count, 18);
        assert_eq!(a.mla_count, 6);
        assert_eq!(a.layer_blocks[0].kind, "KDA");
        assert_eq!(a.layer_blocks[3].kind, "MLA");
        let c = rosa_kv_curve(32768, 32);
        let last = c.points.last().unwrap();
        assert!(last.hybrid_kv_units < last.full_kv_units);
    }
}
