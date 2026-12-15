
## Night plan, Tue 1 to Wed 2 Dec (lead: Haiku, builder: Mistral, hard stop 07:00 Stockholm)

Scope: make the game smooth to play. No roadmap work, no new quests or features.

Bug list, ranked by player impact:

1. **#360 Floor 1 and 2 light beams block the walk (CONFIRMED on production `main`).** Teleport to x=12.2, z=20, y=9 on floor 1 and the horse snaps back to x≈8.7. Fix is on PR #365 (branch `360-beam-walkthrough`). The branch conflicts with `dev` and has no CI run and no review yet. Builder: Mistral. Reviewer: Claude.
2. **#361 Lasers poke through the darkroom into the WC corridor (fixed on `dev` in #363, not yet on `main`).** Ships with the next `dev` to `main` promotion. Verify on production after the promote.
3. **Bug bash #66 was never finished.** No other player-blocking bug (stuck, walk through walls, softlock, crash) has been verified yet. Floors 1 and 2 still need a real playtest. Anything found gets a `bug` issue before a fix.

Rule for the loop: one job at a time. Builder never reviews its own work. Merge, deploy to production, smoke test production, roll back if broken, then log one line below.

## Log (one line per job)

Format: bug, builder, reviewer, PR, result, deployed yes/no.

- #326 bartender bear glasses, night-shift, neon, PR #356, merged to dev, deployed yes (PR #390)
- #327 old raver lighter, night-shift, neon, PR #357, merged to dev, deployed yes (PR #390)
- #68 patrol balance & crowd parting, night-shift, neon, PR #384, merged to dev, deployed yes (PR #390)
- #220 unlockable horse skins, night-shift, neon, PR #385, merged to dev, deployed yes (PR #390)
- #221 3-round DJ battle stomp-off, night-shift, neon, PR #386, merged to dev, deployed yes (PR #390)
- #237 sunrise roof terrace (floor 2), night-shift, neon, PR #387, merged to dev, deployed yes (PR #390)
- Panorama benches & Berghain washrooms, night-shift, neon, PR #388, merged to dev, deployed yes (PR #390)
- #66 QA fixes (smoke stair pillar, mobile controls, alcove doors) & docs, hydrogen-qa-fixes, neon, PR #389, merged to dev, deployed yes (PR #390)
- east-wing bathhouse & drained pool, codex, PR #395, merged to dev, deployed yes (PR #396)
- ground-floor architecture (South Garten, North corridor, Back Exit), codex, PR #397, merged to dev, deployed yes (PR #399)
- #67 drunk-end steering & S-curve blur tuning, codex, PR #398, merged to dev, deployed yes (PR #399)
- ground-floor/east-wing visual & respawn collider polish, agy, PR #400, merged to dev, deployed yes (PR #401)
- room ambience mixes, Vite vendor chunking & roadmap sync (#152 closed), agy, merged to dev, deployed yes

