# Development log

## 2026-12-02 — Project setup

Observation:
Initial project setup requested; no application implementation existed yet.

Reason:
Set up a reproducible client-side foundation before building the reader features.

Change:
Created a Vite + TypeScript application with Vitest, PDF.js, and MediaPipe Tasks Vision dependencies. Added the initial test environment, a minimal browser application, `.gitignore`, and npm scripts.

Checks:
Dependencies installed with npm and recorded in `package-lock.json`. `npm test` passed with 1 test file and 1 test. `npm run build` passed with Vite 8.4.0. The Vite development server returned HTTP 200 at `http://localhost:5174/` and served the application title.

After the change:
Pending student browser check: open the development-server address and confirm the minimal setup page appears.

Decision:
Pending student browser check.
