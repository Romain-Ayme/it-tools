# Design: migrate IT Tools to Nuxt 4 (SPA)

**Date:** 2026-10-30  
**Status:** approved — 2026-10-30  
**Supersedes:** `docs/superpowers/specs/2026-10-26-nuxt4-migration-design.md`  
**Scope:** phase 1 only (stack flip). Visual rebrand / design system are out of scope.

## Intent

Run the current IT Tools product on **Nuxt 4** as a **client-only SPA**, with the same tools, the same URLs, and the same look.

Why now: Nuxt becomes the app foundation before later identity and design-system work.

## Goals

- Replace Vite + hand-rolled Vue Router bootstrap with Nuxt 4.
- Keep product behavior: home, about, ~476 tools, `redirectFrom`, filters, i18n, theme, and PWA behavior in the browser.
- Keep **user-visible look** of the current fork (Naive UI, layouts, theme). No intentional redesign.
- Use Nuxt 4 defaults: `app/`, `public/`, minimal `server/`, root `nuxt.config.ts`.  
  Source: https://nuxt.com/docs/4.x/directory-structure
- Run as **client-only SPA**: `ssr: false`.  
  Source: https://nuxt.com/docs/4.x/getting-started/deployment (static hosting / client-side only rendering)
- Prove the stack with **`pnpm build`** (and `pnpm dev`) on **Node 26 LTS** + **pnpm 12**.

## Non-goals

- New visual identity / design system.
- Full SSR or hybrid rendering of tool UIs.
- Rewriting individual tool business logic.
- Switching UI kit away from Naive UI.
- New product features beyond what Nuxt boot needs.
- Upstream tool-sync workflow as a hard constraint (deferred).
- **Docker / nginx / runtime `BASE_URL` parity** in phase 1 (deferred; existing Docker files may stay untouched or lightly broken until a later phase).
- Full CI matrix green (GitHub Pages, multi-arch locale images, Playwright suite) as a phase-1 gate.

## Anti-goals

Partner priority (would make phase 1 a failure even if Nuxt boots):

1. **Any tool broken**, or **any public URL that changes** (including `redirectFrom` targets).

Also avoid:

- A half-migrated tree where Vite and Nuxt both claim to be the app.
- Generating hundreds of static `pages/*.vue` files by hand for each tool.
- Breaking offline filter / `tools-settings.json` / `tools-filter.json` / external tools.

## Constraints

- Repo today: Vue 3 + Vite SPA, Naive UI, UnoCSS, vue-i18n (YAML), Pinia, custom PWA registration; Docker/nginx + runtime `BASE_URL` exist but are **out of phase-1 verification**.
- Tool registry: `import.meta.glob` on `src/tools/*/index.ts` exporting `tool` via `defineTool`; Vue SFCs lazy-loaded per tool; routes built in `src/router.ts` as `/{slug}` (not `/tools/...`).
- Boot currently awaits public JSON (`tools-filter.json`, `external-tools.json`, tools-settings) before exporting the tools list.
- Heavy Vite surface: wasm, node polyfills, SVG as components, markdown SFCs, unplugin-icons, auto-import, COOP/COEP in current nginx/dev setup, path-agnostic build (`base: './'`).
- Tooling target for phase 1: **Node 26 LTS**, **pnpm 12** (`engines` / `devEngines` updated as part of the migration).

## Chosen approach (partner decisions + builder defaults)

### Partner decisions (this session)

1. Success bar: **all tools + same URLs + same look**.
2. Render mode: **SPA / `ssr: false`**.
3. Phase-1 prove path: **`pnpm build` is enough**; Docker/nginx/`BASE_URL` deferred for now.
4. Runtime: **Node 26 LTS** + **pnpm 12**.
5. Shape: partner deferred; builder chooses **in-place** (safest for locales/`public/`/tool tree).
6. Primary failure mode to avoid: **broken tool or changed URL**.

### Builder calls (stated here so they can be challenged)

1. **In-place rewrite of this repo** — Nuxt becomes the only app entry. Remove Vite SPA entry (`index.html` + `src/main.ts` as app bootstrap) once Nuxt boots.
2. **Map current `src/` into Nuxt `app/`** — components, composables, layouts, pages, plugins, utils, assets under `app/`. Keep tool modules under `app/tools/` moved from `src/tools`.
3. **Do not create one Nuxt page file per tool.** Keep a registry-driven router (`app/pages/` for home/about/404 + `router.options.ts` / plugin that registers tool routes from the same registry), matching current `router.ts` behavior and path strings.
4. **Preserve Naive UI + UnoCSS + existing i18n YAML layout** via Nuxt modules / vite config in `nuxt.config.ts`, not a UI rewrite.
5. **Build script** — `pnpm build` maps to the Nuxt production/static SPA build used locally (`nuxt build` / `nuxt generate` as required for `ssr: false`). Output location documented in the plan; Docker not updated in phase 1 unless a one-line path fix is trivial and risk-free.
6. **COOP/COEP, WASM, node polyfills, PWA** — re-wire in `nuxt.config.ts` `vite` (and headers for `nuxt dev` as needed). PWA: keep current browser behavior; manual SW registration OK if safer than module defaults.
7. **Locales** stay at repo `locales/` (outside `app/`) plus per-tool locale folders; wire i18n to mirror current lazy merge.
8. **Preserve public `VITE_*` env names where feasible**; rename only with an explicit note in the plan.
9. **Verification bar for “done” (anti-goal driven):**
   - Every registered tool path from the pre-migration registry still resolves (automated route inventory diff: old list vs new list, including `redirectFrom`).
   - Smoke: home, about, 404, and a sample of tools that stress WASM / editor / crypto / file upload (`pnpm dev` or preview after build).
   - `pnpm build` succeeds on Node 26 + pnpm 12.
   - No intentional visual redesign; shell/theme/layout match current fork.
   - Docker / full CI / GH Pages: **not** phase-1 gates.

## Target tree (Nuxt 4)

```text
app/
  assets/
  components/
  composables/
  layouts/          # base shell + tool chrome (match current double-layout behavior)
  middleware/
  pages/            # index, about, catch-all 404; not one file per tool
  plugins/          # naive, i18n bridge, plausible, katex, shadow-dom, tools boot
  utils/
  tools/            # migrated from src/tools (registry + SFCs)
  app.vue
  router.options.ts # tool routes + redirects from registry
public/             # tools-settings.json, tools-filter.json, external-tools.json, static assets
locales/            # keep at root (or document move)
shared/             # only if isomorphic helpers appear
server/             # empty or headers-only; no tool APIs required for SPA
nuxt.config.ts
package.json
```

Reference: https://nuxt.com/docs/4.x/directory-structure

## Behavioral mapping

| Current | Nuxt target |
|---------|-------------|
| `src/main.ts` bootstrap | `app/plugins/*` + `app/app.vue` |
| `src/router.ts` | `app/pages/*` + registry routes in `router.options.ts` / plugin |
| `App.vue` BaseLayout + dynamic `meta.layout` | Nuxt layouts: parent shell + tool layout so sider does not remount |
| `src/tools/index.ts` glob + await JSON | Client plugin / async setup that builds registry before first tool navigation |
| Vite plugins (wasm, polyfills, PWA, uno, i18n, icons, md, svg) | `nuxt.config.ts` modules + `vite: { plugins, optimizeDeps, ... }` |
| `pnpm build` → Vite `dist/` | `pnpm build` → Nuxt output (document exact dir in implementation plan) |
| Docker / `BASE_URL` / nginx | **Deferred** — follow-up phase |

## Risks (known)

1. **Docker/subpath left stale** until a later phase; do not treat image success as phase-1 proof.
2. **PWA** module defaults may regress vs manual SW; verify in browser smoke if PWA is still claimed.
3. **Double layout** must be reproduced carefully or menu remounts and loses state.
4. **Top-level await tool registry** must become an explicit Nuxt client boot step.
5. **Plugin surface area** (polyfills, WASM, COEP) is easy to miss until a specific tool fails — hence route inventory + stressed smoke set.
6. **Node 26** may force dependency bumps; keep bumps minimal and tied to boot/build failures only.

## Left to the builder

- Exact Nuxt module versions and which Vite plugins stay as raw `vite.plugins`.
- Whether tool routes live in `router.options.ts` vs a generated routes module.
- Precise folder rename sequence (`src/` → `app/`) and alias updates.
- Whether to keep `@vueuse/head` briefly or switch fully to Nuxt `useHead` / `unhead` in the same change set.
- Incremental migration tactics (thin Nuxt shell first vs big-bang move) as long as the end state matches this design.
- Exact smoke-tool sample list and automation for the route inventory diff.
- Exact `pnpm build` → Nuxt command mapping and output directory naming.

## Success criteria

- App runs on Nuxt 4 with `ssr: false` and official `app/` layout.
- Existing tools remain reachable at the **same paths** (including `redirectFrom`); inventory diff is empty for path regressions.
- UI/UX of phase 1 matches current fork (no intentional redesign).
- `pnpm dev` and `pnpm build` work on **Node 26** + **pnpm 12**.
- No Vite SPA dual-entry left as the primary app.

## Out of scope follow-ups (later phases)

1. Visual identity / design system.
2. Docker / nginx / runtime `BASE_URL` parity and publish pipelines (GH Pages, locale images).
3. Upstream tool sync / fork maintenance workflow.
4. Optional SSR or prerender for marketing pages only.
5. Full CI (lint/typecheck/e2e) as a hard merge gate after the stack flip is proven.
