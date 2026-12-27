import { A } from "@solidjs/router";

export function Footer() {
  return (
    <footer class="footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand" style={{ "margin-bottom": "10px" }}>
              <span class="brand-gems">
                <img src="/brand/onyxine-icon.svg" alt="" />
                <img src="/brand/rosa-icon.svg" alt="" />
                <img src="/brand/opaline-icon.svg" alt="" />
              </span>
              <span>Onyxine · Rosa · Opaline</span>
            </div>
            <p class="small muted" style={{ "max-width": "440px", margin: "0" }}>
              Три слоя локального ИИ, спроектированные в Rust: движок инференса, гибридная языковая модель и нативная агентная среда. Разрабатываются в открытом темпе с публичной проверкой каждого шага.
            </p>
          </div>
          <div style={{ display: "flex", gap: "48px", "flex-wrap": "wrap" }}>
            <div>
              <div class="mono small muted mb-16">ПРОДУКТЫ</div>
              <div class="footer-links" style={{ "flex-direction": "column", gap: "8px" }}>
                <A href="/onyxine">Onyxine — движок инференса</A>
                <A href="/rosa">Rosa — гибридная модель</A>
                <A href="/opaline">Opaline — агентная среда</A>
                <A href="/roadmap">Дорожная карта и задачи</A>
                <A href="/#support">Поддержать вычисления</A>
              </div>
            </div>
            <div>
              <div class="mono small muted mb-16">РАЗРАБОТКА</div>
              <div class="footer-links" style={{ "flex-direction": "column", gap: "8px" }}>
                <a href="https://github.com/taras-bel" target="_blank" rel="noopener noreferrer">GitHub автора ↗</a>
                <a href="https://github.com/taras-bel/onyxine" target="_blank" rel="noopener noreferrer">Onyxine на GitHub ↗</a>
                <a href="https://github.com/taras-bel/rosa" target="_blank" rel="noopener noreferrer">Rosa на GitHub ↗</a>
                <a href="https://github.com/taras-bel/opaline" target="_blank" rel="noopener noreferrer">Opaline на GitHub ↗</a>
              </div>
            </div>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© 2026 taras-bel · Лицензии: Onyxine — GPL-3.0-or-later; Rosa и ядро Opaline — MIT. У внешних интегрируемых движков свои лицензии.</span>
          <span class="mono">Backend: Rust / axum · Frontend: SolidJS</span>
        </div>
      </div>
    </footer>
  );
}
