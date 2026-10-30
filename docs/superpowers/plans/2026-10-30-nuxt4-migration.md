# Nuxt 4 SPA Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Flip IT Tools from Vite + Vue Router SPA to Nuxt 4 client-only SPA (`ssr: false`) with the same tools, same URLs, and same look, proven by `pnpm build` on Node 26 + pnpm 12.

**Architecture:** In-place Nuxt 4 app under `app/`. Keep the `defineTool` registry and register tool routes from it (no one-file-per-tool pages). Port Vite plugins into `nuxt.config.ts`. Docker/nginx/`BASE_URL` left untouched for a later phase.

**Tech Stack:** Nuxt 4, Vue 3, Naive UI, UnoCSS, vue-i18n (YAML), Pinia, existing tool modules under `app/tools/`.

**Spec:** `docs/superpowers/specs/2026-10-30-nuxt4-migration-design.md`

## Global Constraints

- Nuxt 4 with official `app/` directory; `ssr: false` (SPA).
- Node **26** LTS + pnpm **12** (`engines` / `devEngines`).
- Same public paths: `/{slug}` plus every `redirectFrom` entry; home `/`, about `/about`, 404 catch-all.
- Same look: Naive UI + current layouts/theme; no redesign.
- Phase-1 proof: `pnpm build` (+ `pnpm dev` smoke). Docker / full CI / GH Pages are **not** gates.
- Do not leave a dual Vite+Nuxt primary entry when done.
- Do not invent one `pages/*.vue` per tool.

## Review Focus

- Route inventory misses a `redirectFrom` alias → expect old URL still lands on the tool.
- Tool registry boots before first navigation but after public JSON → expect filter/offline settings still hide tools.
- Base layout must wrap tool layout without remounting the sider → expect menu state survives tool→tool navigation.
- WASM / node-polyfill tools fail silently if Vite plugins are dropped → expect stressed smoke tools to open without console fatal.
- `pnpm build` output path changes vs old `dist/` → expect scripts that assume `dist/` updated or documented; Docker may stay stale until later.

---

## File map (locked decomposition)

| Path | Responsibility |
|------|----------------|
| `scripts/route-inventory.mjs` | Extract `{ path, redirectFrom[] }` from tool `index.ts` files + static routes; write/compare JSON snapshots |
| `docs/superpowers/baselines/pre-nuxt-routes.json` | Frozen pre-migration inventory (committed once in Task 1) |
| `nuxt.config.ts` | Nuxt SPA config + ported Vite plugins / aliases / CSS |
| `package.json` | Nuxt deps, `dev`/`build`/`preview` scripts, Node 26 / pnpm 12 engines |
| `app/app.vue` | Root shell (Naive providers + BaseLayout wrap; replaces `src/App.vue` role) |
| `app/layouts/*.vue` | `default` / tool chrome mapped from `base.layout` + `tool.layout` |
| `app/pages/index.vue`, `about.vue`, `[...slug].vue` or catch-all | Home, about, 404; tools **not** file-based |
| `app/router.options.ts` (and/or `app/plugins/tools-routes.client.ts`) | Inject registry routes + redirects |
| `app/tools/**` | Moved from `src/tools/**` (registry unchanged in spirit) |
| `app/plugins/*` | naive, i18n, plausible, katex, shadow-dom, pinia, PWA SW, polyfills |
| `app/stores`, `app/ui`, `app/components`, `app/composable`, `app/utils`, `app/assets`, `app/modules` | Moved from `src/` counterparts |
| `public/*` | Unchanged JSON + static assets |
| `locales/**` | Stay at repo root; wired from Nuxt i18n plugin/module |
| Remove as primary entry when cut over | `index.html`, `src/main.ts`, `src/router.ts`, root `vite.config.ts` app role |

---

### Task 1: Freeze pre-migration route inventory

**Files:**
- Create: `scripts/route-inventory.mjs`
- Create: `docs/superpowers/baselines/pre-nuxt-routes.json`
- Create: `scripts/route-inventory.test.mjs` (or Vitest sibling if easier under current Vitest setup)
- Modify: `package.json` (add `"script:routes": "node scripts/route-inventory.mjs"`)

**Interfaces:**
- Consumes: `src/tools/*/index.ts` (`path`, `redirectFrom`), plus fixed routes `/`, `/about`
- Produces: JSON `{ routes: string[] }` sorted unique paths including every redirect source and destination; CLI exit `0` when writing, and compare mode exit `1` on diff

- [ ] **Step 1: Write the failing compare test**

Assert that running the inventory in compare mode against a fixture missing `/zalgo` exits non-zero / reports the missing path. Exact test name: `route inventory compare detects missing path`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run scripts/route-inventory` (or `node --test` if that is what Step 1 uses)  
Expected: FAIL because script/API missing

- [ ] **Step 3: Implement `scripts/route-inventory.mjs`**

- Scan `src/tools/*/index.ts` with a regex/AST-light parse for `path: '...'` and `redirectFrom: [...]`
- Always include `/` and `/about`
- Commands: `node scripts/route-inventory.mjs write <out.json>` and `... compare <baseline.json>`
- Sorted unique string list

- [ ] **Step 4: Run test to verify it passes**

Expected: PASS

- [ ] **Step 5: Write baseline from current tree**

Run: `node scripts/route-inventory.mjs write docs/superpowers/baselines/pre-nuxt-routes.json`  
Expected: file exists; length roughly tool count + redirects + 2 static (~500+ entries)

- [ ] **Step 6: Commit**

```bash
git add scripts/route-inventory.mjs scripts/route-inventory.test.mjs docs/superpowers/baselines/pre-nuxt-routes.json package.json
git commit -m "chore: freeze pre-Nuxt route inventory baseline"
```

---

### Task 2: Scaffold Nuxt 4 SPA next to the Vite app

**Files:**
- Create: `nuxt.config.ts`
- Create: `app/app.vue` (minimal placeholder)
- Create: `app/pages/index.vue` (placeholder “nuxt boot”)
- Modify: `package.json` — add `nuxt` ^4, scripts `dev`/`build`/`preview` pointed at Nuxt; set `engines.node` to `26.x`; keep `devEngines.packageManager` on pnpm 12.x
- Modify: `.nvmrc` / `.node-version` if present → `26`
- Keep: existing Vite entry working until Task 8 (temporary: Nuxt scripts may be `dev:nuxt` / `build:nuxt` in this task only if a single cutover is safer — prefer renaming in Task 8; in this task add `nuxt` binary and `nuxt.config.ts` that does not yet delete Vite)

**Interfaces:**
- Consumes: none from Task 1 beyond baseline existence
- Produces: `defineNuxtConfig({ ssr: false, future: { compatibilityVersion: 4 } })` (or Nuxt 4 defaults); `pnpm exec nuxt prepare` succeeds

- [ ] **Step 1: Add Nuxt 4 dependency and minimal config**

`nuxt.config.ts` must set `ssr: false`. Do not port Vite plugins yet.

- [ ] **Step 2: Verify Nuxt boots**

Run: `pnpm exec nuxt prepare` then `pnpm exec nuxt build`  
Expected: build completes; `.output/public` (or documented output) contains `index.html`

- [ ] **Step 3: Pin Node/pnpm engines to Node 26 + pnpm 12**

Update `package.json` `engines` / `devEngines` exactly to Node `26.x` and pnpm `12.x` line already used by the repo (keep patch freedom within 12).

- [ ] **Step 4: Commit**

```bash
git add nuxt.config.ts app/app.vue app/pages/index.vue package.json pnpm-lock.yaml .nvmrc .node-version
git commit -m "chore: scaffold Nuxt 4 SPA alongside Vite"
```

---

### Task 3: Port Vite build surface into `nuxt.config.ts`

**Files:**
- Modify: `nuxt.config.ts` — `vite.plugins` / `vite.optimizeDeps` / aliases from current `vite.config.ts` (wasm, nodePolyfills, UnoCSS, Icons, Markdown, SVG, VueI18n include paths, empty shims for `fs`/`isolated-vm`/`onnxruntime-node`, `@` → `app` once moved or dual-alias during transition)
- Modify: `unocss.config.ts` only if path roots must change
- Reference (read-only): `vite.config.ts`

**Interfaces:**
- Consumes: Task 2 Nuxt scaffold
- Produces: Nuxt Vite pipeline that can later compile tool SFCs needing WASM/polyfills/Uno/icons/md

- [ ] **Step 1: Port plugins and aliases**

Map each plugin from `vite.config.ts` into `nuxt.config.ts` `vite` or Nuxt modules. Prefer Nuxt modules when drop-in (`@unocss/nuxt`, etc.); else raw `vite.plugins`. Keep `ssr: false`.

- [ ] **Step 2: Verify prepare/build still work**

Run: `pnpm exec nuxt prepare && pnpm exec nuxt build`  
Expected: success (placeholder app still fine)

- [ ] **Step 3: Commit**

```bash
git add nuxt.config.ts unocss.config.ts package.json pnpm-lock.yaml
git commit -m "chore: port Vite plugins into Nuxt config"
```

---

### Task 4: Move `src/` application code into `app/`

**Files:**
- Move: `src/tools` → `app/tools`
- Move: `src/components`, `src/composable`, `src/layouts`, `src/pages` (Vue pages), `src/plugins`, `src/stores`, `src/ui`, `src/utils`, `src/assets`, `src/modules`, `src/themes.ts`, `src/config.ts`, `src/tools-settings.ts`, etc. into `app/` counterparts
- Keep temporarily: `src/main.ts`, `src/router.ts`, `src/App.vue` **or** update them to re-export from `app/` until Task 8 — prefer single tree under `app/` and stop Vite entry in Task 8
- Update: imports/`tsconfig` paths so `@/` → `app/`
- Update: `scripts/route-inventory.mjs` scan root from `app/tools/*/index.ts`

**Interfaces:**
- Consumes: Task 3 build surface
- Produces: All product code under `app/`; inventory script path updated

- [ ] **Step 1: Move tree and fix `@/` alias**

One coherent move; fix broken imports until `vue-tsc`/Nuxt can resolve `@/`.

- [ ] **Step 2: Re-run route inventory write against `app/tools` and compare to baseline**

Run: `node scripts/route-inventory.mjs compare docs/superpowers/baselines/pre-nuxt-routes.json`  
Expected: exit 0 (paths unchanged by the move)

- [ ] **Step 3: Commit**

```bash
git add -A app/ src/ scripts/route-inventory.mjs tsconfig*.json nuxt.config.ts
git commit -m "refactor: move application source into Nuxt app/"
```

---

### Task 5: Nuxt app shell (providers, layouts, plugins)

**Files:**
- Modify: `app/app.vue` — port Naive providers + BaseLayout wrap from old `App.vue` (sider must not remount on tool↔tool nav)
- Create/Modify: `app/layouts/default.vue`, `app/layouts/tool.vue` (map from `passthrough` / `tool.layout`; BaseLayout stays outside the layout switch as today)
- Create: `app/plugins/naive.client.ts`, `i18n.client.ts` (or module), `plausible.client.ts`, `katex.client.ts`, `shadow-dom.client.ts`, `pinia` (Nuxt pinia module OK), polyfill plugin
- Wire: `locales/**` + `app/tools/*/locales/**` like current i18n plugin
- Remove reliance on `@vueuse/head` where Nuxt `useHead` replaces it in shell pages (tools can migrate lazily)

**Interfaces:**
- Consumes: moved `app/layouts/base.layout.vue`, stores, themes
- Produces: Bootstrapped client app shell equivalent to old `main.ts` + `App.vue` without router yet complete

- [ ] **Step 1: Port shell and client plugins**

Match provider order from `src/main.ts` / `App.vue` as closely as practical.

- [ ] **Step 2: Dev smoke shell**

Run: `pnpm exec nuxt dev` — open `/`  
Expected: shell renders without fatal error (home may still be placeholder until Task 6)

- [ ] **Step 3: Commit**

```bash
git add app/ nuxt.config.ts package.json pnpm-lock.yaml
git commit -m "feat: port Nuxt app shell, layouts, and client plugins"
```

---

### Task 6: Registry-driven routes (home, about, tools, redirects, 404)

**Files:**
- Modify: `app/pages/index.vue` ← old `Home.page.vue`
- Create: `app/pages/about.vue` ← old `About.vue`
- Create: `app/pages/[...path].vue` or Nuxt error/404 page ← old `404.page.vue` for unknown paths **after** tools registered
- Create: `app/router.options.ts` and/or `app/plugins/tools-routes.client.ts` — register each tool’s `path`, `name`, `component`, `meta` (incl. layout) and `redirectFrom` redirects, mirroring old `src/router.ts`
- Modify: `app/tools/index.ts` boot so JSON filter awaits happen in a client plugin before routes that need the filtered list (menu + router)

**Interfaces:**
- Consumes: `defineTool` / `tools` export; baseline inventory
- Produces: Same URL space as baseline; `router` meta `isTool` + tool layout

- [ ] **Step 1: Write failing inventory compare after wiring (will fail until routes exist)**

Keep using `scripts/route-inventory.mjs` on `app/tools` sources (source-of-truth paths). Add a small runtime assertion test if feasible: export `listRegisteredToolPaths()` from the routes module for unit test equality with baseline destinations. Exact test: `registered tool paths match baseline destinations`.

- [ ] **Step 2: Implement registry route injection**

Do **not** create one page file per tool. Preserve lazy `component: () => import(...)`.

- [ ] **Step 3: Run inventory + path unit test**

Run: `node scripts/route-inventory.mjs compare docs/superpowers/baselines/pre-nuxt-routes.json` and the unit test  
Expected: PASS / exit 0

- [ ] **Step 4: Commit**

```bash
git add app/pages app/router.options.ts app/plugins app/tools
git commit -m "feat: register tool routes from defineTool registry under Nuxt"
```

---

### Task 7: PWA service worker + client-only hard deps

**Files:**
- Modify: `nuxt.config.ts` — PWA via `@vite-pwa/nuxt` **or** keep generating `sw.js` equivalent and register manually like current `main.ts` (`${appBaseUrl}sw.js`)
- Create: `app/plugins/pwa.client.ts` — port manual registration + `controllerchange` reload logic
- Ensure: Monaco workers, ffmpeg/wasm entry points still resolve (fix only if Task 3 gaps appear)

**Interfaces:**
- Consumes: `appBaseUrl` util
- Produces: SW registration in production client build without breaking subpath-ready absolute URL pattern

- [ ] **Step 1: Port SW registration plugin**

Prefer manual registration (current behavior) over fighting module defaults.

- [ ] **Step 2: Production build includes worker asset**

Run: `pnpm build` (Nuxt) and check output for `sw.js` (or documented PWA asset name)  
Expected: asset present when PWA enabled

- [ ] **Step 3: Commit**

```bash
git add app/plugins/pwa.client.ts nuxt.config.ts
git commit -m "feat: port PWA service worker registration to Nuxt"
```

---

### Task 8: Cut over scripts — Nuxt is the only app

**Files:**
- Modify: `package.json` — `"dev": "nuxt dev"`, `"build": "nuxt build"` or `nuxt generate` as required for `ssr: false` static SPA, `"preview": "nuxt preview"`
- Remove or quarantine: root Vite app entry (`index.html` app bootstrap, `src/main.ts`, `src/router.ts`, obsolete `vite.config.ts` app config). Keep Vitest config working (may use `vitest.config.ts` extracted from old Vite test block).
- Update: README scripts section only if it claims `vite` as the app runner (minimal edit)

**Interfaces:**
- Consumes: Tasks 2–7
- Produces: Single primary app = Nuxt

- [ ] **Step 1: Point package scripts at Nuxt; remove Vite SPA entry**

- [ ] **Step 2: Verify build**

Run: `pnpm build`  
Expected: success on Node 26 + pnpm 12

- [ ] **Step 3: Compare routes again**

Run: `node scripts/route-inventory.mjs compare docs/superpowers/baselines/pre-nuxt-routes.json`  
Expected: exit 0

- [ ] **Step 4: Commit**

```bash
git add package.json index.html src/ vite.config.ts vitest.config.ts app/ README.md
git commit -m "feat: cut over app scripts from Vite to Nuxt 4"
```

---

### Task 9: Smoke verification (anti-goal gate)

**Files:**
- Create: `docs/superpowers/plans/nuxt4-smoke-checklist.md` (short checklist results filled during this task) — or record results in `.ai/todo.md` Review section; prefer checklist file only if needed for handoff
- No product code unless a smoke failure forces a fix (fix in a follow-up commit on same branch)

**Interfaces:**
- Consumes: running `pnpm dev` / `pnpm preview` after `pnpm build`
- Produces: Written pass/fail for the list below

- [ ] **Step 1: Run automated gates**

- `node scripts/route-inventory.mjs compare docs/superpowers/baselines/pre-nuxt-routes.json` → exit 0  
- `pnpm build` → success

- [ ] **Step 2: Manual smoke (`pnpm dev` or preview)**

Open and confirm no fatal overlay:

| Check | Expect |
|-------|--------|
| `/` | Home lists tools |
| `/about` | About renders |
| `/zalgo` | Tool shell + tool UI |
| One WASM-heavy tool (e.g. ffmpeg- or tesseract-based if present) | Opens |
| One editor tool (Monaco) | Opens |
| One crypto/hash tool | Opens |
| Unknown path | 404 page |
| One `redirectFrom` old path | Lands on canonical tool |

- [ ] **Step 3: Commit checklist notes only if a file was added; otherwise no empty commit**

If fixes were required, commit them with messages that name the broken path.

---

## Self-review (author)

1. **Spec coverage:** SPA `ssr: false`, in-place `app/`, registry routes, same URLs/look, Node 26 + pnpm 12, `pnpm build` proof, Docker deferred, no per-tool pages — all tasked.
2. **Steps:** Signatures/commands pinned; plugin bodies left to implementer.
3. **Types:** Inventory JSON shape stable; tools still use `defineTool` / `Tool.path`.
4. **Review Focus:** Each line mapped to Task 1/6/5/3/8.
5. **Proportion:** Plan lists decisions and gates, not a full Nuxt config transcript.
