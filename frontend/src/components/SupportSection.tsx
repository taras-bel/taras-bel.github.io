import { createEffect, createResource, createSignal, For, Show } from "solid-js";
import QRCode from "qrcode";
import { api } from "../api";
import type { SupportOut, WalletOut } from "../types";

export function SupportSection() {
  const [data] = createResource(() => api.support());
  const [tab, setTab] = createSignal<"crypto" | "fiat">("crypto");
  const [selectedKey, setSelectedKey] = createSignal<string>("");
  const [qrUrl, setQrUrl] = createSignal<string>("");
  const [copied, setCopied] = createSignal(false);

  const support = (): SupportOut | undefined => data();
  const wallets = (): WalletOut[] => (support()?.wallets ?? []).filter((w) => w.configured && !!w.address);
  const activeWallet = (): WalletOut | undefined => {
    const list = wallets();
    return list.find((w) => w.key === selectedKey()) ?? list[0];
  };
  const links = () => support()?.links;
  const anyLinks = () => {
    const l = links();
    return !!(l && (l.boosty_url || l.donationalerts_url || l.card_checkout_url || l.sbp_link || l.sbp_qr_url));
  };

  createEffect(() => {
    const w = activeWallet();
    setCopied(false);
    if (!w || tab() !== "crypto") {
      setQrUrl("");
      return;
    }
    let cancelled = false;
    const payload = w.qr_payload || w.address || "";
    QRCode.toDataURL(payload, {
      width: 360,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0b0f18", light: "#ffffff" },
    })
      .then((url) => { if (!cancelled) setQrUrl(url); })
      .catch(() => { if (!cancelled) setQrUrl(""); });
    return () => { cancelled = true; };
  });

  const copyAddr = async (addr: string) => {
    try {
      await navigator.clipboard.writeText(addr);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = addr;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shortCheck = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-6)}`;

  return (
    <section class="section" id="support" style={{ "padding-top": "28px" }} data-testid="support-section">
      <div class="container">
        <div class="support-shell">
          <div class="support-intro">
            <div class="section-kicker">Поддержка разработки</div>
            <h2 style={{ "font-size": "clamp(1.7rem, 3vw, 2.3rem)" }}>На вычисления, GPU и инфраструктуру</h2>
            <p class="support-lead">
              Все основные проекты развиваются открыто, и ключевые возможности остаются бесплатными. Если они полезны вам в работе, поддержка направляется напрямую на самую ресурсоёмкую часть — железо и вычисления.
            </p>

            <div class="support-costs">
              <div class="support-cost-item">
                <div class="support-cost-ic mono" style={{ color: "#ffb340" }}>01</div>
                <div>
                  <strong>Токены и работа ИИ-агентов</strong>
                  <p>Лимиты подписок и токены параллельных агентов, ревью и тестовых прогонов.</p>
                </div>
              </div>
              <div class="support-cost-item">
                <div class="support-cost-ic mono" style={{ color: "#ff6b9d" }}>02</div>
                <div>
                  <strong>Аренда GPU (RunPod и облака)</strong>
                  <p>Часы под обучение Rosa и проверку матриц ядер Onyxine на реальных картах.</p>
                </div>
              </div>
              <div class="support-cost-item">
                <div class="support-cost-ic mono" style={{ color: "#5ef2d6" }}>03</div>
                <div>
                  <strong>Домен и инфраструктура</strong>
                  <p>Адрес проекта, хостинг и инструменты для сборки и публикации релизов.</p>
                </div>
              </div>
            </div>

            <p class="support-pledge">
              Поддержка ни на что в коде не влияет: никаких платных функций, скрытых приоритетов или обязательств. Направления работы всегда открыты в планах проектов.
            </p>
          </div>

          <div class="support-box">
            <div class="seg-tabs mb-24" role="tablist" aria-label="Способ поддержки">
              <button type="button" role="tab" aria-selected={tab() === "crypto"} class={`seg-tab ${tab() === "crypto" ? "active" : ""}`} onClick={() => setTab("crypto")}>
                Криптовалюта
              </button>
              <button type="button" role="tab" aria-selected={tab() === "fiat"} class={`seg-tab ${tab() === "fiat" ? "active" : ""}`} onClick={() => setTab("fiat")}>
                Карта, СБП и сервисы
              </button>
            </div>

            <Show when={tab() === "crypto"}>
              <Show
                when={wallets().length > 0}
                fallback={
                  <div class="support-placeholder">
                    <div class="support-placeholder-mark mono">₿ · Ξ · ₮ · ◎</div>
                    <strong>Реквизиты кошельков готовятся к публикации</strong>
                    <p>Публичные адреса появятся здесь после проверки и добавления в конфигурацию сайта. Сейчас здесь нет временных или чужих адресов.</p>
                  </div>
                }
              >
                <div class="wallet-chips">
                  <For each={wallets()}>
                    {(w) => (
                      <button
                        type="button"
                        class={`wallet-chip ${activeWallet()?.key === w.key ? "active" : ""}`}
                        onClick={() => setSelectedKey(w.key)}
                        data-testid={`wallet-tab-${w.key}`}
                      >
                        <span class="wallet-dot" style={{ background: w.color }} />
                        <span>{w.symbol}</span>
                        <span class="wallet-net">{w.key === "usdt_trc20" ? "TRC-20" : w.key === "usdt_erc20" ? "ERC-20" : ""}</span>
                      </button>
                    )}
                  </For>
                </div>

                <Show when={activeWallet()}>
                  {(w) => (
                    <div class="wallet-card">
                      <div class="wallet-head">
                        <div>
                          <strong>{w().name}</strong>
                          <div class="small mono" style={{ color: w().color }}>{w().network}</div>
                        </div>
                        <span class="chip mono">{w().symbol}</span>
                      </div>

                      <div class="wallet-main">
                        <Show when={qrUrl()}>
                          <div class="wallet-qr">
                            <img src={qrUrl()} alt={`QR-код адреса ${w().name}`} width="148" height="148" />
                          </div>
                        </Show>
                        <div class="wallet-addr-col">
                          <div class="small muted">Адрес для перевода</div>
                          <div class="wallet-address mono" data-testid="wallet-address" title={w().address ?? ""}>{w().address}</div>
                          <button type="button" class="btn btn-sm btn-primary" onClick={() => copyAddr(w().address!)} data-testid="wallet-copy">
                            {copied() ? "Адрес скопирован ✓" : "Скопировать адрес"}
                          </button>
                          <div class="tiny muted mono">Сверьте начало и конец: {shortCheck(w().address!)}</div>
                        </div>
                      </div>

                      <div class="wallet-warning">{w().warning}</div>
                    </div>
                  )}
                </Show>
              </Show>
            </Show>

            <Show when={tab() === "fiat"}>
              <Show
                when={anyLinks()}
                fallback={
                  <div class="support-placeholder">
                    <div class="support-placeholder-mark mono">MIR · SBP · ₽</div>
                    <strong>Карта и СБП подключаются</strong>
                    <p>Здесь будут размещены ссылки на проверенные страницы оплаты — через защищённые формы сервиса, без ввода номеров карт на этом сайте.</p>
                  </div>
                }
              >
                <div class="fiat-links">
                  <Show when={links()?.boosty_url}>
                    {(u) => <a href={u()} target="_blank" rel="noopener noreferrer" class="fiat-link"><div><strong>Boosty</strong><span>Донат и подписка на разработку российской картой</span></div><span class="fiat-arrow">↗</span></a>}
                  </Show>
                  <Show when={links()?.donationalerts_url}>
                    {(u) => <a href={u()} target="_blank" rel="noopener noreferrer" class="fiat-link"><div><strong>DonationAlerts</strong><span>Перевод на карту, СБП или криптовалютой</span></div><span class="fiat-arrow">↗</span></a>}
                  </Show>
                  <Show when={links()?.card_checkout_url}>
                    {(u) => <a href={u()} target="_blank" rel="noopener noreferrer" class="fiat-link"><div><strong>Оплата банковской картой</strong><span>Через защищённую страницу платёжного сервиса</span></div><span class="fiat-arrow">↗</span></a>}
                  </Show>
                  <Show when={links()?.sbp_link}>
                    {(u) => <a href={u()} target="_blank" rel="noopener noreferrer" class="fiat-link"><div><strong>Через СБП</strong><span>Быстрый перевод по системе быстрых платежей</span></div><span class="fiat-arrow">↗</span></a>}
                  </Show>
                </div>
                <Show when={links()?.sbp_qr_url}>
                  {(u) => (
                    <div class="fiat-qr-box">
                      <img src={u()} alt="QR-код для оплаты через СБП" />
                      <span class="small muted">Наведите камеру телефона или банковское приложение</span>
                    </div>
                  )}
                </Show>
                <p class="small muted" style={{ "margin-top": "14px" }}>Сайт не запрашивает и не хранит данные банковских карт — переход ведёт только на внешнюю защищённую страницу.</p>
              </Show>
            </Show>
          </div>
        </div>
      </div>
    </section>
  );
}
