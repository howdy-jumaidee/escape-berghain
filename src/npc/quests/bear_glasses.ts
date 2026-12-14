// Side quest #326: the bartender bear's lost glasses. A choice in his talk-back starts it; three empty
// glasses lie on the raised dance floor of the main hall (away from the memory spots). Space to grab each one
// (reuses the world grab prompt), quest:progress per glass, and after the third: quest:done plus a free
// MATE spawned by the bar (item:spawn). Text keys live in content/story.json under story:quests.bear_glasses.*.
import * as THREE from 'three';
import { bus, state, cellCenter } from '../../contracts';
import { danceFloorY } from '../dance-floor';

const ID = 'bear_glasses' as const;
const RANGE = 2.2;
/** Three cells in main_hall (floor 0), at least 3 cells away from every fragment spot. */
const GLASS_CELLS: [number, number][] = [
  [8, 2],
  [10, 4],
  [5, 7],
];

interface Glass {
  x: number;
  z: number;
  floor: number;
  mesh: THREE.Group;
  found: boolean;
}

export interface BearTarget {
  holders: THREE.Object3D[];
  pos: THREE.Vector3;
}

/** A small empty tumbler: transparent cylinder on a grey base (the fallback look is the base itself). */
function makeGlass(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.05, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.9 }),
  );
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.07, 0.24, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.5, roughness: 0.15 }),
  );
  cup.position.y = 0.14;
  g.add(base, cup);
  return g;
}

export type Stage = 'idle' | 'searching' | 'returning' | 'done';

export function startBearGlasses(root: THREE.Group, bear: BearTarget | undefined): void {
  let stage: Stage = state.quests.includes(ID) ? 'done' : 'idle';
  const glasses: Glass[] = GLASS_CELLS.map(([c, r]) => {
    const p = cellCenter(c, r);
    const mesh = makeGlass();
    // All three cells are on the raised dance floor: sit on it, not under it (#356 review).
    const y = danceFloorY(c, r);
    mesh.position.set(p.x, y + 0.03, p.z);
    mesh.visible = false;
    root.add(mesh);
    return { x: p.x, z: p.z, floor: y > 0 ? 1 : 0, mesh, found: false };
  });

  let wasNear = false;
  let px = 0;
  let pz = 0;

  const bearPos = () => bear?.holders[0]?.position ?? cellCenter(13, 1);

  const nearBear = (x: number, z: number, range: number) => {
    const bp = bearPos();
    return Math.hypot(bp.x - x, bp.z - z) < range;
  };

  const nearGlass = (x: number, z: number) =>
    stage === 'searching' &&
    (glasses.find((g) => !g.found && g.floor === state.floor && Math.hypot(g.x - x, g.z - z) < RANGE) ?? null);

  const startQuest = () => {
    if (stage !== 'idle' || state.ending) return;
    stage = 'searching';
    for (const g of glasses) {
      g.found = false;
      g.mesh.visible = true;
    }
    bus.emit('ui:say', { key: 'story:quests.bear_glasses.offer', seconds: 5 });
  };

  const finishQuest = () => {
    if (stage === 'done' || state.ending) return;
    stage = 'done';
    for (const g of glasses) g.mesh.visible = false;
    if (!state.quests.includes(ID)) state.quests.push(ID);
    bus.emit('quest:done', { id: ID });
    // Reward: a free MATE by the bar, and his line (guaranteed on floor 0).
    const bp = bearPos();
    bus.emit('item:spawn', { item: 'mate', x: bp.x + 1.2, z: bp.z + 1.0 });
    bus.emit('ui:say', { key: 'story:quests.bear_glasses.done', seconds: 6 });
  };

  bus.on('game:start', () => {
    // A retry resets the glasses; a finished quest (Continue) stays done and hidden.
    wasNear = false;
    if (state.quests.includes(ID)) {
      stage = 'done';
      for (const g of glasses) g.mesh.visible = false;
    } else {
      stage = 'idle';
      for (const g of glasses) {
        g.found = false;
        g.mesh.visible = false;
      }
    }
  });

  // The offer is one of the bear's talk-back choices.
  bus.on('npc:choice-picked', ({ npc, choiceId }) => {
    if (npc === 'bartender_bear' && choiceId === 'glasses') startQuest();
  });

  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
    const near = !!nearGlass(x, z);
    if (near !== wasNear) {
      wasNear = near;
      bus.emit('player:near', { by: 'world', near, kind: near ? 'grab' : undefined });
    }
    if (stage === 'returning' && state.floor === 0 && !state.ending && !state.locks.includes('talk') && nearBear(x, z, 3.5)) {
      finishQuest();
    }
  });

  bus.on('player:grab', ({ x, z }) => {
    if (state.ending || state.quests.includes(ID)) return;
    if (stage === 'returning') {
      if (state.floor === 0 && (nearBear(x, z, 4.6) || nearBear(px, pz, 4.6))) finishQuest();
      return;
    }
    if (stage !== 'searching') return;
    const g = nearGlass(x, z) ?? nearGlass(px, pz);
    if (!g) return;
    g.found = true;
    g.mesh.visible = false;
    wasNear = false;
    bus.emit('player:near', { by: 'world', near: false });
    const n = glasses.filter((gg) => gg.found).length;
    bus.emit('quest:progress', { id: ID, n, of: glasses.length });
    bus.emit('ui:say', { key: `story:quests.bear_glasses.found.${n - 1}`, seconds: 4 });
    if (n >= glasses.length) stage = 'returning';
  });
}
