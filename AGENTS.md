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

The loop runs without Dee. Since 29 Nov evening, Opus (Claude Code) orchestrates: files issues, reviews, merges and releases. Dee steps in for direction, not for every merge.

Nothing merges without:

1. **CI green**
2. **A review by someone other than the author**, posted on the PR as `Opus review: approve` / `Neon review: approve` or `... changes needed` plus reasons:
   - **Mistral's PRs:** Neon reviews and merges them
   - **Neon's PRs:** Opus reviews and merges them
   - **Anything touching `src/contracts.ts`, the main story chain (memories, endings) or a bug Dee reported:** Opus
   - Either reviewer can hand a PR to Opus with a comment if it looks risky
3. **Evidence in the PR:** what was tested, and screenshots for anything visual. A reviewer can ask for them instead of running the game

Review checklist:
- Only touches folders named in the issue
- Does not edit `src/contracts.ts` (unless the PR is from Opus and says so)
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
- **Reviews:** if Neon is out, Mistral's PRs wait. After 45 minutes without a Neon review, Opus reviews and merges them. Nobody reviews their own work.
- **Everyone out:** the queue waits on GitHub. Nobody needs to do anything; the loops pick it up when quotas reset.

## Promoting dev to main

Opus promotes `dev` to `main` when a planned batch is merged and `dev` builds and boots clean (a short smoke test: title, play, one catch, no console errors). Dee doesn't need to say "go live" each time. Vercel deploys production.

## Bug squad: Gemini Neon

Gemini Neon checks and fixes bugs.

- Every bug is a GitHub issue labelled `bug`, with steps to reproduce and the preview link
- Neon picks up `bug` issues, reproduces, fixes on a `fix/` branch, opens a PR into `dev`
- Bug bash at each phase gate: pull `dev`, run `npm run build`, play the preview, read the browser console, list every error and broken interaction as issues, fix what is small, label the rest `bug`
- Opus still reviews Neon's fixes. Nobody reviews their own work

## Who builds what

| Model | Work |
|---|---|
| Opus (Zed, Dee) | Orchestrates, writes `contracts.ts` and `main.ts`, reviews every PR, integrates |
| Gemini Neon | Complex systems: `src/player/`, `src/fx/`. Bug squad |
| SuperGrok | Medium systems: `src/world/`, `src/npc/`, `src/game/` |
| Mistral 4 Le Chonk | Easy work: `src/ui/`, `src/audio/` |
| Grok bots (night) | Only issues labelled `night-shift`. PR into `dev`, never merge |
| Emma (Cursor, Blender) | `public/models/`, `public/textures/`, `src/look/`, `levels/` |
| Robin | `content/`, playtests, pitch |

## Ownership

| Folder | Owner |
|---|---|
| `src/contracts.ts`, `src/main.ts` | Dee, Opus only |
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
