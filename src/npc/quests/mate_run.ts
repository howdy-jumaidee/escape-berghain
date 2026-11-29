// Quest: the Mate run (#240). Three dehydrated dancers, one per zone (main hall, bar, Panorama Bar),
// droop in the crowd. Space next to one: they ask for a Mate. Your next Mate pickup goes to them
// instead of you. All three rehydrated: quest:done and a horse head back (heads:claim).
// Text keys live in content/story.json under story:quests.mate_run.*.
import { bus, state, cellCenter, TRIP_MAX, type QuestId } from '../../contracts';
import { level } from '../../data';
import type { Crowd } from '../crowd';

const ID: QuestId = 'mate_run';
/** One droopy dancer per zone, marked near each zone's spawn cell. Panorama Bar is upstairs (floor 1). */
const ZONE_SPOTS: { cell: [number, number]; floor: number }[] = [
  { cell: level.spawns.main_hall, floor: 0 },
  { cell: level.spawns.bar_cloakroom, floor: 0 },
  { cell: level.spawns.panorama_bar, floor: 1 },
];
const ASK_WINDOW_MS = 8000;
const TALK_RANGE = 3.2;
/** Mate relief is +30 in fx/trip.ts; giving the Mate away means you don't get it, so put it back. */
const MATE_RELIEF = 30;

export function startMateRun(crowd: Crowd): void {
  interface Dancer {
    i: number;
    x: number;
    z: number;
    floor: number;
    askingUntil: number;
    served: boolean;
  }
  const dancers: Dancer[] = [];

  bus.on('game:start', () => {
    dancers.length = 0;
    for (const { cell, floor } of ZONE_SPOTS) {
      const c = cellCenter(cell[0], cell[1]);
      // Galleries are sparser than the dance floor: widen the search until a dancer is found.
      let i = -1;
      for (const r of [9, 20, 45]) {
        i = crowd.setDroop(c.x, c.z, r, true, floor);
        if (i >= 0) break;
      }
      const p = crowd.dancerPos(i);
      if (i >= 0 && p) dancers.push({ i, x: p.x, z: p.z, floor, askingUntil: 0, served: false });
    }
  });

  let px = 0;
  let pz = 0;
  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
  });

  const near = (d: Dancer) => state.floor === d.floor && Math.hypot(d.x - px, d.z - pz) < TALK_RANGE;

  // Space next to a droopy dancer: they ask.
  bus.on('player:grab', () => {
    if (state.ending || state.quests.includes(ID)) return;
    for (const d of dancers) {
      if (d.served || !near(d)) continue;
      d.askingUntil = performance.now() + ASK_WINDOW_MS;
      bus.emit('ui:say', { key: 'story:quests.mate_run.ask', seconds: 4 });
      return;
    }
  });

  // A Mate pickup while one is asking goes to them, not to you.
  bus.on('item:consumed', ({ item }) => {
    if (item !== 'mate' || state.ending || state.quests.includes(ID)) return;
    const now = performance.now();
    const d = dancers.find((dd) => !dd.served && dd.askingUntil > now && near(dd));
    if (!d) return;
    d.served = true;
    d.askingUntil = 0;
    crowd.setDroop(d.x, d.z, 9, false, d.floor);
    const served = dancers.filter((dd) => dd.served).length;
    bus.emit('ui:say', { key: `story:quests.mate_run.thanks.${Math.min(served, 3)}`, seconds: 4 });
    // You gave it away: the trip relief goes back.
    state.trip = Math.min(TRIP_MAX, state.trip + MATE_RELIEF);
    bus.emit('trip:changed', { trip: state.trip });
    if (served >= dancers.length && dancers.length > 0) {
      state.quests.push(ID);
      bus.emit('ui:say', { key: 'story:quests.mate_run.done', seconds: 6 });
      bus.emit('quest:done', { id: ID });
      bus.emit('heads:claim', { by: ID });
    }
  });
}
