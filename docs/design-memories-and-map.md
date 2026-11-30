# Design: seven memories, and a map that only knows what you've been told

Opus, Sunday 29 Nov. Dee's asks: more memories spread over rooms and floors, at least one in the darkroom, and memories should not sit on the minimap from the start because that kills the search. Talking to the right person should put them there.

## What the research says

Short version: don't hand out pins, hand out leads, and make each lead a little more precise than the last.

- **Pins everywhere make players follow icons instead of looking.** Breath of the Wild and Elden Ring are the usual reference: almost no quest markers, and players explore because they have to look ([GamesRadar](https://www.gamesradar.com/finally-zelda-breath-of-the-wild-fixes-open-worlds-by-not-telling-you-anything), [DualShockers](https://www.dualshockers.com/elden-rings-lack-of-map-markers-and-quest-log-has-made-for-a-freeing-experience/)). Ubisoft cut map icons in Assassin's Creed Shadows for the same reason ([Gamereactor](https://www.gamereactor.eu/assassins-creed-shadows-revamps-exploration-by-reducing-map-markers-1483803/)).
- **But no help at all frustrates people.** Elden Ring later added markers for NPC locations because players got lost ([PC Gamer](https://www.pcgamer.com/uk/elden-rings-npc-quest-markers-are-just-a-band-aid/)), and vague hints "sap the life" out of a world ([GamesRadar](https://www.gamesradar.com/whats-in-a-game-map-a-lot-actually-or-maybe-not-enough)).
- **A search circle beats a pin.** Tim Cain's take on quest markers: an area marker with a radius the designer controls covers every case. Big radius means "go look over there", tiny radius means a pin ([summary](https://turbo-wiki.pages.dev/tim-cain/ux-design/quest-markers)). Expeditions puts the target off-centre inside the circle so the player still has to search ([Saber docs](https://expeditions-guides.saber.games/map_modding/creating_a_map/objectives/objectives_in_expeditions/zone_search_area/)).
- **Direction before location.** Give a direction first, an exact place only if they're still stuck ([ConsolePulse](https://consolepulse.com/the-pulse/quest-markers-and-discovery)).
- **The map is what you know.** Outer Wilds' ship log fills in as you learn things from the world. It's a record of rumours, not a list of objectives ([GDC talk](https://gdcvault.com/play/1027008/Independent-Games-Summit-Sparking-Curiosity)).

Our version: **nothing on the map until someone tells you. A person gives you a search circle. Being stuck for a while, or asking again, sharpens it to a pin.** That also gives the talkable regulars a real job.

## Seven memories, every room

Ids don't change for the first five, so existing code keeps working. The order is `MEMORY_ORDER` in `src/contracts.ts`: 1, 2, 3, 4, then 6 and 7 in either order, then 5 last.

| Id | Memory | Where | Floor | Who knows |
|---|---|---|---|---|
| 1 | Glasses | Main hall, under the left speaker | 0 | The spirit guide tells you at the start (circle) |
| 2 | Wrist stamp | Your own leg (Q, with glasses) | | Nothing to map |
| 3 | Ticket 47 | Pillar by the bar | 0 | Bartender bear (circle). The herd sync beam (pin) |
| 4 | Keys | Coat check | 0 | Pin as soon as ticket 47 is found |
| 6 | **Your phone (new)** | Panorama Bar gallery | **1** | Lighting tech (circle) |
| 7 | **Your left shoe (new)** | A dead end deep in the darkroom labyrinth | 0, darkroom | Darkroom keeper (circle) |
| 5 | The bike riddle | Riddle horse, toilet corridor | 0 | The pup, once 6 and 7 are found (pin) |

The drag oracle's "read my cards" answer gives a circle for whatever is next. Guide nudges (#227): the first nudge on a step gives a circle, the second a pin.

The riddle horse now waits for 4, 6 and 7. All seven starts closing time; the full memory ending needs all seven.

## Map rules

- `state.reveals[id]` is `undefined`, `'area'` or `'exact'`. Only `src/game/` writes it, answering `map:reveal` (anyone can ask) with `map:revealed`. `'exact'` never goes back to `'area'`. It's saved with Continue.
- **Circle:** radius 9 m (1.5 cells), drawn as a soft dashed ring. Its centre is off the target by up to 4.5 m, the same offset for the whole run, so the memory is never in the middle. Floor-aware like everything else on the map.
- **Pin:** the existing memory blip.
- Found memories disappear from the map, as today.
- On reveal, a short caption: `story:map.area` or `story:map.exact`.
- The help box shows the "find next" hint text only once that memory is revealed. Before that: `story:help.ask` ("Nobody's told you where yet. Ask around.").
- Proximity cues stay: the ear shimmer near memories (#133) and the glow (#172) still help when you're close. That's the "subtle visual hint" layer the research recommends next to the map.

## Who builds what

- **Opus:** contracts (#282) and copy (#283), merged first.
- **Neon:** #284 the two new memories, their props and the seven-step chain. #285 the reveal system (game and npc).
- **Mistral:** #286 the map and the help box, plus the save.
