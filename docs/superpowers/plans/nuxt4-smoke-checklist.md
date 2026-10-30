# Nuxt 4 smoke checklist (Task 9)

Run on `pnpm build` output (`.output/public`) served by `pnpm preview` (port 5050), Node 26.11.1, browser via agent-browser.

## Automated gates

| Gate | Result |
|------|--------|
| `node scripts/route-inventory.mjs compare docs/superpowers/baselines/pre-nuxt-routes.json` | PASS (exit 0) |
| `pnpm build` (`nuxt generate`) | PASS (exit 0) |

## Manual smoke

| Check | Result | Notes |
|-------|--------|-------|
| `/` | PASS | Tool cards render, menu styled |
| `/about` | PASS | "About IT-Tools" |
| `/zalgo` | PASS | Tool shell + textarea, slider, Generate button |
| WASM-heavy tool: `/ocr-image` (tesseract) | PASS | Opens; `eng`/`chi_sim` traineddata emitted under `_nuxt/assets/<hash>/` |
| WASM/COI tool: `/gif-to-mp4` (ffmpeg) | PASS | Opens, `crossOriginIsolated === true` |
| Editor tool: `/json-editor` | PASS | Opens (vanilla-jsoneditor / CodeMirror) |
| Monaco tool: `/xml-linter` | PASS | `.monaco-editor` mounted |
| Crypto/hash tool: `/hash-text` | PASS | Hashes of empty input computed (MD5 `d41d8...`, SHA-1 `da39...`) |
| Unknown path `/nope-xyz-404` | PASS | "404 Not Found" page inside the app shell |
| `redirectFrom`: `/cypher` | PASS | Lands on `/encryption` |

## Failure found and fixed

- **Symptom:** every page was unstyled (layout stacked, UnoCSS utilities and all chunk CSS missing), the CSS URLs
  returned the SPA fallback HTML.
- **Cause:** `vite.build.rolldownOptions.output.assetFileNames` in `nuxt.config.ts` wrote assets to
  `client/assets/...`, but Nitro only publishes `client/_nuxt/`. No CSS, wasm, fonts or traineddata files reached
  `.output/public`.
- **Fix:** `assetFileNames` now returns `_nuxt/assets/...` (URLs stay `/_nuxt/assets/...`).
  After the fix `.output/public/_nuxt/assets` holds 124 CSS files, the wasm binaries and the traineddata files.

## Notes

- Stale `nuxt dev` / `vite preview` processes from earlier tasks were holding ports 5050, 5051 and 3055 and were stopped before the final build.
- Not covered here (deferred per plan): Docker/nginx, `BASE_URL`.
