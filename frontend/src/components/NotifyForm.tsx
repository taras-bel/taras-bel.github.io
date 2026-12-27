import { createSignal, createUniqueId, Show } from "solid-js";
import { api } from "../api";
import { useApp } from "../context";

export function NotifyForm(props: { initialProduct?: string; onDone?: () => void }) {
  const app = useApp();
  const [email, setEmail] = createSignal("");
  const [product, setProduct] = createSignal(props.initialProduct ?? app.notifyProduct() ?? "all");
  const [os, setOs] = createSignal("");
  const [honeypot, setHoneypot] = createSignal("");
  const uid = createUniqueId();
  const emailId = `notify-email-${uid}`;
  const productId = `notify-product-${uid}`;
  const [busy, setBusy] = createSignal(false);
  const [msg, setMsg] = createSignal<{ ok: boolean; text: string; github?: boolean } | null>(null);

  const SENT_KEY = "ms_notify_sent_v1";

  const readSent = (): Record<string, number> => {
    try { return JSON.parse(localStorage.getItem(SENT_KEY) || "{}") as Record<string, number>; }
    catch { return {}; }
  };

  const submit = async (e: Event) => {
    e.preventDefault();
    if (honeypot().trim()) {
      setMsg({ ok: true, text: "Заявка отправлена — сообщим на почту, когда сборка будет готова." });
      setEmail("");
      return;
    }
    const dedupeKey = `${email().trim().toLowerCase()}|${product()}`;
    const prev = readSent();
    if (prev[dedupeKey] && Date.now() - prev[dedupeKey] < 30 * 24 * 3600 * 1000) {
      setMsg({ ok: true, text: "Вы уже в списке ожидания для этого продукта — повторно записывать не нужно." });
      setEmail("");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.notify({ email: email(), product: product(), os: os() || undefined });
      setMsg({ ok: true, text: res.message });
      try {
        prev[dedupeKey] = Date.now();
        localStorage.setItem(SENT_KEY, JSON.stringify(prev));
      } catch { /* ignore storage errors */ }
      setEmail("");
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Ошибка отправки — попробуйте ещё раз", github: !!(err as { offlineNotify?: boolean })?.offlineNotify });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form class="notify-form" onSubmit={submit} data-testid="notify-form">
      <input
        type="text"
        name="website"
        value={honeypot()}
        onInput={(e) => setHoneypot(e.currentTarget.value)}
        tabindex={-1}
        autocomplete="off"
        aria-hidden="true"
        style={{ position: "absolute", left: "-9999px", width: "1px", height: "1px", opacity: "0", overflow: "hidden", "pointer-events": "none" }}
      />
      <div class="form-row">
        <div class="field">
          <label for={emailId}>Email для уведомления</label>
          <input
            id={emailId}
            type="email"
            class="ym-disable-keys"
            required
            placeholder="you@example.com"
            value={email()}
            onInput={(e) => setEmail(e.currentTarget.value)}
          />
        </div>
        <div class="field">
          <label for={productId}>О каком продукте сообщить</label>
          <select id={productId} value={product()} onChange={(e) => setProduct(e.currentTarget.value)}>
            <option value="all">Обо всех трёх продуктах</option>
            <option value="onyxine">Onyxine (движок инференса)</option>
            <option value="opaline">Opaline (агентная среда)</option>
            <option value="rosa">Rosa (модель и веса)</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label>Платформа (необязательно)</label>
        <div class="os-pills">
          <button type="button" class={`os-pill ${os() === "" ? "active" : ""}`} onClick={() => setOs("")}>Любая</button>
          {["Windows", "Linux", "macOS"].map((name) => (
            <button
              type="button"
              class={`os-pill ${os() === name ? "active" : ""}`}
              onClick={() => setOs(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <Show when={msg()}>
        <div class={`form-msg ${msg()!.ok ? "ok" : "err"}`} role="status">
          {msg()!.text}
          <Show when={msg()!.github}>
            <div style={{ "margin-top": "8px" }}><a href="https://github.com/taras-bel" target="_blank" rel="noopener noreferrer" style={{ "text-decoration": "underline" }}>Перейти на GitHub автора ↗</a></div>
          </Show>
        </div>
      </Show>
      <div style={{ display: "flex", gap: "12px", "align-items": "center", "flex-wrap": "wrap" }}>
        <button type="submit" class="btn btn-primary" disabled={busy()}>
          {busy() ? "Сохраняем…" : "Уведомить, когда будет готово"}
        </button>
        <span class="small muted">Без спама: только факт выхода стабильной сборки или релиза.</span>
      </div>
    </form>
  );
}
