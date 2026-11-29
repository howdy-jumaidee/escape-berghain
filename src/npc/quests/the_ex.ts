// Quest: stop the guy texting his ex (#241). The toilet-queue philosopher keeps ranting about her.
// The offer only starts once he has said a line to you (npc:talk), so walking past him never fails
// the quest. After the offer: Space again within 3 s of one of his rant lines grabs the phone
// (the_ex.grabbed); hand it to coat check for the_ex.done and trip -15. If ~20 s pass after the
// offer with no grab, he sends it (the_ex.sent) and the quest is failed for this run.
// Grabs are ignored while a conversation holds the 'talk' lock, so the quest lines never land on
// top of his face-to-face dialogue.
// Text keys live in content/story.json under story:quests.the_ex.*.
import { bus, state, cellCenter, type QuestId } from '../../contracts';
import { level } from '../../data';

const ID: QuestId = 'the_ex';
const RANT_WINDOW_MS = 3000;
const OFFER_FAIL_MS = 20000;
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

  let offered = false;
  let lastRant = -Infinity;
  let phoneTaken = false;
  let failed = false;
  let failTimer = 0;

  bus.on('game:start', () => {
    offered = false;
    lastRant = -Infinity;
    phoneTaken = false;
    failed = false;
    clearTimeout(failTimer);
    failTimer = 0;
  });

  // His lines come through as npc:talk. The first one to you starts the quest (the offer);
  // rants after that open the 3 s grab window.
  bus.on('npc:talk', ({ npc }) => {
    if (npc !== 'philosopher' || failed || phoneTaken || state.quests.includes(ID) || state.ending) return;
    if (!offered) {
      offered = true;
      bus.emit('ui:say', { key: 'story:quests.the_ex.offer', seconds: 4 });
      clearTimeout(failTimer);
      failTimer = window.setTimeout(() => {
        if (failed || phoneTaken || state.quests.includes(ID) || state.ending) return;
        failed = true;
        bus.emit('ui:say', { key: 'story:quests.the_ex.sent', seconds: 5 });
      }, OFFER_FAIL_MS);
      return;
    }
    lastRant = performance.now();
  });

  let px = 0;
  let pz = 0;
  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
  });

  bus.on('player:grab', () => {
    // A conversation holds the talk lock: let it run, don't stack quest lines on it.
    if (state.locks.includes('talk')) return;
    if (state.ending || state.quests.includes(ID) || failed) return;
    if (!phoneTaken) {
      if (offered && state.floor === 0 && Math.hypot(ph.x - px, ph.z - pz) < RANGE) {
        if (performance.now() - lastRant < RANT_WINDOW_MS) {
          phoneTaken = true;
          clearTimeout(failTimer);
          bus.emit('ui:say', { key: 'story:quests.the_ex.grabbed', seconds: 4 });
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
