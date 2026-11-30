// Side quest #238 (part 2): the pup's lost leash in the darkroom.
// Talk to pup -> find the leash in darkroom dead end [13, 3] (visible during/right after the 16-bar flash) ->
// return it to pup for +1 horse head (heads:claim) and a 60 s follower pup that barks when guards look your way.
import * as THREE from 'three';
import { bus, cellCenter, state } from '../../contracts';
import darkroomJson from '../../../levels/darkroom.json';

const PUP_CELL: [number, number] = [12, 7];
/** Darkroom dead end [13, 3], derived from levels/darkroom.json so it follows the maze origin. */
const maze = darkroomJson as unknown as { originX: number; originZ: number; tile: number };
const LEASH_POS = {
  x: maze.originX + (13 + 0.5) * maze.tile,
  z: maze.originZ + (3 + 0.5) * maze.tile,
};
const FLASH_EVERY_BEATS = 64;
/** Window (ms) after each 16-bar darkroom flash during which the leash gleams and can be grabbed. */
const LEASH_GLOW_MS = 6500;
const FOLLOW_SECONDS = 60;
const BARK_COOLDOWN_MS = 6000;

type Stage = 'idle' | 'searching' | 'have_leash' | 'done';

export interface PupTarget {
  holders: THREE.Object3D[];
  pos: THREE.Vector3;
}

export function startPupLeash(root: THREE.Group, pup: PupTarget | undefined): void {
  let stage: Stage = state.quests.includes('pup_leash') ? 'done' : 'idle';
  let visibleUntil = 0;
  let followUntil = 0;
  let lastBarkAt = -1e9;
  const player = new THREE.Vector3();
  const pupHome = cellCenter(PUP_CELL[0], PUP_CELL[1]);

  // Glowing coiled leather leash in the darkroom dead end (only visible in/after the 16-bar flash).
  const leashMat = new THREE.MeshStandardMaterial({
    color: 0x1b1218,
    roughness: 0.4,
    metalness: 0.4,
    emissive: 0xffd27a,
    emissiveIntensity: 1.8,
  });
  const leash = new THREE.Group();
  leash.position.set(LEASH_POS.x, 0.08, LEASH_POS.z);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 6, 16), leashMat);
  coil.rotation.x = Math.PI / 2;
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.14), new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 0.9, roughness: 0.2 }));
  clasp.position.set(0.24, 0.03, 0);
  leash.add(coil, clasp);
  leash.visible = false;
  root.add(leash);

  bus.on('game:start', () => {
    if (!state.quests.includes('pup_leash')) {
      stage = 'idle';
      visibleUntil = 0;
      followUntil = 0;
      leash.visible = false;
    }
  });

  const offerQuest = () => {
    if (stage !== 'idle' || state.ending) return;
    stage = 'searching';
    bus.emit('ui:say', { key: 'story:quests.pup_leash.offer', seconds: 5 });
  };

  const finishQuest = () => {
    if (stage !== 'have_leash' || state.ending) return;
    stage = 'done';
    followUntil = performance.now() + FOLLOW_SECONDS * 1000;
    if (!state.quests.includes('pup_leash')) state.quests.push('pup_leash');
    bus.emit('quest:done', { id: 'pup_leash' });
    bus.emit('heads:claim', { by: 'pup_leash' });
    bus.emit('crowd:cheer', {});
    bus.emit('ui:say', { key: 'story:quests.pup_leash.done', seconds: 5.5 });
  };

  bus.on('npc:focus', ({ npc }) => {
    if (npc !== 'pup') return;
    if (stage === 'idle') offerQuest();
    else if (stage === 'have_leash') finishQuest();
  });

  bus.on('beat', ({ n }) => {
    if (stage === 'done' || stage === 'have_leash') {
      leash.visible = false;
      return;
    }
    const now = performance.now();
    if (n > 0 && n % FLASH_EVERY_BEATS === 0) {
      visibleUntil = now + LEASH_GLOW_MS;
    }
    leash.visible = now < visibleUntil;
  });

  bus.on('player:moved', ({ x, z }) => {
    player.set(x, 0, z);
    const now = performance.now();
    if (stage !== 'done' && stage !== 'have_leash') {
      leash.visible = now < visibleUntil;
    }
    // After finishing the quest, the pup trots behind the player for 60 seconds on floor 0.
    if (stage === 'done' && now < followUntil && state.floor === 0 && !state.ending && pup?.holders[0]) {
      const h = pup.holders[0];
      const dx = x - h.position.x;
      const dz = z - h.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 2.3) {
        const pull = Math.min(0.16, (d - 2.2) * 0.08);
        h.position.x += (dx / d) * pull;
        h.position.z += (dz / d) * pull;
        pup.pos.copy(h.position);
      }
    }
  });

  bus.on('player:seen', ({ amount }) => {
    if (stage !== 'done' || state.ending) return;
    const now = performance.now();
    if (now >= followUntil || amount < 0.06 || now - lastBarkAt < BARK_COOLDOWN_MS) return;
    lastBarkAt = now;
    bus.emit('ui:say', { key: 'story:quests.pup_leash.bark', seconds: 3 });
  });

  bus.on('player:grab', ({ x, z }) => {
    if (state.floor !== 0 || state.ending || stage === 'done') return;

    const pupPos = pup?.holders[0]?.position ?? new THREE.Vector3(pupHome.x, 0, pupHome.z);
    if (stage === 'idle' && Math.hypot(x - pupPos.x, z - pupPos.z) < 4.5) {
      offerQuest();
      return;
    }

    if ((stage === 'idle' || stage === 'searching') && leash.visible && Math.hypot(x - LEASH_POS.x, z - LEASH_POS.z) < 3.0) {
      stage = 'have_leash';
      leash.visible = false;
      bus.emit('ui:say', { key: 'story:quests.pup_leash.found', seconds: 5 });
      return;
    }

    if (stage === 'have_leash' && Math.hypot(x - pupPos.x, z - pupPos.z) < 4.5) {
      finishQuest();
    }
  });
}
