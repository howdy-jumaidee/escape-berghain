// Map reveals (issue #285): sole owner of state.reveals.
// Nothing sits on the minimap until someone tells you. Systems ask via `map:reveal`;
// this module upgrades state.reveals ('exact' beats 'area', never downgrades, ignores found memories),
// emits `map:revealed`, and shows the map area/exact caption from content/story.json.
import { bus, state } from '../contracts';

function hasRunProgress(): boolean {
  return state.fragments.length > 0 || state.zone !== 'main_hall' || state.floor !== 0 || state.passOuts > 0;
}

export function startReveals(): void {
  // Reset reveals on a new run; preserve them on Continue (where state already holds restored progress).
  bus.on('game:start', () => {
    if (!hasRunProgress()) state.reveals = {};
  });

  bus.on('map:reveal', ({ id, level }) => {
    if (state.ending) return;
    if (state.fragments.includes(id)) return;
    const cur = state.reveals[id];
    if (cur === 'exact' || cur === level) return;
    state.reveals[id] = level;
    bus.emit('map:revealed', { id, level });
    bus.emit('ui:say', { key: `story:map.${level}`, seconds: 3.5 });
  });
}
