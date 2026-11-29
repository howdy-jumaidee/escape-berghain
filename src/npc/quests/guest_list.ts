// Side quest & ending #243: guest list forger.
// Three regulars (bartender_bear, drag_oracle, lighting_tech) stamp your hoof on their `stamp` talk-back choice.
// With all three stamps, state.quests includes 'guest_list' and the front door bouncer lets you out into the GUEST LIST ending.
import { bus, state, type NpcId } from '../../contracts';

const STAMP_NPCS = new Set<NpcId>(['bartender_bear', 'drag_oracle', 'lighting_tech']);
const STAMPS_NEEDED = 3;

const stamps = new Set<NpcId>();

export function startGuestList(): void {
  bus.on('game:start', () => {
    if (!state.quests.includes('guest_list')) stamps.clear();
  });
}

export function grantGuestStamp(npcId: NpcId): void {
  if (!STAMP_NPCS.has(npcId) || stamps.has(npcId) || state.ending) return;
  stamps.add(npcId);
  const count = Math.min(STAMPS_NEEDED, stamps.size);
  bus.emit('ui:say', { key: `story:quests.guest_list.stamp.${count - 1}`, seconds: 4.5 });
  if (count >= STAMPS_NEEDED) {
    if (!state.quests.includes('guest_list')) state.quests.push('guest_list');
    bus.emit('quest:done', { id: 'guest_list' });
    bus.emit('crowd:cheer', {});
  }
}
