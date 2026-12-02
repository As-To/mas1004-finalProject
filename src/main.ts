import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Application root was not found.');
}

app.innerHTML = `
  <main class="app-shell">
    <section class="welcome-card" aria-labelledby="app-title">
      <p class="eyebrow">Data &amp; AI — Final Project</p>
      <h1 id="app-title">Hands-Free Digital Cookbook</h1>
      <p class="intro">A local PDF reader designed for hands-busy cooking.</p>
      <p class="status" role="status">Project setup is ready.</p>
    </section>
  </main>
`;
