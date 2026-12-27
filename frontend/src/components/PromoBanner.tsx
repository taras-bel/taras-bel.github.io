import { A } from "@solidjs/router";

export function PromoBanner() {
  return (
    <div class="container promo-banner-wrap" data-testid="promo-banner">
      <div class="promo-banner">
        <div class="promo-banner-rim" />
        <div class="promo-banner-left">
          <div class="promo-banner-stack" aria-hidden="true">
            <img src="/brand/onyxine-icon.svg" alt="" class="p-gem p-gem-1" />
            <img src="/brand/rosa-icon.svg" alt="" class="p-gem p-gem-2" />
            <img src="/brand/opaline-icon.svg" alt="" class="p-gem p-gem-3" />
          </div>
          <div class="promo-banner-copy">
            <div class="mono promo-banner-kicker">MINERAL STACK · ОДИН СТЕК НА RUST</div>
            <div class="promo-banner-title">От весов модели — до проверенного на экране результата</div>
            <div class="promo-banner-links">
              <A href="/onyxine" class="promo-pill promo-pill-onyx">Onyxine · ярусы VRAM/RAM/NVMe</A>
              <A href="/rosa" class="promo-pill promo-pill-rosa">Rosa · агенты кодом</A>
              <A href="/opaline" class="promo-pill promo-pill-opal">Opaline · флот и проверка</A>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
