# Fixlog

One line per worked item. Format: item, branch, PR, result, owner.

- Mate run quest (#264): carry mechanic, 0-based thanks index, 5 m callout — already implemented and merged (PR #264, fix 1d1bfb5, merged 2026-11-29 21:27 UTC); verified in code and on origin/main, build green. Result: no changes required, already live. Mistral
- The ex quest (#266): offer only starts on first npc:talk, 20 s fail window, grabs ignored while talk lock held — already implemented and merged (PR #266, fix 34133e0, merged 2026-11-29 21:32 UTC); verified, build green. Result: no changes required, already live. Mistral
- Lost socks quest (#267): 0-based found index, quest:progress instead of localStorage, Continue keeps socks — already implemented and merged (PR #267, fix aa51e0c, merged 2026-11-29 21:28 UTC); verified, build green. Result: no changes required, already live. Mistral
- Speedrun timer (#270): best time only for real escape endings, continued runs never save or compare a best — already implemented and merged (PR #270, fix 6ee133f, merged 2026-11-29 21:28 UTC); verified, build green. Result: no changes required, already live. Mistral
- Remove Daily run feature (Dee request): deleted the title "Daily run" button (src/ui/speedrun.ts, src/ui/index.ts, .eb-daily CSS), the ?seed=daily branches (help hints, opening line, map run-seed, world fragment spots, daily badge), src/world/seed.ts, and the first_daily / hints_daily / speedrun.daily / badges.daily text keys — branch remove-daily-run, merged to main; `npm run build` green and the production bundle has zero "daily" references. Result: feature fully removed. Mistral
