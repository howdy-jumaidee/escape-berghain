# DevOps, CI/CD, and Rollback Runbook

Operational guide for Escape Berghain: what runs on every PR, how `dev` ships to `main`, and how to roll back production if a release breaks.

## 1. CI/CD pipeline on every PR

Every pull request targeting `dev` or `main` (and every push to those branches) runs two automated tracks.

### GitHub Actions (`CI` workflow, `build` job)

Defined in `.github/workflows/ci.yml`. Runs on `ubuntu-latest` with Node 22 and npm caching (older runs for the same ref are cancelled automatically):

1. `npm ci` installs locked dependencies.
2. `npm run lint` (`scripts/lint.mjs`) runs five static checks:
   - `scripts/check-content.mjs` verifies every `story:*` and `npcs:*` key referenced in `src/` exists in `content/`.
   - Parses every `.json` file in `content/` and `levels/` to catch syntax errors.
   - Runs `tsc --noEmit` for strict TypeScript type-checking.
   - Checks `git ls-files` to guarantee no `.env` or `.env.*` files (except `.env.example`) are tracked.
   - Scans `src/` to block `window.dispatchEvent(new CustomEvent(...)` so systems only talk through `bus` in `src/contracts.ts`.
3. `npm test` (`scripts/test.mjs`) runs fast unit and data-integrity checks on `levels/` and `content/` (grid dimensions, legend coverage, zone bounds, walkable spawns, required story and NPC keys). Does not require `dist/`, so it runs before the build.
4. `npm run build` runs `node scripts/check-content.mjs && tsc --noEmit && vite build` and writes the production bundle to `dist/`.
5. `npm run test:smoke` (`scripts/smoke-test.mjs`) boots a local `vite preview` server against `dist/` and drives headless Chrome over CDP (Node 22 native `WebSocket` and `fetch`, `--use-angle=swiftshader` on Linux CI, `--use-angle=metal` on macOS):
   - Loads `/` and checks HTTP 200 plus a non-zero `<canvas>`.
   - Loads `/?debug&skip`, waits for `window.eb` playing state, verifies Floor 1 (`floor === 0`, `y < 1.5`), and presses `KeyW`.
   - Places the horse on Floor 2 (`floor === 1`, `y = 9`) at both the south deck landing `(15, 51)` and the dance floor `(30, 30)`, presses `KeyW`, and verifies the horse stays on Floor 2 (`y >= 8`).
   - Fails on any `console.error`, uncaught `pageerror`, HTTP `>= 400` response, or failed network request.
6. `Guard contracts.ts` runs on PRs opened by anyone other than the repository owner and fails if `src/contracts.ts` was modified.

### Vercel preview deployments

`vercel.json` configures automatic Git deployments:

- `main`: enabled (production).
- `dev`: disabled (avoids extra preview builds on integration merges).
- `worktree-*`: disabled.
- All other branches (feature, fix, docs PR branches): enabled, so every PR gets a Vercel preview URL automatically.

## 2. Branch protection and release flow

### Branch rules

- `main` is protected. Direct commits, direct pushes, and force pushes are blocked.
- Changes reach `main` only via a PR with a green `build` status check and an approved review from someone other than the builder (different model or reviewer).
- Feature and bugfix PRs target `dev` first. Once `dev` builds cleanly and passes checks, the orchestrator promotes `dev` to `main`.

### Promoting `dev` to `main`

Because PRs into `main` are squash-merged, `main` and `dev` have diverged commit histories and a standard merge conflicts. Promote `dev` using a temporary worktree with `merge -s ours` and `read-tree` so the release branch shares `origin/main` history while matching `origin/dev` file-for-file:

```bash
git fetch origin
git worktree add -b release-<name> /tmp/eb-release origin/main
cd /tmp/eb-release
git merge -s ours --no-commit origin/dev
git read-tree -u --reset origin/dev
git commit -m "Release: <what>"
git push -u origin release-<name>
gh pr create --base main --fill
```

Wait for CI (`build`) to turn green and get a review approval, then squash-merge the PR into `main`. Remove the temporary worktree afterward:

```bash
cd -
git worktree remove /tmp/eb-release
```

### Production deploys

Merging into `main` automatically triggers:

- **Vercel Production:** deploys to `https://escapeberghain.dev` (and `https://escape-berghain.vercel.app`).
- **GitHub Pages backup:** `.github/workflows/pages.yml` builds `main` with `npm run build -- --base=/escape-berghain/` and publishes to `https://howdy-jumaidee.github.io/escape-berghain/` so a live mirror stays available if Vercel is rate-limited.

## 3. Production smoke test

Run the headless Chrome smoke test directly against production immediately after every deploy to `main`:

```bash
npm run test:smoke -- https://escapeberghain.dev
```

This skips `vite preview` and runs the same canvas, Floor 1, Floor 2, and zero-error checks against the live site. Run it from a shell with network access and Node 22 + Chrome/Chromium installed.

## 4. Rollback runbook

Pick the path that fits the situation. If players are hitting a broken live build right now, use Path 1 first to restore `https://escapeberghain.dev` in seconds, then follow up with Path 2 so git matches production.

### Path 1: Fast rollback (Vercel instant promote)

Restores the previous working build on `https://escapeberghain.dev` without waiting for a new build.

1. List the latest deployments and identify the last known-good Production URL:
   ```bash
   vercel ls --limit 10
   ```
2. Promote that deployment to production:
   ```bash
   vercel promote <deployment-url>
   ```
   (Alternatively, open the project in the Vercel dashboard, find the last known-good Production deployment, and click **Promote to Production**.)
3. Verify production immediately:
   ```bash
   npm run test:smoke -- https://escapeberghain.dev
   ```
4. Follow up with Path 2 (or a fix PR) so the broken code on `main` does not get redeployed on the next merge.

### Path 2: Git rollback (revert on `main`)

Cleanly reverts the bad release in git and redeploys both Vercel and GitHub Pages.

1. Branch off the current `origin/main`:
   ```bash
   git fetch origin
   git checkout -b fix/revert-<short-name> origin/main
   ```
2. Revert the bad commit on `main`:
   - For a squash-merged commit (standard on `main`):
     ```bash
     git revert <bad-merge-sha> --no-edit
     ```
   - If the target commit is a true merge commit:
     ```bash
     git revert -m 1 <bad-merge-sha> --no-edit
     ```
3. Push the branch and open a PR targeting `main`:
   ```bash
   git push -u origin fix/revert-<short-name>
   gh pr create --base main --fill
   ```
4. Wait for green CI (`build`) and an approved review, then squash-merge into `main`.
5. Once Vercel finishes deploying, run the production smoke test:
   ```bash
   npm run test:smoke -- https://escapeberghain.dev
   ```
6. **Sync `dev`:** open a PR against `dev` that applies the same revert (or fixes the root cause) so the next `dev` to `main` release does not re-introduce the bug.

### If rollback fails

Stop immediately. Do not retry destructive git commands or force-push `main`.

1. Capture the exact command output and error message.
2. Note the bad commit SHA on `main` and the last known-good deployment URL from `vercel ls --limit 10`.
3. Alert Dee immediately with those details (and check whether the GitHub Pages mirror `https://howdy-jumaidee.github.io/escape-berghain/` is also affected).
