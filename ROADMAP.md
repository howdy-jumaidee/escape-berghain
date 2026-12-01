# Roadmap

**Status Tuesday 1 Dec, 10:20 CET.** Live on https://escapeberghain.dev. `main` was released at 10:17 with the caption fix (#349), installable web app (#351), sound pass (#355) and end badges (#358). **SuperGrok orchestrates until Saturday 5 Dec** (see `AGENTS.md`). **The project freezes Wednesday 2 Dec in the evening**: one last release, then no more work. **Frozen for a couple of days. #360, #361 and #370 are the last changes.**

## Now (read this first)

Start nothing that isn't on this list. Check the issue and PR before acting, this table can be behind GitHub.

| Order | Who | Task |
|---|---|---|
| 1 | Mistral | **PRIORITY** #361 lasers poking out of the darkroom into the WC corridor |
| 2 | Mistral | **PRIORITY** #360 can't walk through the light beams upstairs |
| 3 | Mistral | PR #356 bear's glasses: fix the review (glasses sit under the raised dance floor) |
| any time | SuperGrok | Review PRs #354 (settings) and #357 (lighter), fixes are pushed. Then review Mistral's PRs as they land, merge and release |
| 4 | SuperGrok | #66 bug bash on `dev`. File what you find, give simple bugs to Mistral |
| 5 | SuperGrok | #68 patrol balance with crowd cover |
| stretch | SuperGrok | #237 roof terrace, only if everything above is done by Wednesday noon |
| last | SuperGrok | Wednesday evening: final release to `main`, short status here, stop |

**Not this week:** #67, #152, #218, #220, #221, #371, #372. Parked idea from Dee (after the freeze): more benches like in Panorama Bar on the other dancefloors in the big turbine-hall room with the WC/smoking area, reusing the same assets, plus proper toilets there instead of the old shitty toilet. Gemini Neon is out (quota until Friday evening, and stays off this project). `reduceFlash` from #324 is stored but not wired into `src/fx/`; leave it.

**Check on a real phone (Dee):** install to home screen on iPhone (#351). On iPad the Fullscreen menu row shows the install hint instead of going fullscreen.

**Play it:** https://escapeberghain.dev (production, from `main`; also mirrored at https://escape-berghain.vercel.app and GitHub Pages). Every PR also gets a Vercel preview (behind Vercel login for now, #36).

Every gate ends with a recap: `docs/recaps/phase-<n>.md` (see `docs/recaps/TEMPLATE.md`). The recap covers the gate verdict, evals (build, preview walkthrough, "done when" tests, playtest notes) and bug testing (bug bash, console errors, issues filed). Dee writes it in chat and in the file.

## Where we are

The whole game is playable start to finish in the browser on https://escapeberghain.dev. You wake up as a rigged centaur on the dance floor, find seven memories across two floors, slip past security through a packed crowd, and stagger out the back exit. Four endings (all fixed in the #203 story audit), a darkroom labyrinth, 17 NPCs with talk-back side quests (66 choices, #207), 10 rare creatures and side-quest weirdos with passing callouts, story flags that change NPC lines, a discreet `M` minimap, generated Berghain techno, and mobile landscape touch controls (#193). Post-pitch work focuses on polish, performance, and replayability.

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

## Shipped since Sunday

The Sunday evening batch (horse head lives, K-hole, guides, darkroom events, side quests, comic fight, sunlight, daily seed), seven memories, the layout rebuild (Kassa and Garderobe, raised turbine hall, darkroom, Panorama Bar rooms, #298 to #300), minimap rooms (#301), mobile one-menu controls (#313) and the 1 Dec release above. Open work is only what "Now" lists.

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
