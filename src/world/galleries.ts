// World: walkable steel-and-concrete mezzanine galleries, catwalk bridge, and monumental steel stairs
// overlooking main_hall at y = FLOOR_HEIGHT (9 m). Issue #71.
import * as THREE from 'three';
import { CELL, FLOOR_HEIGHT, cellCenter } from '../contracts';
import type { LevelData } from '../data';
import { pointOnDanceFloor } from './level';
import {
  applyWorldUVs,
  boardConcreteTextures,
  CONCRETE_GALLERY_COLOR,
  CONCRETE_TILE_SIZE,
  concreteBox,
  mergeNonIndexed,
} from './architecture';
import { SMOKE_RAMP, SMOKE_WINGS } from './pano-layout';

export interface Galleries {
  root: THREE.Group;
  /** Returns target { floor: 0 | 1, y: number } for horse at (x, z), smoothly ramping on stairs. */
  elevationAt(x: number, z: number, currentFloor: number, currentY: number): { floor: number; y: number };
  /** Keeps the horse inside walkable gallery decks + stair chute when on floor 1 or climbing stairs. Mutates pos. */
  resolve(pos: THREE.Vector3, radius: number, currentFloor: number, currentY: number): void;
}

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Gallery geometry in world metres (main_hall cells [[1, 1], [10, 8]] => x = 6..66, z = 6..54).
const DECK_Y = FLOOR_HEIGHT; // 9 m
const SLAB_THICK = 0.8;
const RAIL_H = 1.15;

// Walkable floor-1 balcony rectangles (0.5 m inset from outer hall walls at x=6, x=66, z=54).
const WEST_DECK: Rect = { minX: 6.5, maxX: 12.5, minZ: 12.0, maxZ: 53.5 };
const EAST_DECK: Rect = { minX: 59.5, maxX: 65.5, minZ: 12.0, maxZ: 53.5 };
const SOUTH_DECK: Rect = { minX: 6.5, maxX: 65.5, minZ: 47.5, maxZ: 53.5 };
// Catwalk spans x = 12.5..59.5, z = 26..30.5 (extra 0.5 m south gives 2.4 m clear passage around pillars [3,4] and [7,4]).
const CATWALK_VISUAL: Rect = { minX: 12.5, maxX: 59.5, minZ: 26.0, maxZ: 30.5 };
// Extended across west/east decks so the eroded union has zero seams at the catwalk junctions.
const CATWALK_WALKABLE: Rect = { minX: 6.5, maxX: 65.5, minZ: 26.0, maxZ: 30.5 };

// Stair in the Garderobe, west of the maze (maze starts at x = 18). Climbs +z from the lobby onto the south deck.
// rotation.x = -pitch: local +z rises, so the south end is the landing. Check: mid y = 4.5, +z end at y = 9.
const STAIR_MIN_X = 8.4;
const STAIR_MAX_X = 11.8;
const STAIR_MIN_Z = 36.6;
const STAIR_MAX_Z = 50.6;
const STAIR_LEN = STAIR_MAX_Z - STAIR_MIN_Z; // 14.0 m (~32.7 deg pitch)
const STAIR_WIDTH = STAIR_MAX_X - STAIR_MIN_X; // 3.6 m
const STAIR_MID_X = (STAIR_MIN_X + STAIR_MAX_X) / 2;
const STAIR_STEPS = 36;

// Upper flight plus 1.6 m of the landing. The rects have to overlap: resolve erodes
// each one by the body radius, and the head sits 0.88 m in front, so a flush seam
// opens a gap and the horse stalls at y ≈ 8.3. Do not run this to SOUTH_DECK.maxZ.
const STAIR_TOP_WALKABLE: Rect = { minX: STAIR_MIN_X, maxX: STAIR_MAX_X, minZ: STAIR_MIN_Z + STAIR_LEN * 0.8, maxZ: STAIR_MAX_Z + 1.6 };

// Headroom drops under 3.3 m before z = 41.8. The mouth (z < ~39) stays open so you can step on.
const STAIR_LOW_BLOCK: Rect = {
  minX: STAIR_MIN_X,
  maxX: STAIR_MAX_X,
  minZ: STAIR_MIN_Z + STAIR_LEN * 0.17,
  maxZ: STAIR_MIN_Z + STAIR_LEN * 0.37,
};

// Ramp down to the ground Panorama, still west of the maze. +z descends.
// rotation.x = +pitch: local +z drops. Check: mid y = 4.5, +z end at y = 0, -z end at y = 9.
const RAMP_MIN_X = 13.2;
const RAMP_MAX_X = 17.2;
const RAMP_TOP_Z = 53.5;
const RAMP_BOT_Z = 67.5;
const RAMP_LEN = RAMP_BOT_Z - RAMP_TOP_Z;
const RAMP_WIDTH = RAMP_MAX_X - RAMP_MIN_X;
const RAMP_MID_X = (RAMP_MIN_X + RAMP_MAX_X) / 2;
const RAMP_STEPS = 36;
// Tongue overlaps the south deck by 1.6 m so the head can step onto the ramp.
const RAMP_TONGUE: Rect = { minX: RAMP_MIN_X, maxX: RAMP_MAX_X, minZ: RAMP_TOP_Z - 1.6, maxZ: RAMP_TOP_Z + RAMP_LEN * 0.2 };
const RAMP_LOW_BLOCK: Rect = {
  minX: RAMP_MIN_X,
  maxX: RAMP_MAX_X,
  minZ: RAMP_TOP_Z + RAMP_LEN * 0.67,
  maxZ: RAMP_TOP_Z + RAMP_LEN * 0.85,
};

// Phase C smoking-room stair. Same z run as the phase A ramp, so rampYAt applies. Do not edit RAMP_*.
const SMOKE_MIN_X = SMOKE_RAMP.minX;
const SMOKE_MAX_X = SMOKE_RAMP.maxX;
const SMOKE_TOP_Z = SMOKE_RAMP.topZ;
const SMOKE_BOT_Z = SMOKE_RAMP.botZ;
const SMOKE_LEN = SMOKE_BOT_Z - SMOKE_TOP_Z;
const SMOKE_WIDTH = SMOKE_MAX_X - SMOKE_MIN_X;
const SMOKE_MID_X = (SMOKE_MIN_X + SMOKE_MAX_X) / 2;
const SMOKE_TONGUE: Rect = { minX: SMOKE_MIN_X, maxX: SMOKE_MAX_X, minZ: SMOKE_TOP_Z - 1.6, maxZ: SMOKE_TOP_Z + SMOKE_LEN * 0.2 };
const SMOKE_LOW_BLOCK: Rect = {
  minX: SMOKE_MIN_X,
  maxX: SMOKE_MAX_X,
  minZ: SMOKE_TOP_Z + SMOKE_LEN * 0.67,
  maxZ: SMOKE_TOP_Z + SMOKE_LEN * 0.85,
};

// West deck split around the stair hole. Mezzanine fills x = 12.5..18 so the lobby roof is a floor.
const WEST_NORTH: Rect = { minX: 6.5, maxX: 12.5, minZ: 12.0, maxZ: STAIR_MIN_Z };
const WEST_STAIR_W: Rect = { minX: 6.5, maxX: STAIR_MIN_X, minZ: STAIR_MIN_Z, maxZ: SOUTH_DECK.minZ };
const WEST_STAIR_E: Rect = { minX: STAIR_MAX_X, maxX: 12.5, minZ: STAIR_MIN_Z, maxZ: SOUTH_DECK.minZ };
const MEZZ: Rect = { minX: 12.5, maxX: 18, minZ: 12.0, maxZ: SOUTH_DECK.minZ };
// Walkable-only overlap across the west deck -> mezz -> dance floor junctions. Flush seams erode
// into a 1.4 m gap the horse can't cross, and the west light shafts land right at x ~ 12.3 (#360).
const MEZZ_WALKABLE: Rect = { minX: 10.9, maxX: 19.6, minZ: 12.0, maxZ: SOUTH_DECK.minZ + 1.6 };
const DANCE: Rect = { minX: 18, maxX: 66, minZ: 12.0, maxZ: 54 };
const SOUTH_W: Rect = { minX: 6.5, maxX: 8.2, minZ: SOUTH_DECK.minZ - 1.6, maxZ: SOUTH_DECK.maxZ };
const SOUTH_E: Rect = { minX: 12, maxX: 65.5, minZ: SOUTH_DECK.minZ, maxZ: SOUTH_DECK.maxZ };
// Overlaps SOUTH_W and SOUTH_E by 1.6 m. A flush join at x = 12 stalls a horse walking off the landing.
const SOUTH_LAND: Rect = { minX: 6.6, maxX: 13.6, minZ: 50.8, maxZ: SOUTH_DECK.maxZ };

const WALKABLE: Rect[] = [
  WEST_NORTH, WEST_STAIR_W, WEST_STAIR_E, EAST_DECK,
  SOUTH_W, SOUTH_E, SOUTH_LAND,
  MEZZ, MEZZ_WALKABLE, DANCE, CATWALK_WALKABLE,
  STAIR_TOP_WALKABLE, RAMP_TONGUE, SMOKE_TONGUE,
];

const PILLAR_HALF = 1.1; // hall_pillar solid footprint is 2.2 x 2.2 m

function stairYAt(z: number): number {
  const t = Math.max(0, Math.min(1, (z - STAIR_MIN_Z) / STAIR_LEN));
  return t * DECK_Y;
}

function rampYAt(z: number): number {
  const t = Math.max(0, Math.min(1, (z - RAMP_TOP_Z) / RAMP_LEN));
  return (1 - t) * DECK_Y;
}

function inRect(x: number, z: number, r: Rect, margin = 0): boolean {
  return x >= r.minX + margin && x <= r.maxX - margin && z >= r.minZ + margin && z <= r.maxZ - margin;
}

function pushOutOfRect(pos: THREE.Vector3, radius: number, c: Rect): void {
  const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
  const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
  const dx = pos.x - nx;
  const dz = pos.z - nz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    pos.x = nx + (dx / d) * radius;
    pos.z = nz + (dz / d) * radius;
  } else {
    const left = pos.x - c.minX;
    const right = c.maxX - pos.x;
    const up = pos.z - c.minZ;
    const down = c.maxZ - pos.z;
    const m = Math.min(left, right, up, down);
    if (m === left) pos.x = c.minX - radius;
    else if (m === right) pos.x = c.maxX + radius;
    else if (m === up) pos.z = c.minZ - radius;
    else pos.z = c.maxZ + radius;
  }
}

/** Clamp (pos.x, pos.z) to the nearest point inside the union of eroded walkable rectangles. */
function clampToUnion(pos: THREE.Vector3, rects: Rect[]): void {
  let bestX = pos.x;
  let bestZ = pos.z;
  let bestD2 = Infinity;
  for (const r of rects) {
    if (r.minX > r.maxX || r.minZ > r.maxZ) continue;
    if (pos.x >= r.minX && pos.x <= r.maxX && pos.z >= r.minZ && pos.z <= r.maxZ) return;
    const cx = Math.max(r.minX, Math.min(pos.x, r.maxX));
    const cz = Math.max(r.minZ, Math.min(pos.z, r.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestX = cx;
      bestZ = cz;
    }
  }
  pos.x = bestX;
  pos.z = bestZ;
}

/** Procedural industrial steel catwalk grating texture. */
function makeGrateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#181a1d';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#383d44';
    g.lineWidth = 2;
    for (let i = 0; i <= 128; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 128);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(128, i);
      g.stroke();
    }
    g.strokeStyle = '#4c525c';
    g.lineWidth = 1;
    for (let i = 8; i < 128; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 128);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 2);
  return tex;
}

interface BoxTransform {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

function makeInstancedBoxes(
  boxes: BoxTransform[],
  material: THREE.Material,
  name: string,
): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, boxes.length);
  mesh.name = name;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0);
    dummy.scale.set(b.sx, b.sy, b.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function buildGalleries(data: LevelData): Galleries {
  const root = new THREE.Group();
  root.name = 'galleries';

  // Find hall pillars that intersect the catwalk bridge (pillars [3,4] and [7,4]).
  const deckPillars: Rect[] = [];
  const mainHall = data.zones.main_hall;
  const [c0, r0] = mainHall[0];
  const [c1, r1] = mainHall[1];
  data.grid.forEach((line, row) => {
    if (row < r0 || row > r1) return;
    [...line].forEach((ch, col) => {
      if (col < c0 || col > c1) return;
      if (data.legend[ch] !== 'hall_pillar') return;
      const c = cellCenter(col, row);
      const pRect: Rect = {
        minX: c.x - PILLAR_HALF,
        maxX: c.x + PILLAR_HALF,
        minZ: c.z - PILLAR_HALF,
        maxZ: c.z + PILLAR_HALF,
      };
      const overlapsCatwalk =
        pRect.maxX > CATWALK_VISUAL.minX &&
        pRect.minX < CATWALK_VISUAL.maxX &&
        pRect.maxZ > CATWALK_VISUAL.minZ &&
        pRect.minZ < CATWALK_VISUAL.maxZ;
      if (overlapsCatwalk) deckPillars.push(pRect);
    });
  });

  // Materials (reuses shared cold Sichtbeton PBR texture triplet from architecture.ts).
  const concreteTex = boardConcreteTextures();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_GALLERY_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.11,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.94,
    metalness: 0.04,
  });
  const grateTex = makeGrateTexture();
  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x3b4047,
    map: grateTex,
    roughness: 0.62,
    metalness: 0.72,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e2126,
    roughness: 0.48,
    metalness: 0.82,
  });
  const treadMat = new THREE.MeshStandardMaterial({
    color: 0x343940,
    roughness: 0.55,
    metalness: 0.76,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x191b1f,
    roughness: 0.42,
    metalness: 0.85,
  });
  const nosingMat = new THREE.MeshStandardMaterial({
    color: 0x525a64,
    roughness: 0.5,
    metalness: 0.65,
  });

  // 1. Concrete balcony decks (0.8 m thick fascia slabs, non-overlapping at corners to avoid z-fighting).
  // Extend outer visual edges flush to hall walls (x=6, x=66, z=54); walkable bounds stay inset 0.5 m.
  const hallMinX = c0 * CELL; // 6
  const hallMaxX = (c1 + 1) * CELL; // 66
  const hallMaxZ = (r1 + 1) * CELL; // 54

  const addSlab = (minX: number, maxX: number, minZ: number, maxZ: number, name: string) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cy = DECK_Y - SLAB_THICK / 2;
    const cz = (minZ + maxZ) / 2;
    const geo = new THREE.BoxGeometry(w, SLAB_THICK, d);
    applyWorldUVs(geo, CONCRETE_TILE_SIZE, cx, cy, cz);
    const mesh = new THREE.Mesh(geo, concreteMat);
    mesh.name = name;
    mesh.position.set(cx, cy, cz);
    root.add(mesh);
  };
  // West deck, split so the stair treads are not buried in the slab.
  addSlab(hallMinX, WEST_DECK.maxX, WEST_DECK.minZ, STAIR_MIN_Z, 'gallery_west_north_slab');
  addSlab(hallMinX, STAIR_MIN_X, STAIR_MIN_Z, SOUTH_DECK.minZ, 'gallery_west_stair_w_slab');
  addSlab(STAIR_MAX_X, WEST_DECK.maxX, STAIR_MIN_Z, SOUTH_DECK.minZ, 'gallery_west_stair_e_slab');
  // Mezzanine over the Garderobe (x = 12.5..18). Stop 2 cm short of the catwalk so the grate is the only surface there.
  addSlab(MEZZ.minX, MEZZ.maxX, MEZZ.minZ, CATWALK_VISUAL.minZ - 0.02, 'gallery_mezz_north_slab');
  addSlab(MEZZ.minX, MEZZ.maxX, CATWALK_VISUAL.maxZ + 0.02, SOUTH_DECK.minZ - 0.02, 'gallery_mezz_south_slab');
  // Dance floor. East deck starts at 59.5, south deck at 47.5, catwalk owns z = 26..30.5.
  addSlab(DANCE.minX, EAST_DECK.minX - 0.02, DANCE.minZ, CATWALK_VISUAL.minZ - 0.02, 'gallery_dance_north_slab');
  addSlab(DANCE.minX, EAST_DECK.minX - 0.02, CATWALK_VISUAL.maxZ + 0.02, SOUTH_DECK.minZ - 0.02, 'gallery_dance_south_slab');
  addSlab(EAST_DECK.minX, hallMaxX, EAST_DECK.minZ, SOUTH_DECK.minZ, 'gallery_east_slab');
  // South deck with a hole for the stair landing (x = 8.2..12, z = 47.5..50.8).
  addSlab(hallMinX, 8.2, SOUTH_DECK.minZ, hallMaxZ, 'gallery_south_w_slab');
  addSlab(12, hallMaxX, SOUTH_DECK.minZ, hallMaxZ, 'gallery_south_e_slab');
  addSlab(8.2, 12, 50.8, hallMaxZ, 'gallery_south_land_slab');

  // 2. Walkable steel catwalk bridge deck.
  const catW = CATWALK_VISUAL.maxX - CATWALK_VISUAL.minX;
  const catD = CATWALK_VISUAL.maxZ - CATWALK_VISUAL.minZ;
  const catDeck = new THREE.Mesh(new THREE.BoxGeometry(catW, 0.28, catD), grateMat);
  catDeck.name = 'gallery_catwalk_deck';
  catDeck.position.set((CATWALK_VISUAL.minX + CATWALK_VISUAL.maxX) / 2, DECK_Y - 0.14, (CATWALK_VISUAL.minZ + CATWALK_VISUAL.maxZ) / 2);
  root.add(catDeck);

  // 3. Cantilevered concrete wall corbel brackets (y = 5.6..8.2 m, completely clear of floor-0 navigation).
  // Placed only on solid wall segments (skipping doorway openings at z = 24..30 and x = 36..42).
  // Merged with world-scale concrete UVs so every corbel stays 1 draw call with zero texture stretching.
  const corbelParts: THREE.BufferGeometry[] = [];
  const sideBracketZs = [14, 20, 34, 40, 46, 52];
  for (const bz of sideBracketZs) {
    // West corbels skip the stair flight. East corbels stay.
    const clearOfStair = bz < STAIR_MIN_Z - 0.6 || bz > STAIR_MAX_Z + 0.6;
    if (clearOfStair) {
      corbelParts.push(concreteBox(3.6, 1.1, 0.75, hallMinX + 1.8, DECK_Y - SLAB_THICK - 0.55, bz));
      corbelParts.push(concreteBox(1.8, 1.1, 0.75, hallMinX + 0.9, DECK_Y - SLAB_THICK - 1.65, bz));
    }
    corbelParts.push(concreteBox(3.6, 1.1, 0.75, hallMaxX - 1.8, DECK_Y - SLAB_THICK - 0.55, bz));
    corbelParts.push(concreteBox(1.8, 1.1, 0.75, hallMaxX - 0.9, DECK_Y - SLAB_THICK - 1.65, bz));
  }
  const southBracketXs = [12, 18, 24, 30, 46, 52, 58];
  for (const bx of southBracketXs) {
    if (bx > 7.5 && bx < 12.8) continue;
    corbelParts.push(concreteBox(0.75, 1.1, 3.6, bx, DECK_Y - SLAB_THICK - 0.55, hallMaxZ - 1.8));
    corbelParts.push(concreteBox(0.75, 1.1, 1.8, bx, DECK_Y - SLAB_THICK - 1.65, hallMaxZ - 0.9));
  }
  const corbelMesh = new THREE.Mesh(mergeNonIndexed(corbelParts), concreteMat);
  corbelMesh.name = 'gallery_corbels';
  root.add(corbelMesh);

  // 4. Structural dark steel members (catwalk girders, under-deck ribs, pillar collars, fascia edge channels, stair stringers).
  const steelBoxes: BoxTransform[] = [];

  // Catwalk longitudinal side girders (0.55 m tall beneath the 0.28 m grate = 0.83 m total profile).
  steelBoxes.push({
    x: (CATWALK_VISUAL.minX + CATWALK_VISUAL.maxX) / 2,
    y: DECK_Y - 0.54,
    z: CATWALK_VISUAL.minZ + 0.09,
    sx: catW,
    sy: 0.56,
    sz: 0.18,
  });
  steelBoxes.push({
    x: (CATWALK_VISUAL.minX + CATWALK_VISUAL.maxX) / 2,
    y: DECK_Y - 0.54,
    z: CATWALK_VISUAL.maxZ - 0.09,
    sx: catW,
    sy: 0.56,
    sz: 0.18,
  });

  // Catwalk transverse cross-ribs every 3 m.
  for (let rx = CATWALK_VISUAL.minX + 2.0; rx <= CATWALK_VISUAL.maxX - 1.5; rx += 3.0) {
    steelBoxes.push({
      x: rx,
      y: DECK_Y - 0.44,
      z: (CATWALK_VISUAL.minZ + CATWALK_VISUAL.maxZ) / 2,
      sx: 0.14,
      sy: 0.34,
      sz: catD - 0.2,
    });
  }

  // Heavy steel collar brackets anchoring the catwalk into pillars [3,4] and [7,4].
  for (const p of deckPillars) {
    const px = (p.minX + p.maxX) / 2;
    const pz = (p.minZ + p.maxZ) / 2;
    steelBoxes.push({ x: px, y: DECK_Y - 0.45, z: pz, sx: 2.55, sy: 0.92, sz: 2.55 });
  }

  // North edge is a real drop into the row-1 corridor. Inner lips are gone: the dance floor is one surface.
  const trimY = DECK_Y - 0.12;
  steelBoxes.push({ x: (hallMinX + MEZZ.maxX) / 2, y: trimY, z: WEST_DECK.minZ, sx: MEZZ.maxX - hallMinX, sy: 0.26, sz: 0.09 });
  steelBoxes.push({ x: (DANCE.minX + EAST_DECK.minX) / 2, y: trimY, z: DANCE.minZ, sx: EAST_DECK.minX - DANCE.minX, sy: 0.26, sz: 0.09 });
  steelBoxes.push({ x: (EAST_DECK.minX + hallMaxX) / 2, y: trimY, z: EAST_DECK.minZ, sx: hallMaxX - EAST_DECK.minX, sy: 0.26, sz: 0.09 });

  // Monumental staircase stringers, central spine girder, mid-span columns, and top knee-braces.
  const pitch = Math.atan2(DECK_Y, STAIR_LEN);
  const slopeLen = Math.hypot(STAIR_LEN, DECK_Y);
  const stairMidZ = (STAIR_MIN_Z + STAIR_MAX_Z) / 2;
  const stairMidY = DECK_Y / 2;

  // Left & right side stringers (rotation.x = -pitch tilts local +Z upward toward +Y).
  steelBoxes.push({ x: STAIR_MIN_X - 0.07, y: stairMidY - 0.16, z: stairMidZ, sx: 0.14, sy: 0.56, sz: slopeLen + 0.2, rx: -pitch });
  steelBoxes.push({ x: STAIR_MAX_X + 0.07, y: stairMidY - 0.16, z: stairMidZ, sx: 0.14, sy: 0.56, sz: slopeLen + 0.2, rx: -pitch });
  // Central heavy spine girder underneath the treads.
  steelBoxes.push({ x: STAIR_MID_X, y: stairMidY - 0.36, z: stairMidZ, sx: 0.24, sy: 0.42, sz: slopeLen, rx: -pitch });

  // Two steel support columns where the flight is still low, plus a cross tie.
  const colZ = STAIR_MIN_Z + STAIR_LEN * 0.32;
  const colH = stairYAt(colZ) - 0.2;
  steelBoxes.push({ x: STAIR_MIN_X + 0.1, y: colH / 2, z: colZ, sx: 0.22, sy: colH, sz: 0.22 });
  steelBoxes.push({ x: STAIR_MAX_X - 0.1, y: colH / 2, z: colZ, sx: 0.22, sy: colH, sz: 0.22 });
  steelBoxes.push({ x: STAIR_MID_X, y: colH - 0.15, z: colZ, sx: STAIR_WIDTH - 0.1, sy: 0.22, sz: 0.22 });

  // Diagonal steel knee-struts from the south balcony slab underside bracing the upper stair flight.
  steelBoxes.push({ x: STAIR_MIN_X + 0.1, y: DECK_Y - 1.5, z: STAIR_MAX_Z - 1.2, sx: 0.18, sy: 0.2, sz: 3.1, rx: -0.92 });
  steelBoxes.push({ x: STAIR_MAX_X - 0.1, y: DECK_Y - 1.5, z: STAIR_MAX_Z - 1.2, sx: 0.18, sy: 0.2, sz: 3.1, rx: -0.92 });

  // Down-ramp stringers. +pitch drops the +z end onto the ground Panorama.
  const rampPitch = Math.atan2(DECK_Y, RAMP_LEN);
  const rampSlope = Math.hypot(RAMP_LEN, DECK_Y);
  const rampMidZ = (RAMP_TOP_Z + RAMP_BOT_Z) / 2;
  const rampMidY = DECK_Y / 2;
  steelBoxes.push({ x: RAMP_MIN_X - 0.07, y: rampMidY - 0.16, z: rampMidZ, sx: 0.14, sy: 0.56, sz: rampSlope + 0.2, rx: rampPitch });
  steelBoxes.push({ x: RAMP_MAX_X + 0.07, y: rampMidY - 0.16, z: rampMidZ, sx: 0.14, sy: 0.56, sz: rampSlope + 0.2, rx: rampPitch });
  steelBoxes.push({ x: RAMP_MID_X, y: rampMidY - 0.36, z: rampMidZ, sx: 0.24, sy: 0.42, sz: rampSlope, rx: rampPitch });
  // Smoking-room stair. +pitch, south end low, same check as the phase A ramp.
  steelBoxes.push({ x: SMOKE_MIN_X - 0.07, y: rampMidY - 0.16, z: rampMidZ, sx: 0.14, sy: 0.56, sz: rampSlope + 0.2, rx: rampPitch });
  steelBoxes.push({ x: SMOKE_MAX_X + 0.07, y: rampMidY - 0.16, z: rampMidZ, sx: 0.14, sy: 0.56, sz: rampSlope + 0.2, rx: rampPitch });
  steelBoxes.push({ x: SMOKE_MID_X, y: rampMidY - 0.36, z: rampMidZ, sx: 0.24, sy: 0.42, sz: rampSlope, rx: rampPitch });

  root.add(makeInstancedBoxes(steelBoxes, darkSteelMat, 'gallery_steel_structure'));

  // 5. Instanced staircase treads (36 steel steps) + floor-0 entry threshold plate.
  const treads: BoxTransform[] = [];
  const stepRise = DECK_Y / STAIR_STEPS;
  const stepRun = STAIR_LEN / STAIR_STEPS;
  for (let i = 0; i < STAIR_STEPS; i++) {
    const topY = (i + 1) * stepRise;
    const cz = STAIR_MIN_Z + (i + 0.5) * stepRun;
    treads.push({
      x: STAIR_MID_X,
      y: topY - 0.035,
      z: cz,
      sx: STAIR_WIDTH - 0.06,
      sy: 0.07,
      sz: stepRun + 0.05,
    });
  }
  // Ramp treads start just south of the slab lip (z = 54) so they don't z-fight the deck.
  const rampVisualZ = 54.1;
  const rampRun = (RAMP_BOT_Z - rampVisualZ) / RAMP_STEPS;
  for (let i = 0; i < RAMP_STEPS; i++) {
    const cz = rampVisualZ + (i + 0.5) * rampRun;
    const topY = rampYAt(cz);
    treads.push({
      x: RAMP_MID_X,
      y: topY - 0.035,
      z: cz,
      sx: RAMP_WIDTH - 0.06,
      sy: 0.07,
      sz: rampRun + 0.05,
    });
  }
  const smokeRun = (SMOKE_BOT_Z - rampVisualZ) / RAMP_STEPS;
  for (let i = 0; i < RAMP_STEPS; i++) {
    const cz = rampVisualZ + (i + 0.5) * smokeRun;
    const topY = rampYAt(cz);
    treads.push({
      x: SMOKE_MID_X,
      y: topY - 0.035,
      z: cz,
      sx: SMOKE_WIDTH - 0.06,
      sy: 0.07,
      sz: smokeRun + 0.05,
    });
  }
  root.add(makeInstancedBoxes(treads, treadMat, 'gallery_stair_treads'));

  // Subtle steel threshold plate at bottom of stairs so the entry mouth reads clearly on the dark dance floor.
  const entryPlate = new THREE.Mesh(new THREE.BoxGeometry(STAIR_WIDTH + 0.28, 0.04, 0.65), nosingMat);
  entryPlate.name = 'gallery_stair_entry';
  entryPlate.position.set(STAIR_MID_X, 0.02, STAIR_MIN_Z - 0.28);
  root.add(entryPlate);
  const rampPlate = new THREE.Mesh(new THREE.BoxGeometry(RAMP_WIDTH + 0.28, 0.04, 0.65), nosingMat);
  rampPlate.name = 'gallery_ramp_entry';
  rampPlate.position.set(RAMP_MID_X, 0.02, RAMP_BOT_Z + 0.2);
  root.add(rampPlate);
  const smokePlate = new THREE.Mesh(new THREE.BoxGeometry(SMOKE_WIDTH + 0.28, 0.04, 0.65), nosingMat);
  smokePlate.name = 'gallery_smoke_ramp_entry';
  smokePlate.position.set(SMOKE_MID_X, 0.02, SMOKE_BOT_Z + 0.2);
  root.add(smokePlate);
  for (const wing of SMOKE_WINGS) {
    const ww = wing.maxX - wing.minX;
    const wd = wing.maxZ - wing.minZ;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ww, 3.2, wd), darkSteelMat);
    wall.name = 'gallery_smoke_wing';
    wall.position.set((wing.minX + wing.maxX) / 2, 1.6, (wing.minZ + wing.maxZ) / 2);
    root.add(wall);
  }

  // 6. Dark steel railings (1.15 m tall: top rail, mid rail, kickplate, instanced vertical balusters).
  const railBars: BoxTransform[] = [];
  const balusters: BoxTransform[] = [];

  const addRailingSegment = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const isX = Math.abs(dx) >= Math.abs(dz);
    const sxTop = isX ? len : 0.06;
    const szTop = isX ? 0.06 : len;
    const sxMid = isX ? len : 0.04;
    const szMid = isX ? 0.04 : len;
    const sxKick = isX ? len : 0.03;
    const szKick = isX ? 0.03 : len;

    // Top rail, mid rail, and industrial toe-board / kickplate.
    railBars.push({ x: mx, y: DECK_Y + RAIL_H, z: mz, sx: sxTop, sy: 0.05, sz: szTop });
    railBars.push({ x: mx, y: DECK_Y + RAIL_H * 0.5, z: mz, sx: sxMid, sy: 0.04, sz: szMid });
    railBars.push({ x: mx, y: DECK_Y + 0.06, z: mz, sx: sxKick, sy: 0.12, sz: szKick });

    // Vertical balusters spaced ~0.95 m apart, including both end posts.
    const count = Math.max(2, Math.ceil(len / 0.95) + 1);
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      const px = x0 + dx * f;
      const pz = z0 + dz * f;
      const isEnd = i === 0 || i === count - 1;
      const thick = isEnd ? 0.06 : 0.04;
      balusters.push({ x: px, y: DECK_Y + RAIL_H / 2, z: pz, sx: thick, sy: RAIL_H, sz: thick });
    }
  };

  // North edge into the ground corridor, extended across the mezzanine and the dance floor.
  addRailingSegment(WEST_DECK.minX, WEST_DECK.minZ, MEZZ.maxX, WEST_DECK.minZ);
  addRailingSegment(DANCE.minX, DANCE.minZ, EAST_DECK.minX, DANCE.minZ);
  addRailingSegment(EAST_DECK.minX, EAST_DECK.minZ, EAST_DECK.maxX, EAST_DECK.minZ);
  // Outer wall overlooks. Inner edges and the catwalk rails are gone: that surface is continuous.
  addRailingSegment(WEST_DECK.minX, 4 * CELL, WEST_DECK.minX, 5 * CELL);
  addRailingSegment(EAST_DECK.maxX, 4 * CELL, EAST_DECK.maxX, 5 * CELL);

  // Stairwell hole. No south cap: that side opens onto the landing.
  addRailingSegment(STAIR_MIN_X, STAIR_MIN_Z, STAIR_MIN_X, STAIR_MAX_Z);
  addRailingSegment(STAIR_MAX_X, STAIR_MIN_Z, STAIR_MAX_X, STAIR_MAX_Z);
  addRailingSegment(STAIR_MIN_X, STAIR_MIN_Z, STAIR_MAX_X, STAIR_MIN_Z);

  // Sloped stair handrails (top rail, mid rail, and vertical balusters on both sides of the staircase).
  for (const sideX of [STAIR_MIN_X - 0.04, STAIR_MAX_X + 0.04]) {
    railBars.push({ x: sideX, y: stairMidY + RAIL_H, z: stairMidZ, sx: 0.06, sy: 0.05, sz: slopeLen + 0.1, rx: -pitch });
    railBars.push({ x: sideX, y: stairMidY + RAIL_H * 0.5, z: stairMidZ, sx: 0.04, sy: 0.04, sz: slopeLen + 0.1, rx: -pitch });
    const postCount = Math.ceil(STAIR_LEN / 0.95) + 1;
    for (let i = 0; i < postCount; i++) {
      const f = i / (postCount - 1);
      const pz = STAIR_MIN_Z + f * STAIR_LEN;
      const py = f * DECK_Y;
      const isEnd = i === 0 || i === postCount - 1;
      const thick = isEnd ? 0.06 : 0.04;
      balusters.push({ x: sideX, y: py + RAIL_H / 2, z: pz, sx: thick, sy: RAIL_H, sz: thick });
    }
  }

  // Sloped ramp handrails. +pitch, same check as the stringers: south end is the low end.
  for (const sideX of [RAMP_MIN_X - 0.04, RAMP_MAX_X + 0.04]) {
    railBars.push({ x: sideX, y: rampMidY + RAIL_H, z: rampMidZ, sx: 0.06, sy: 0.05, sz: rampSlope + 0.1, rx: rampPitch });
    railBars.push({ x: sideX, y: rampMidY + RAIL_H * 0.5, z: rampMidZ, sx: 0.04, sy: 0.04, sz: rampSlope + 0.1, rx: rampPitch });
    const postCount = Math.ceil(RAMP_LEN / 0.95) + 1;
    for (let i = 0; i < postCount; i++) {
      const f = i / (postCount - 1);
      const pz = RAMP_TOP_Z + f * RAMP_LEN;
      const py = (1 - f) * DECK_Y;
      const isEnd = i === 0 || i === postCount - 1;
      const thick = isEnd ? 0.06 : 0.04;
      balusters.push({ x: sideX, y: py + RAIL_H / 2, z: pz, sx: thick, sy: RAIL_H, sz: thick });
    }
  }

  // Smoking-room stair rails. Same pitch and z as the phase A ramp.
  for (const sideX of [SMOKE_MIN_X - 0.04, SMOKE_MAX_X + 0.04]) {
    railBars.push({ x: sideX, y: rampMidY + RAIL_H, z: rampMidZ, sx: 0.06, sy: 0.05, sz: rampSlope + 0.1, rx: rampPitch });
    railBars.push({ x: sideX, y: rampMidY + RAIL_H * 0.5, z: rampMidZ, sx: 0.04, sy: 0.04, sz: rampSlope + 0.1, rx: rampPitch });
    const postCount = Math.ceil(SMOKE_LEN / 0.95) + 1;
    for (let i = 0; i < postCount; i++) {
      const f = i / (postCount - 1);
      const pz = SMOKE_TOP_Z + f * SMOKE_LEN;
      const py = (1 - f) * DECK_Y;
      const isEnd = i === 0 || i === postCount - 1;
      const thick = isEnd ? 0.06 : 0.04;
      balusters.push({ x: sideX, y: py + RAIL_H / 2, z: pz, sx: thick, sy: RAIL_H, sz: thick });
    }
  }

  root.add(makeInstancedBoxes(railBars, railMat, 'gallery_rail_bars'));
  root.add(makeInstancedBoxes(balusters, railMat, 'gallery_balusters'));

  // 7. Elevation & Collision API state.
  let onStairs = false;
  let onRamp = false;
  let onSmoke = false;
  let lastX = NaN;
  let lastZ = NaN;

  const isOnAnyDeck = (x: number, z: number): boolean => WALKABLE.some((r) => inRect(x, z, r, -1));

  const stairChute = (x: number, z: number) =>
    x >= STAIR_MIN_X - 0.05 && x <= STAIR_MAX_X + 0.05 && z >= STAIR_MIN_Z && z <= STAIR_MAX_Z;
  const rampChute = (x: number, z: number) =>
    x >= RAMP_MIN_X - 0.05 && x <= RAMP_MAX_X + 0.05 && z >= RAMP_TOP_Z && z <= RAMP_BOT_Z;
  const smokeChute = (x: number, z: number) =>
    x >= SMOKE_MIN_X - 0.05 && x <= SMOKE_MAX_X + 0.05 && z >= SMOKE_TOP_Z && z <= SMOKE_BOT_Z;

  function followStair(x: number, z: number): { floor: number; y: number } | null {
    if (!onStairs) return null;
    if (z < STAIR_MIN_Z) {
      onStairs = false;
      return { floor: 0, y: 0 };
    }
    if (z > STAIR_MAX_Z) {
      onStairs = false;
      return { floor: 1, y: DECK_Y };
    }
    if (stairChute(x, z)) {
      const sy = stairYAt(z);
      return { floor: sy >= DECK_Y * 0.5 ? 1 : 0, y: sy };
    }
    onStairs = false;
    return null;
  }

  function followRamp(x: number, z: number): { floor: number; y: number } | null {
    if (!onRamp) return null;
    if (z > RAMP_BOT_Z) {
      onRamp = false;
      return { floor: 0, y: 0 };
    }
    if (z < RAMP_TOP_Z) {
      onRamp = false;
      return { floor: 1, y: DECK_Y };
    }
    if (rampChute(x, z)) {
      const ry = rampYAt(z);
      return { floor: ry >= DECK_Y * 0.5 ? 1 : 0, y: ry };
    }
    onRamp = false;
    return null;
  }

  function followSmoke(x: number, z: number): { floor: number; y: number } | null {
    if (!onSmoke) return null;
    if (z > SMOKE_BOT_Z) {
      onSmoke = false;
      return { floor: 0, y: 0 };
    }
    if (z < SMOKE_TOP_Z) {
      onSmoke = false;
      return { floor: 1, y: DECK_Y };
    }
    if (smokeChute(x, z)) {
      const ry = rampYAt(z);
      return { floor: ry >= DECK_Y * 0.5 ? 1 : 0, y: ry };
    }
    onSmoke = false;
    return null;
  }

  function tryEnter(
    inChute: boolean,
    surfaceY: number,
    currentFloor: number,
    currentY: number,
    flag: 'stair' | 'ramp' | 'smoke',
  ): { floor: number; y: number } | null {
    if (!inChute) return null;
    const midFlight = currentY > 0.3 && currentY < DECK_Y - 0.3;
    const fromBottom = currentFloor === 0 && currentY <= 0.6 && surfaceY <= 1.8;
    const fromTop = (currentFloor >= 1 || currentY >= DECK_Y - 0.6) && surfaceY >= DECK_Y - 1.8;
    if (midFlight || fromBottom || fromTop) {
      if (flag === 'stair') onStairs = true;
      else if (flag === 'ramp') onRamp = true;
      else onSmoke = true;
      return { floor: surfaceY >= DECK_Y * 0.5 ? 1 : 0, y: surfaceY };
    }
    // Under the flight on the ground. A horse already up on the deck must not be dropped through the hole.
    if (currentY < 0.6) return { floor: 0, y: 0 };
    return null;
  }

  function elevationAt(x: number, z: number, currentFloor: number, currentY: number): { floor: number; y: number } {
    if (Number.isFinite(lastX) && Math.hypot(x - lastX, z - lastZ) > 3.0) {
      onStairs = false;
      onRamp = false;
      onSmoke = false;
    }
    lastX = x;
    lastZ = z;

    const climbed = followStair(x, z) ?? followRamp(x, z) ?? followSmoke(x, z);
    if (climbed) return climbed;

    const entered =
      tryEnter(stairChute(x, z), stairYAt(z), currentFloor, currentY, 'stair') ??
      tryEnter(rampChute(x, z), rampYAt(z), currentFloor, currentY, 'ramp') ??
      tryEnter(smokeChute(x, z), rampYAt(z), currentFloor, currentY, 'smoke');
    if (entered) return entered;

    // Dance floor is y = 9 even when the query starts at y = 0. World keeps maze walkers down.
    if (pointOnDanceFloor(data, x, z)) return { floor: 1, y: DECK_Y };

    if (currentFloor >= 1 || currentY >= DECK_Y - 0.3) {
      if (isOnAnyDeck(x, z)) return { floor: 1, y: DECK_Y };
      return { floor: currentFloor, y: currentFloor * DECK_Y };
    }

    return { floor: 0, y: 0 };
  }

  function resolve(pos: THREE.Vector3, radius: number, currentFloor: number, currentY: number): void {
    if ((onStairs || onRamp || onSmoke) && Number.isFinite(lastX) && Math.hypot(pos.x - lastX, pos.z - lastZ) > 3.0) {
      onStairs = false;
      onRamp = false;
      onSmoke = false;
    }

    const eroded = WALKABLE.map((r) => ({
      minX: r.minX + radius,
      maxX: r.maxX - radius,
      minZ: r.minZ + radius,
      maxZ: r.maxZ - radius,
    }));

    const mid = currentY > 0.3 && currentY < DECK_Y - 0.3;
    const inStair = stairChute(pos.x, pos.z) || (onStairs && pos.x >= STAIR_MIN_X - 1.5 && pos.x <= STAIR_MAX_X + 1.5);
    if (onStairs || (mid && inStair && pos.z >= STAIR_MIN_Z - 0.4 && pos.z <= STAIR_MAX_Z + 0.4)) {
      if (pos.z > STAIR_MAX_Z) clampToUnion(pos, eroded);
      else if (pos.z >= STAIR_MIN_Z) pos.x = Math.max(STAIR_MIN_X + radius, Math.min(pos.x, STAIR_MAX_X - radius));
      return;
    }
    const inRamp = rampChute(pos.x, pos.z) || (onRamp && pos.x >= RAMP_MIN_X - 1.5 && pos.x <= RAMP_MAX_X + 1.5);
    if (onRamp || (mid && inRamp && pos.z >= RAMP_TOP_Z - 0.4 && pos.z <= RAMP_BOT_Z + 0.4)) {
      if (pos.z < RAMP_TOP_Z) clampToUnion(pos, eroded);
      else if (pos.z <= RAMP_BOT_Z) pos.x = Math.max(RAMP_MIN_X + radius, Math.min(pos.x, RAMP_MAX_X - radius));
      return;
    }
    const inSmoke = smokeChute(pos.x, pos.z) || (onSmoke && pos.x >= SMOKE_MIN_X - 1.5 && pos.x <= SMOKE_MAX_X + 1.5);
    if (onSmoke || (mid && inSmoke && pos.z >= SMOKE_TOP_Z - 0.4 && pos.z <= SMOKE_BOT_Z + 0.4)) {
      if (pos.z < SMOKE_TOP_Z) clampToUnion(pos, eroded);
      else if (pos.z <= SMOKE_BOT_Z) pos.x = Math.max(SMOKE_MIN_X + radius, Math.min(pos.x, SMOKE_MAX_X - radius));
      return;
    }

    if (currentY >= DECK_Y - 0.3 || (currentFloor >= 1 && currentY >= DECK_Y * 0.5)) {
      if (pos.x >= hallMinX - 2 && pos.x <= hallMaxX + 2 && pos.z >= 10 && pos.z <= hallMaxZ + 8) {
        clampToUnion(pos, eroded);
        for (const p of deckPillars) pushOutOfRect(pos, radius, p);
        clampToUnion(pos, eroded);
      }
      return;
    }

    const stairMouth = pos.x > STAIR_MIN_X && pos.x < STAIR_MAX_X && pos.z < STAIR_LOW_BLOCK.minZ;
    if (!stairMouth) pushOutOfRect(pos, radius, STAIR_LOW_BLOCK);
    const rampMouth = pos.x > RAMP_MIN_X && pos.x < RAMP_MAX_X && pos.z > RAMP_LOW_BLOCK.maxZ;
    if (!rampMouth) pushOutOfRect(pos, radius, RAMP_LOW_BLOCK);
    const smokeMouth = pos.x > SMOKE_MIN_X && pos.x < SMOKE_MAX_X && pos.z > SMOKE_LOW_BLOCK.maxZ;
    if (!smokeMouth) pushOutOfRect(pos, radius, SMOKE_LOW_BLOCK);
    for (const wing of SMOKE_WINGS) pushOutOfRect(pos, radius, wing);
  }

  return { root, elevationAt, resolve };
}
