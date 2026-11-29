# Design: make the inside feel like the real Berghain

Opus, Sunday 29 Nov 2026. Dee: the toilets are huge and don't look like the real thing; make the entrance, dance floors and toilets follow the real club (Dee pointed to the 2019 Minecraft recreation). Keep our concrete, our textures and the high ceiling.

## The goal

**By Friday 4 Dec 2026, someone who has been to Berghain walks the club and recognises the route without the map:** queue and door → Kassa (stamp) → Garderobe → up the stairs → the turbine hall dance floor with its speaker stacks → the cramped unisex toilets → up to Panorama Bar and its shutters.

Measured by:
- Rooms come in the real order, on the real levels (ground, Berghain floor, Panorama Bar)
- The toilets fit in **2 cells or less** (today: 20 cells, 30 × 24 m)
- Every memory, quest, NPC and pickup is still reachable, and a full run still takes 10 to 15 minutes
- Robin plus one Berghain regular playtest it and name at least 5 of the 7 rooms unprompted

## What the real club is like (sources)

- **Ground floor:** the ticket booth (Kassa), then a large entry hall with the coat check, a bar area and a large darkroom ([Slow Travel Berlin](https://www.slowtravelberlin.com/berghain-panorama-bar/)). Some visitors describe quieter toilets, concrete sofas and a bar around the Säule ([note.com guide](https://note.com/berlinlifehack/n/nbcd74a8f4fa8?hl=en)).
- **Berghain floor:** the former turbine room, about 18 m to the ceiling, a dance floor for ~500 people, two bars, another darkroom, a mezzanine with an ice cream bar, and large unisex bathrooms ([Slow Travel Berlin](https://www.slowtravelberlin.com/berghain-panorama-bar/), [Wikipedia](https://en.wikipedia.org/wiki/Berghain)). The darkroom entrance hides behind a stack of speakers, under the stairs up to Panorama Bar.
- **Panorama Bar:** the upper floor. A hallway branches off to another bar, a smoking area, the Panorama Bar bathrooms, and alcoves made from old storage lockers ([Slow Travel Berlin](https://www.slowtravelberlin.com/berghain-panorama-bar/), [DJ Mag](https://djmag.com/news/heres-what-berlins-berghain-really-looks-inside)).
- **Toilets:** five or more bathrooms in the building, with queues of up to 30 minutes for a stall ([Culture Trip](https://theculturetrip.com/europe/germany/articles/10-types-of-people-youre-bound-to-bump-into-in-berghain)). Small, busy and loud, never a big room.
- **The Minecraft recreation** (Reddit user u/throwawayforlewdstuf, June 2019) walks the gravel path, entrance and lobby, the bars, chill-out areas, toilets, and the Berghain, Panorama Bar and Säule floors ([Mixmag](https://mixmag.net/read/berghain-minecraft-virtual-tour-news), [The Architect's Newspaper](https://www.archpaper.com/2019/06/berghain-minecraft/)). Opus couldn't watch the video itself (Facebook, no frames), so screenshots of the rooms from it are welcome as reference for Neon and Emma.

## The Minecraft recreation, what we know so far

- The walkthrough is on YouTube: https://youtu.be/Oi8FZ93ghu4 (original post: https://www.reddit.com/r/Techno/comments/bwe8fn/i_built_berghain_in_minecraft/).
- Order of the tour, per Dazed: queue → stamp room → Eisbar → Säule chill-out room → main dance floor. It also shows the entrance door, Garderobe, toilets, darkrooms, Panorama Bar and the Säule floor ([Dazed](https://www.dazeddigital.com/life-culture/article/44705/1/someones-made-a-minecraft-version-of-berghain-berlin-club-reddit), [VICE](https://www.vice.com/de/article/video-genie-baut-berghain-in-minecraft-nach/), [CDM](https://cdm.link/accurate-minecraft-berghain/)).
- Very high ceiling on the main floor; built from hard-edged blocks, no curves. The builder had help with floor plans and said a few spots were unfinished.
- No article gives room sizes, the toilet layout or where the bars and speakers stand. **Neon watches the video and writes the room-by-room reference first (#306)**, and #298 to #300 build from that.

## What changes, in three phases

Today everything is one ground floor: the front door opens straight into the main hall, the coat check shares a room with the bar, the toilets are a 30 × 24 m room with 3 cubicles, and Panorama Bar sits on the ground floor's south side.

**Phase A: the ground floor journey (Neon, #298).** In the same grid and engine:
- The front door opens into a short **Kassa** passage (a booth with a window, where the stamp happens), then the **Garderobe hall** with the coat check counter, concrete benches and the **Säule** (a pillar with a bar wrapped around it)
- **Stairs up** from the Garderobe hall to the dance floor, which becomes the first floor at 9 m. The ceiling above it stays high
- The darkroom maze is entered from the ground floor, off the Garderobe hall, as in the real club

**Phase B: the Berghain floor (Neon, #299).**
- The turbine hall dance floor: DJ booth, **speaker stacks** on both sides, **two bars** along the walls
- **Toilets:** a narrow unisex washroom off the dance floor, max 2 cells: a row of 5 or 6 stalls on one side, a long steel trough sink with a mirrorless wall on the other, and a queue that spills into the hallway (the toilet queue crowd already exists)
- The darkroom's second entrance **behind the speaker stack, under the stairs** up to Panorama Bar
- The ice cream bar on a mezzanine (the ice cream horse lives here)

**Phase C: Panorama Bar upstairs (Neon, #300).**
- Panorama Bar as its own floor above the dance floor, with the **shutters** (they already open in the morning), a bar, a hallway to a **smoking area**, **locker alcoves** and small bathrooms
- The back exit route runs from here

**Mistral (#301):** the minimap and zone names for the new rooms, the audio zone mix per room (muffled bass in the toilets and the Garderobe, house music upstairs).

## Rules for the rebuild

- **Emma owns `levels/` and the look.** Neon builds, Emma reviews level changes before Opus merges. Keep our concrete, textures, haze and lighting.
- **Nothing gets lost:** each phase PR includes a table of every memory, NPC, quest spot, pickup and patrol that moved (old cell → new cell), and the "Done when" checks they're all reachable.
- **New zones need a contracts change** (`ZoneId`). Opus writes it together with the phase that needs it.
- **Order:** start after the seven-memory set (#284, #285, #286) is merged, since that work places memories by cell.
