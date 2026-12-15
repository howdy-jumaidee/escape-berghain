# Escape Berghain

You horsed around a little too hard. Now you're a horse. Find your seven lost memories, slip past security, and trot home before Monday closes the club.

[![Play Live](https://img.shields.io/badge/play-escapeberghain.dev-000000?style=flat-square)](https://escapeberghain.dev)
[![CI](https://github.com/howdy-jumaidee/escape-berghain/actions/workflows/ci.yml/badge.svg)](https://github.com/howdy-jumaidee/escape-berghain/actions/workflows/ci.yml)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?style=flat-square)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-000000?style=flat-square)](https://www.typescriptlang.org/)
[![Web Audio](https://img.shields.io/badge/Audio-Web_Audio_API-000000?style=flat-square)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
[![Vite](https://img.shields.io/badge/Vite-8-000000?style=flat-square)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-000000?style=flat-square)](LICENSE)

[![Escape Berghain](public/og-image.jpg)](https://escapeberghain.dev)

## Play Now

- **Live game:** [escapeberghain.dev](https://escapeberghain.dev) (deployed from `main` on Vercel)
- **Backup mirror:** [howdy-jumaidee.github.io/escape-berghain](https://howdy-jumaidee.github.io/escape-berghain/) (GitHub Pages)

Runs in desktop browsers and mobile landscape with touch controls and home-screen install support. Headphones recommended.

## Screenshots

| Turbine Hall (Floor 1, 9 m) | Panorama Bar & Lounge (Floor 1, 9 m) |
|---|---|
| ![Turbine Hall dance floor with dancers, speaker stacks, and laser beams](docs/screenshots/turbine-hall.png) | ![Panorama Bar lounge with white couches, dancers, and warm neon lighting](docs/screenshots/panorama-bar.png) |
| **East-Wing Bathhouse & Plunge Pool (Ground Floor)** | **Sunrise Roof Terrace (Floor 2, 18 m)** |
| ![East-wing bathhouse and drained mosaic plunge pool with diving board and bathers](docs/screenshots/schwimmbad.png) | ![Open-air sunrise roof terrace overlooking the Berlin power plant skyline](docs/screenshots/roof-terrace.png) |
| **Minimap & Memory Checklist** | **Title Screen & Unlockable Skins** |
| ![Radar minimap, memory checklist, and interactive crowd cues](docs/screenshots/minimap.png) | ![Brutalist black title screen with goal, controls toggle, and unlockable skins](docs/screenshots/title.png) |

## What's Inside

It is Sunday at 06:12. You have been inside since Friday, there are no mirrors in the toilets, and a small spirit guide breaks the news: you turned into a horse. There are no health bars or floating quest arrows. A readable S-curve blur, double vision, and chromatic drift act as your trip meter, your steering wobbles like a horse on drugs, and the whole club renders at `0.42` pixel scale for raw late-90s industrial grit.

- **3 floors, 6 zones:** Ground floor (Kassa, Garderobe, washrooms, shifting darkroom labyrinth, east-wing `Schwimmbad` and `Bad` bathhouse with drained plunge pool, cabanas, lockers, showers, and diving board, South Garten shutter lounge, North aluminum-tile corridor, and Back-Exit loading lobby), Floor 1 at 9 m (raised Turbine Hall dance floor, catwalk, galleries, smoking room, Panorama Bar lounge, ice cream counter), and Floor 2 at 18 m (open-air sunrise Roof Terrace, roped off until you hold 3 memories).
- **7 memories and 6 endings:** Track down your glasses, wrist stamp, ticket 47, keys, phone, left shoe, and the bike riddle. Reach the back exit with everything for your full memory, escape early for a partial ending, win the decks as the resident horse DJ, earn three stamps for the front-door guest list, black out three times to join the herd, or lose all three horse heads to animal control.
- **Club cast, 10 side quests, and DJ battle:** Talk to 25+ named NPCs with branching choices, complete 10 side quests, spot rare creatures (unicorn, lemur, chimp, panda, ghoul), dodge patrolling security torches by blending into the crowd, and challenge the booth in a 3-round beat-matching DJ battle.
- **Live synthesized 132 BPM techno:** Every kick, rumble, acid line, pad, and cue is synthesized in real time with the Web Audio API (zero audio samples). Five zone-specific grooves (`four`, `warm`, `half`, `broken`, `sparse`) and architectural sub-zone mixes respond to walls and room reverb (`Schwimmbad` and `Bad` tile reverb with water drips, `South Garten` lounge bed, and `Roof Terrace` wind bed) on one shared beat clock that also drives strobes, lasers, dancers, and stomps.
- **Replayability:** Autosave and continue (`localStorage`), 5 unlockable player skins (`Horse`, `Unicorn`, `Donkey`, `Centaur`, `K-Horse`) pairing custom `.glb` models and procedural motion for `Horse`, `Unicorn`, and `Donkey` with a 31-bone rigged `Centaur` (Secret DJ or Guest List ending) and `K-Horse` (all 7 memories, currently using a chrome centaur placeholder while awaiting the final Inverted Centaur asset), plus end-of-run badges (`All seven`, `Ghost`, `Stomper`, `Sober-ish`, `Quest horse`).

## Controls

| Key | Action |
|---|---|
| `WASD` / `Arrow keys` | Walk and steer |
| `Space` | Grab items, talk to NPCs, skip intro |
| `E` | Stomp on the beat (DJ battle, herd sync, shove crowd) |
| `Q` | Look at yourself (check wrist stamp once you have glasses) |
| `V` | Toggle camera view (follow cam / horse eyes) |
| `M` | Toggle radar minimap |
| `H` | Toggle hints and memory checklist |
| `N` | Mute / unmute audio |
| `Esc` | Settings menu / leave dialogue |
| `R` | Restart from an ending screen |

On phones and tablets in landscape, touch controls replace the keyboard with a virtual stick, `Act` / `Stomp` / `Look` buttons, and a `⋯` menu for view, sound, settings, and fullscreen.

## How It's Built

### Stack

- **Engine & Build:** [Vite 8](https://vite.dev/) (`three`, `three-addons`, and `postprocessing` vendor chunk splitting), [TypeScript](https://www.typescriptlang.org/) (strict mode), [Three.js](https://threejs.org/)
- **Postprocessing:** [`postprocessing`](https://github.com/pmndrs/postprocessing) `EffectComposer` with bloom, film noise, vignette, hue/contrast grading, chromatic aberration, plus custom GLSL shaders for trip blur, double vision, proximity glow, and K-hole warp (`src/fx/`)
- **Physics & Collisions:** Custom multi-floor grid and AABB collision solver (`src/world/`) paired with a 3-circle horse spine resolver (`src/player/horse.ts`)
- **Audio:** Pure Web Audio API procedural synthesizer and spatial cue engine (`src/audio/`)
- **UI & Typography:** Vanilla DOM and CSS frosted-glass overlays (`src/ui/`) using `Fragment Mono` (`.woff2` with `.ttf` fallback)
- **Hosting:** Vercel (production + PR previews) and GitHub Pages (mirror)

### Architecture

Systems never import each other directly. Every gameplay system owns one folder under `src/` and communicates only through the shared `state` object and typed event `bus` in [`src/contracts.ts`](src/contracts.ts), wired together in [`src/game-boot.ts`](src/game-boot.ts).

All player-facing copy lives in [`content/story.json`](content/story.json) and [`content/npcs.json`](content/npcs.json). Build checks (`scripts/check-content.mjs`) verify every `story:*` and `npcs:*` key referenced in `src/` at compile time. 3D models load through `placeModel()` and `loadModel()` in [`src/look/models.ts`](src/look/models.ts) from `public/models/<name>.glb` and fall back cleanly to sized grey boxes if missing.

### Project Structure

```text
escape-berghain/
├── content/               # All player-facing story, UI, and NPC dialogue JSON
├── docs/                  # Design plans, devops runbook, references, screenshots
├── levels/                # Grid, multi-floor (floors 0, 1, 2), darkroom, east-wing bathhouse, and ground-floor layouts
├── public/                # Static assets: GLB models, Fragment Mono fonts, icons, OG image
├── scripts/               # Content key validator, NPC model helper, GitHub setup
└── src/
    ├── contracts.ts       # Shared GameState, constants, and typed event bus
    ├── data.ts            # Typed data loader and ?debug URL flags
    ├── main.ts            # Device / viewport entry router (game vs mobile poster vs viewer)
    ├── game-boot.ts       # System initialization, frame loop, camera, lighting
    ├── audio/             # 132 BPM Web Audio synthesizer, zone & sub-zone mixes, room ambience, spatial cues
    ├── fx/                # Postprocessing trip blur, K-hole wormhole, proximity glow
    ├── game/              # Memory progression, endings, save/load, skins, DJ battle
    ├── look/              # Scene lighting, painterly shader, smoke, GLB loader, model viewer
    ├── npc/               # Crowd instancing, DJs, regulars, rare sightings, 9 NPC side quests
    ├── player/            # Player controller, Horse/Unicorn/Donkey static-skin rig, 31-bone Centaur rig, drunk steering, ragdoll
    ├── ui/                # Title, intro, HUD, minimap, dialogue, settings, touch controls
    └── world/             # Club architecture, east-wing bathhouse, ground floor, galleries, Panorama Bar, roof, darkroom, patrols, world side quest
```

## Run Locally & Dev Tools

Requires **Node.js 22+** (see [`.nvmrc`](.nvmrc)) and npm.

```bash
git clone https://github.com/howdy-jumaidee/escape-berghain.git
cd escape-berghain
npm install
npm run dev
```

Open `http://localhost:5173`.

### Scripts

| Command | What it runs |
|---|---|
| `npm run dev` | Start Vite dev server at `http://localhost:5173` |
| `npm run build` | Content key check (`scripts/check-content.mjs`), `tsc --noEmit`, and Vite production build |
| `npm run preview` | Serve the production `dist/` bundle locally |

### URL Debug & Inspection Flags

Append query parameters to `http://localhost:5173/` while testing:

| URL | Purpose |
|---|---|
| `/?viewer=<model>` | Inspect any `public/models/<model>.glb` with metre bounds, triangle count, and a 1.8 m scale human |
| `/?debug&skip` | Skip title and intro; expose `window.eb` (`state`, `bus`, `world`, `npcs`, `horse`, `camera`, `fx`, `renderer`) and `window.ebAudio()` |
| `/?debug&skip&frag=1,2,3&trip=10&time=600` | Pre-load fragments (`1`..`7`), starting trip (`0`..`100`), and club clock in seconds (`600` opens Panorama shutters) |
| `/?desktop` or `/?mobile` | Force desktop play or the mobile portrait poster overlay |

## Team & Workflow

Built by **Team Five**, starting as a 24-hour game hackathon and expanded in structured passes:

- **Dee**: code lead, architecture, gameplay systems, CI/CD, and multi-agent orchestration
- **Emma**: 3D models, level architecture, lighting, and atmosphere
- **Robin**: story, dialogue, playtesting, and strategy

Work happens across Zed, Cursor, Blender, and GitHub with strict folder ownership, feature branches off `dev`, automated CI (`npm run build` plus a `src/contracts.ts` guard on PRs), Vercel preview builds, and peer PR reviews before promoting `dev` to `main`.

More docs in the repo:

- [`AGENTS.md`](AGENTS.md) for branching, folder ownership, and PR review rules
- [`ROADMAP.md`](ROADMAP.md) for shipped phases and open backlog
- [`docs/PLAN.md`](docs/PLAN.md) for the original design and story blueprint
- [`docs/TEAM.md`](docs/TEAM.md) for contributor setup
- [`docs/devops.md`](docs/devops.md) for CI/CD, releases, and rollback procedures

## Contributing

1. Branch off `dev`: `git switch dev && git pull && git switch -c <issue>-<short-name>`
2. Follow the folder ownership and bus rules in [`AGENTS.md`](AGENTS.md) (keep player-facing text in `content/*.json` and avoid cross-system imports).
3. Run `npm run build` before pushing and open a pull request targeting `dev`.

## License

Released under the [MIT License](LICENSE). The bundled `Fragment Mono` font is licensed under the [SIL Open Font License](public/fonts/OFL-FragmentMono.txt). The custom `Horse`, `Unicorn`, and `Donkey` player models (`public/models/horse_*.glb`) are third-party CGTrader Royalty Free (non-AI) assets bundled for the game and excluded from the MIT code license.
