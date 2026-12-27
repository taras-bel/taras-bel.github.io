use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Pillar {
    pub title: String,
    pub text: String,
    pub tag: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SpecItem {
    pub label: String,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RoadmapTarget {
    pub horizon: String,
    pub title: String,
    pub outcome: String,
    pub tone: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CodeSample {
    pub title: String,
    pub lang: String,
    pub code: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Product {
    pub slug: String,
    pub name: String,
    pub former_name: Option<String>,
    pub role: String,
    pub stack_layer: String,
    pub tagline: String,
    pub hero_title: String,
    pub hero_lead: String,
    pub accent: String,
    pub accent2: String,
    pub icon_url: String,
    pub glyph_url: String,
    pub license: String,
    pub license_note: String,
    pub repo_url: Option<String>,
    pub author_github_url: String,
    pub status_label: String,
    pub release_note: String,
    pub notify_product: String,
    pub pillars: Vec<Pillar>,
    pub specs: Vec<SpecItem>,
    pub targets: Vec<RoadmapTarget>,
    pub samples: Vec<CodeSample>,
    pub honest_boundary: String,
}

pub fn products() -> Vec<Product> {
    vec![
        Product {
            slug: "onyxine".into(),
            name: "Onyxine".into(),
            former_name: Some("ранее TensorHive".into()),
            role: "Движок локального инференса".into(),
            stack_layer: "Слой 2 · Инференс".into(),
            tagline: "Большие MoE-модели на том железе, которое у тебя уже есть".into(),
            hero_title: "Модели не обязаны целиком помещаться в VRAM.".into(),
            hero_lead:
                "Onyxine — локальный GGUF-движок на Rust. Он раскладывает эксперты MoE по трём ярусам памяти — горячий кэш VRAM, DMA-зарегистрированные пласты RAM и холодный уровень NVMe — и подгружает их заранее, до того как они понадобятся при декодировании."
                    .into(),
            accent: "#ffb340".into(),
            accent2: "#ff6b2c".into(),
            icon_url: "/brand/onyxine-icon.svg".into(),
            glyph_url: "/brand/onyxine-glyph.svg".into(),
            license: "GPL-3.0-or-later".into(),
            license_note: "Включает вендоренные MMQ-ядра llama.cpp (MIT, с указанием атрибуции).".into(),
            repo_url: Some("https://github.com/taras-bel/onyxine".into()),
            author_github_url: "https://github.com/taras-bel".into(),
            status_label: "Идёт стабилизация перед v0.2.1 / v0.3.0".into(),
            release_note:
                "Прямые загрузки пока закрыты намеренно: идёт релиз-стабилизация. Перед публичной поставкой закрываем целостность PTX-ядер и контроль свежести, честные ответы /ready и /live, корректный usage в стриме и инвариант «никакого мусора в логитах»."
                    .into(),
            notify_product: "onyxine".into(),
            pillars: vec![
                Pillar {
                    title: "Ярусная память вместо лотереи VRAM".into(),
                    text: "Эксперты размещаются в VRAM-кэше, DMA-RAM пластах и на NVMe. Размеры пластов подгоняются под реально свободную память машины, а при первом запуске движок измеряет скорость диска и число ядер и настраивает пул воркеров без тестовых файлов на диске.".into(),
                    tag: "VRAM → RAM → NVMe".into(),
                },
                Pillar {
                    title: "Никогда мусор в логитах".into(),
                    text: "Целевой инвариант фаз T1/T3: любой сбой драйвера, нехватка памяти или битый вес — это честная ошибка с ненулевым кодом или управляемый переход на CPU, а не тихий мусор, нулевой указатель или зависший GPU-контекст.".into(),
                    tag: "Инвариант T1 · Fail-safe".into(),
                },
                Pillar {
                    title: "Скорость длинной генерации".into(),
                    text: "Дизайн-центр — скорость decode на длинных ответах: переиспользование контекста и кэша экспертов между ходами, а в развитии — спекулятивное декодирование DFlash / DFlash2 с выбором кандидатов на устройстве и разреженное внимание QSA.".into(),
                    tag: "DFlash · QSA · Prefill".into(),
                },
                Pillar {
                    title: "Сервер, GUI и честные бэкенды".into(),
                    text: "OpenAI-совместимый сервер с потоковым SSE, инструментами и шаблонами из GGUF, отдельное нативное окно чата и CLI. Загрузчик моделей с фиксацией commit SHA и проверкой SHA256, поддержка NPU/OpenVINO сайдкара — в активной проработке.".into(),
                    tag: "GUI · CLI · OpenAI API".into(),
                },
            ],
            specs: vec![
                SpecItem { label: "Язык и лицензия".into(), value: "Rust · GPL-3.0-or-later".into() },
                SpecItem { label: "Продакшн-профиль".into(), value: "Qwen4-35B-A3B (qwen4exp, Q4_K_M GGUF, ~33 ГиБ)".into() },
                SpecItem { label: "Ярусы памяти".into(), value: "VRAM hot cache → DMA RAM slabs → NVMe".into() },
                SpecItem { label: "API сервера".into(), value: "OpenAI-compatible: /v1/chat/completions, /v1/completions, SSE".into() },
                SpecItem { label: "GPU".into(), value: "NVIDIA Turing (sm_75)+ для своих ядер; встроенный CUDA 13 runtime".into() },
                SpecItem { label: "Платформы".into(), value: "Windows, Linux, macOS · x86_64 и aarch64".into() },
                SpecItem { label: "Безопасность загрузки".into(), value: "Цель T6: commit SHA Hugging Face + проверка SHA256 перед переименованием".into() },
            ],
            targets: vec![
                RoadmapTarget {
                    horizon: "Релиз-стабилизатор v0.2.1 / v0.3.0".into(),
                    title: "Честный бинарь и честный сервер".into(),
                    outcome: "204/204 PTX-ядер с манифестом свежести, fail-fast при неисправном GPU, честные /live и /ready, корректный usage, шаблоны GGUF и проверенный SHA256SUMS.".into(),
                    tone: "now".into(),
                },
                RoadmapTarget {
                    horizon: "Фазы T2–T4".into(),
                    title: "Скорость без потери точности".into(),
                    outcome: "Спекулятивное декодирование DFlash/DFlash2 с атомарным коммитом окна KV, разреженное QSA-внимание и ускорение prefill с тестами эквивалентности масок.".into(),
                    tone: "next".into(),
                },
                RoadmapTarget {
                    horizon: "Фазы T6–T7 и мобильный контур".into(),
                    title: "Экосистема устройств и связка с Opaline".into(),
                    outcome: "Целостная загрузка с Hugging Face по commit SHA и SHA256, аккуратные NPU/OpenVINO сайдкары, мобильное приложение и автоматическая установка Onyxine мастером Opaline.".into(),
                    tone: "later".into(),
                },
            ],
            samples: vec![
                CodeSample {
                    title: "Сервер с OpenAI-совместимым API".into(),
                    lang: "bash".into(),
                    code: "onyxine serve --model model.gguf --port 8080\n# SSE-стриминг на /v1/chat/completions\n\n# Проверка готовности GPU-ядер перед запуском:\nonyxine preflight\n\n# План размещения по ярусам памяти:\nonyxine memory-plan --model model.gguf".into(),
                },
            ],
            honest_boundary:
                "Текущий публичный тег v0.2.0 в плане проекта отмечен как имеющий проблему устаревшего вендоренного PTX — поэтому мы не вешаем прямые ссылки скачивания, пока не выйдет исправленный стабилизированный релиз.".into(),
        },
        Product {
            slug: "rosa".into(),
            name: "Rosa".into(),
            former_name: None,
            role: "Гибридная языковая модель".into(),
            stack_layer: "Слой 1 · Модель".into(),
            tagline: "Модель с нуля, которая пишет агентов как программы".into(),
            hero_title: "Агент — это код. Модель его пишет сама.".into(),
            hero_lead:
                "Rosa — наша гибридная архитектура на стыке линейного внимания KDA, латентного внимания MLA, MoE без вспомогательного loss, памяти Engram и многотокенного предсказания MTP. Вместо JSON-конфига чужого фреймворка модель порождает Rust-программу, которую можно прочитать, скомпилировать и проверить."
                    .into(),
            accent: "#ff6b9d".into(),
            accent2: "#b85dff".into(),
            icon_url: "/brand/rosa-icon.svg".into(),
            glyph_url: "/brand/rosa-glyph.svg".into(),
            license: "MIT".into(),
            license_note: "Код исследовательского стека под лицензией MIT; обучающие веса и их лицензии будут объявлены отдельно при публикации.".into(),
            repo_url: Some("https://github.com/taras-bel/rosa".into()),
            author_github_url: "https://github.com/taras-bel".into(),
            status_label: "Исследование · путь из nano в small".into(),
            release_note:
                "Rosa — честный R&D-проект, а не готовая товарная весовая сборка. Сейчас закрыты базовые фазы гигиены, паритета и целостности обучения (R0–R3) и идёт полноценный инференс и интеграция с Opaline (R4). Обучен ранний nano-прототип (40,6 млн параметров); переход на small и medium — только по измеримым воротам.".into(),
            notify_product: "rosa".into(),
            pillars: vec![
                Pillar {
                    title: "Постоянная память вместо растущего KV".into(),
                    text: "Три из четырёх слоёв — KDA с фиксированным рекуррентным состоянием S вместо KV-кэша, который растёт с длиной текста. Каждый четвёртый слой — MLA с низкоранговым латентом и разделённой RoPE-частью.".into(),
                    tag: "3 KDA : 1 MLA".into(),
                },
                Pillar {
                    title: "Память Engram и SiTU-MoE".into(),
                    text: "Хэш-таблицы биграмм и триграмм (16 голов) добавляют мгновенный параметрический канал памяти прямо в эмбеддинг. Эксперты балансируются sigmoid-роутером без aux-loss и работают с кастомной активацией SiTU GLU.".into(),
                    tag: "Engram · noaux MoE".into(),
                },
                Pillar {
                    title: "Модель как компилятор агентов".into(),
                    text: "Протокол agent_tools сводится к шести прозрачным операциям: shell, read, write, list, http_get, http_post. Модель пишет настоящий Rust-код с типами ошибок ToolError, который компилируется rustc и исполняется в песочнице.".into(),
                    tag: "agent_tools · Rust".into(),
                },
                Pillar {
                    title: "Масштабирование только по воротам".into(),
                    text: "Никакого перехода к большим моделям «потому что пришло время». Сначала доказываются associative recall, passkey induction gain, паритет и честный resume с оптимизатором, а выигрыш сверяется на iso-token бейзлайне против обычного GQA-трансформера.".into(),
                    tag: "R7 gates · iso-token".into(),
                },
            ],
            specs: vec![
                SpecItem { label: "Лицензия стека".into(), value: "MIT".into() },
                SpecItem { label: "Блок внимания".into(), value: "3/4 слоёв KDA (delta rule) + каждый 4-й MLA".into() },
                SpecItem { label: "FFN и память".into(), value: "noaux sigmoid MoE (SiTU GLU) + Engram 16 голов".into() },
                SpecItem { label: "MTP".into(), value: "Дополнительный MLA+dense блок t+2, вес потерь 0.25".into() },
                SpecItem { label: "Квантование".into(), value: "RQT1: GPTQ, imatrix, act-order, QAT".into() },
                SpecItem { label: "Паритет Rust↔PyTorch".into(), value: "331/331 ключей 1:1; послойный разбор на CPU 3e-7 … 2.5e-6".into() },
                SpecItem { label: "Статус обучения".into(), value: "Ранний nano 40,6M параметров; small/medium — впереди по воротам".into() },
            ],
            targets: vec![
                RoadmapTarget {
                    horizon: "Фазы R1–R4 · сейчас".into(),
                    title: "Полноценный нативный инференс".into(),
                    outcome: "Загрузка RQT1 без Python, потоковая генерация, спекуляция через MTP, стабильный OpenAI-совместимый сервер Rosa и подключение её к Opaline.".into(),
                    tone: "now".into(),
                },
                RoadmapTarget {
                    horizon: "Фазы R5–R7 · ворота качества".into(),
                    title: "Из nano — в small".into(),
                    outcome: "CUDA-ядра и длинный контекст, безопасные agent_tools и computer-use в dry_run, постоянный eval-набор по доменам, честный resume и прохождение associative recall acc > 0.95.".into(),
                    tone: "next".into(),
                },
                RoadmapTarget {
                    horizon: "Фаза R8 и мультимодальность".into(),
                    title: "Чистое ядро crates/rosa и зрение".into(),
                    outcome: "Чистый Cargo workspace без посторонних зависимостей, документация в точности по коду, масштабирование к small/medium и — в последнюю очередь и в изолированной среде — мультимодальный контур экрана.".into(),
                    tone: "later".into(),
                },
            ],
            samples: vec![
                CodeSample {
                    title: "Сборка Rosa и запуск CLI".into(),
                    lang: "bash".into(),
                    code: "git clone https://github.com/taras-bel/rosa.git\ncd rosa\ncargo build --release --bin rosa\ncargo test --lib rosa\n\n# Справка по флагам инференса:\n./target/release/rosa --help\n\n# OpenAI-совместимый сервер (фича server):\ncargo run --release --features server --bin rosa -- --weights model.safetensors --serve 8080".into(),
                },
                CodeSample {
                    title: "Протокол агента Rosa — обычная Rust-программа".into(),
                    lang: "rust".into(),
                    code: "use agent_tools::{Tools, ToolError};\n\nfn main() -> Result<(), ToolError> {\n    let mut t = Tools::new(\"./workspace\")?;\n    let sources = t.list(\"src\").map_err(|e| ToolError::Io(e.to_string()))?;\n\n    // Модель сама решает, какие проверки нужны — это код, а не YAML-шаги:\n    if sources.iter().any(|f| f.ends_with(\".rs\")) {\n        let out = t.shell(\"cargo test --offline\").map_err(|e| ToolError::Exec(e.to_string()))?;\n        t.write(\"report.txt\", &out).map_err(|e| ToolError::Io(e.to_string()))?;\n    }\n    Ok(())\n}".into(),
                },
            ],
            honest_boundary:
                "В архитектуре и паритете Rust↔PyTorch мы уже видим сильный фундамент (погрешность порядка округления fp32). Но обучен только ранний nano-прототип: мы не называем сравнения с большими коммерческими моделями и не рисуем выдуманные бенчмарки.".into(),
        },
        Product {
            slug: "opaline".into(),
            name: "Opaline".into(),
            former_name: None,
            role: "Нативная агентная среда".into(),
            stack_layer: "Слой 3 · Агентная работа".into(),
            tagline: "Контрольная башня для агентов, которые проверяют свою работу".into(),
            hero_title: "Не окно в чат. Место, где агент доводит работу до конца.".into(),
            hero_lead:
                "Нативный GUI на собственном рендерере cpui и headless CLI на Rust — собственный рантайм внутри процесса, один бинарь без Electron и без внешнего сервера. Облачные и локальные модели, флот параллельных worktree, память между сессиями и студии, где агент видит результат своих действий."
                    .into(),
            accent: "#5ef2d6".into(),
            accent2: "#7d8cff".into(),
            icon_url: "/brand/opaline-icon.svg".into(),
            glyph_url: "/brand/opaline-glyph.svg".into(),
            license: "MIT".into(),
            license_note: "Ядро, CLI и GUI под MIT. Некоторые подключаемые внешние движки (например видеоредактор Concat) имеют собственные лицензии и запускаются отдельными процессами.".into(),
            repo_url: Some("https://github.com/taras-bel/opaline".into()),
            author_github_url: "https://github.com/taras-bel".into(),
            status_label: "Закрытие ворот релиза и ядра O0–O9".into(),
            release_note:
                "Публичная поставка появится после закрытия ворот ядра (история и wire-форматы, компакция и Evidence, пермиссии и песочницы, провайдеры и связка с Onyxine). На сайте сейчас нет прямых загрузок — только прозрачный прогресс по задачам и подписка на уведомление.".into(),
            notify_product: "opaline".into(),
            pillars: vec![
                Pillar {
                    title: "Ментор + исполнитель, до 17 соседних CLI".into(),
                    text: "Инструмент consult_mentor даёт сессии второе мнение: независимую модель или один из 17 авто-детектируемых агентов в терминале — Claude Code, Codex, Cursor, Copilot, Gemini, Kimi и других — на их собственных подписках, без API-ключа. Ментор получает только точный brief исполнителя.".into(),
                    tag: "Mentor · Duo".into(),
                },
                Pillar {
                    title: "Флот в изолированных worktree".into(),
                    text: "Одна задача = один git worktree = одна ветка. Агенты физически не трогают чужие файлы. Из одного окна видно статус веток, CI, конфликты и стекованные PR; в развитии — ночные прогоны Night Shift с жёсткими бюджетами по времени, токенам и деньгам.".into(),
                    tag: "Fleet · Worktrees".into(),
                },
                Pillar {
                    title: "Ревью с жёстким фильтром доказательств".into(),
                    text: "Панель узких субагентов проверяет дифф параллельно, но детерминированный валидатор отбрасывает замечания без точного file:line и реальной опоры в коде. А сам цикл защищён риск-классами инструментов, правилами путей и песочницами выполнения.".into(),
                    tag: "Evidence gate".into(),
                },
                Pillar {
                    title: "Память и студии в одном бинаре".into(),
                    text: "Obsidian-совместимый Markdown Vault с полнотекстовым и локальным векторным поиском. Команды reflect и promote превращают завершённые сессии в уроки и исполняемые скиллы. А в студиях дизайна, игр, 3D и видео агент буквально видит результат через скриншоты и плейтесты.".into(),
                    tag: "Vault · Skills · Studios".into(),
                },
            ],
            specs: vec![
                SpecItem { label: "Язык и лицензия".into(), value: "Rust · MIT".into() },
                SpecItem { label: "Форм-фактор".into(), value: "Нативный GUI (cpui) + CLI + HTTP/MCP сервер, без Electron".into() },
                SpecItem { label: "Рантайм".into(), value: "Собственный in-process цикл: стриминг, инструменты, компакция, steer/stop".into() },
                SpecItem { label: "Провайдеры".into(), value: "OpenAI, Anthropic, Google, xAI + любые OpenAI-совместимые endpoint'ы".into() },
                SpecItem { label: "Локальный инференс".into(), value: "Авто-детект Onyxine (TensorHive), Ollama, LM Studio, Docker Model Runner, llama.cpp".into() },
                SpecItem { label: "Память и скиллы".into(), value: "Obsidian Vault, FTS5 + локальные эмбеддинги, reflect → promote в SKILL.md".into() },
                SpecItem { label: "Студии".into(), value: "Design, Game, Game3D (Pulsar-Native), Model3D, Video (через Concat)".into() },
            ],
            targets: vec![
                RoadmapTarget {
                    horizon: "Фазы O0–O4 · ворота ядра".into(),
                    title: "Незыблемый цикл агента и периметр".into(),
                    outcome: "Нормализация истории под wire-формат каждого провайдера, честные ошибки и стримы, компакция с Evidence, закалённая от prompt injection работа с инструментами, единый риск-классификатор и песочницы.".into(),
                    tone: "now".into(),
                },
                RoadmapTarget {
                    horizon: "Фазы O4–O7 · ум и память".into(),
                    title: "Провайдеры, менторы, ревью и скиллы".into(),
                    outcome: "Failover провайдеров, подписочные CLI, ментор/Duo и субагенты с чистыми границами контекста, пул MCP-процессов и накопительная память с проверенными скиллами.".into(),
                    tone: "next".into(),
                },
                RoadmapTarget {
                    horizon: "Фазы O8–O9 · флот и студии".into(),
                    title: "Один человек — целая студия агентов".into(),
                    outcome: "Полный цикл Fleet с PR и Night Shift, Game3D на Pulsar, управляемые процессы и PTY, студии с визуальной самопроверкой, OpenTelemetry и прозрачная дорожная карта.".into(),
                    tone: "later".into(),
                },
            ],
            samples: vec![
                CodeSample {
                    title: "Сборка из исходников и мастер настройки".into(),
                    lang: "bash".into(),
                    code: "git clone https://github.com/taras-bel/opaline.git\ncd opaline\ncargo build --release\n\n# Нативный контрольный центр или CLI:\ntarget/release/opaline-desktop.exe\ntarget/release/opaline.exe --help\n\n# Память и скиллы:\n# opaline reflect   — извлечь уроки из сессий\n# opaline promote   — превратить процедуру в скилл".into(),
                },
            ],
            honest_boundary:
                "Мы различаем то, что уже проверено живым запуском, и то, что требует финальной приёмки: в самом плане Opaline живые GPU-окна и релизные ворота CI выносятся отдельно и не считаются пройденными на словах.".into(),
        },
    ]
}
