// Quest: the Mate run (#240). Three dehydrated dancers, one per zone (main hall, bar, Panorama Bar),
// droop in the crowd. Space on one: they wait for a Mate. Your next Mate pickup anywhere goes into
// your pocket instead of your mouth. Space on a waiting dancer with a pocketed Mate delivers it.
// All three rehydrated: quest:done and a horse head back (heads:claim).
// Text keys live in content/story.json under story:quests.mate_run.* (this PR adds `pocketed`).
import { bus, state, cellCenter, TRIP_MAX, type QuestId } from '../../contracts';
import { level } from '../../data';
import type { Crowd } from '../crowd';

const ID: QuestId = 'mate_run';
/** One droopy dancer per zone, marked near each zone's spawn cell. Panorama Bar is upstairs (floor 1). */
const ZONE_SPOTS: { cell: [number, number]; floor: number }[] = [
  { cell: level.spawns.main_hall, floor: 1 },
  { cell: level.spawns.bar_cloakroom, floor: 0 },
  { cell: level.spawns.panorama_bar, floor: 1 },
];
const TALK_RANGE = 3.2;
const CALLOUT_RANGE = 5;
const CALLOUT_COOLDOWN_MS = 60000;

export function startMateRun(crowd: Crowd): void {
  interface Dancer {
    i: number;
    x: number;
    z: number;
    floor: number;
    waiting: boolean;
    served: boolean;
    lastCallout: number;
  }
  const dancers: Dancer[] = [];
  let pocketedMate = false;
  let pendingPocket = false;
  let lastTrip = state.trip;

  bus.on('game:start', () => {
    dancers.length = 0;
    pocketedMate = false;
    pendingPocket = false;
    lastTrip = state.trip;
    for (const { cell, floor } of ZONE_SPOTS) {
      const c = cellCenter(cell[0], cell[1]);
      // Galleries are sparser than the dance floor: widen the search until a dancer is found.
      let i = -1;
      for (const r of [9, 20, 45]) {
        i = crowd.setDroop(c.x, c.z, r, true, floor);
        if (i >= 0) break;
      }
      const p = crowd.dancerPos(i);
      if (i >= 0 && p) dancers.push({ i, x: p.x, z: p.z, floor, waiting: false, served: false, lastCallout: -Infinity });
    }
  });

  let px = 0;
  let pz = 0;
  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
    // Callout: come within ~5 m of a droopy dancer and they ask (once per dancer per minute).
    const now = performance.now();
    for (const d of dancers) {
      if (d.served || now - d.lastCallout < CALLOUT_COOLDOWN_MS) continue;
      if (state.floor === d.floor && Math.hypot(d.x - px, d.z - pz) < CALLOUT_RANGE) {
        d.lastCallout = now;
        d.waiting = true;
        bus.emit('ui:say', { key: 'story:quests.mate_run.ask', seconds: 4 });
      }
    }
  });

  const near = (d: Dancer) => state.floor === d.floor && Math.hypot(d.x - px, d.z - pz) < TALK_RANGE;

  bus.on('trip:changed', ({ trip }) => {
    // A pocketed Mate: fx already took the relief off trip inside its own item:consumed handler.
    // Put exactly that amount back, whatever Mate is tuned to these days.
    if (pendingPocket && trip < lastTrip) {
      pendingPocket = false;
      state.trip = Math.min(TRIP_MAX, state.trip + (lastTrip - trip));
      lastTrip = state.trip;
      bus.emit('trip:changed', { trip: state.trip });
      return;
    }
    lastTrip = trip;
  });

  // A Mate pickup while a dancer is waiting goes into your pocket, not your mouth.
  bus.on('item:consumed', ({ item }) => {
    if (item !== 'mate' || state.ending || state.quests.includes(ID)) return;
    if (pocketedMate || !dancers.some((d) => d.waiting && !d.served)) return;
    pocketedMate = true;
    pendingPocket = true; // the trip:changed listener puts the relief back by the measured amount
    bus.emit('ui:say', { key: 'story:quests.mate_run.pocketed', seconds: 4 });
  });

  // Space on a droopy dancer marks them waiting; Space on a waiting dancer with a pocketed Mate delivers.
  bus.on('player:grab', () => {
    if (state.ending || state.quests.includes(ID)) return;
    for (const d of dancers) {
      if (d.served || !near(d)) continue;
      if (pocketedMate) {
        d.served = true;
        d.waiting = false;
        pocketedMate = false;
        crowd.clearDroop(d.i);
        const served = dancers.filter((dd) => dd.served).length;
        bus.emit('ui:say', { key: `story:quests.mate_run.thanks.${Math.min(served - 1, 2)}`, seconds: 4 });
        if (served >= dancers.length && dancers.length > 0) {
          state.quests.push(ID);
          bus.emit('ui:say', { key: 'story:quests.mate_run.done', seconds: 6 });
          bus.emit('quest:done', { id: ID });
          bus.emit('heads:claim', { by: ID });
        }
      } else {
        d.waiting = true;
        bus.emit('ui:say', { key: 'story:quests.mate_run.ask', seconds: 4 });
      }
      return;
    }
  });
}
