import { createSignal, For, onCleanup, Show } from "solid-js";

const LOOP_STEPS = [
  { name: "Задача", tag: "brief", log: 'user: "Исправь гонку при параллельном закрытии MCP-серверов и добавь тест"', desc: "Сессия получает задачу и строит план. Рантайм работает внутри процесса приложения — не нужен отдельный сервер OpenCode или демон-оркестратор.", risk: "Read / план" },
  { name: "Поиск", tag: "code_search", log: 'code_search("McpPool drop") → 3 файла · code_impact → вызывающие методы в mcp_client.rs, agent.rs', desc: "Вместо чтения сотен файлов подряд Opaline использует локальный граф/индекс кода cqs и точечное чтение — экономит контекст и время.", risk: "Read" },
  { name: "Перимиссия", tag: "risk: Write", log: 'permission_engine: edit_file(mcp_client.rs) → класс Write · в рамках рабочего каталога · правило allow/deny', desc: "Каждый инструмент проходит риск-классификатор и проверку путей. Опасные команды shell разбираются токенизатором — «echo» с перенаправлением > не маскируется под чтение.", risk: "Write → Approval Policy" },
  { name: "Правка", tag: "edit_file", log: 'edit_file(crates/opaline-tools/src/mcp_client.rs) → +21 / −8 строк · изменения применены', desc: "Правки фиксируются как видимый diff. Агент не получает права тихо перезаписать чужую работу в обход путей и правил проекта.", risk: "Write" },
  { name: "Тесты", tag: "shell · cargo", log: '$ cargo test -p opaline-tools mcp -- --test-threads=1\nrunning 14 tests ... test result: ok. 14 passed; 0 failed', desc: "Тесты запускаются реальным процессом. Коды выхода и хвост вывода сохраняются в evidence — «должно пройти» не принимается вместо запуска.", risk: "Write · песочница / Job Object" },
  { name: "Зрение", tag: "browser_screenshot", log: 'browser_screenshot("http://127.0.0.1:4173/settings") → 2 PNG переданы модели как user-изображения\nagent: "Кнопка переподключения видна, перекрытия нет — сравниваю с предыдущим кадром."', desc: "Через headless-браузер obscura агент снимает интерфейс и получает PNG прямо в контекст. Он проверяет то, что нарисовал, а не только код компонента.", risk: "Browser / сеть по правилам" },
  { name: "Ревью", tag: "evidence gate", log: 'review_panel: 4 специалиста параллельно → 7 сырых замечаний → evidence gate: 5 принято, 2 отклонены (нет file:line)', desc: "Финальная панель ревью работает не как «похвали код», а как детерминированный фильтр: замечание без точной ссылки на файл и строку отбрасывается валидацией.", risk: "Verified result" },
];

const CLI_PROFILES = [
  "claude", "codex", "cursor", "copilot", "gemini", "grok", "kimi", "opencode",
  "devin", "qwen", "zcode", "goose", "aider", "crush", "auggie", "droid", "kilo", "kiro",
];

export function OpalineLoopLab() {
  const [tab, setTab] = createSignal("loop");
  const [step, setStep] = createSignal(0);
  const [maxDone, setMaxDone] = createSignal(0);
  const [playing, setPlaying] = createSignal(false);
  const [isolated, setIsolated] = createSignal(true);

  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = undefined;
    setPlaying(false);
  };
  onCleanup(stop);

  const play = () => {
    stop();
    setStep(0);
    setMaxDone(0);
    setPlaying(true);
    timer = setInterval(() => {
      const next = step() + 1;
      if (next >= LOOP_STEPS.length) {
        setMaxDone(LOOP_STEPS.length - 1);
        stop();
        return;
      }
      setMaxDone(next);
      setStep(next);
    }, 1050);
  };

  const lanes = [
    { ws: "workspace/ui-polish", branch: "fix/settings-scroll", port: "4311", files: ["src/settings.rs", "src/components/button.rs"], status: "tests: 42 passed" },
    { ws: "workspace/mcp-pool", branch: "fix/mcp-shutdown", port: "4312", files: ["crates/mcp_client.rs", "tests/mcp_drop.rs"], status: "commit готов · CI green" },
    { ws: "workspace/docs", branch: "docs/quickstart", port: "4313", files: ["README.md", "docs/STUDIOS.md"], status: "review готов" },
  ];

  return (
    <div class="lab-shell" style={{ "--accent": "#5ef2d6", "--accent2": "#7d8cff" }} data-testid="opaline-lab">
      <div class="lab-head" style={{ "flex-wrap": "wrap" }}>
        <div>
          <h3>Как Opaline доводит работу до результата</h3>
          <p>Три опоры среды: проверяемый цикл, флот без коллизий и совет от независимого ментора.</p>
        </div>
        <div class="seg-tabs">
          <button type="button" class={`seg-tab ${tab() === "loop" ? "active" : ""}`} onClick={() => { stop(); setTab("loop"); }}>Проверяемый цикл</button>
          <button type="button" class={`seg-tab ${tab() === "fleet" ? "active" : ""}`} onClick={() => setTab("fleet")}>Флот worktree</button>
          <button type="button" class={`seg-tab ${tab() === "mentor" ? "active" : ""}`} onClick={() => setTab("mentor")}>Ментор + CLI</button>
        </div>
      </div>

      <Show when={tab() === "loop"}>
        <div class="loop-steps">
          <For each={LOOP_STEPS}>
            {(s, i) => (
              <button
                type="button"
                class={`loop-step-btn ${i() === step() ? "current" : i() <= maxDone() ? "done" : ""}`}
                onClick={() => { stop(); setStep(i()); setMaxDone(Math.max(maxDone(), i())); }}
                data-testid={`loop-step-${i()}`}
              >
                <span class="step-num">0{i() + 1}</span>
                {s.name}
              </button>
            )}
          </For>
        </div>

        <div class="detail-panel">
          <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "12px", "flex-wrap": "wrap" }}>
            <strong style={{ "font-size": "1.1rem" }}>Шаг {step() + 1}: {LOOP_STEPS[step()].name}</strong>
            <span class="chip chip-accent">{LOOP_STEPS[step()].risk}</span>
          </div>
          <p style={{ color: "var(--text-soft)", margin: "12px 0 0" }}>{LOOP_STEPS[step()].desc}</p>
        </div>

        <div class="code-card mb-24">
          <div class="code-head">
            <span class="code-title"><span class="win-dots"><i /><i /><i /></span>Журнал сессии (сценарий работы рантайма)</span>
            <button type="button" class="btn btn-sm btn-primary" onClick={play}>
              {playing() ? "Идёт прогон…" : "▶ Запустить сценарий"}
            </button>
          </div>
          <pre class="code-pre">{LOOP_STEPS.slice(0, step() + 1).map((s) => s.log).join("\n\n")}{playing() ? "\n\n…" : ""}</pre>
        </div>
        <p class="small muted">Это иллюстрация целевого цикла на типичном дефекте из реального плана разработки, а не записанный бенчмарк.</p>
      </Show>

      <Show when={tab() === "fleet"}>
        <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", "flex-wrap": "wrap", gap: "14px" }}>
          <p style={{ margin: "0", color: "var(--text-soft)", "max-width": "640px" }}>
            Сравните две реальности. Слева — режим трёх агентов в одном рабочем дереве (так часто работают вручную). Справа — принцип Opaline Fleet: одна задача = один git worktree = одна ветка.
          </p>
          <div class="seg-tabs">
            <button type="button" class={`seg-tab ${isolated() ? "active" : ""}`} onClick={() => setIsolated(true)} data-testid="fleet-isolated">Изолированные worktree</button>
            <button type="button" class={`seg-tab ${!isolated() ? "active" : ""}`} onClick={() => setIsolated(false)} data-testid="fleet-shared">Одна папка на троих</button>
          </div>
        </div>

        <div class="fleet-lanes">
          <For each={lanes}>
            {(l, i) => (
              <div class={`lane ${isolated() ? "" : "collision"}`}>
                <div class="lane-head">
                  <strong>Agent {String.fromCharCode(65 + i())}</strong>
                  <span class="chip" style={{ color: isolated() ? "#86efac" : "#fca5a5" }}>
                    {isolated() ? "изолирован" : "коллизия!"}
                  </span>
                </div>
                <div class="small muted mb-16 mono">{isolated() ? l.branch : "ветка test (общая)"}</div>
                <For each={isolated() ? l.files : i() === 0 ? ["crates/opaline-core/src/agent.rs", "Cargo.lock"] : i() === 1 ? ["crates/opaline-core/src/agent.rs", "src/provider.rs"] : ["Cargo.lock", "src/provider.rs"]}>
                  {(f) => {
                    const conflict = !isolated();
                    return (
                      <div class={`lane-file ${conflict ? "conflict" : ""}`}>
                        <span>{f}</span>
                        {conflict ? <span>⚠</span> : <span style={{ color: "#4ade80" }}>ok</span>}
                      </div>
                    );
                  }}
                </For>
                <div class="small mt-24 mono" style={{ color: isolated() ? "#5ef2d6" : "#fca5a5" }}>
                  {isolated() ? `${l.status} · порт :${l.port}` : i() === 2 ? "Чужие правки перезаписаны при checkout" : "Файл уже правится другой сессией — тесты падают случайно"}
                </div>
              </div>
            )}
          </For>
        </div>
        <p class="small muted mt-24">
          Именно этот дефект («несколько агентов пишут в одну папку без изоляции») мы видели и в чужих системах, и в собственной разработке — поэтому изоляция worktree в Opaline вынесена в базовый принцип.
        </p>
      </Show>

      <Show when={tab() === "mentor"}>
        <div class="sliders-grid" style={{ "grid-template-columns": "repeat(3, 1fr)" }}>
          <div class="slider-box">
            <div class="mono small" style={{ color: "#5ef2d6" }}>1 · ИСПОЛНИТЕЛЬ</div>
            <h4 style={{ margin: "8px 0" }}>Пишет точный brief</h4>
            <p class="small muted" style={{ margin: "0" }}>Сессия формулирует самодостаточную задачу: что сделано, где застряла, какой код отвечает за сбой. История переписки целиком ментору не передаётся.</p>
          </div>
          <div class="slider-box">
            <div class="mono small" style={{ color: "#7d8cff" }}>2 · МЕНТОР</div>
            <h4 style={{ margin: "8px 0" }}>Независимое мнение</h4>
            <p class="small muted" style={{ margin: "0" }}>Вторая модель по API или отдельный CLI-процесс — Claude Code, Codex, Cursor, Gemini, Kimi и другие — работает на своей подписке и своей модели. Никакого эффекта «тот же автор хвалит себя».</p>
          </div>
          <div class="slider-box">
            <div class="mono small" style={{ color: "#5ef2d6" }}>3 · ВОЗВРАТ</div>
            <h4 style={{ margin: "8px 0" }}>Совет, а не передача управления</h4>
            <p class="small muted" style={{ margin: "0" }}>Ментор не получает инструментов над вашим проектом. Ответ возвращается исполнителю как текстовый совет, а решение о правке и проверка остаются в контуре пермиссий сессии.</p>
          </div>
        </div>

        <div class="mt-32">
          <div class="mono small" style={{ color: "#5ef2d6" }}>РЕЕСТР ПРОФИЛЕЙ CLI В `mentor.rs` (17 АВТО-ДЕТЕКТИРУЕМЫХ + ПРОФИЛИ)</div>
          <div class="cli-chips">
            <For each={CLI_PROFILES}>{(c) => <span class="cli-chip">{c}</span>}</For>
          </div>
          <p class="small muted mt-24">Ошибка формата модели, выбранной через флаг или переменную окружения конкретного CLI, не подмешивается в аргументы внедрения команд: механизм передачи модели разделён по механизмам Flag / EnvVar / Fixed.</p>
        </div>
      </Show>
    </div>
  );
}
