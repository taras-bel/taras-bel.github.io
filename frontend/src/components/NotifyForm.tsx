import { createSignal, Show } from "solid-js";
import { api } from "../api";
import { useApp } from "../context";

export function NotifyForm(props: { initialProduct?: string; onDone?: () => void }) {
  const app = useApp();
  const [email, setEmail] = createSignal("");
  const [product, setProduct] = createSignal(props.initialProduct ?? app.notifyProduct() ?? "all");
  const [os, setOs] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [msg, setMsg] = createSignal<{ ok: boolean; text: string; github?: boolean } | null>(null);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.notify({ email: email(), product: product(), os: os() || undefined });
      setMsg({ ok: true, text: res.message });
      setEmail("");
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Ошибка отправки — попробуйте ещё раз", github: !!(err as { offlineNotify?: boolean })?.offlineNotify });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form class="notify-form" onSubmit={submit} data-testid="notify-form">
      <div class="form-row">
        <div class="field">
          <label for="notify-email">Email для уведомления</label>
          <input
            id="notify-email"
            type="email"
            class="ym-disable-keys"
            required
            placeholder="you@example.com"
            value={email()}
            onInput={(e) => setEmail(e.currentTarget.value)}
          />
        </div>
        <div class="field">
          <label for="notify-product">О каком продукте сообщить</label>
          <select id="notify-product" value={product()} onChange={(e) => setProduct(e.currentTarget.value)}>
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
