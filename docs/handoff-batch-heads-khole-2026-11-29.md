# Handoff: heads, K-hole, guides, quests (Sunday 29 Nov, evening)

Opus planned it, Neon builds the complex parts, Mistral the simple ones. Grok is off until Wednesday, so its folders (`src/game/`, `src/npc/`, `src/world/`) are split between the two. The full spec for each task is in its issue. Contracts and all text keys are already in `dev` (#232, #233, #247, #248): nobody edits `src/contracts.ts`, and you only reference `story:` keys.

## Paste into Zed: Neon

```
You are Gemini Neon on Escape Berghain. Read AGENTS.md, src/contracts.ts and
docs/handoff-batch-heads-khole-2026-11-29.md. Work through your queue below in
order, one issue per branch and one PR into dev. Each branch starts from the
latest origin/dev in its own git worktree, never in the main checkout. Run
npm run build and play it in the browser with an empty console before every
push. Never merge, never touch src/contracts.ts. Leave a short note in each PR
on what you tested. Queue: #236, #226, #227, #228, #242, #243, #238, #239,
#245, #246 (seed half), #237 (ask Opus for the roof zone contract first).
```

## Paste into Zed: Mistral

```
You are Mistral on Escape Berghain. Read AGENTS.md, src/contracts.ts and
docs/handoff-batch-heads-khole-2026-11-29.md. Work through your queue below in
order, one issue per branch and one PR into dev. Each branch starts from the
latest origin/dev in its own git worktree, never in the main checkout. Run
npm run build and play it in the browser with an empty console before every
push. Never merge, never touch src/contracts.ts, src/player/, src/fx/ or
src/look/. Leave a short note in each PR on what you tested. Queue: #229,
#230, #231, #240, #241, #244, #246 (timer half).
```

## Queues

| Order | Neon | Mistral |
|---|---|---|
| 1 | #236 grey box NPCs + 10 min bug bash | #229 horse heads rule (`src/game/`) |
| 2 | #226 K-hole wormhole | #230 HUD: heads and trippy bar, **top right** next to N and M |
| 3 | #227 guide nudges | #231 audio stings |
| 4 | #228 darkroom events | #240 Mate run quest |
| 5 | #242 herd rescue quest | #241 the ex quest |
| 6 | #243 guest list quest and ending | #244 lost socks quest |
| 7 | #238 toilet phone and pup leash quests | #246 speedrun timer |
| 8 | #239 comic fight mode | |
| 9 | #245 Sunday sunlight | |
| 10 | #246 daily seed | |
| 11 | #237 roof terrace (needs a roof zone contract from Opus) | |

## Collisions to watch

- `src/game/index.ts`: #229 (`player:caught`, `heads:claim`), #226 (`trip:max`), #227 and #243 all touch it. Keep edits inside those handlers. Put new logic in new files (`src/game/guide.ts`) and call it from `startGame()`. Whoever lands second rebases
- Quests: each one goes in its own file `src/npc/quests/<id>.ts` or `src/world/quests/<id>.ts`, registered by one line. Never grow `src/npc/index.ts` for a quest
- Rewards: a quest never sets `state.heads`. It emits `heads:claim` and game decides
- Need a new text line? Add it in your PR under the existing `story:` section and say so

## Forced interaction budget (why the numbers in #227)

Floor 0 is about 100 x 78 m. Real speed with drunk steering and the crowd is about 2.5 m/s, so the longest leg takes 25 to 40 s. A 10 to 15 minute run has 6 steps, about 2 minutes each. One nudge after 90 s of no progress lands before frustration and after the player has had a real go. A second one comes 120 s later, and then it stops so the game doesn't play itself. The 45 s global cooldown caps every forced conversation (bump-ins too) at under 20 in a 15 minute worst case. A typical run gets 3 to 5 nudges.
