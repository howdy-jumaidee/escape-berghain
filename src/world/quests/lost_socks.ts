// Quest: one lost sock per floor (#244). Main hall, the 9 m gallery, the darkroom. Space to grab
// (reuses the world grab prompt). The help box shows a "Socks n/3" line after the first sock,
// synced through localStorage so no new contract event is needed. All three: quest:done.
// Text keys live in content/story.json under story:quests.lost_socks.*.
import * as THREE from 'three';
import { bus, state, cellCenter, FLOOR_HEIGHT, type QuestId } from '../../contracts';
import darkroomJson from '../../../levels/darkroom.json';

const ID: QuestId = 'lost_socks';
const RANGE = 2.2;
interface Sock {
  x: number;
  z: number;
  floor: number;
  mesh: THREE.Group;
  found: boolean;
}

interface DarkroomJson {
  originX: number;
  originZ: number;
  tile: number;
}

/** One sock per floor: main hall, the 9 m gallery, and one inside the darkroom maze. */
function sockSpots(): { x: number; z: number; floor: number }[] {
  const hall = cellCenter(3, 3);
  const gallery = cellCenter(2, 10);
  const d = darkroomJson as unknown as DarkroomJson;
  const dark = { x: d.originX + 2 * d.tile + d.tile / 2, z: d.originZ + 1 * d.tile + d.tile / 2 };
  return [
    { x: hall.x, z: hall.z + 1.7, floor: 1 },
    { x: gallery.x, z: gallery.z, floor: 1 },
    { x: dark.x, z: dark.z, floor: 0 },
  ];
}

function makeSock(): THREE.Group {
  // Placeholder: a small pale lump on the floor.
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.38), mat);
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.12), mat);
  cuff.position.z = -0.16;
  g.add(body, cuff);
  return g;
}

export function startLostSocks(root: THREE.Group): void {
  const socks: Sock[] = sockSpots().map((s) => {
    const mesh = makeSock();
    mesh.position.set(s.x, s.floor * FLOOR_HEIGHT + 0.03, s.z);
    root.add(mesh);
    return { ...s, mesh, found: false };
  });

  let wasNear = false;
  let px = 0;
  let pz = 0;

  const nearSock = (x: number, z: number) =>
    socks.find((s) => !s.found && s.floor === state.floor && Math.hypot(s.x - x, s.z - z) < RANGE) ?? null;

  bus.on('game:start', () => {
    // A Continue resumes mid-run (fragments already found): keep sock progress. Only a fresh
    // run (no memories yet) resets the socks.
    if (state.fragments.length > 0) return;
    for (const s of socks) {
      s.found = false;
      s.mesh.visible = true;
    }
    wasNear = false;
  });

  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
    const near = !!nearSock(x, z);
    if (near !== wasNear) {
      wasNear = near;
      bus.emit('player:near', { by: 'world', near, kind: near ? 'grab' : undefined });
    }
  });

  bus.on('player:grab', ({ x, z }) => {
    if (state.ending || state.quests.includes(ID)) return;
    const s = nearSock(x, z) ?? nearSock(px, pz);
    if (!s) return;
    s.found = true;
    s.mesh.visible = false;
    wasNear = false;
    bus.emit('player:near', { by: 'world', near: false });
    const n = socks.filter((ss) => ss.found).length;
    bus.emit('quest:progress', { id: ID, n, of: socks.length });
    bus.emit('ui:say', { key: `story:quests.lost_socks.found.${n - 1}`, seconds: 4 });
    if (n >= socks.length) {
      bus.emit('ui:say', { key: 'story:quests.lost_socks.done', seconds: 6 });
      state.quests.push(ID);
      bus.emit('quest:done', { id: ID });
    }
  });
}
