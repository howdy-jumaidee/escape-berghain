// World: Panorama Bar, a real room on the 9 m south gallery (floor 1). Issue #71, phase C #300.
// The floor-1 grid lives in levels/level1_floor1.json. Room rects live in pano-layout.ts.
// Talks to other systems only through the World class; no bus events of its own.
import * as THREE from 'three';
import { CELL, FLOOR_HEIGHT, cellCenter } from '../contracts';
import { placeModel } from '../look/models';
import { applyWorldUVs, boardConcreteTextures, CONCRETE_DARK_COLOR, CONCRETE_TILE_SIZE } from './architecture';
import { buildBarCounter, buildToiletWashroom, makeClubSign, type ToiletLayout } from './props';
import type { Collider } from './level';
import {
  ALCOVES,
  LOUNGE_COUCHES,
  LOUNGE_STEPS,
  PANO_GALLERY,
  PANO_WC,
  PANO_ZONE,
  SMOKE_RAMP,
  SMOKE_ROOM,
  alcoveSightWalls,
} from './pano-layout';
import floor1Json from '../../levels/level1_floor1.json';

interface FloorGrid {
  legend: Record<string, string>;
  grid: string[];
}
const data = floor1Json as unknown as FloorGrid;

const DECK_Y = FLOOR_HEIGHT; // 9 m
const WALL_H = 3;

const barMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.8 });

export interface Panorama {
  root: THREE.Group;
  /** Solid boxes on floor 1. World applies them only when the horse is upstairs. */
  colliders: Collider[];
  /** True inside the Panorama rooms: the zone there is panorama_bar (warm mix upstairs). */
  contains(x: number, z: number): boolean;
}

export function buildPanorama(): Panorama {
  const root = new THREE.Group();
  root.name = 'panorama';
  const colliders: Collider[] = [];
  const concreteTex = boardConcreteTextures();
  const wallMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_DARK_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.11,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  const MODULES: Record<string, { size: { x: number; y: number; z: number }; solid?: { x: number; z: number }; offset?: { x: number; z: number }; material: THREE.Material }> = {
    pano_wall: { size: { x: CELL, y: WALL_H, z: 0.3 }, solid: { x: CELL, z: 0.3 }, offset: { x: 0, z: -CELL / 2 + 0.15 }, material: wallMat },
    pano_bar: { size: { x: 4, y: 1.1, z: 1.2 }, solid: { x: 4, z: 1.2 }, offset: { x: 0, z: CELL / 2 - 0.8 }, material: barMat },
  };
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  data.grid.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      const name = data.legend[ch];
      if (!name || name === 'open') return;
      const c = cellCenter(col, row);

      if (name === 'pano_window' || name === 'pano_overlook') {
        addOpening(root, colliders, wallMat, c.x, c.z, name === 'pano_overlook');
      } else {
        const spec = MODULES[name];
        if (!spec) return;
        const obj = placeModel(`f1_${name}`, spec.size, spec.material);
        const ox = spec.offset?.x ?? 0;
        const oz = spec.offset?.z ?? 0;
        if (name === 'pano_bar') {
          obj.clear();
          obj.add(buildBarCounter(4.0, false));
        } else if (name === 'pano_wall') {
          const mesh = obj.children[0] as THREE.Mesh | undefined;
          if (mesh?.isMesh && mesh.geometry) {
            applyWorldUVs(mesh.geometry, CONCRETE_TILE_SIZE, c.x + ox, spec.size.y / 2, c.z + oz);
          }
        }
        obj.position.set(c.x + ox, DECK_Y, c.z + oz);
        root.add(obj);
        if (spec.solid) {
          colliders.push({
            minX: c.x + ox - spec.solid.x / 2,
            maxX: c.x + ox + spec.solid.x / 2,
            minZ: c.z + oz - spec.solid.z / 2,
            maxZ: c.z + oz + spec.solid.z / 2,
            height: spec.size.y,
            enabled: true,
          });
        }
      }

      minX = Math.min(minX, c.x - CELL / 2);
      maxX = Math.max(maxX, c.x + CELL / 2);
      minZ = Math.min(minZ, c.z - CELL / 2);
      maxZ = Math.max(maxZ, c.z + CELL / 2);
    });
  });

  addRooms(root, colliders, wallMat);

  // A soft warm strip over the bar so the room reads at night.
  if (Number.isFinite(minX)) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(maxX - minX, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff9a5c, toneMapped: false }),
    );
    strip.position.set((minX + maxX) / 2, DECK_Y + WALL_H - 0.15, minZ + 0.3);
    root.add(strip);
  }

  return {
    root,
    colliders,
    contains: (x, z) => x >= PANO_ZONE.minX && x <= PANO_ZONE.maxX && z >= PANO_ZONE.minZ && z <= PANO_ZONE.maxZ,
  };
}

/** Window (glass) or overlook (open above a rail). Both sills block walking. Sight ignores them. */
function addOpening(
  root: THREE.Group,
  colliders: Collider[],
  wallMat: THREE.Material,
  x: number,
  z: number,
  overlook: boolean,
): void {
  const edgeZ = z - CELL / 2 + 0.15;
  if (overlook) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(CELL - 0.4, 1.05, 0.08), wallMat);
    rail.name = 'pano_overlook_rail';
    rail.position.set(x, DECK_Y + 0.52, edgeZ);
    root.add(rail);
    colliders.push({
      minX: x - CELL / 2,
      maxX: x + CELL / 2,
      minZ: z - CELL / 2,
      maxZ: z - CELL / 2 + 0.28,
      height: WALL_H,
      enabled: true,
    });
  } else {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.12), wallMat);
    frame.position.set(x, DECK_Y + 1.9, edgeZ);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.2),
      new THREE.MeshBasicMaterial({ color: 0xd7ecff, toneMapped: false }),
    );
    glass.name = 'pano_window_glass';
    glass.position.set(x, DECK_Y + 1.9, edgeZ + 0.07);
    root.add(frame, glass);
  }
}

function addBox(
  root: THREE.Group,
  colliders: Collider[],
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  height: number,
  mat: THREE.Material,
  name: string,
  collide = true,
): void {
  if (maxX - minX < 0.04 || maxZ - minZ < 0.04) return;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, height, maxZ - minZ), mat);
  mesh.name = name;
  mesh.position.set((minX + maxX) / 2, DECK_Y + height / 2, (minZ + maxZ) / 2);
  root.add(mesh);
  if (!collide) return;
  colliders.push({
    minX,
    maxX,
    minZ,
    maxZ,
    height: DECK_Y + height,
    minY: DECK_Y,
    enabled: true,
  });
}

function addRooms(root: THREE.Group, colliders: Collider[], wallMat: THREE.Material): void {
  const tile = new THREE.MeshStandardMaterial({ color: 0xc5c8c2, roughness: 0.55, metalness: 0.02 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.82 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.72 });
  const bright = new THREE.MeshStandardMaterial({ color: 0xe7e4dc, roughness: 0.4 });

  // Washroom, smaller than the ground one, with mirrors. Group origin stays at xz; only y lifts.
  const wc: ToiletLayout = {
    minX: PANO_WC.minX,
    maxX: PANO_WC.maxX,
    minZ: PANO_WC.minZ,
    maxZ: PANO_WC.maxZ,
    door: 'north',
    doorX0: PANO_WC.doorX0,
    doorX1: PANO_WC.doorX1,
    doorZ0: PANO_WC.minZ,
    doorZ1: PANO_WC.minZ,
    stalls: 4,
    mirrors: true,
    // East of the door lane, so a horse can walk in at x ≈ 28 and reach the south wall.
    stall: { minX: 29.55, maxX: 34.85, minZ: 52.42, maxZ: 53.05 },
    // Narrow east-wall trough. The mirror faces west, into the room.
    trough: { minX: 34.42, maxX: 34.95, minZ: 50.75, maxZ: 52.2 },
  };
  const built = buildToiletWashroom(wc);
  built.group.position.y = DECK_Y;
  built.group.name = 'pano_toilets';
  root.add(built.group);
  for (const box of built.boxes) {
    colliders.push({
      minX: box.minX,
      maxX: box.maxX,
      minZ: box.minZ,
      maxZ: box.maxZ,
      height: DECK_Y + box.height,
      minY: DECK_Y,
      enabled: true,
    });
  }
  const wcSign = makeClubSign({ text: 'WC', bg: '#0f221b', fg: '#a8ffd0', border: '#5de09e', width: 1.15, height: 0.4 });
  wcSign.position.set((PANO_WC.doorX0 + PANO_WC.doorX1) / 2, DECK_Y + 2.5, PANO_WC.minZ - 0.06);
  const wcTube = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.06, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xf4fff6, toneMapped: false }),
  );
  wcTube.position.set(31.1, DECK_Y + 2.72, 51.45);
  const wcBulb = new THREE.PointLight(0xf2fff4, 16, 5.5, 1.6);
  wcBulb.position.set(31.1, DECK_Y + 2.55, 51.45);
  root.add(wcSign, wcTube, wcBulb);

  // Smoking room. North side is the W window line. South side opens onto the garden stair.
  const smokeFloor = new THREE.Mesh(
    new THREE.BoxGeometry(SMOKE_ROOM.maxX - SMOKE_ROOM.minX - 0.2, 0.03, SMOKE_ROOM.maxZ - PANO_GALLERY.maxZ),
    bright,
  );
  smokeFloor.name = 'smoke_floor';
  smokeFloor.position.set(
    (SMOKE_ROOM.minX + SMOKE_ROOM.maxX) / 2,
    DECK_Y + 0.02,
    (PANO_GALLERY.maxZ + SMOKE_ROOM.maxZ) / 2,
  );
  root.add(smokeFloor);
  const smokeLight = new THREE.Mesh(
    new THREE.BoxGeometry(SMOKE_ROOM.maxX - SMOKE_ROOM.minX - 1.2, 0.06, 0.16),
    new THREE.MeshBasicMaterial({ color: 0xfff4d2, toneMapped: false }),
  );
  smokeLight.position.set((SMOKE_ROOM.minX + SMOKE_ROOM.maxX) / 2, DECK_Y + 2.85, (SMOKE_ROOM.minZ + SMOKE_ROOM.maxZ) / 2);
  const smokeBulb = new THREE.PointLight(0xfff6e4, 18, 8, 1.5);
  smokeBulb.position.copy(smokeLight.position);
  root.add(smokeLight, smokeBulb);
  // West and east walls start south of the gallery so the hallway stays open.
  addBox(root, colliders, SMOKE_ROOM.minX, SMOKE_ROOM.minX + 0.16, PANO_GALLERY.maxZ, SMOKE_ROOM.maxZ, WALL_H, wallMat, 'smoke_wall_w');
  addBox(root, colliders, SMOKE_ROOM.maxX - 0.16, SMOKE_ROOM.maxX, PANO_GALLERY.maxZ, SMOKE_ROOM.maxZ, WALL_H, wallMat, 'smoke_wall_e');
  // Lip either side of the stair mouth. The chute itself (x 36.9–40.7) stays open.
  addBox(root, colliders, SMOKE_ROOM.minX, SMOKE_RAMP.minX - 0.15, SMOKE_ROOM.maxZ - 0.16, SMOKE_ROOM.maxZ, WALL_H, wallMat, 'smoke_lip_w');
  addBox(root, colliders, SMOKE_RAMP.maxX + 0.15, SMOKE_ROOM.maxX, SMOKE_ROOM.maxZ - 0.16, SMOKE_ROOM.maxZ, WALL_H, wallMat, 'smoke_lip_e');
  const smokeSign = makeClubSign({ text: 'SMOKING', bg: '#2b1024', fg: '#ffd2ef', border: '#ff52b8', width: 2.2, height: 0.42 });
  smokeSign.position.set(42.4, DECK_Y + 2.55, PANO_GALLERY.maxZ + 0.05);
  root.add(smokeSign);

  // Lounge steps, then two white couches. Neither rect covers (51.5, 51.2).
  const stepH = [0.22, 0.4, 0.58];
  const stepDepth = (LOUNGE_STEPS.maxZ - LOUNGE_STEPS.minZ) / stepH.length;
  stepH.forEach((h, i) => {
    const z0 = LOUNGE_STEPS.minZ + i * stepDepth;
    addBox(root, colliders, LOUNGE_STEPS.minX, LOUNGE_STEPS.maxX, z0, z0 + stepDepth + 0.02, h, tile, `lounge_step_${i}`, false);
  });
  for (const couch of LOUNGE_COUCHES) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(couch.sx, 0.32, couch.sz), cloth);
    seat.name = 'lounge_couch';
    seat.position.set(couch.x, DECK_Y + 0.36, couch.z);
    const back = new THREE.Mesh(new THREE.BoxGeometry(couch.sx, 0.42, 0.12), cloth);
    back.position.set(couch.x, DECK_Y + 0.62, couch.z + couch.sz / 2 - 0.06);
    root.add(seat, back);
    colliders.push({
      minX: couch.x - couch.sx / 2,
      maxX: couch.x + couch.sx / 2,
      minZ: couch.z - couch.sz / 2,
      maxZ: couch.z + couch.sz / 2,
      height: DECK_Y + 0.7,
      minY: DECK_Y,
      enabled: true,
    });
  }
  const loungeTube = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.05, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xfff8ef, toneMapped: false }),
  );
  loungeTube.position.set(51.2, DECK_Y + 2.7, 51.5);
  const loungeBulb = new THREE.PointLight(0xfff4e8, 12, 6, 1.6);
  loungeBulb.position.copy(loungeTube.position);
  root.add(loungeTube, loungeBulb);

  // Alcove shells. The bench is a short block at the back so the horse can stand inside.
  const benchMat = wood;
  for (const wall of alcoveSightWalls()) {
    addBox(root, colliders, wall.minX, wall.maxX, wall.minZ, wall.maxZ, WALL_H, wallMat, 'alcove_wall');
  }
  for (const a of ALCOVES) {
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(a.maxX - a.minX - 0.2, 0.03, a.maxZ - a.minZ - 0.2),
      benchMat,
    );
    floor.position.set((a.minX + a.maxX) / 2, DECK_Y + 0.02, (a.minZ + a.maxZ) / 2);
    const bench = new THREE.Mesh(new THREE.BoxGeometry((a.maxX - a.minX) * 0.72, 0.32, 0.38), cloth);
    bench.position.set((a.minX + a.maxX) / 2, DECK_Y + 0.36, a.maxZ - 0.32);
    const alcoveTube = new THREE.Mesh(
      new THREE.BoxGeometry((a.maxX - a.minX) * 0.7, 0.04, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfff1dc, toneMapped: false }),
    );
    alcoveTube.position.set((a.minX + a.maxX) / 2, DECK_Y + 2.35, (a.minZ + a.maxZ) / 2);
    const alcoveBulb = new THREE.PointLight(0xffe6c4, 11, 3.4, 1.4);
    alcoveBulb.position.set((a.minX + a.maxX) / 2, DECK_Y + 2.15, (a.minZ + a.maxZ) / 2);
    root.add(floor, bench, alcoveTube, alcoveBulb);
    colliders.push({
      minX: a.minX + 0.28,
      maxX: a.maxX - 0.28,
      minZ: a.maxZ - 0.42,
      maxZ: a.maxZ - 0.16,
      height: DECK_Y + 0.5,
      minY: DECK_Y,
      enabled: true,
    });
  }
}
