# Roadmap

**Status 15 Dec: shipped to `main` (PR #395-#407).** Live on https://escapeberghain.dev.

## Shipped on 15 Dec

- **PR #395 / #396** East-wing Stattbad-meets-Berghain bathhouse and drained plunge pool (`SCHWIMMBAD` & `BAD` sub-zones, cabanas, lockers, showers, diving board)
- **PR #397 / #399** Ground-floor architecture pass (South Garten shutter lounge, North aluminum-tile corridor, Back-Exit loading lobby)
- **PR #398 (`#67`) / #399** Drunk-end steering & readable S-curve blur tuning
- **PR #400 / #401** Visual/geometry polish (shortcut gate baseboard split, diving board strut tilt, north corridor baffle start, Garten stair-chute clearance, pool coping/plaque alignment, floor-0 respawn collider filter)
- **PR #402 / #403** Room ambience & housekeeping: sub-zone Web Audio ambience (`SCHWIMMBAD`, `BAD`, South Garten), Vite vendor chunk splitting, stale `#152` closed
- **PR #404 / #405** Title screen `LOOK` removal, skin renames (`Centaur`, `K-Horse`), and updated `content/story.json` unlock copy
- **PR #406 / #407 (#218)** Custom `Horse`, `Unicorn`, and `Donkey` player skin `.glb` assets with `StaticSkinRig` procedural motion, 31-bone rigged `Centaur`, and temporary chrome `K-Horse` (Sketchfab Inverted Centaur `TODO`)

## Shipped in the 14 Dec night shift

- **PR #356 (`#326`)** Bartender bear's lost glasses (floor-1 pickups + floor-0 handover & reachable MATE)
- **PR #357 (`#327`)** Old raver's lighter (floor-1 `SMOKE_ROOM` `(45, 51)` + map reveal)
- **PR #384 (`#68`)** Patrol balance with crowd cover + guards visibly parting dancers
- **PR #385 (`#220`)** Unlockable horse skins (Unicorn, Donkey, Techno DJ, Chrome + minimal title picker)
- **PR #386 (`#221`)** 3-round beat-matching DJ battle stomp-off (plus floor-1 DJ booth fix)
- **PR #387 (`#237`)** Top-floor sunrise Roof Terrace above Panorama Bar (floor 2 at 18 m, velvet rope lock, Roof Smoker, Mate cooler, slower trip, floor-2 minimap)
- **PR #388** Panorama-style club benches on turbine-hall dance floor/galleries + upgraded Berghain washrooms (zero ground mirrors, Panorama mirror strip intact)
- **PR #389 (`#66`)** QA bug bash fixes: cleared `[6, 8]` pillar blocking smoking-room stair landing, fixed `844x390` mobile Controls layout clipping, widened Panorama alcove doorways

## Shipped in the 2 Dec freeze release

- **#360** Walk through the light beams on the upper floor (PR #365)
- **#361** Lasers no longer poke through the ground floor into the WC corridor (PR #363)
- **#370** DJ laser fan contained over the dance floor (PR #373)
- **#371** Crowd & NPCs kept clear of `danceFloor` shell walls and `layoutB.toilet` washroom walls (PR #375)
- **#372 & floor-1 walkability** Panorama Bar `SMOKING` entrance (`pano_window`), `PANO_GALLERY`, south ramp & west stair top landings, and `z = 47.5` mezzanine seam unblocked (PR #377, PR #380)
- **Daily run removal** Ported PR #368 onto `dev` so `DAILY RUN` stays removed (PR #376)

## Next steps

| Order | Task | Notes |
|---|---|---|
| backlog | `#218` | `K-Horse` Inverted Centaur asset swap (`TODO` in `src/player/horse.ts`; Horse, Unicorn, Donkey `.glb` assets shipped in PR #406 / #407) |
| backlog | `#36` | Vercel preview access |
| backlog | Emma / Robin items | Hero/prop `.glb` assets (`public/models/`), `content/` copy polish |

**Leave untouched:** Gemini Neon stays off this project. `reduceFlash` from #324 is stored but not wired into `src/fx/`; leave it.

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
- [x] **Custom donkey & unicorn 3D assets.** Swapped player `Horse`, `Unicorn`, and `Donkey` skins to converted `.glb` models (`public/models/horse_*.glb`); remaining backlog item is swapping `K-Horse` to an Inverted Centaur model
- [x] **Convert fonts to woff2 (#73, #235).** Fragment Mono served as `.woff2` with `.ttf` fallback
- [x] **Mobile touch controls.** Landscape play with rotate-to-play poster and frosted-glass touch pills (#193, #197)
- [x] **Save and continue (#215, #250).** Autosave to localStorage, Continue next to Play, a reset-save line. Horse heads saved too (#259)
- [x] **Minimap & audio polish (#216, #222).** Click on `M`, `N` mute pill next to `M`, zone legend
- [x] **Unlockable skins for the horse.** Beat an ending or find a secret to unlock a look (unicorn horn after the blessing, donkey ears, etc.), picked on the title screen and stored in the same save (#220).
- [x] **DJ battle.** A beat-matching stomp-off against a live DJ at the booth: land E on the beat to take rounds, miss and the crowd boos. Survive three rounds for a secret reward or a new ending (#221).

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
