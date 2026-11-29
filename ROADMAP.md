# Roadmap

**Status Sunday 29 Nov, 19:30 CET.** Live on https://escapeberghain.dev: `main` was promoted at 16:45 (#253) with the closer chase cam (#252), save and continue (#250), woff2 fonts (#235) and the minimap polish (#222). Since then `dev` has the horse heads life bar rules (#259) and the toilet NPC stand-in models (#255). Tonight's batch (life bar, trippy bar, K-hole, guides, darkroom events, side quests) is being built by Neon and Mistral from `docs/handoff-batch-heads-khole-2026-11-29.md`. Every PR gets an Opus review on GitHub before Dee merges. Grok is off until Wednesday. Earlier detail in `docs/recaps/phase-4.md`.

- Title screen: three-line goal (horse, five memories, back exit before you black out), a Controls toggle (WASD, Space, Q, E, V, M, N), and a separate Play button. In play, one fading line says the next step, a glass help box (H) shows tips and a memory checklist (#160, #170), and a single `M` button in the top-right corner toggles a discreet GTA-style minimap (`N` mutes audio).
- Player model: Emma's rigged 31-bone centaur (`public/models/centaur.glb`, 929 KB) with procedural walk/stomp/head-bob/ragdoll animation (#211, #212) and a lightweight box fallback.
- NPC figures replace the cubes: low-poly club people, plus horses, unicorns and donkeys. The crowd stays instanced. The same guests stand on the 9 m galleries. Limbs swing on the beat (fake ragdoll, not physics). Talkable NPCs and weirdos now call out reliably in passing (fixed the 4.5 m walk-away wipeout), crowd bumps trigger clubber barks, and subtle floating diamonds mark talkable characters within 12 m.
- Two camera views only. V cycles follow and the horse's eyes. Top down is gone.
- Soft hazy light in both views. Strongest in first person. In follow, shafts and a rim wrap the horse, with haze in front of the lens. Contrast drops so it stays dreamy.
- Saturday morning fairness pass (handoff in `docs/handoff-gemini-2026-11-28.md`, report in `docs/recaps/handoff-gemini-report.md`): only 6 story/strange NPCs auto-grab you, the rest are Space-to-talk with a glass prompt (#158, #167); 40 s patrol grace and guards start far from spawn (#164); softer start with 45 s trip grace (#161); hoof bags are Space-only, milder (+12 trip, 6 s) and half as many (#165); auto-talk NPCs spaced at least 18 m apart (#166).
- White spots in dark scenes fixed at the root: clamp after the hue wobble (#172). Game feel pass: next-goal mission line, memory sting, found reactions, early rumour, fairer catches (#173). Darkroom labyrinth behind the toilets (#169).
- Saturday noon pass (12:00-12:40): Space prompt bug fixes (#176 spawn pileup, #177 world Grab prompt, #178 prompt lifecycle/blackout fade), captions in Fragment Mono (#150), per-zone audio mix and per-floor grooves (#155), horsey/berliner naming everywhere incl. GLB metadata (#157), OG/Twitter share meta hardened (#180, #188), vertical poster fallback on phones and any screen 768 px or narrower (#182, #184), memories panel with live count, one next hint and found marks (#186 on `main`, #190 on `dev`). Pitch deck, speaker notes and share images are in the repo under `docs/pitch/` (#191). All merged, all CI green.
- Saturday afternoon pass (12:45-13:55): mobile landscape play with rotate-to-play poster and frosted-glass touch controls (#193); more Mate and hoof bags, 2nd-floor collectibles, livelier NPC interactions (#195); landscape HUD with fullscreen button and Hide on the help box (#197); title block sits slightly below centre (#199); painterly shader, smoke-machine GLSL shader, familiar props and club signs, +10% NPC interaction (#201); story audit fixing all 4 endings and restoring the 4 rare creatures (#203); +25% NPCs and side-quest weirdos, randomized Mate/bag regeneration, stray vision escalation (#205); talk-back side quests expanded from 11 to 17 NPCs with 66 choices and restored crowd density (#207); hints tab button renamed to "Hints" (#209).
- Sunday post-pitch pass (29 Nov): rigged `centaur.glb` player model wired with 31-bone procedural animation (#211, #212); unoptimized character PRs #210/#213 closed; dead code and scratch `Claude outputs/` cleaned up; discreet GTA-style minimap behind a single `M` button (`N` for mute); NPC proximity/callout overhaul with crowd barks and floating talkable beacons.

**Play it:** https://escapeberghain.dev (production, from `main`; also mirrored at https://escape-berghain.vercel.app and GitHub Pages). Every PR also gets a Vercel preview (behind Vercel login for now, #36).

Every gate ends with a recap: `docs/recaps/phase-<n>.md` (see `docs/recaps/TEMPLATE.md`). The recap covers the gate verdict, evals (build, preview walkthrough, "done when" tests, playtest notes) and bug testing (bug bash, console errors, issues filed). Dee writes it in chat and in the file.

## Where we are

The whole game is playable start to finish in the browser on https://escapeberghain.dev. You wake up as a rigged centaur on the dance floor, find five memories across two floors, slip past security through a packed crowd, and stagger out the back exit. Four endings (all fixed in the #203 story audit), a darkroom labyrinth, 17 NPCs with talk-back side quests (66 choices, #207), 10 rare creatures and side-quest weirdos with passing callouts, story flags that change NPC lines, a discreet `M` minimap, generated Berghain techno, and mobile landscape touch controls (#193). Post-pitch work focuses on polish, performance, and replayability.

## Direction (decided Friday night)

- **Minimal.** No HUD. The blur is your trip meter, the spirit guide's solidity is your memory. Text only appears when you touch something: an object, a clue, a special NPC
- **One typeface: Fragment Mono**, like the poster. Pitch black title and intro
- **Intro:** pitch black, the lines one by one ("There are no mirrors in here..."), a thin white swirl, then you're the horse
- **Hard to steer**, like someone drunk and high on two legs: you go where you face, turning overshoots, you lurch
- **Sound:** Berghain techno at 132 BPM, generated live with Web Audio. One beat clock for music, strobes, the herd and the DJ booth

## Done

**Foundation (Phase 0).** Vite, TypeScript, Three.js, postprocessing. `contracts.ts` event bus. Model loader with grey box fallback and `/?viewer=<name>`. Public repo, `main` and `dev`, branch protection, CI. Vercel production on `main`.

**First playable (Phase 1, #24 to #34).** Jointed horse with spring wobble, grab and stomp. Level loader from grid JSON with collisions. Trip blur, double vision, colour drift, Mate and brain freeze. Endings and losses. Title, captions, dialogue, end cards. NPC dialogue from JSON, the riddle, the herd sync dance. Generated techno with zone mixing.

**Content complete (Phase 3, #37 to #46).** The five memory chain: glasses under the speaker, the wrist stamp (Q, only with glasses), ticket 47, keys from the coat check, the riddle horse. Security patrols with torches, animal control van, tourist selfie. Bouncer at the front door. Visible spirit guide. Secret DJ ending. Panorama shutters open after 10 minutes.

**Make it a club (Phase 3b, #47 to #60).**
- [x] 250 dancers on the beat, a toilet queue, they shove you, they hide you from torches (they block about half the sight lines), more horse heads the higher you are
- [x] Leather choir (the music opens up) and the 6 am cleaner (wet floor, you slide)
- [x] Riddle horse wants your keys first, so the chain runs in order
- [x] HERD ending: pass out three times and you join them
- [x] Closing time: all five memories, house lights, red torches, faster guards, sirens, the acid line peaks
- [x] Low-res render, light shafts, lasers, stuttering strobes, camera kick on the beat, crowd murmur and cheers
- [x] Code: one fragment owner, named input locks, typed data loader, shared beat counter, content key check in CI, `?debug` flags

**Minimal pass (this PR chain).**
- [x] No HUD, Fragment Mono only, pitch black title and minimal swirl intro
- [x] Drunk steering
- [x] Jacket story simplified: give the ticket, get the keys. No minigame, no phone, no clock
- [x] Cut list items 1 to 3 cut: extra regulars, Konami rat, mirror
- [x] Two views (V): follow cam and the horse's own eyes. Top down removed (#87)

## Post-pitch queue (Sunday 29 Nov)

Each task belongs to one owner and one folder. Mistral's full brief lives in `docs/handoff-mistral-2026-11-29.md`.

| Who | What | Status |
|---|---|---|
| Gemini | Code cleanup, discreet `M` minimap, NPC interaction & beacon overhaul, `ROADMAP.md` update | Ready for PR into `dev` |
| Mistral | Convert Fragment Mono font to `.woff2` (#73), Save & Continue (`localStorage`), Minimap & Audio polish (`src/ui/`, `src/audio/`) | Queued in `docs/handoff-mistral-2026-11-29.md` |
| Emma | Rigged `centaur.glb` (#211/#212 merged); optional custom donkey & unicorn 3D swaps | Centaur live |
| Robin | Cold playtest notes & copy tweaks in `content/` | Ongoing |

- [x] **Rigged centaur protagonist.** Emma's optimized 929 KB 31-bone `centaur.glb` live in production (#211, #212); unoptimized 74 MB/150 MB PRs closed (#210, #213)
- [x] **Code and asset cleanup.** Removed unused `horse.ts` dead code, redundant `horse_*.glb` startup 404s, unused JSON keys, and scratch `Claude outputs/` duplicates
- [x] **Discreet GTA-style minimap (`M`).** Single `M` toggle button in the top-right corner with live player arrow, floor-aware walls/stairs, pulsing memory blips, NPC markers, and exit icon (`N` now mutes audio)
- [x] **NPC interaction overhaul.** Fixed the 4.5 m `WALK_AWAY` speech wipeout (now 10.5 m), widened talk/greet ranges, added passing callouts to all 10 rare creatures/weirdos, added 16 crowd bump barks, and placed subtle floating diamond beacons over talkable characters
- [x] **Steering ramps up.** Soft sober start ramping over 5 minutes plus trip wobble; getting caught or passing out resets it to soft
- [x] **Rare special creatures & 11-bone techno dance.** Lemur, chimp, panda, ghoul, plus 6 side-quest weirdos across both floors with Space interactions and passing callouts
- [x] **Horse ragdoll collapse & brutalist concrete.** Loss sequences collapse onto brutalist procedural concrete floors
- [x] **Overcrowded toilets, 4 live DJs & talk-back dialogue.** 17 NPCs with 66 talk-back choices and story flags (#207)

## Tonight's batch: life bar, K-hole, guides, quests (Sunday 29 Nov, evening)

Plan in `docs/handoff-batch-heads-khole-2026-11-29.md`. Status as of 19:30. "Approved" means Opus approved it and it waits for Dee to merge into `dev`.

**Merged into `dev`**
- [x] **Contracts (Opus, #232, #247).** `heads`, `impounded` and `guest_list` endings, K-hole, guide, quest and `heads:claim` events
- [x] **Copy (Opus, #233, #248).** Funnier memory lines, impounded ending, K-hole, guide, darkroom and every quest line
- [x] **Horse heads rules (Mistral, #259).** Every van ride costs a head, zero is IMPOUNDED, heads saved with Continue
- [x] **Toilet NPCs no longer grey boxes (Neon, #255).** Stand-in figures until Emma's models land

**Approved, waiting to merge (in this order)**
- [ ] **K-hole wormhole (Neon, #262).** Trip at the top: spiral tunnel, wake on the dance floor at trip 30
- [ ] **HUD: horse heads and trippy bar (Mistral, #269).** Top right next to N and M. Merge after #262. Close #260
- [ ] **Audio stings (Mistral, #263).** Head lost horn, K-hole sweep, guide blip. Close #261
- [ ] **Darkroom events (Neon, #271).** 16-bar flash, shadow dancer, whisper, stash, sleeper
- [ ] **`quest:progress` contract (Opus, #268)**

**Changes requested, back with the builder**
- [ ] **Guide nudges (Neon, #265).** Rebased; still walks through walls and counts refused nudges
- [ ] **Herd rescue quest (Neon, #272).** Only arm after the herd sync, so it doesn't talk over the story step
- [ ] **Mate run quest (Mistral, #264).** Make it a carry, fix the text index, add a callout
- [ ] **The ex quest (Mistral, #266).** Fails before it starts, clashes with the philosopher's conversation
- [ ] **Lost socks quest (Mistral, #267).** Text index, use `quest:progress` instead of localStorage, Continue keeps socks
- [ ] **Speedrun timer (Mistral, #270).** Best time only for real escapes, not Continue, no Daily button yet

**Not started**
- [ ] **More animal control and the stomp shove (Neon, #254).** 6 guards (one upstairs), stomp behind them to shove them 3 m
- [ ] **Guest list forger and ending (Neon, #243)**
- [ ] **Toilet phone and pup leash quests (Neon, #238)**
- [ ] **Comic fight mode (Neon, #239).** Buck the torch away, shove-off in the toilet queue
- [ ] **Sunday sunlight (Neon, #245)**
- [ ] **Daily seed (Neon, #246)**
- [ ] **Roof terrace top floor (Neon + Emma, #237).** Needs a roof zone contract from Opus first
- [ ] **DJ battle (#221)**

**Bugs filed by the bug bash**
- [ ] **favicon 404 on every load (#257)**
- [ ] **N mute before audio starts doesn't toggle (#256)**

## Next: nice-to-haves

Each one is an issue for one model, in its own folder.

- [x] **Different views.** V cycles follow and eyes. Top down is gone (#87)
- [x] **Multiple floors.** The 9 m galleries are walkable with dancers (#85) and Panorama Bar sits on the 9 m south gallery (#101)
- [x] **Berliner dark club cast, rare unicorns & Berghain haze.** Real shirtless/leather Berliner NPCs and crowd, horses/donkeys/rare unicorns with Space clarity blessing, fog-machine smoke clouds, hoof stomp shockwave, and comedy dialogue pass (#102, #105)
- [x] **Interactive talk-back NPCs, rare creatures, GPU crowd & live DJs.** Talk-back choices with real gameplay help, Lemur/Chimp/Panda/Ghoul sightings, 11-bone NPC techno dance + GPU vertex-shader crowd, horse ragdoll collapse on loss, brutalist concrete textures, overcrowded toilets, and 4 live DJs
- [ ] **Custom donkey & unicorn 3D assets.** Swap procedural equine heads for downloaded donkey and unicorn models once dropped in `~/Downloads` (issue filed for Neon; coordinate with Emma on `public/models/`)
- [x] **Convert fonts to woff2 (#73, #235).** Fragment Mono served as `.woff2` with `.ttf` fallback
- [x] **Mobile touch controls.** Landscape play with rotate-to-play poster and frosted-glass touch pills (#193, #197)
- [x] **Save and continue (#215, #250).** Autosave to localStorage, Continue next to Play, a reset-save line. Horse heads saved too (#259)
- [x] **Minimap & audio polish (#216, #222).** Click on `M`, `N` mute pill next to `M`, zone legend
- [ ] **Unlockable skins for the horse.** Beat an ending or find a secret to unlock a look (unicorn horn after the blessing, donkey ears, etc.), picked on the title screen and stored in the same save.
- [ ] **DJ battle.** A beat-matching stomp-off against a live DJ at the booth: land E on the beat to take rounds, miss and the crowd boos. Survive three rounds for a secret reward or a new ending.

## Pitch (Saturday 14:00 to 16:00)

- [x] Lovable sizzle video
- [x] Pitch slides and demo script
- [x] Rehearse twice
- [x] Submit at 15:30

## Cut list (in this order if behind)

Already cut: weird regulars beyond the leather choir and the cleaner, Konami rat, mirror easter egg.

1. HERD ending
2. Secret DJ ending
3. Ice cream horse and brain freeze
4. The herd
5. Tourist selfie
6. Riddle (fragment 5 becomes a plain pickup)

Never cut: wobbly horse, dirty industrial look, the crowd, blur, the 5 fragment chain, one working ending.
