# Antigravity

Read AGENTS.md first, especially the section "Token and quota rules". They apply to every agy session.

## Token and quota rules (Antigravity / agy especially)

Learned 2026-12-01: a parallel swarm (coordinator, beam-fixer, bug-auditor, reviewer, devops) burned the whole five-hour Gemini quota in 15 minutes (248 model calls, then RESOURCE_EXHAUSTED 429). Never again.

- ONE agent at a time. No parallel subagents or swarms. Each agent resends its whole context on every call, so five in parallel cost far more than five times one.
- Every run has a concrete scope and a stop condition, for example "fix these three bugs, then stop". Never "work through the roadmap" or open-ended "fix everything".
- Use the cheapest model that can do the job (Hydrogen, then Argon). Neon is for short advice questions only, never for whole tasks or as a coordinator.
- Review happens after the build, sequentially, by a different model. It does not run in parallel with the build.
- Read only the files the task needs. Summarize once and don't re-read.
- If the quota hits 429 or RESOURCE_EXHAUSTED: stop, log it in docs/fixlog.md, and don't retry in a loop.
- A scope change means stop the running agents first, then start again with the new scope.
