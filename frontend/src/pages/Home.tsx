import { A } from "@solidjs/router";
import { createSignal, For, onMount, Show } from "solid-js";
import { useApp } from "../context";
import { Reveal } from "../components/Reveal";
import { RoadmapView } from "../components/RoadmapView";
import { NotifyForm } from "../components/NotifyForm";
import { CraftRoadmapGrid } from "../components/CraftRoadmapCard";
import { PromoBanner } from "../components/PromoBanner";
import { SupportSection } from "../components/SupportSection";
import { applySeo } from "../utils/seo";

export function Home() {
  const app = useApp();
  const [selectedSlug, setSelectedSlug] = createSignal("onyxine");
  const [openFaq, setOpenFaq] = createSignal<number | null>(0);

  onMount(() => {
    applySeo({
      title: "Onyxine · Rosa · Opaline — локальный ИИ-стек на Rust",
      description: "Три слоя локального ИИ на Rust: Onyxine (GGUF MoE-движок с ярусами VRAM, RAM и NVMe), Rosa (гибридная модель с агентами кодом) и Opaline (нативная агентная среда с проверкой результата). Живая дорожная карта и релизный статус.",
      path: "/",
      schema: { "@context": "https://schema.org", "@type": "WebSite", name: "Onyxine · Rosa · Opaline — Mineral Stack", inLanguage: "ru", author: { "@type": "Person", name: "taras-bel", url: "https://github.com/taras-bel" } },
    });
  });

  const order = () => {
    const all = app.products();
    return ["onyxine", "rosa", "opaline"].map((s) => all.find((p) => p.slug === s)!).filter(Boolean);
  };

  const selected = () => app.bySlug(selectedSlug()) ?? app.products()[0];

  const faqs = [
    {
      q: "Почему сейчас на сайте нет кнопок «Скачать»?",
      a: "Сборки ещё доводятся до релизного качества — и мы не хотим раздавать пакеты, которые не прошли наши же ворота. В плане Onyxine публичный тег v0.2.0 прямо отмечен как имеющий проблему устаревшего PTX на части конфигураций; релиз-стабилизатор v0.2.1 / v0.3.0 устраняет её вместе с честной проверкой готовности. У Opaline закрываются ворота целостности цикла и песочниц. Мы открываем загрузки, когда они безопасны для вашего железа и времени.",
    },
    {
      q: "Работает ли связка уже сегодня и нужны ли платные API-ключи?",
      a: "Для локальной связки платные ключи не нужны. Onyxine уже поднимает локальный OpenAI-совместимый сервер (порт и адрес настраиваются), а Opaline умеет автоматически обнаруживать локальные движки — включая сервер под его прежним именем TensorHive, а также Ollama, LM Studio, Docker Model Runner и llama.cpp. Для облачных моделей или подписках на внешние CLI можно подключить свои провайдеры.",
    },
    {
      q: "Rosa работает внутри Onyxine?",
      a: "Не называем это готовым. Onyxine сегодня запускает GGUF-веса и настроен на профиль Qwen4-35B-A3B (архитектура qwen4exp). Rosa — собственная гибридная архитектура со своим форматом квантования RQT1 и своим Rust-инференсом, который сейчас доводится до полноценной генерации в фазе R4 (включая OpenAI-совместимый сервер для подключения к Opaline).",
    },
    {
      q: "Какие лицензии у проектов?",
      a: "Onyxine — GPL-3.0-or-later (с указанием атрибуции для вендоренных MIT-ядер llama.cpp). Rosa и ядро Opaline — MIT. При этом Opaline интегрируется с внешними программами и движками (например браузером obscura, видеоредактором Concat или 3D-движком Pulsar) — у них собственные лицензии, и они работают отдельными процессами, а не линкуются в MIT-бинарь.",
    },
    {
      q: "Чем Opaline отличается от обычного агента в терминале?",
      a: "Тремя вещами: нативный контрольный центр на Rust с собственным GUI без Electron, параллельный флот в изолированных git worktree и сильная проверка результата. Модель может советоваться с независимым ментором (второй моделью или одним из 17 авто-детектируемых CLI на их подписках), а панель ревью пропускает только замечания с реальной ссылкой file:line.",
    },
  ];

  return (
    <div>
      <section class="hero">
        <div class="hero-glow" />
        <div class="container hero-grid">
          <div>
            <div class="eyebrow"><span class="dot" /> Веса · Инференс · Агентный цикл · Rust</div>
            <h1>Три слоя одного стека.<br /><span class="grad">Веса, память, действие.</span></h1>
            <p class="hero-lead">
              <strong>Rosa</strong> рождает модель, которая пишет агентов как программы. <strong>Onyxine</strong> запускает тяжёлые MoE на обычных видеокартах через ярусы VRAM, RAM и NVMe. <strong>Opaline</strong> превращает их в рабочую силу: параллельный флот, память и проверка результата глазами — в одном нативном приложении.
            </p>
            <div class="hero-actions">
              <a href="#products" class="btn btn-primary">Познакомиться с продуктами</a>
              <button type="button" class="btn btn-ghost" onClick={() => app.openNotify("all")}>Уведомить о релизе</button>
            </div>
            <div class="hero-footnote">
              <span style={{ color: "#5ef2d6" }}>◆</span>
              <span>Прямых ссылок на скачивание пока нет: мы работаем над сборками. Ниже — открытый прогресс из живых execution-планов и запись на уведомление о готовности.</span>
            </div>
          </div>

          <div>
            <Show when={selected()}>
              {(p) => (
                <div
                  class="trio-panel"
                  style={{ "--accent": p().accent, "--accent2": p().accent2 }}
                  data-testid="trio-switcher"
                >
                  <div class="trio-tabs" role="tablist" aria-label="Выбор продукта">
                    <For each={order()}>
                      {(item) => (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={selectedSlug() === item.slug}
                          class={`trio-tab ${selectedSlug() === item.slug ? "active" : ""}`}
                          onClick={() => setSelectedSlug(item.slug)}
                        >
                          <img src={item.icon_url} alt={item.name} />
                          <span>{item.name}</span>
                        </button>
                      )}
                    </For>
                  </div>

                  <div class="trio-body">
                    <div class="trio-hero-icon">
                      <img src={p().icon_url} alt={`${p().name} иконка`} />
                    </div>
                    <div class="trio-role">{p().role}</div>
                    <h2 class="trio-title">{p().hero_title}</h2>
                    <p class="trio-desc">{p().tagline}</p>
                    <div class="trio-meta">
                      <For each={p().pillars.slice(0, 3)}>{(pl) => <span class="chip">{pl.tag}</span>}</For>
                    </div>
                    <div class="trio-buttons">
                      <A href={`/${p().slug}`} class="btn btn-primary btn-sm">Подробнее о {p().name}</A>
                      <Show when={p().repo_url} fallback={
                        <a href={p().author_github_url} target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">GitHub автора ↗</a>
                      }>
                        {(url) => <a href={url()} target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">GitHub ↗</a>}
                      </Show>
                    </div>
                  </div>
                </div>
              )}
            </Show>
          </div>
        </div>
      </section>

      <PromoBanner />

      <section class="section" id="stack" style={{ "padding-top": "28px" }}>
        <div class="container">
          <Reveal>
            <div class="section-head">
              <div class="section-kicker">Вертикальный стек</div>
              <h2>Три продукта, которые говорят на одном языке</h2>
              <p class="section-sub">Каждый продукт силён сам по себе — а вместе они закрывают путь от весов модели до проверенного на экране результата без облачной подписки на инференс.</p>
            </div>

            <div class="pipeline-wrap">
              <div class="pipeline-grid">
                <Show when={app.bySlug("rosa")}>
                  {(p) => (
                    <A href="/rosa" class="pipe-node" style={{ "--accent": p().accent }}>
                      <div class="pipe-node-top">
                        <img src={p().icon_url} alt="Rosa" />
                        <div>
                          <div class="pipe-layer">{p().stack_layer}</div>
                          <h3>Rosa</h3>
                        </div>
                      </div>
                      <p>Гибрид KDA + MLA + Engram + MoE. Собственный формат RQT1 и собственный Rust-инференс, способный порождать агентов кодом.</p>
                      <span class="chip">R0–R3 закрыты · R4 идёт</span>
                    </A>
                  )}
                </Show>

                <div class="pipe-arrow">
                  <span>RQT1 / сервер Rosa R4 (путь развития)</span>
                  <div class="pipe-arrow-line" />
                </div>

                <Show when={app.bySlug("onyxine")}>
                  {(p) => (
                    <A href="/onyxine" class="pipe-node" style={{ "--accent": p().accent }}>
                      <div class="pipe-node-top">
                        <img src={p().icon_url} alt="Onyxine" />
                        <div>
                          <div class="pipe-layer">{p().stack_layer}</div>
                          <h3>Onyxine</h3>
                        </div>
                      </div>
                      <p>GGUF и MoE-эксперты в трёх ярусах памяти. Большая модель декодируется без необходимости целиком влезть в видеокарту.</p>
                      <span class="chip">Движок · GUI · OpenAI API</span>
                    </A>
                  )}
                </Show>

                <div class="pipe-arrow">
                  <span>OpenAI-совместимый HTTP + SSE (работает уже сейчас)</span>
                  <div class="pipe-arrow-line" />
                </div>

                <Show when={app.bySlug("opaline")}>
                  {(p) => (
                    <A href="/opaline" class="pipe-node" style={{ "--accent": p().accent }}>
                      <div class="pipe-node-top">
                        <img src={p().icon_url} alt="Opaline" />
                        <div>
                          <div class="pipe-layer">{p().stack_layer}</div>
                          <h3>Opaline</h3>
                        </div>
                      </div>
                      <p>Авто-детект локального сервера, инструменты и браузер, флот в worktree и проверка результата по скриншотам и evidence.</p>
                      <span class="chip">MIT · cpui GUI · CLI · MCP</span>
                    </A>
                  )}
                </Show>
              </div>

              <div class="mt-24" style={{ display: "grid", "grid-template-columns": "repeat(auto-fit, minmax(290px, 1fr))", gap: "16px" }}>
                <div class="card" style={{ padding: "18px 20px" }}>
                  <strong style={{ color: "#5ef2d6", "font-size": "0.92rem" }}>Уже заложено сегодня</strong>
                  <p class="small muted" style={{ margin: "6px 0 0" }}>
                    Opaline обнаруживает локальный сервер движка (в README прямо назван TensorHive — старое имя Onyxine) и общается с ним по OpenAI-совместимому API. Облачные ключи для этого не требуются.
                  </p>
                </div>
                <div class="card" style={{ padding: "18px 20px" }}>
                  <strong style={{ color: "#ffb340", "font-size": "0.92rem" }}>Что доводится по планам совместного релиза</strong>
                  <p class="small muted" style={{ margin: "6px 0 0" }}>
                    Автоустановка проверенного тега Onyxine с SHA256SUMS через мастер Opaline и согласованный профиль инструментов/контекста. Для Rosa — её нативный сервер фазы R4 (в Onyxine Rosa требует поддержки своей архитектуры, а не чтения чужого GGUF).
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section class="section" id="products">
        <div class="container">
          <div class="section-head">
            <div class="section-kicker">Продукты</div>
            <h2>Три характера — одна инженерная культура</h2>
            <p class="section-sub">От минеральной огранки иконок до инвариантов в коде: каждый продукт отвечает за свою часть стека и честно называет свой этап.</p>
          </div>

          <For each={order()}>
            {(p, i) => (
              <Reveal>
                <article
                  class={`spotlight ${i() % 2 === 1 ? "reverse" : ""}`}
                  style={{ "--accent": p.accent, "--accent2": p.accent2 }}
                >
                  <div>
                    <div class="spotlight-badge">
                      <span>{p.stack_layer}</span>
                      <Show when={p.former_name}>
                        <span class="chip">{p.former_name}</span>
                      </Show>
                    </div>
                    <h3>{p.hero_title}</h3>
                    <p class="lead">{p.hero_lead}</p>

                    <div class="spotlight-bullets">
                      <For each={p.pillars.slice(0, 4)}>
                        {(pl) => (
                          <div class="mini-bullet">
                            <strong>{pl.title}</strong>
                            <span class="mono">{pl.tag}</span>
                          </div>
                        )}
                      </For>
                    </div>

                    <div class="hero-actions" style={{ "margin-bottom": "10px" }}>
                      <A href={`/${p.slug}`} class="btn btn-primary">Страница {p.name}</A>
                      <button type="button" class="btn btn-outline-accent" onClick={() => app.openNotify(p.notify_product)}>
                        Уведомить о релизе
                      </button>
                      <Show when={p.repo_url}>
                        {(url) => <a href={url()} target="_blank" rel="noopener noreferrer" class="btn btn-ghost">GitHub ↗</a>}
                      </Show>
                    </div>
                    <span class="chip">{p.status_label}</span>
                  </div>

                  <div class="spotlight-visual">
                    <div class="big-gem-wrap">
                      <div class="orbit-ring" />
                      <img src={p.icon_url} alt={`${p.name} — иконка в едином стиле`} />
                    </div>
                    <div class="visual-caption">
                      {p.license} · {p.role}
                    </div>
                  </div>
                </article>
              </Reveal>
            )}
          </For>
        </div>
      </section>

      <section class="section" style={{ "padding-top": "20px" }}>
        <div class="container">
          <Reveal>
            <div class="section-head">
              <div class="section-kicker">Инженерная этика</div>
              <h2>Мы не продаём «магию». Мы показываем доказательства.</h2>
              <p class="section-sub">В execution-планах всех трёх проектов первое правило одно и то же — анти-читинг: закрыть задачу можно только реальным запуском и сохранённым результатом проверки.</p>
            </div>
            <div class="manifesto-grid">
              <div class="manifesto-card">
                <span class="mono-num">01 / ONYXINE</span>
                <h3>Никогда мусор в логитах</h3>
                <p>Если PTX не сошёлся с манифестом исходников — сборка падает заранее, а не грузит 129 ядер из 204. Сбой железа становится ошибкой или честным CPU-путём, а не молчаливым мусором.</p>
              </div>
              <div class="manifesto-card">
                <span class="mono-num">02 / ROSA</span>
                <h3>Паритет в цифрах, а не на глаз</h3>
                <p>Русско-языковой порт на Rust сверен с PyTorch-референсом послойно: 331/331 ключ совпадает, расхождение 3e-7…2.5e-6 на фикстуре. А масштабирование ждёт induction-ворот.</p>
              </div>
              <div class="manifesto-card">
                <span class="mono-num">03 / OPALINE</span>
                <h3>Ревью без «LGTM»</h3>
                <p>Замечание ревьюера не попадает в отчёт без проверяемой ссылки на файл и строку. Закрытые в коде статусы проверяются тестами, а живые прогоны на моделях отделены от CPU-тестов.</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section class="section" id="craft-roadmap" style={{ "padding-top": "24px" }}>
        <div class="container">
          <div class="section-head">
            <div class="section-kicker">Живая дорожная карта · ремесло роста</div>
            <h2>Камни, которые точат ювелиры. Роза, которую поливают.</h2>
            <p class="section-sub">
              Слева — дикий камень до огранки. Справа — то, что из него получается на 100% готовности плана. Но сейчас на картинках ровно столько, сколько реально закрыто задач в EXECUTION_PLAN.md: например, при 20% камень обработан только на пятую часть, а роза — лишь маленький росток.
            </p>
          </div>
          <CraftRoadmapGrid />
          <div class="mt-32">
            <A href="/roadmap" class="btn btn-ghost">Смотреть вместе с полной таблицей фаз →</A>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-head">
            <div class="section-kicker">Живой прогресс</div>
            <h2>Дорожная карта, которая читает реальные задачи</h2>
            <p class="section-sub">Rust-бэкенд читает файлы EXECUTION_PLAN.md прямо с диска и считает закрытые и открытые задачи по фазам. Никаких нарисованных «95% готово».</p>
          </div>
          <RoadmapView />
          <div class="mt-32">
            <A href="/roadmap" class="btn btn-ghost">Открыть все фазы и целевую картину →</A>
          </div>
        </div>
      </section>

      <section class="section" id="notify" style={{ "padding-top": "24px" }}>
        <div class="container">
          <div class="spotlight" style={{ margin: "0", "grid-template-columns": "1fr 1.1fr", "--accent": "#5ef2d6" }}>
            <div>
              <div class="spotlight-badge">Ранний доступ и релизы</div>
              <h3 style={{ "font-size": "2rem" }}>Сборки появятся здесь — узнайте первыми</h3>
              <p class="lead" style={{ "font-size": "0.98rem" }}>
                Мы не вешаем ссылки на сырые ночные пакеты. Как только Onyxine пройдёт стабилизацию v0.2.1/v0.3.0, Opaline закроет ворота ядра, а у Rosa появятся проверенные веса и инференс — мы сообщим тем, кто оставил почту.
              </p>
              <ul class="note-list">
                <li><strong>Onyxine:</strong> стабилизированные пакеты и инсталляторы для Windows, Linux и macOS.</li>
                <li><strong>Opaline:</strong> нативный десктоп и CLI после закрытия ворот релиза и связки с Onyxine.</li>
                <li><strong>Rosa:</strong> релиз весов и исходного кода под MIT с воспроизводимыми оценками.</li>
              </ul>
              <div class="mt-24">
                <a href="https://github.com/taras-bel" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">Следить за кодом на GitHub ↗</a>
              </div>
            </div>
            <div>
              <NotifyForm initialProduct="all" />
            </div>
          </div>
        </div>
      </section>

      <SupportSection />

      <section class="section" style={{ "padding-top": "20px" }}>
        <div class="container" style={{ "max-width": "900px" }}>
          <div class="section-head">
            <div class="section-kicker">Вопросы</div>
            <h2>Честные ответы без маркетингового тумана</h2>
          </div>
          <div class="faq-list">
            <For each={faqs}>
              {(f, i) => (
                <div class="faq-item">
                  <button type="button" class="faq-q" onClick={() => setOpenFaq(openFaq() === i() ? null : i())} aria-expanded={openFaq() === i()}>
                    <span>{f.q}</span>
                    <span class="mono" style={{ color: "var(--accent)" }}>{openFaq() === i() ? "−" : "+"}</span>
                  </button>
                  <Show when={openFaq() === i()}>
                    <div class="faq-a">{f.a}</div>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </div>
      </section>
    </div>
  );
}
