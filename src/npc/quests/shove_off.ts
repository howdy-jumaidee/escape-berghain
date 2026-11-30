// Side quest #239 (part 2): rival horse shove-off in the toilet queue.
// Press Space near the rival horse at [13, 6] to start a 3-round on-beat E-mash shove-off (BeatCounter).
// Win 2+ rounds: rival slides back, queue cheers, quest:done ('shove_off').
// Lose 2+ rounds: shoved onto a wet floor puddle and slide (retryable after 5 s).
import * as THREE from 'three';
import { BeatCounter, bus, cellCenter, state } from '../../contracts';
import { placeModel } from '../../look/models';

const RIVAL_CELL: [number, number] = [13, 6];
const CHALLENGE_RANGE = 4.2;
const BEATS_PER_ROUND = 4;
const ROUNDS_TOTAL = 3;
const WINS_NEEDED = 2;

export function startShoveOff(root: THREE.Group): void {
  const base = cellCenter(RIVAL_CELL[0], RIVAL_CELL[1]);
  const rival = new THREE.Group();
  rival.position.set(base.x, 0, base.z);
  rival.rotation.y = Math.PI;
  rival.add(placeModel('npc_herd_1', { x: 0.6, y: 2.2, z: 0.45 }));

  // Subtle amber rival marker so players recognize the challenger in the toilet queue.
  const markerGeo = new THREE.OctahedronGeometry(0.11, 0);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.8, depthWrite: false });
  const marker = new THREE.Mesh(markerGeo, markerMat);
  marker.position.set(0, 2.55, 0);
  rival.add(marker);
  root.add(rival);

  const counter = new BeatCounter(170);
  let active = false;
  let won = state.quests.includes('shove_off');
  let retryAfter = 0;
  let round = 0;
  let roundBeats = 0;
  let roundGood = 0;
  let roundsWon = 0;
  let roundsLost = 0;
  let pushOffset = 0;
  const player = new THREE.Vector3();

  bus.on('game:start', () => {
    if (!state.quests.includes('shove_off')) {
      active = false;
      won = false;
      retryAfter = 0;
      round = 0;
      pushOffset = 0;
      rival.position.set(base.x, 0, base.z);
      marker.visible = true;
    }
  });

  bus.on('player:moved', ({ x, z }) => {
    player.set(x, 0, z);
    marker.visible = state.started && !won && state.floor === 0 && Math.hypot(x - rival.position.x, z - rival.position.z) < 12;
  });

  const finishMatch = (didWin: boolean) => {
    active = false;
    round = 0;
    if (didWin) {
      won = true;
      marker.visible = false;
      rival.position.z = base.z - 2.6;
      if (!state.quests.includes('shove_off')) state.quests.push('shove_off');
      bus.emit('quest:done', { id: 'shove_off' });
      bus.emit('crowd:cheer', {});
      bus.emit('ui:say', { key: 'story:quests.shove_off.win', seconds: 5 });
    } else {
      retryAfter = performance.now() + 5000;
      rival.position.z = base.z;
      bus.emit('floor:wet', { x: player.x, z: player.z, radius: 3.5, seconds: 6 });
      bus.emit('ui:say', { key: 'story:quests.shove_off.lose', seconds: 5 });
    }
  };

  bus.on('player:grab', ({ x, z }) => {
    if (won || active || state.floor !== 0 || state.ending || !state.started) return;
    if (performance.now() < retryAfter) return;
    if (Math.hypot(x - rival.position.x, z - rival.position.z) > CHALLENGE_RANGE) return;

    active = true;
    round = 1;
    roundBeats = 0;
    roundGood = 0;
    roundsWon = 0;
    roundsLost = 0;
    pushOffset = 0;
    bus.emit('ui:say', { key: 'story:quests.shove_off.challenge', seconds: 3.5 });
  });

  bus.on('beat', ({ n, time }) => {
    counter.beat(n, time);
    if (marker.visible) marker.rotation.y += 0.4;
    if (!active || state.ending) return;
    if (state.floor !== 0 || Math.hypot(player.x - rival.position.x, player.z - rival.position.z) > 7.5) {
      finishMatch(false);
      return;
    }

    roundBeats++;
    if (roundBeats >= BEATS_PER_ROUND) {
      if (roundGood >= 2) {
        roundsWon++;
        pushOffset -= 0.75;
        bus.emit('quest:progress', { id: 'shove_off', n: roundsWon, of: WINS_NEEDED });
      } else {
        roundsLost++;
        pushOffset += 0.35;
      }
      rival.position.z = base.z + pushOffset;

      if (roundsWon >= WINS_NEEDED) {
        finishMatch(true);
        return;
      }
      if (roundsLost >= WINS_NEEDED || round >= ROUNDS_TOTAL) {
        finishMatch(roundsWon > roundsLost);
        return;
      }
      round++;
      roundBeats = 0;
      roundGood = 0;
      bus.emit('ui:say', { key: 'story:quests.shove_off.round', seconds: 1.8 });
    }
  });

  bus.on('player:stomp', ({ x, z, time }) => {
    if (!active || state.floor !== 0 || state.ending) return;
    if (Math.hypot(x - rival.position.x, z - rival.position.z) > CHALLENGE_RANGE + 1.5) return;
    const streak = counter.stomp(time);
    if (streak > 0) {
      roundGood++;
      rival.position.z = base.z + pushOffset - roundGood * 0.18;
    }
  });
}
