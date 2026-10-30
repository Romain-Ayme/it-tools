# Design: migrate IT Tools to Nuxt 4 (SPA)

**Date:** 2026-10-26  
**Status:** superseded by `docs/superpowers/specs/2026-10-30-nuxt4-migration-design.md`  
**Scope:** phase 1 only (stack flip). Visual rebrand and upstream tool sync are out of scope.

## Intent

Ship the current IT Tools product (fork of sharevb/it-tools) on **Nuxt 4** with the official **`app/` directory structure**, without changing user-visible design or tool set in this phase.

Why: partner wants Nuxt as the app foundation before later identity and branding work.

## Goals

- Replace Vite + hand-rolled Vue Router entry with Nuxt 4.
- Keep product behavior: home, about, ~475 tools, redirects, filters, i18n, theme, PWA, Docker/subpath deploy.
- Use Nuxt 4 defaults: `app/`, `public/`, `server/` (minimal), `shared/` if needed, root `nuxt.config.ts`.
  Source: https://nuxt.com/docs/4.x/directory-structure
- Run as **client-only SPA**: `ssr: false` (partner-approved). Tools rely on browser APIs, WASM, WebCrypto, COOP/COEP.

## Non-goals

- New visual identity / design system change.
- Keeping git-merge sync of new upstream tools as a hard constraint (deferred).
- Full SSR / hybrid rendering of tool UIs.
- Rewriting individual tool business logic.
- Switching UI kit away from Naive UI in this phase.
- New features beyond what is required to boot on Nuxt.

## Anti-goals

- A half-migrated tree where Vite and Nuxt both claim to be the app.
- Dropping subfolder `BASE_URL` Docker support without an explicit replacement.
- Generating hundreds of static `pages/*.vue` files by hand for each tool.
- Breaking offline filter / `tools-settings.json` / `tools-filter.json` / external tools.

## Constraints

- Repo today: Vue 3 + Vite SPA, Naive UI, UnoCSS, vue-i18n (YAML), Pinia, custom PWA registration, nginx-unprivileged Docker image with runtime `BASE_URL` via `<base href>` rewrite.
- Tool registry: `import.meta.glob` on `src/tools/*/index.ts` exporting `tool` via `defineTool`; Vue SFCs lazy-loaded per tool; routes built in `src/router.ts`.
- Boot currently awaits public JSON (`tools-filter.json`, `external-tools.json`, tools-settings) before exporting the tools list.
- Heavy Vite surface: wasm, node polyfills, SVG as components, markdown SFCs, unplugin-icons, auto-import, COOP/COEP headers in dev, path-agnostic build (`base: './'`).
- Package manager: pnpm. Node 24 in Docker.

## Chosen approach (partner decisions + builder defaults)

### Partner decisions

1. Migrate everything to Nuxt 4 directory structure.
2. `ssr: false` for phase 1.
3. Design rebrand later.
4. Tool sync with upstream deferred.

### Builder calls (stated here so they can be challenged)

1. **In-place rewrite of this repo** — Nuxt becomes the only app entry. Remove Vite SPA entry (`index.html` + `src/main.ts` as app bootstrap) once Nuxt boots.
2. **Map current `src/` into Nuxt `app/`** — components, composables, layouts, pages, plugins, utils, assets under `app/`. Keep tool modules under `app/tools/` (or `app/tools` moved from `src/tools`) so paths stay discoverable.
3. **Do not create one Nuxt page file per tool.** Keep a registry-driven router (Nuxt `pages/` for home/about/404 + `router.options.ts` / plugin that registers tool routes from the same registry), matching current `router.ts` behavior.
4. **Preserve Naive UI + UnoCSS + existing i18n YAML layout** via Nuxt modules / vite config in `nuxt.config.ts`, not a UI rewrite.
5. **Static SPA deploy first** — `ssr: false` + generate/build for static hosting; adapt Docker/nginx to serve Nuxt `.output/public` (or equivalent) with SPA fallback. Keep runtime `BASE_URL` / subpath behavior if feasible; if Nuxt forces bake-time `app.baseURL`, document the change and prefer `NUXT_APP_BASE_URL` rebuild-per-subpath only if path-agnostic rewrite cannot be preserved.
6. **COOP/COEP, WASM, node polyfills, PWA** — re-wire in `nuxt.config.ts` `vite` / Nitro headers / `@vite-pwa/nuxt` (or keep manual SW registration if that remains safer for subpaths).
7. **Locales** stay at repo `locales/` (outside `app/`) plus per-tool locale folders; wire `@nuxtjs/i18n` or a Nuxt plugin that mirrors current lazy merge.
8. **Verification bar for “done”:** `pnpm dev` serves home + one representative tool; production build succeeds; Docker image still serves the SPA on port 8080; smoke that tool filter JSON still hides/shows tools.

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
| `App.vue` BaseLayout + dynamic `meta.layout` | Nuxt layouts: parent shell layout + tool layout nested or equivalent so sider does not remount |
| `src/tools/index.ts` glob + await JSON | Client plugin / async setup that builds registry before first tool navigation |
| Vite plugins (wasm, polyfills, PWA, uno, i18n, icons, md, svg) | `nuxt.config.ts` modules + `vite: { plugins, optimizeDeps, ... }` |
| `BASE_URL` + nginx `sub_filter` on `<base href>` | Preserve if possible; else document bake-time base URL |
| Docker nginx SPA | Serve Nuxt static output + `try_files` SPA fallback; keep `PORT` |

## Risks (known)

1. **Base URL path-agnostic deploy** may not map 1:1 to Nuxt asset URLs.
2. **PWA + subpath** already has custom SW registration; module defaults may regress.
3. **Double layout** must be reproduced carefully or menu remounts and loses state.
4. **Top-level await tool registry** must become an explicit Nuxt client boot step.
5. **Plugin surface area** (polyfills, WASM, COEP) is easy to miss until a specific tool fails.

## Left to the builder

- Exact Nuxt module versions and which Vite plugins stay as raw `vite.plugins`.
- Whether tool routes live in `router.options.ts` vs a generated routes module.
- Precise folder rename sequence (`src/` → `app/`) and alias updates (`@/` → Nuxt defaults).
- Whether to keep `@vueuse/head` briefly or switch fully to Nuxt `useHead`/`unhead` in the same PR.
- Incremental migration tactics (thin Nuxt shell first vs big-bang move) as long as the end state matches this design.
- Test strategy details beyond the verification bar above.

## Success criteria

- App runs on Nuxt 4 with `ssr: false` and official `app/` layout.
- Existing tools remain reachable at the same paths (including `redirectFrom`).
- UI/UX of phase 1 matches current fork (no intentional redesign).
- Dev and production build work; Docker serves the SPA.
- No Vite SPA dual-entry left as the primary app.

## Out of scope follow-ups (later phases)

1. Visual identity redesign.
2. Upstream tool sync / fork maintenance workflow.
3. Optional SSR or prerender for marketing pages only.
