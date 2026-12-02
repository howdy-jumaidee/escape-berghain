
## Night plan, Tue 1 to Wed 2 Dec (lead: Haiku, builder: Mistral, hard stop 07:00 Stockholm)

Scope: make the game smooth to play. No roadmap work, no new quests or features.

Bug list, ranked by player impact:

1. **#360 Floor 1 and 2 light beams block the walk (CONFIRMED on production `main`).** Teleport to x=12.2, z=20, y=9 on floor 1 and the horse snaps back to x≈8.7. Fix is on PR #365 (branch `360-beam-walkthrough`). The branch conflicts with `dev` and has no CI run and no review yet. Builder: Mistral. Reviewer: Claude.
2. **#361 Lasers poke through the darkroom into the WC corridor (fixed on `dev` in #363, not yet on `main`).** Ships with the next `dev` to `main` promotion. Verify on production after the promote.
3. **Bug bash #66 was never finished.** No other player-blocking bug (stuck, walk through walls, softlock, crash) has been verified yet. Floors 1 and 2 still need a real playtest. Anything found gets a `bug` issue before a fix.

Rule for the loop: one job at a time. Builder never reviews its own work. Merge, deploy to production, smoke test production, roll back if broken, then log one line below.

## Log (one line per job)

Format: bug, builder, reviewer, PR, result, deployed yes/no.

