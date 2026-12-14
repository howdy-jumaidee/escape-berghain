// DJ battle stomp-off (#221): 3-round beat-matching challenge at the DJ booth.
// Systems talk only through bus, state, and BeatCounter from contracts.ts.
import { bus, state, cellCenter, BeatCounter } from '../contracts';
import { level } from '../data';

const DJ_RANGE = 4.2;
const STOMP_RANGE = 4.5;
const WALK_AWAY_RANGE = 8.0;
const ROUND_TARGETS = [3, 4, 5] as const;
const BEAT_WINDOW_MS = 210;
const HINT_COOLDOWN_MS = 25000;
const RETRY_COOLDOWN_MS = 4000;

type Corner = [number, number];

/** Determine which floor the DJ booth sits on from level.danceFloor. */
function getBoothFloor(cell: [number, number]): number {
  const d = (level as { danceFloor?: [Corner, Corner] }).danceFloor;
  if (!d) return 0;
  const [c, r] = cell;
  const inRect = c >= d[0][0] && c <= d[1][0] && r >= d[0][1] && r <= d[1][1];
  return inRect ? 1 : 0;
}

/** 3-round beat-matching DJ battle at the booth. Win all 3 rounds to claim the decks. */
export function startDjBattle(cell: [number, number], isEndingPending: () => boolean = () => false): void {
  const booth = cellCenter(cell[0], cell[1]);
  const boothFloor = getBoothFloor(cell);
  const counter = new BeatCounter(BEAT_WINDOW_MS);

  let done = false;
  let round = -1;
  let misses = 0;
  let hintAt = -Infinity;
  let cooldownUntil = 0;

  function loseBattle(): void {
    round = -1;
    misses = 0;
    counter.reset();
    cooldownUntil = performance.now() + RETRY_COOLDOWN_MS;
    state.trip = Math.min(90, state.trip + 6);
    bus.emit('trip:changed', { trip: state.trip });
    bus.emit('ui:say', { key: 'story:dj_battle.lose', seconds: 4.5 });
  }

  bus.on('beat', ({ n, time }) => counter.beat(n, time));

  bus.on('game:start', () => {
    done = false;
    round = -1;
    misses = 0;
    hintAt = -Infinity;
    cooldownUntil = 0;
    counter.reset();
  });

  bus.on('player:floor', ({ floor }) => {
    if (round >= 0 && !done && floor !== boothFloor && !state.ending && !isEndingPending()) {
      loseBattle();
    }
  });

  bus.on('player:moved', ({ x, z }) => {
    if (done || state.ending || isEndingPending()) return;
    const dist = Math.hypot(x - booth.x, z - booth.z);

    if (round >= 0) {
      if (state.floor !== boothFloor || dist > WALK_AWAY_RANGE) {
        loseBattle();
      }
      return;
    }

    if (state.floor !== boothFloor || dist > DJ_RANGE + 1.0) return;
    const now = performance.now();
    if (now < cooldownUntil || now - hintAt < HINT_COOLDOWN_MS) return;
    hintAt = now;
    bus.emit('ui:say', { key: 'story:dj_battle.hint', seconds: 4 });
  });

  bus.on('player:stomp', ({ x, z, time }) => {
    if (done || state.ending || isEndingPending()) return;
    if (state.floor !== boothFloor) return;
    if (Math.hypot(x - booth.x, z - booth.z) > STOMP_RANGE) return;

    const now = performance.now();
    if (round < 0) {
      if (now < cooldownUntil) return;
      round = 0;
      misses = 0;
      counter.reset();
      counter.stomp(time);
      bus.emit('ui:say', { key: 'story:dj_battle.round.0', seconds: 4 });
      return;
    }

    const streak = counter.stomp(time);
    if (streak === 0) {
      misses++;
      bus.emit('crowd:bump', {});
      if (misses >= 2) {
        loseBattle();
      } else {
        bus.emit('ui:say', { key: 'story:dj_battle.boo', seconds: 3.5 });
      }
      return;
    }

    const target = ROUND_TARGETS[round];
    if (streak < target) return;

    bus.emit('crowd:cheer', {});
    counter.reset();
    misses = 0;

    if (round < ROUND_TARGETS.length - 1) {
      const completed = round;
      round++;
      bus.emit('ui:say', { key: `story:dj_battle.round_win.${completed}`, seconds: 4.5 });
      return;
    }

    done = true;
    round = -1;
    bus.emit('ui:say', { key: 'story:dj_battle.win', seconds: 5 });
    bus.emit('crowd:cheer', {});
    bus.emit('secret:dj', {});
  });
}
