# Mistral handoff (Sunday 29 Nov)

Read `AGENTS.md` and `src/contracts.ts` before starting. Each task gets its own branch off `origin/dev` and its own PR targeting `dev`. Never touch `src/contracts.ts`, `src/main.ts`, `src/player/`, `src/fx/`, or `src/look/`. Never push directly to `dev` or `main`.

## Ground rules

1. Work in a fresh git worktree off `origin/dev` (do not switch branches inside `/Users/jumaidy/Projects/escape-berghain`).
2. Keep every PR strictly inside its allowed folders.
3. Put all player-facing text in `content/*.json` (run `npm run build` which runs `scripts/check-content.mjs`).
4. In `src/ui/style.ts`, use `/* ... */` CSS comments only (never `//`).
5. Before opening a PR, run `npm run build` and verify in a real browser that there are zero console errors.
6. Open PRs against `dev` only and never merge them yourself.

---

## Task 1: Convert Fragment Mono font to `.woff2` (Issue #73)

**Branch:** `73-woff2-fonts`
**Allowed folders:** `public/fonts/`, `src/ui/style.ts`, `src/ui/mobile.ts`, `index.html`

**Goal:**
Replace the 125 KB `public/fonts/FragmentMono-Regular.ttf` download with a `.woff2` version (`public/fonts/FragmentMono-Regular.woff2`, keeping `.ttf` as fallback or replacing cleanly) so first load is faster on mobile and desktop.

**Steps:**
1. Convert `public/fonts/FragmentMono-Regular.ttf` to `public/fonts/FragmentMono-Regular.woff2` (e.g. via Python `fontTools` / `woff2` or `ttf2woff2` if installed, without adding runtime dependencies to `package.json`).
2. Update `@font-face` in `src/ui/style.ts` (and any preload/font reference in `index.html` or `src/ui/mobile.ts`) to list `url('/fonts/FragmentMono-Regular.woff2') format('woff2')` first.
3. Verify the font loads with HTTP 200 and renders Fragment Mono in `npm run dev`.

**Done when:**
- `public/fonts/FragmentMono-Regular.woff2` exists and is noticeably smaller than the `.ttf`.
- Network panel loads `.woff2` (200 OK) with zero 404s.
- `npm run build` passes cleanly.

---

## Task 2: Save & Continue in `localStorage`

**Branch:** `feat/save-continue`
**Allowed folders:** `src/ui/`, `src/game/`, `content/story.json`

**Goal:**
Let players leave and resume a run without losing their found memories and story progress.

**Steps:**
1. Add a lightweight `localStorage` persistence module (e.g. `src/game/save.ts`, key `eb_save_v1`) that autosaves `{ fragments, flags, zone, floor, trip, passOuts, checkpoint }` whenever `fragment:found`, `flag:set`, or `zone:change` fires, and clears the save when an ending finishes or when the player starts a new run.
2. On the title screen (`src/ui/title.ts`), if a valid save with progress exists, show a **Continue** button next to **Play** (new game), plus a subtle one-line reset action. Put all button labels and captions in `content/story.json`.
3. When **Continue** is clicked, restore the saved state and emit `player:teleport` to the saved checkpoint, restoring `state.fragments`, `state.flags`, `state.floor`, and `state.trip` cleanly through existing `bus` events.
4. Guard all `localStorage` reads/writes in `try/catch` so private browsing never throws.

**Done when:**
- Collecting 1+ memory, refreshing the browser, and clicking **Continue** resumes with those memories intact and the Memories (`H`) checklist reflecting them.
- Clicking **Play** starts a fresh run with 0 memories.
- Corrupt or missing `localStorage` data never crashes the app.
- `npm run build` passes cleanly.

---

## Task 3: Minimap & Audio UI polish

**Branch:** `feat/minimap-audio-polish`
**Allowed folders:** `src/ui/`, `src/audio/`, `content/story.json`

**Goal:**
Polish the new discreet `M` minimap and `N` audio mute control.

**Steps:**
1. In `src/audio/index.ts`, play a subtle low-volume muted click/blip when the minimap opens or closes (listen to a clean DOM click/key or existing `bus` state without touching `src/contracts.ts`).
2. In `src/ui/`, add a discreet desktop-friendly `N` mute indicator pill directly to the left of the `M` button (matching the `.eb-map-btn` frosted glass style) that toggles mute and reflects muted state (`N` / muted strike or dimmed state), hidden on touch devices that already have the mobile mute pill.
3. Add a subtle hover/open legend strip underneath the minimap canvas (using text keys in `content/story.json`: cyan = memory, amber = NPC, green = exit) that stays compact and unobtrusive.

**Done when:**
- Pressing `N` or clicking the mute pill toggles audio mute and updates the pill's visual state.
- Opening/closing the `M` minimap remains crisp on both `1280x800` desktop and `844x390` landscape mobile with no overlap.
- `npm run build` passes cleanly with zero console errors.
