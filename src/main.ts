import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Application root was not found.');
}

app.innerHTML = `
  <main class="app-shell">
    <header class="topbar">
      <div>
        <p class="eyebrow">Hands-free reading</p>
        <h1>Digital Cookbook</h1>
      </div>
      <div class="document-state" role="status">
        <span class="state-dot"></span>
        No document open
      </div>
    </header>

    <div class="workspace">
      <section class="reader-panel" aria-labelledby="reader-heading">
        <div class="reader-heading-row">
          <div>
            <p class="section-label">Reading area</p>
            <h2 id="reader-heading">Your open book</h2>
          </div>
          <span class="page-count">Pages — / —</span>
        </div>

        <div class="book-stage" aria-label="Two-page document preview">
          <article class="page-placeholder">
            <span class="page-number">01</span>
            <div class="placeholder-copy">
              <span class="placeholder-icon">⌁</span>
              <p>Import a PDF to begin reading</p>
            </div>
          </article>
          <div class="book-spine" aria-hidden="true"></div>
          <article class="page-placeholder">
            <span class="page-number">02</span>
            <div class="placeholder-copy">
              <span class="placeholder-icon">⌁</span>
              <p>Your second page will appear here</p>
            </div>
          </article>
        </div>

        <nav class="reader-controls" aria-label="Manual reading controls">
          <button class="icon-button" type="button" disabled aria-label="Previous pages">←</button>
          <label class="page-jump">
            <span>Page</span>
            <input type="number" value="1" min="1" disabled aria-label="Current page" />
            <span>of —</span>
          </label>
          <button class="icon-button" type="button" disabled aria-label="Next pages">→</button>
          <span class="control-divider" aria-hidden="true"></span>
          <button class="secondary-button" type="button" disabled>−</button>
          <span class="zoom-level">100%</span>
          <button class="secondary-button" type="button" disabled>＋</button>
          <button class="reset-button" type="button" disabled>Reset view</button>
        </nav>
      </section>

      <aside class="sidebar" aria-label="Document and camera controls">
        <section class="sidebar-card document-card" aria-labelledby="document-title">
          <div class="card-heading">
            <div>
              <p class="section-label">Document</p>
              <h2 id="document-title">Open a cookbook</h2>
            </div>
            <span class="card-icon" aria-hidden="true">▤</span>
          </div>
          <p class="card-description">Choose a PDF stored on this computer. It will stay in the browser only.</p>
          <button class="primary-button" type="button" disabled>
            <span aria-hidden="true">＋</span>
            Import PDF
          </button>
          <p class="feature-note">PDF importing comes in the next step.</p>
        </section>

        <section class="sidebar-card camera-card" aria-labelledby="camera-title">
          <div class="card-heading">
            <div>
              <p class="section-label">Gesture control</p>
              <h2 id="camera-title">Camera</h2>
            </div>
            <span class="camera-status">Off</span>
          </div>
          <div class="camera-preview" aria-label="Camera preview placeholder">
            <span class="camera-placeholder-icon" aria-hidden="true">◉</span>
            <span>Camera preview</span>
          </div>
          <div class="camera-actions">
            <button class="secondary-button full-width" type="button" disabled>Enable camera</button>
            <p class="feature-note">Camera controls come in a later step.</p>
          </div>
        </section>

        <div class="privacy-note">
          <span aria-hidden="true">✦</span>
          <p>Documents and camera data stay local to this browser.</p>
        </div>
      </aside>
    </div>
  </main>
`;
