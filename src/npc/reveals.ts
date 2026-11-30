// Map reveal knowers (issue #285): NPCs and story beats tell you where memories are (circle, then pin).
// Talks to game/reveals.ts only through `map:reveal` on the bus.
import { bus, state, MEMORY_ORDER, type FragmentId, type NpcId, type RevealLevel } from '../contracts';

const REVEAL_SECTION = 'reveal';

function alreadyRevealedAt(id: FragmentId, level: RevealLevel): boolean {
  if (state.fragments.includes(id)) return true;
  const cur = state.reveals[id];
  return cur === 'exact' || cur === level;
}

function askReveal(id: FragmentId, level: RevealLevel, by: NpcId | 'spirit_guide' | 'guide', withLine = false): boolean {
  if (state.ending || alreadyRevealedAt(id, level)) return false;
  bus.emit('map:reveal', { id, level, by });
  if (withLine) {
    bus.emit('ui:say', { key: `story:${REVEAL_SECTION}.${id}`, seconds: 5 });
  }
  return true;
}

export function startNpcReveals(): void {
  let reveal4Timer = 0;

  bus.on('game:start', () => {
    clearTimeout(reveal4Timer);
    reveal4Timer = 0;
  });

  // Spirit guide on intro:land -> memory 1 (glasses) search circle, with reveal.1 line.
  bus.on('intro:land', () => {
    if (state.ending) return;
    askReveal(1, 'area', 'spirit_guide', true);
  });

  // Herd sync beam -> memory 3 (ticket 47) exact pin.
  bus.on('herd:synced', () => {
    if (!state.started || state.ending) return;
    askReveal(3, 'exact', 'herd', false);
  });

  // Finding ticket 47 (fragment 3) -> memory 4 (keys at coat check) exact pin + reveal.4 line.
  bus.on('fragment:found', ({ id }) => {
    if (id !== 3 || !state.started || state.ending) return;
    if (alreadyRevealedAt(4, 'exact')) return;
    bus.emit('map:reveal', { id: 4, level: 'exact', by: 'spirit_guide' });
    clearTimeout(reveal4Timer);
    reveal4Timer = window.setTimeout(() => {
      if (!state.ending && !state.fragments.includes(4)) {
        bus.emit('ui:say', { key: `story:${REVEAL_SECTION}.4`, seconds: 4.5 });
      }
    }, 6500);
  });

  // Knowers on face-to-face talk (npc:focus).
  bus.on('npc:focus', ({ npc }) => {
    if (!state.started || state.ending) return;
    switch (npc) {
      case 'bartender_bear':
        askReveal(3, 'area', 'bartender_bear', true);
        break;
      case 'lighting_tech':
        askReveal(6, 'area', 'lighting_tech', true);
        break;
      case 'darkroom_keeper':
        askReveal(7, 'area', 'darkroom_keeper', true);
        break;
      case 'pup':
        if (state.fragments.includes(6) && state.fragments.includes(7)) {
          askReveal(5, 'exact', 'pup', true);
        }
        break;
    }
  });

  // Drag oracle "Read my cards" -> search circle for the next missing memory in MEMORY_ORDER.
  bus.on('npc:choice-picked', ({ npc, choiceId }) => {
    if (!state.started || state.ending) return;
    if (npc !== 'drag_oracle' || choiceId !== 'next') return;
    const next = MEMORY_ORDER.find((id) => !state.fragments.includes(id));
    if (next !== undefined) {
      askReveal(next, 'area', 'drag_oracle', false);
    }
  });
}
