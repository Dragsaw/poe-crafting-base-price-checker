---
id: 1
type: story
title: "Allowlist rare-jewels Pages artifacts, URL mode switch and lazy shell"
parent: epic-lazy-rare-jewels-web
covers: [E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04]
okrs: [OKR-4]
invariants: [INV-15, INV-16]
context:
  - docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md
  - docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
  - tools/prune-pages.mjs
  - test/prune-pages.test.ts
  - packages/web/src/load/artifacts.ts
  - packages/web/src/load/load-artifacts.ts
  - packages/web/src/load/prune-allowlist.test.ts
  - packages/web/src/App.tsx
  - packages/web/src/frame/HeaderBar.tsx
  - packages/web/src/theme/tokens.ts
  - test/directory-structure.test.ts
after: ["2.1"]
refined: true
hitl: false
risk: medium
---

# Allowlist rare-jewels Pages artifacts, URL mode switch and lazy shell

## Description

Implements `AD-50` and the routing/lazy-loading foundation of `AD-51`:
- Extends `tools/prune-pages.mjs` `ALLOWLIST` with the three absent-tolerable entries `rare-jewels/tracked.json`, `rare-jewels/dataset.json` and `rare-jewels/sync-report.json` (never allowlisting `rare-jewels/sync-progress.json`) while keeping the seven root crafting-base entries untouched, and updates `test/prune-pages.test.ts` and `packages/web/src/load/prune-allowlist.test.ts`.
- Adds `?mode=rare-jewels` URL mode routing (`OQ-51`) and a top-level mode switch in `packages/web/src/App.tsx` / `HeaderBar.tsx` that lazy-loads `RareJewelsApp` via `React.lazy(() => import('./rare-jewels/RareJewelsApp'))` without editing `packages/web/vite.config.ts`.
- Adds `packages/web/src/rare-jewels/rare-jewels-artifacts.ts`, `load-rare-jewels.ts` and the `RareJewelsApp.tsx` shell with clean sub-view tab slots for stories 5.2 and 5.3, plus an optional `rarity-rare` token in `DESIGN.md` and `packages/web/src/theme/tokens.ts`.

## Requirements

- **E05-REQ-01 — Pages allowlist extension:** `tools/prune-pages.mjs` shall add optional `rare-jewels/{tracked,dataset,sync-report}.json` to `ALLOWLIST`, keep all seven root entries identical and prune `rare-jewels/sync-progress.json` (`AD-50`).
- **E05-REQ-01 — Allowlist parity tests:** `test/prune-pages.test.ts` and `packages/web/src/load/prune-allowlist.test.ts` shall pin both the seven root entries and the three rare-jewels entries (`AD-50`).
- **E05-REQ-02 — Zero initial rare-jewels load:** WHEN the player opens `/` or `?mode=crafting-bases`, `App` shall issue zero fetches to `rare-jewels/*` and import zero modules from `packages/web/src/rare-jewels/` (`AD-51`, INV-16).
- **E05-REQ-03 — Query-param mode switch:** The header mode switch shall read `?mode=rare-jewels`, toggle between `Crafting Bases` and `Rare Jewels` via `window.history.replaceState` or `pushState`, and require zero changes to `packages/web/vite.config.ts` (`OQ-51`, `AD-51`).
- **E05-REQ-04 — Lazy rare-jewels loader:** WHEN `RareJewelsApp` mounts, its loader shall fetch and validate `rare-jewels/{tracked,dataset,sync-report}.json` plus shared `config.json`, `catalogue/stats.json` and optional `weights.json` via `parseEnvelope` (`AD-50`, `AD-51`).
- **E05-REQ-04 — Tolerant empty state:** IF `rare-jewels/tracked.json` or `rare-jewels/dataset.json` is absent (404), THEN `RareJewelsApp` shall display an explicit empty/not-yet-synced screen without breaking Crafting Bases (`AD-50`, INV-15).

## Invariants & Boundaries

- Binding invariants: `INV-15` (untouched Crafting Bases behaviour and `packages/advisor`), `INV-16` (lazy web isolation).
- Touched packages/directories: `tools/prune-pages.mjs`, `test/prune-pages.test.ts`, `packages/web/src/load/prune-allowlist.test.ts`, `packages/web/src/App.tsx`, `packages/web/src/frame/HeaderBar.tsx`, `packages/web/src/rare-jewels/` (zero nested `index.ts`), `packages/web/src/theme/tokens.ts`, `docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md`.
- Dependency boundary: `depcruise` (`no-web-to-sync`, `no-package-to-advisor`) passes with zero violations.
- Must not change: `packages/web/vite.config.ts`, Crafting Bases ranking/Pick-up Filter/Settings Line logic, `packages/advisor/`, `data/*.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-01 | `prunePages` with all 7 root + 3 rare-jewels + `rare-jewels/sync-progress.json` | Keeps 7 root + 3 rare-jewels; deletes `rare-jewels/sync-progress.json`; succeeds when all 3 rare-jewels files are absent | Vitest, `test/prune-pages.test.ts` |
| E05-REQ-02 | Render `App` at `/` with MSW recording every requested URL | Zero requests matching `/rare-jewels/`; Crafting Bases renders identically | Vitest, `packages/web` |
| E05-REQ-03 | Click mode switch to Rare Jewels, then reload at `?mode=rare-jewels`, then switch back | URL updates without full reload; `?mode=rare-jewels` opens Rare Jewels directly | Vitest + `agent-browser` |
| E05-REQ-04 | `RareJewelsApp` with valid fixtures vs 404 on `rare-jewels/dataset.json` vs invalid `schemaVersion` | Renders ready shell, explicit not-yet-synced empty state, or `FailureScreen` refusal | Vitest, `packages/web` |
| E05-REQ-02 | `pnpm build` + `agent-browser` check on `pnpm dev` | Separate lazy rare-jewels chunk emitted; zero rare-jewels network requests on Crafting Bases load | `pnpm build` + `agent-browser` |

Verify: `pnpm exec vitest run test/prune-pages.test.ts test/directory-structure.test.ts && pnpm --filter @poe/web exec vitest run && pnpm check`.

## References

- parent — docs/initiative-rare-jewels/tickets/epic-lazy-rare-jewels-web/epic-lazy-rare-jewels-web.md
- architecture — docs/initiative-rare-jewels/arch-spine-rare-jewels/arch-spine-rare-jewels.md (`AD-50`, `AD-51`, `OQ-51`)
- design — docs/ux-designs/ux-poe-crafting-base-price-checker-2026-09-13/DESIGN.md
