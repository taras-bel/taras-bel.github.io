import { Show, onCleanup, onMount } from "solid-js";
import { useApp } from "../context";
import { NotifyForm } from "./NotifyForm";

export function NotifyModal() {
  const app = useApp();

  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && app.notifyOpen()) app.closeNotify();
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => window.removeEventListener("keydown", onKey));
  });

  return (
    <Show when={app.notifyOpen()}>
      <div class="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) app.closeNotify(); }}>
        <div class="modal" role="dialog" aria-modal="true" aria-label="Подписка на релиз">
          <button type="button" class="modal-close" aria-label="Закрыть" onClick={app.closeNotify}>×</button>
          <h3>Получить уведомление о релизе</h3>
          <p class="sub">Прямые загрузки откроем, когда сборки пройдут релизные ворота. Оставьте email — сообщим о выходе выбранного продукта.</p>
          <NotifyForm initialProduct={app.notifyProduct()} />
        </div>
      </div>
    </Show>
  );
}
