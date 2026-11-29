// Quest: stop the guy texting his ex (#241). The toilet-queue philosopher keeps ranting about her.
// Space near him: he offers (the_ex.offer). Space again within 3 s of one of his rant lines: you grab
// the phone (the_ex.grabbed). Hand it to coat check: the_ex.done, trip -15, quest:done.
// Too slow after a rant and he sends it: the_ex.sent, quest failed for this run.
// Text keys live in content/story.json under story:quests.the_ex.*.
import { bus, state, cellCenter, type QuestId } from '../../contracts';
import { level } from '../../data';

const ID: QuestId = 'the_ex';
const RANT_WINDOW_MS = 3000;
const RANGE = 3.5;
const TRIP_REWARD = 15;

function npcCell(id: string): [number, number] | null {
  const n = level.npcs.find((e) => e.id === id);
  return n ? (n.cell as [number, number]) : null;
}

export function startTheEx(): void {
  const phCell = npcCell('philosopher');
  const ccCell = npcCell('coat_check');
  if (!phCell || !ccCell) return;
  const ph = cellCenter(phCell[0], phCell[1]);
  const cc = cellCenter(ccCell[0], ccCell[1]);

  let lastRant = -Infinity;
  let phoneTaken = false;
  let failed = false;
  let failTimer = 0;

  bus.on('game:start', () => {
    lastRant = -Infinity;
    phoneTaken = false;
    failed = false;
    clearTimeout(failTimer);
    failTimer = 0;
  });

  // His rant lines come through as npc:talk.
  bus.on('npc:talk', ({ npc }) => {
    if (npc !== 'philosopher' || failed || phoneTaken || state.quests.includes(ID)) return;
    lastRant = performance.now();
    clearTimeout(failTimer);
    failTimer = window.setTimeout(() => {
      if (failed || phoneTaken || state.quests.includes(ID) || state.ending) return;
      failed = true;
      bus.emit('ui:say', { key: 'story:quests.the_ex.sent', seconds: 5 });
    }, RANT_WINDOW_MS);
  });

  let px = 0;
  let pz = 0;
  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
  });

  bus.on('player:grab', () => {
    if (state.ending || state.quests.includes(ID) || failed) return;
    if (!phoneTaken) {
      // Near the philosopher: offer, or grab the phone if he is mid-rant.
      if (state.floor === 0 && Math.hypot(ph.x - px, ph.z - pz) < RANGE) {
        if (performance.now() - lastRant < RANT_WINDOW_MS) {
          phoneTaken = true;
          clearTimeout(failTimer);
          bus.emit('ui:say', { key: 'story:quests.the_ex.grabbed', seconds: 4 });
        } else {
          bus.emit('ui:say', { key: 'story:quests.the_ex.offer', seconds: 4 });
        }
      }
      return;
    }
    // Phone in mouth: hand it to coat check.
    if (state.floor === 0 && Math.hypot(cc.x - px, cc.z - pz) < RANGE) {
      phoneTaken = false;
      state.trip = Math.max(0, state.trip - TRIP_REWARD);
      bus.emit('trip:changed', { trip: state.trip });
      bus.emit('ui:say', { key: 'story:quests.the_ex.done', seconds: 5 });
      state.quests.push(ID);
      bus.emit('quest:done', { id: ID });
    }
  });
}
