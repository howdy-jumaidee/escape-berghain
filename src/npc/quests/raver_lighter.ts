// Side quest #327: the old raver's lighter, dropped up on the Panorama Bar gallery (floor 1).
// A choice in his talk-back starts it. Grab the lighter upstairs (world grab prompt), bring it back
// to him downstairs: he points at your next memory (map:reveal, level 'area', by old_raver) and the
// quest is done. Text keys live in content/story.json under story:quests.raver_lighter.*.
import * as THREE from 'three';
import { bus, state, cellCenter, FLOOR_HEIGHT, MEMORY_ORDER } from '../../contracts';

const ID = 'raver_lighter' as const;
const RANGE = 2.2;
const HANDOVER_RANGE = 4.5;
/** Old raver's cell on floor 0 (levels/level1.json). */
const RAVER_CELL: [number, number] = [12, 11];
/** Lighter spot on the floor-1 south deck, cell (7, 8) = world (45, 51) — inside SMOKE_ROOM
 * (east of the hall_pillar at (6, 8), no NPC, ~6.5 m from memory 6 phone across smoke_wall_e). */
const LIGHTER_CELL: [number, number] = [7, 8];

type Stage = 'idle' | 'searching' | 'have_lighter' | 'done';

export interface RaverTarget {
  holders: THREE.Object3D[];
  pos: THREE.Vector3;
}

/** A small metal lighter: grey box body, darker cap. The grey box is the fallback look already. */
function makeLighter(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.16, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.8, roughness: 0.35 }),
  );
  body.position.y = 0.08;
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.04, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.9, roughness: 0.25 }),
  );
  cap.position.y = 0.18;
  g.add(body, cap);
  return g;
}

export function startRaverLighter(root: THREE.Group, raver: RaverTarget | undefined): void {
  let stage: Stage = state.quests.includes(ID) ? 'done' : 'idle';
  const raverHome = cellCenter(RAVER_CELL[0], RAVER_CELL[1]);
  const spot = cellCenter(LIGHTER_CELL[0], LIGHTER_CELL[1]);

  const lighter = makeLighter();
  lighter.position.set(spot.x, FLOOR_HEIGHT, spot.z);
  lighter.visible = false;
  root.add(lighter);

  let wasNear = false;
  let px = 0;
  let pz = 0;

  const raverPos = () => raver?.holders[0]?.position ?? raverHome;
  const nearRaver = (x: number, z: number, range: number) => {
    const p = raverPos();
    return Math.hypot(p.x - x, p.z - z) < range;
  };

  const startQuest = () => {
    if (stage !== 'idle' || state.ending) return;
    stage = 'searching';
    lighter.visible = true;
    bus.emit('ui:say', { key: 'story:quests.raver_lighter.offer', seconds: 5 });
  };

  const finishQuest = () => {
    if (stage !== 'have_lighter' || state.ending) return;
    stage = 'done';
    lighter.visible = false;
    if (!state.quests.includes(ID)) state.quests.push(ID);
    // He tells you where the next memory is; reveals.ts owns state.reveals and answers map:revealed.
    const next = MEMORY_ORDER.find((id) => !state.fragments.includes(id));
    if (next) bus.emit('map:reveal', { id: next, level: 'area', by: 'old_raver' });
    bus.emit('quest:done', { id: ID });
    bus.emit('ui:say', { key: 'story:quests.raver_lighter.done', seconds: 6 });
  };

  bus.on('game:start', () => {
    // Retry resets; a finished quest (Continue) stays done and hidden.
    if (state.quests.includes(ID)) {
      stage = 'done';
      lighter.visible = false;
    } else {
      stage = 'idle';
      wasNear = false;
      lighter.visible = false;
    }
  });

  // The offer is one of the raver's talk-back choices.
  bus.on('npc:choice-picked', ({ npc, choiceId }) => {
    if (npc === 'old_raver' && choiceId === 'lighter') startQuest();
  });

  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
    if (
      stage === 'have_lighter' &&
      state.floor === 0 &&
      !state.ending &&
      !state.locks.includes('talk') &&
      nearRaver(x, z, 3.5)
    ) {
      finishQuest();
      return;
    }
    const near = stage === 'searching' && state.floor === 1 && Math.hypot(spot.x - x, spot.z - z) < RANGE;
    if (near !== wasNear) {
      wasNear = near;
      bus.emit('player:near', { by: 'world', near, kind: near ? 'grab' : undefined });
    }
  });

  bus.on('player:grab', ({ x, z }) => {
    if (state.ending || state.quests.includes(ID)) return;
    if (
      stage === 'searching' &&
      state.floor === 1 &&
      (Math.hypot(spot.x - x, spot.z - z) < RANGE || Math.hypot(spot.x - px, spot.z - pz) < RANGE)
    ) {
      stage = 'have_lighter';
      lighter.visible = false;
      wasNear = false;
      bus.emit('player:near', { by: 'world', near: false });
      bus.emit('ui:say', { key: 'story:quests.raver_lighter.found', seconds: 5 });
      return;
    }
    if (
      stage === 'have_lighter' &&
      state.floor === 0 &&
      (nearRaver(x, z, HANDOVER_RANGE) || nearRaver(px, pz, HANDOVER_RANGE))
    ) {
      finishQuest();
    }
  });
}
