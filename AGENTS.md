# ShafinBD Jobs — Project Rules & Agent Guide (`AGENTS.md`)

This file defines the architecture, engineering standards, security boundaries, and Antigravity tool workflows for **ShafinBD Jobs** (`jobs.shafinbd.com`). Follow these rules for every task in this repository.

---

## 1. Architecture Awareness

- **Frontend (`src/`, `index.html`)**:
  - React 19, TypeScript (~5.8), Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), Lucide React, `motion`, PWA (`/manifest.json`, `/sw.js`).
  - Deployed as an SPA on Vercel (`vercel.json` catch-all rewrite to `/index.html`).
  - Key domains: Job Board (`JobBoardView`, `JobCard`, `JobDetailsPage`, `JobFilter`), User Profile & Auth (`AuthModal`, `UserProfile`), Question Bank & Model Tests (`src/modules/questionBank/`), Admin Panel (`AdminPanel`, `src/components/admin/`).
- **Backend (`server.ts`, `api/`)**:
  - Node.js + **Express 5.3** (`tsx server.ts` in dev; bundled with `esbuild` to `build/server.cjs` for production).
  - Supports CORS between Vercel frontend (`https://jobs.shafinbd.com`, `https://www.jobs.shafinbd.com`) and self-hosted backend (Cloudflare Tunnel / dedicated server via `ALLOWED_ORIGINS`).
  - Integrations: **Cloudinary** (server-signed uploads), **Firebase Admin** (Auth JWT verification & FCM push notifications), **Google Gemini** (`@google/genai`).
- **Data Layer (`db/`, `api/pg/`, `firestore.rules`)**:
  - **Self-Hosted PostgreSQL** (`pg`, migrations in `db/migrations/`, routes under `/api/pg/*`) authenticated with Firebase Auth JWT only (**zero Firestore calls** in `/api/pg/*`).
  - **Firebase Auth & Firestore** (`firestore.rules`, `firestore.indexes.json`, local emulator on `127.0.0.1:8085` for testing).
- **Browser Extension (`extension/`)**:
  - Cross-browser Chrome & Firefox extension (`manifest.chrome.json`, `manifest.firefox.json`, built via `npm run build:extension`).
- **Importers (`vendor/xlsx-0.20.3.tgz`)**:
  - Pinned local official SheetJS CE 0.20.3 tarball. Loaded **dynamically only** for XLSX parsing or template generation (never imported on CSV flows), limited to 20 MB / 100,000 rows with formula/HTML parsing disabled.

---

## 2. Leveraging Installed Antigravity Tools, MCPs & Skills

Actively use the configured MCP servers and skills to build, verify, and harden ShafinBD Jobs:

1. **Chrome DevTools MCP (`chrome-devtools`) & Plugin Skills**:
   - Use for live DOM/CSS inspection, mobile & desktop layout verification, Bangla font checks, console/network request debugging, and CORS/cookie/auth diagnostics (`cookie-debugging`).
   - Use `debug-optimize-lcp`, `a11y-debugging`, and `memory-leak-debugging` when optimizing initial bundle/LCP performance (e.g., splitting the large initial app chunk), auditing semantic HTML/ARIA/contrast, or hunting UI memory leaks.
2. **Playwright MCP (`playwright`)**:
   - Use for repeatable end-to-end browser verification of critical flows: Job Board filtering & details, Auth flows, Question Bank practice/archive, Model Tests (start → answer → submit → review), and Admin CSV/XLSX import UI.
3. **REA MCP (`rea`) & `reverse-engineer-anything` Skill**:
   - Use **only** when inspecting built/minified production bundles, packaged browser extensions, or runtime evidence not clear from source. Skip REA for ordinary source-repository work.
4. **Platform Skills (`firebase`, `vercel-plugin`, `cloudflare`)**:
   - **Firestore Rules**: Whenever editing `firestore.rules`, always delegate authoring to the `firestore-rules-author` subagent and verify with `npm run test:firestore-rules`.
   - Use `react-best-practices`, `vercel-*`, and `cloudflare` skills when optimizing React rendering, Vercel deployments/caching, or Cloudflare Tunnel/routing.

---

## 3. Do Not Reinvent the Wheel (`docs/awesome-reference/`)

- Before building complex infrastructure, UI grids, PDF/export pipelines, PostgreSQL tuning/indexing helpers, PWA/Workbox caching strategies, job queues, or security utilities from scratch, consult **`docs/awesome-reference/readme.md`** (local copy of `sindresorhus/awesome`) to identify battle-tested open-source solutions and standards.
- Keep `package.json` lean and verify license/security compatibility before adding new dependencies (refer to `docs/DEPENDENCY_SECURITY.md`).

---

## 4. Core Coding & Security Principles

### Defensive Programming
- Always use null-safe optional chaining (`?.`), explicit array/type guards, and clean string fallbacks (e.g., `(item?.title || '').trim()`).
- Validate and sanitize every API request payload, query parameter, and uploaded file on the server—never rely solely on frontend validation.
- Never hardcode or log secrets, service-account keys, or Cloudinary/DB credentials; follow `docs/CREDENTIAL_ROTATION.md`.

### Strict Domain & Security Separation
- **Answer-Key Protection**: Student-facing question/archive/model-test endpoints (`api/question-bank/questions.ts`, `api/question-bank/archive.ts`, `api/model-tests.ts`) must **never** expose `correctAnswer` or `explanation` in initial projections.
- **Server-Authoritative Evaluation**: Practice checks (`api/question-bank/practice-check.ts`), quiz submissions (`api/quiz-submit.ts`), and model-test grading/review gating must remain server-authoritative.
- **Admin Authorization**: All admin endpoints (e.g., `api/question-bank/import.ts`, admin CRUD) must verify Firebase ID tokens and server-side admin claims/allowlists—never trust client-side passcodes.
- **Storage Boundary**: Keep PostgreSQL (`/api/pg/*`) strictly isolated from Firestore logic so self-hosted Postgres routes remain zero-Firestore.
- **Express 5 Compatibility**: Use Express 5 named wildcard syntax for SPA fallbacks and keep all `/api/*` routes registered before the SPA fallback.

### Bangla Typography & Localization (`lang="bn"`)
- Preserve clean Bangla typography using the configured fonts (`/shafinbd.ttf`, `src/kalpurush.ttf`, `Inter`, `Plus Jakarta Sans`).
- Handle Bangla numerals (`০-৯`), Unicode normalization, and Bangla/English taxonomy mappings (`src/translations.ts`, `src/modules/questionBank/utils/banglaTaxonomyMap.ts`) consistently across cards, filters, exams, and printable views.

### Performance & Bundle Discipline
- Keep heavy views and libraries (Admin Panel, Question Bank, SheetJS `xlsx`) lazily loaded / dynamically imported so initial page load stays fast on Bangladeshi mobile networks.

---

## 5. Verification Checklist

Before wrapping up meaningful code changes:
1. **Type check**: `npm run lint` (`tsc --noEmit`)
2. **Unit & API tests**: `npm test`
3. **Firestore rules** *(when touching rules/security)*: `npm run test:firestore-rules`
4. **Build check** *(when touching build/server/extension code)*: `npm run build` (or `npm run build:extension`)
5. **UI / Browser check** *(when changing frontend/UX/API flows)*: Verify visually and functionally using `chrome-devtools` or `playwright` MCP.

---

## 6. Workspace Customization Hygiene

- Place any future project-specific skills or rules cleanly under `.agents/skills/` or `.agents/rules/`.
- Do **not** create legacy `.agents/workflows/` files.
