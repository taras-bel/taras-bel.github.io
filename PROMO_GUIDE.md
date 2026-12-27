# Продвижение Onyxine, Rosa и Opaline — план и готовые материалы

Подход: продвигать честно и по техническому сообществу, без фейковых цифр. Ваш главный козырь — **измеримая инженерия и открытые execution-планы с живым процентом**. Это редко видно у локальных LLM-проектов и само по себе является поводом для обсуждения.

## 1. Что уже сделано на сайте для SEO и браузеров

- Мета-теги под каждый маршрут: `title`, `description`, `canonical`, `robots` (`index, follow, max-image-preview:large`), `lang="ru"`, viewport.
- **Серверная и статическая подстановка мета:** и при работе через Rust-бэкенд, и в статических файлах на GitHub Pages (`dist/onyxine/index.html` и т.д.) правильные `<title>`, description и Open Graph присутствуют в HTML до выполнения JavaScript — превью ссылок в Telegram, Discord, X и Slack сработает сразу.
- Open Graph / Twitter `summary_large_image` картинка `og-banner.png` (1200×630) в фирменном минеральном стиле — отрисована и проверена визуально.
- JSON-LD (`WebSite`, `ItemList`/`SoftwareSourceCode`, автор `taras-bel`, лицензии SPDX URL, `operatingSystem`) — **без** выдуманных `aggregateRating` или отзывов (поисковики штрафуют за фейковый рейтинг).
- `/robots.txt` (разрешены поисковики и AI-краулеры `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot` + ссылка на `Sitemap`) и `/sitemap.xml` — генерируются динамически под реальный хост или статически при сборке.
- `Cache-Control: immutable` на хешированные ассеты, `no-cache` на HTML, gzip-сжатие на Rust-сервере, семантические заголовки `<h1>`/`<h2>`, внутренняя перелинковка продуктов и дорожной карты, мобильная вёрстка (проверена на 390×844).
- `.nojekyll` для GitHub Pages, чтобы не ломались пути.

## 2. Метаданные GitHub-репозиториев (для переходов с GitHub на сайт)

Темы (topics) и `homepage` на ваших публичных репозиториях были пустыми. При публикации я проставил `homepage` сайта и темы для поиска внутри GitHub:

- **Onyxine:** `homepage` = адрес страницы Onyxine; `topics`: `llm-inference`, `gguf`, `moe`, `mixture-of-experts`, `rust`, `cuda`, `local-llm`, `openai-compatible`, `quantization`, `vram`.
- **Opaline:** `homepage` = адрес страницы Opaline; `topics`: `ai-agent`, `coding-agent`, `rust`, `mcp`, `llm`, `developer-tools`, `multi-agent`, `git-worktree`, `local-llm`.

Дополнительно полезно сделать в самих репозиториях (у вас уже есть много активных агентов — согласуйте, чтобы не пересечься с их WIP):
- Вставить в начало `README.md` строку со ссылкой на живой сайт и картинку `og-banner.png` / иконку.
- Убедиться, что настроены релизы/теги (когда откроете скачивание) — пока на сайте честный текст «стабилизация перед релизом», что нормально для поста «мы строим и вот как».

## 3. Поисковые системы: как отправить сайт в индекс (после покупки домена и публикации)

Проверка прав на домен через **DNS TXT** — самый чистый способ (не зависит от шаблонов сайта и работает и со статикой):

1. **Google Search Console** (`https://search.google.com/search-console`):
   - Добавить ресурс типа «Домен» (например `ДОМЕН`) → скопировать TXT-запись → добавить в DNS у регистратора/Cloudflare.
   - После проверки в разделе **Sitemaps** отправить `https://opaline.run/sitemap.xml`.
   - В «Проверка URL» проверить главную и нажать «Запросить индексирование».
2. **Яндекс Вебмастер** (`https://webmaster.yandex.ru`) — важен для русскоязычной аудитории:
   - «Добавить сайт» → подтвердить через DNS TXT.
   - **Индексирование → Файлы Sitemap** → добавить `https://opaline.run/sitemap.xml`.
   - **Индексирование → Переобход страниц** → вставить главную, `/onyxine`, `/opaline`, `/rosa`, `/roadmap`.
3. **Bing Webmaster Tools** (`https://www.bing.com/webmasters`) — умеет импортировать сайт прямо из аккаунта Google Search Console в один клик (не надо повторять верификацию). Для мгновенного обновления индекса можно добавить поддержку IndexNow (ключ в файл в корне сайта — по запросу сделаю за минуту).
4. **AI-поиск:** в `robots.txt` уже явно разрешены GPTBot, OAI-SearchBot, ClaudeBot и PerplexityBot — ваши страницы описаний и роадмапа смогут попадать в ответы этих систем. Для лучшего цитирования держите на страницах конкретные факты (формулы, параметры, сравнения бюджетов VRAM/RAM) — они у нас уже есть.

## 4. Где публиковаться бесплатно и с чем (тактика)

**Правило тайминга:**
- Прямо сейчас, пока закрыты прямые загрузки, хорошо заходят **инженерные разборы «как мы устроили» и открытый публичный роадмап** (людям интересна сама история и математика/железо, а не магазин).
- **Show HN и «вот скачивайте»** запускайте тогда, когда у Onyxine и Opaline есть стабилизированные сборки или честная сборка из исходников за 5 минут — правила Show HN требуют, чтобы люди могли попробовать результат руками (`https://news.ycombinator.com/showhn.html`), а не смотреть только видео.

### Площадки и аудитории
| Площадка | Какой продукт заходит лучше | Как подавать и правила |
|---|---|---|
| **Reddit `r/LocalLLaMA`** (крупнейшее сообщество локальных моделей) | Onyxine (VRAM→RAM→NVMe тиринг MoE, 33 GiB Q4 модель на обычной карте, DFlash в планах), позже Rosa (гибрид KDA/MLA/Engram) | Постить, когда есть воспроизводимые команды/сборка или интересный код/измерения; обязательно указывать, что вы автор; показывать реальные числа/скрипт замера, а не только ссылки. |
| **Reddit `r/rust`** | Onyxine и Opaline (нативный Rust без Electron, свой рантайм, `cpui`) | В `r/rust` разрешён self-promotion проектов на Rust при честном раскрытии авторства и участии в комментариях — отвечайте на вопросы в первые часы. |
| **Habr (`habr.com`)** | Все три — лучше всего заходят длинные честные технические статьи с архитектурой и «подводными камнями» | Формат «Как мы пытались уместить 33 ГиБ MoE в 12 ГиБ VRAM: трёхъярусная память на Rust и где всё ломалось» или «Модель, которая пишет агентов как Rust-программы». Habr любит честные провалы и цифры сильнее гладких лендингов. |
| **Show HN (`news.ycombinator.com`)** | Opaline + Onyxine связка | Короткий заголовок без пафоса: `Show HN: Onyxine – MoE GGUF inference with VRAM/RAM/NVMe expert tiering in Rust` (когда релиз готов). В первом комментарии — зачем сделали, чем отличается от llama.cpp на этой модели, что ещё сыровато. |
| **`awesome`-списки на GitHub (PR)** | Onyxine и Opaline | Проверенные живые списки: `rust-unofficial/awesome-rust` (~62k ★, раздел приложений), `e2b-dev/awesome-ai-agents` (~31k ★, для Opaline), `slavakurilyak/awesome-ai-agents` (~3k ★). Перед PR прочитайте `CONTRIBUTING.md` каждого — формат строки строго по их шаблону, один PR на проект. |

## 5. Готовые черновики текстов (честные, без выдуманных цифр)

### Черновик для `r/LocalLLaMA` (EN) — когда откроете тестовые сборки или исходники
> **Title:** [Project] Onyxine – Rust GGUF MoE inference with VRAM / RAM / NVMe expert tiering (targeting Qwen4-35B-A3B without a 33 GiB GPU)
>
> Hi r/LocalLLaMA. I'm the author of Onyxine (recently renamed from TensorHive), a Rust local inference engine built around one idea: a sparse MoE model shouldn't have to fit entirely into VRAM.
>
> How it works: expert weights are tiered across a VRAM hot cache, DMA-registered RAM slabs (with optional 2 MiB large pages on Windows) and an NVMe cold tier, streamed ahead of use. On first load it measures your machine (disk read speed on the model's own volume, core count, free RAM) and sizes worker pools to the memory you actually have free. Decode reuses the conversation state and expert cache between turns.
>
> - Production profile right now: Qwen4-35B-A3B (`qwen4exp`, hybrid GDN/QSA, Q4_K_M GGUF, ~33 GiB). Generic architectures load too, but treat them as experimental.
> - OpenAI-compatible `/v1/chat/completions` + SSE streaming, native desktop chat GUI (`onyxine-gui`) and CLI. CUDA 13 runtime bundled; Turing (sm_75)+ for custom kernels; honest CPU fallback (and `preflight` checks GPU kernels instead of silently running an empty module).
> - Currently in release stabilization (work on DFlash speculative decoding, QSA prefill speed and verified HF downloads with SHA256 is tracked openly in our EXECUTION_PLAN.md — I also made a public roadmap site that reads live task completion from it).
>
> I'd genuinely value feedback on the expert-tiering approach and testing on non-5090 cards. Link: https://opaline.run/onyxine (or https://github.com/taras-bel/onyxine).

### Черновик для Habr (RU) — разборный заголовок и вступление
> **Заголовок:** Как запустить 33-гигабайтный MoE на видеокарте с 12–16 ГБ: трёхъярусная память экспертов на Rust
>
> **Вступление:** Всем привет. Я пишу свой движок локального инференса на Rust — Onyxine (бывший TensorHive). Под NDA и маркетинговыми пресс-релизами индустрии легко забыть простую вещь: у большинства разработчиков в компьютере не 48–96 ГБ видеопамяти. Поэтому я строил движок вокруг другого допущения: модели не обязаны целиком помещаться в VRAM. В статье честно разберу, как устроено ярусное хранение экспертов (VRAM hot cache → DMA-зарегистрированные пласты RAM → NVMe), почему важна верность планирования чтений с диска, и в чём мы обожглись — включая случай, когда в релизный zip попали устаревшие PTX-ядра, и что мы сделали с контролем свежести PTX и песочницей ошибок.
>
> *(Дальше 3–4 содержательных раздела из вашего реального кода и плана: ярусы и расчёт пластов, инвариант «никогда мусор в логитах», как проверяем паритет/префлайт, планы по DFlash и какие железки зовём померить. В конце — ссылка на сайт с живым роадмапом и репозиторий.)*

### Короткий пост для X / Twitter (EN)
> Building 3 layers of local AI in Rust, all open roadmaps:
> – Onyxine: MoE inference where 33 GiB of experts stream across VRAM → RAM → NVMe
> – Rosa: KDA+MLA+Engram hybrid model that writes agents as compiled Rust code
> – Opaline: native cpui GUI agent workbench with git-worktree fleet & self-verification
> Built in the open — the site reads live task progress from our EXECUTION_PLAN.md files: https://opaline.run

## 6. Настройка аналитики (по желанию, без потери приватности)

Сейчас на сайте **ноль сторонних трекеров и скриптов** — это плюс для доверия. Если нужна статистика посещений, для статического сайта на GitHub Pages лучше подключить лёгкий скрипт **Cloudflare Web Analytics** (бесплатный, без cookie-баннера) или **Plausible / Umami** (self-hosted или облачный, cookie-less) — добавляется одной строкой `<script defer ...>` в `index.html`. Могу подключить, когда выберете вариант.
