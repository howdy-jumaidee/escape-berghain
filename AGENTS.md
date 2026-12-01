# Escape Berghain: rules for agents and humans

Zed, Cursor and the Grok bots all read this file. Follow it exactly.

## Read first

1. `docs/PLAN.md` for the game, the story and who owns what
2. `ROADMAP.md` for the current phase and what is in scope right now
3. `src/contracts.ts` for the shared state, types and events

## Tools on this team

| Tool | Who | How it connects |
|---|---|---|
| Zed (Opus, Gemini Neon, SuperGrok, Mistral) | Dee | Clone of this repo. Zed reads this file |
| Cursor | Emma | Clone of this repo. Cursor reads this file and `.cursor/rules/` |
| Grok bots | Night shift | Clone of this repo, `night-shift` issues only |
| Lovable | Robin | **Not on this repo.** Lovable can't import an existing repo and always syncs to `main`, which would skip every check here. Robin's pitch site is a separate Lovable project with its own repo. Robin edits game text in `content/` through the GitHub website (pencil icon, "Create a new branch", open PR) |
| GitHub website | Anyone | Small edits to `content/` and docs. Always choose "Create a new branch" when committing |

## Branches

```
main   production. Vercel deploys it as the live game. Demo runs from here.
dev    integration. Everything merges here first.
<issue>-<short-name>       feature work, e.g. 12-security-patrols
fix/<issue>-<short-name>   bug fixes, e.g. fix/31-horse-stuck-on-pillar
```

- Always start from the latest `dev`: `git switch dev && git pull && git switch -c <branch>`
- One issue, one branch, one pull request into `dev`
- Never commit or push to `main` or `dev` directly. Branch protection blocks it anyway
- If `dev` moved, merge it into your branch, don't rebase: `git pull --no-rebase origin dev`, fix any conflicts, commit, then a plain `git push`. Never rebase or force push a branch that's already on GitHub: it rewrites history, and agent tools stop to ask a human every time. PRs are squash merged into `dev`, so the merge commits never show up there
- Never run `git push --force` or `--force-with-lease`. If a push is rejected, `git pull --no-rebase` first
- Keep PRs small. One system per PR

## Before you push

Run both. Do not push if either fails.

```
npm run build      # type check + production build
npm run dev        # open it, walk around for 30 seconds, check the console has no errors
```

## Pull requests

- Target branch: `dev`
- Fill in the PR template, including the issue number (`Closes #12`)
- CI runs `npm ci && npm run build` on every PR. Red CI means not mergeable
- Vercel posts a preview link. Somebody plays it before merge

## Review and merge (the gate)

The loop runs without Dee. **From 1 Dec until Saturday 5 Dec, SuperGrok (Zed) is the orchestrator** while Claude's weekly quota resets: it files issues, does the hard tasks, hands the rest to Mistral, reviews, merges and releases. Claude takes the role back on Saturday. Dee steps in for direction, not for every merge. The current queue is at the top of `ROADMAP.md`.

Nothing merges without:

1. **CI green**
2. **A review by someone other than the author**, posted on the PR as `Grok review: approve` / `Mistral review: approve` or `... changes needed` plus reasons:
   - **Mistral's PRs:** SuperGrok reviews and merges them
   - **SuperGrok's PRs:** Mistral reviews against the checklist, SuperGrok merges after the approval
   - **`src/contracts.ts`, the main story chain (memories, endings), bugs Dee reported:** SuperGrok reviews; if SuperGrok wrote it, Mistral reviews and Dee gets a note
3. **Evidence in the PR:** what was tested, and screenshots for anything visual. A reviewer can ask for them instead of running the game

Review checklist:
- Only touches folders named in the issue
- Does not edit `src/contracts.ts` (unless the PR is from the orchestrator and says so)
- Systems talk only through `bus` from `contracts.ts`, no direct imports between system folders and no `window` CustomEvents
- No hardcoded player facing text, it lives in `content/*.json` (text arrays index from 0)
- Missing models fall back to a grey box, nothing crashes on a 404
- No secrets, keys or tokens in the diff
- The "Done when" test from the issue passes

Merge style: squash merge into `dev`. Delete the branch after.

## When a builder runs out of quota

Neon, Mistral and Grok all have usage limits. When one runs out, the others keep the queue moving.

- **Claim before you start.** Comment `Claimed by <name>` on the issue (or the PR you're fixing) when you start, so nobody doubles up. Re-read this file at the start of every queue loop.
- **Out of quota mid-task:** push what you have to your branch as a draft commit if you still can. Nothing else is needed; the claim goes stale on its own.
- **Stale claim = up for grabs.** If an issue has a claim but no pushed commit for **45 minutes**, or a "changes needed" review has had no push for **45 minutes**, another builder whose own queue is empty may take it over: comment `Taking over from <name> (stale)`, continue on the same branch if one exists, and say so in the PR.
- **One at a time, then hand back.** A stand-in only holds **one** taken-over task at a time and finishes it (PR opened, or the review fix pushed). It never re-labels the issue: labels stay with the original owner (`gemini`, `mistral`). After finishing, the stand-in goes back to its own queue first and only takes another stale task if its own queue is empty.
- **The owner comes back:** when the original builder has quota again, it works its own labelled issues as usual and simply skips anything with a fresh `Taking over` comment (pushed in the last 45 minutes). Everything else is theirs again automatically.
- **Folders still apply.** A takeover never touches a folder the new builder is banned from (Mistral never edits `src/player/`, `src/fx/` or `src/look/`). Leave those for the original owner.
- **Reviews:** nobody reviews their own work, also when someone is out of quota. The PR waits.
- **Everyone out:** the queue waits on GitHub. Nobody needs to do anything; the loops pick it up when quotas reset.

## Promoting dev to main

The orchestrator promotes `dev` to `main` after a merge round, once `dev` builds and passes a short smoke test (title, play, one catch, no console errors). Dee doesn't need to say "go live" each time. Vercel deploys production.

`main` holds squash promotions, so a plain merge conflicts. In a temporary worktree:

```
git fetch && git worktree add -b release-<name> /tmp/eb-release origin/main && cd /tmp/eb-release
git merge -s ours --no-commit origin/dev && git read-tree -u --reset origin/dev
git commit -m "Release: <what>" && git push -u origin release-<name>
gh pr create --base main --fill      # squash merge when checks are green
```

## Testing in the real game

Emitting bus events is not a test. Three PRs passed that way and were broken in the game (invisible pickups, an unreachable pickup, sliders overwritten). Walk or teleport there and look. Headless Chrome needs `--use-angle=metal`; open `?debug&skip` and use `window.eb` (`state`, `bus`, `horse`, `player:teleport`). The turbine hall dance floor is raised to y = 9 (`danceFloorY` in `src/npc/dance-floor.ts`), and floor 1 only has the decks in `src/world/galleries.ts`.

## Saving quota

No background watchers. Review from the diff and the PR's evidence; run the game for world, npc, game, player or look changes. Read only the files you need.

## Bugs

Every bug is a GitHub issue labelled `bug`, with steps to reproduce. This week SuperGrok runs the bug bash (Neon is out) and gives simple ones to Mistral with the `mistral` label. Fixes go on `fix/` branches and get a review from someone else.

## Who builds what

| Model | Work |
|---|---|
| SuperGrok (until 5 Dec) | Orchestrates, writes `contracts.ts` and `main.ts`, hard tasks, `src/world/`, `src/npc/`, `src/game/`, reviews, releases |
| Gemini Neon | Out this week. Normally `src/player/`, `src/fx/` |
| Claude (Opus or Sonnet) | Back as orchestrator on Saturday 5 Dec |
| Mistral 4 Le Chonk | Simpler work: `src/ui/`, `src/audio/`, side quests, and bugs the orchestrator assigns (the issue names the folders). Reviews SuperGrok's PRs |
| Grok bots (night) | Only issues labelled `night-shift`. PR into `dev`, never merge |
| Emma (Cursor, Blender) | `public/models/`, `public/textures/`, `src/look/`, `levels/` |
| Robin | `content/`, playtests, pitch |

## Ownership

| Folder | Owner |
|---|---|
| `src/contracts.ts`, `src/main.ts` | Dee, orchestrator only |
| `src/player/`, `src/fx/`, `src/world/`, `src/npc/`, `src/game/`, `src/ui/`, `src/audio/` | Dee |
| `src/look/`, `public/models/`, `public/textures/`, `levels/` | Emma |
| `content/` | Robin |

## Code rules

- Three.js, TypeScript strict. No new dependencies without asking Dee in the issue
- All player facing text in `content/*.json`
- Models load through `placeModel()` in `src/look/models.ts` from `public/models/<name>.glb`. Missing model means a grey box of the same size, never a crash
- Check any model at `http://localhost:5173/?viewer=<name>`: size in metres, triangle count, next to a 1.8 m human
- 1 unit = 1 metre
- Placeholder art is fine. Rectangles are fine
- No real brand logos, no real people's names in game

## Night bots

Allowed: issues labelled `night-shift`.
Not allowed: `src/player/`, `src/fx/`, `src/look/`, `src/contracts.ts`, `src/main.ts`, `public/models/`.
Open a PR into `dev`. Never merge. Leave a short note in the PR on what you tested.

## Token and quota rules (Antigravity / agy especially)

Learned 2026-12-01: a parallel swarm (coordinator, beam-fixer, bug-auditor, reviewer, devops) burned the whole five-hour Gemini quota in 15 minutes (248 model calls, then RESOURCE_EXHAUSTED 429). Never again.

- ONE agent at a time. No parallel subagents or swarms. Each agent resends its whole context on every call, so five in parallel cost far more than five times one.
- Every run has a concrete scope and a stop condition, for example "fix these three bugs, then stop". Never "work through the roadmap" or open-ended "fix everything".
- Use the cheapest model that can do the job (Hydrogen, then Argon). Neon is for short advice questions only, never for whole tasks or as a coordinator.
- Review happens after the build, sequentially, by a different model. It does not run in parallel with the build.
- Read only the files the task needs. Summarize once and don't re-read.
- If the quota hits 429 or RESOURCE_EXHAUSTED: stop, log it in docs/fixlog.md, and don't retry in a loop.
- A scope change means stop the running agents first, then start again with the new scope.
