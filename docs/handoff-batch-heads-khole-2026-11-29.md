# Handoff: heads, K-hole, guides, darkroom (Sunday 29 Nov, evening)

Opus planned it. Neon builds the complex parts, Mistral the simple ones. Grok is off until Wednesday, so its folders (`src/game/`, `src/npc/`, `src/world/`) are split between the two below. The full spec for each task is in its issue. Read `AGENTS.md` first, work in a worktree off `origin/dev`, one issue per PR into `dev`.

## Order

1. **Opus:** #232 contracts (`heads`, `impounded`, `heads:changed`, `khole:in/out`, `guide:nudge`) and #233 copy (every text key the tasks below use). Both merge first. Nobody else edits `src/contracts.ts`
2. Then all of these in parallel:

| Issue | Who | Folders | What |
|---|---|---|---|
| #229 | Mistral | `src/game/` | Every van ride costs a horse head. Zero heads is the IMPOUNDED ending |
| #230 | Mistral | `src/ui/` | Top-left glass HUD: 3 horse heads and the trippy bar. No black fade on `khole:in` |
| #231 | Mistral | `src/audio/` | Head lost horn, K-hole sweep, guide blip |
| #226 | Neon | `src/fx/`, `src/game/` | Trip at the top: wormhole into the K-hole, wake on the dance floor at trip 30. Herd on the 3rd stays |
| #227 | Neon | `src/game/`, `src/npc/` | Regulars walk over when you're stuck. 60 s / 90 s / +120 s, max 2 per step, 45 s global cooldown |
| #228 | Neon | `src/world/darkroom.ts` | Flash every 16 bars, shadow dancer, whisper, stash, sleeper |

## Conflicts to watch

- #229 and #226 both touch `src/game/index.ts` (`player:caught` vs `trip:max` handlers). Whoever lands second rebases. Keep the edits inside those two handlers
- #227 adds a timer to `src/game/index.ts` too. Put it in a new file `src/game/guide.ts` and call it from `startGame()`
- `story:` keys already exist. If you need a new line, ask Opus or add it in your PR and say so

## Forced interaction budget (why the numbers in #227)

Floor 0 is about 100 x 78 m. Real speed with drunk steering and the crowd is about 2.5 m/s, so the longest leg takes 25 to 40 s. A 10 to 15 minute run has 6 steps, about 2 minutes each. One nudge after 90 s of no progress lands before frustration and after the player has had a real go. A second one comes 120 s later, and then it stops so the game doesn't play itself. The 45 s global cooldown caps every forced conversation (bump-ins too) at under 20 in a 15 minute worst case. A typical run gets 3 to 5 nudges.
