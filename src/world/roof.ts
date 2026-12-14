// World: Floor 2 open-air sunrise roof terrace above Panorama Bar (#237).
// Reads footprint, stair coordinates, cooler, and furniture from levels/level1_floor2.json.
// Talks to other systems only through bus/state from src/contracts.ts.
import * as THREE from 'three';
import { bus, state, FLOOR_HEIGHT, ROOF_FLOOR, ROOF_UNLOCK_MEMORIES } from '../contracts';
import floor2Json from '../../levels/level1_floor2.json';
import {
  applyWorldUVs,
  boardConcreteTextures,
  CONCRETE_DARK_COLOR,
  CONCRETE_GALLERY_COLOR,
  CONCRETE_TILE_SIZE,
  FLOOR_TILE_SIZE,
  floorConcreteTextures,
} from './architecture';
import { resolveCircle, type Collider } from './level';

interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Floor2Data {
  terrace: Rect;
  stair: Rect;
  roofSmoker: { x: number; z: number };
  cooler: { x: number; z: number };
  matePickup: { x: number; z: number };
  furniture: { kind: 'bench' | 'table'; x: number; z: number; sx: number; sz: number; rotY?: number }[];
}

const data = floor2Json as Floor2Data;

const DECK_1_Y = FLOOR_HEIGHT; // 9 m
const ROOF_Y = ROOF_FLOOR * FLOOR_HEIGHT; // 18 m
const SLAB_THICK = 0.6;
const PARAPET_H = 0.55;
const RAIL_H = 1.18;

const TERRACE: Rect = data.terrace;
const STAIR_MIN_X = data.stair.minX;
const STAIR_MAX_X = data.stair.maxX;
const STAIR_MIN_Z = data.stair.minZ;
const STAIR_MAX_Z = data.stair.maxZ;
const STAIR_LEN = STAIR_MAX_Z - STAIR_MIN_Z;
const STAIR_WIDTH = STAIR_MAX_X - STAIR_MIN_X;
const STAIR_MID_X = (STAIR_MIN_X + STAIR_MAX_X) / 2;
const STAIR_STEPS = 36;

// Overlapping top landing rect so the 3-circle horse body never snags at the stair-to-terrace seam.
const STAIR_TOP_WALKABLE: Rect = {
  minX: STAIR_MIN_X,
  maxX: STAIR_MAX_X,
  minZ: STAIR_MIN_Z + STAIR_LEN * 0.8,
  maxZ: TERRACE.minZ + 2.2,
};

// Low-headroom under-stair collider on floor 1 (mouth z < minZ stays open).
const STAIR_LOW_BLOCK: Rect = {
  minX: STAIR_MIN_X,
  maxX: STAIR_MAX_X,
  minZ: STAIR_MIN_Z + STAIR_LEN * 0.17,
  maxZ: STAIR_MIN_Z + STAIR_LEN * 0.37,
};

const ROOF_WALKABLE: Rect[] = [TERRACE, STAIR_TOP_WALKABLE];

export interface RoofTerrace {
  root: THREE.Group;
  mateSpot: { x: number; z: number; floor: number };
  spawnSpot: { x: number; z: number };
  /** True when roof.ts owns collision & elevation (on floor 2 or climbing the roof stairs). */
  handles(floor: number, y: number): boolean;
  /** Returns { floor, y } when on floor 2 or on the roof stairs, else null. */
  elevationAt(x: number, z: number, currentFloor: number, currentY: number): { floor: number; y: number } | null;
  /** Resolves collisions on floor 2 or while climbing the roof stairs. */
  resolve(pos: THREE.Vector3, radius: number, currentFloor: number, currentY: number): void;
  /** Resolves floor-1 velvet rope & under-stair low-headroom block. */
  resolveFloor1(pos: THREE.Vector3, radius: number, currentFloor: number, currentY: number): void;
  /** Updates sky backdrop visibility, sunrise lighting, rope hints, and first-entry story lines. */
  update(dt: number, playerPos: THREE.Vector3, floor: number, y: number): void;
}

function stairYAt(z: number): number {
  const t = Math.max(0, Math.min(1, (z - STAIR_MIN_Z) / STAIR_LEN));
  return DECK_1_Y + t * FLOOR_HEIGHT;
}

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

/** Procedural Berlin sunrise sky texture (indigo zenith -> dusty rose -> apricot-gold horizon). */
function makeSunriseTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#0d1428');
  sky.addColorStop(0.32, '#242544');
  sky.addColorStop(0.56, '#653f5e');
  sky.addColorStop(0.76, '#c86c58');
  sky.addColorStop(0.90, '#f4a45f');
  sky.addColorStop(1.0, '#ffd796');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // Warm east-southeast solar glow band near the horizon.
  const glow = g.createRadialGradient(w * 0.64, h * 0.86, 8, w * 0.64, h * 0.86, w * 0.34);
  glow.addColorStop(0.0, 'rgba(255, 240, 195, 0.92)');
  glow.addColorStop(0.35, 'rgba(255, 182, 108, 0.45)');
  glow.addColorStop(1.0, 'rgba(255, 140, 80, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural steel grating texture for the roof stairs. */
function makeStairGrateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#1d2025';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#3f4650';
    g.lineWidth = 2;
    for (let i = 0; i <= 64; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 64);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(64, i);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function buildRoof(): RoofTerrace {
  const root = new THREE.Group();
  root.name = 'roof_terrace';

  const concreteTex = boardConcreteTextures();
  const floorTex = floorConcreteTextures();

  const slabMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_GALLERY_COLOR,
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.05,
    roughnessMap: floorTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.05,
  });
  const parapetMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_DARK_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.1,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.45, metalness: 0.78 });
  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x565d68,
    map: makeStairGrateTexture(),
    roughness: 0.5,
    metalness: 0.75,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a94f, roughness: 0.3, metalness: 0.85 });
  const velvetMat = new THREE.MeshStandardMaterial({ color: 0x9b1024, roughness: 0.72, metalness: 0.05 });

  // 1. Terrace concrete slab (y = 17.4..18.0) + stair bridge landing (z = 53.5..54.8).
  const tw = TERRACE.maxX - TERRACE.minX;
  const td = TERRACE.maxZ - TERRACE.minZ;
  const tcx = (TERRACE.minX + TERRACE.maxX) / 2;
  const tcz = (TERRACE.minZ + TERRACE.maxZ) / 2;
  const slabGeo = new THREE.BoxGeometry(tw, SLAB_THICK, td);
  applyWorldUVs(slabGeo, FLOOR_TILE_SIZE, tcx, ROOF_Y - SLAB_THICK / 2, tcz);
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.name = 'roof_slab';
  slab.position.set(tcx, ROOF_Y - SLAB_THICK / 2, tcz);
  root.add(slab);

  const bridgeD = TERRACE.minZ - STAIR_MAX_Z;
  if (bridgeD > 0.05) {
    const bridgeGeo = new THREE.BoxGeometry(STAIR_WIDTH, SLAB_THICK, bridgeD + 0.1);
    applyWorldUVs(bridgeGeo, FLOOR_TILE_SIZE, STAIR_MID_X, ROOF_Y - SLAB_THICK / 2, (STAIR_MAX_Z + TERRACE.minZ) / 2);
    const bridge = new THREE.Mesh(bridgeGeo, slabMat);
    bridge.name = 'roof_stair_bridge';
    bridge.position.set(STAIR_MID_X, ROOF_Y - SLAB_THICK / 2, (STAIR_MAX_Z + TERRACE.minZ) / 2);
    root.add(bridge);
  }

  // 2. Perimeter concrete parapet curbs + safety steel railings (with stair doorway opening).
  const railParts: THREE.Mesh[] = [];
  const addParapetAndRail = (x0: number, x1: number, z0: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const angle = Math.atan2(dx, dz);

    // Concrete parapet wall.
    const wallGeo = new THREE.BoxGeometry(0.3, PARAPET_H, len);
    applyWorldUVs(wallGeo, CONCRETE_TILE_SIZE, cx, ROOF_Y + PARAPET_H / 2, cz);
    const wall = new THREE.Mesh(wallGeo, parapetMat);
    wall.position.set(cx, ROOF_Y + PARAPET_H / 2, cz);
    wall.rotation.y = angle;
    root.add(wall);

    // Top steel safety rail & mid rail above the concrete curb.
    for (const h of [RAIL_H, (PARAPET_H + RAIL_H) * 0.55]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, len), steelMat);
      bar.position.set(cx, ROOF_Y + h, cz);
      bar.rotation.y = angle;
      railParts.push(bar);
    }
    const postCount = Math.max(2, Math.ceil(len / 1.4) + 1);
    const postH = RAIL_H - PARAPET_H;
    for (let i = 0; i < postCount; i++) {
      const f = i / (postCount - 1);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, postH, 0.05), steelMat);
      post.position.set(x0 + dx * f, ROOF_Y + PARAPET_H + postH / 2, z0 + dz * f);
      railParts.push(post);
    }
  };

  addParapetAndRail(TERRACE.minX, TERRACE.minX, TERRACE.minZ, TERRACE.maxZ); // West
  addParapetAndRail(TERRACE.maxX, TERRACE.maxX, TERRACE.minZ, TERRACE.maxZ); // East
  addParapetAndRail(TERRACE.minX, TERRACE.maxX, TERRACE.maxZ, TERRACE.maxZ); // South (sunset overlook)
  addParapetAndRail(TERRACE.minX, STAIR_MIN_X, TERRACE.minZ, TERRACE.minZ); // North west of stairs
  addParapetAndRail(STAIR_MAX_X, TERRACE.maxX, TERRACE.minZ, TERRACE.minZ); // North east of stairs
  // Side guard rails framing the stair landing bridge (z = 53.5..54.8).
  if (bridgeD > 0.05) {
    addParapetAndRail(STAIR_MIN_X, STAIR_MIN_X, STAIR_MAX_Z, TERRACE.minZ);
    addParapetAndRail(STAIR_MAX_X, STAIR_MAX_X, STAIR_MAX_Z, TERRACE.minZ);
  }
  const railGroup = new THREE.Group();
  railGroup.name = 'roof_railings';
  railParts.forEach((m) => railGroup.add(m));
  root.add(railGroup);

  // 3. Steel staircase from floor 1 (y = 9) up to floor 2 (y = 18).
  const stairGroup = new THREE.Group();
  stairGroup.name = 'roof_staircase';
  const pitch = Math.atan2(FLOOR_HEIGHT, STAIR_LEN);
  const slopeLen = Math.hypot(STAIR_LEN, FLOOR_HEIGHT);
  const stairMidY = DECK_1_Y + FLOOR_HEIGHT / 2;
  const stairMidZ = (STAIR_MIN_Z + STAIR_MAX_Z) / 2;

  for (const sx of [STAIR_MIN_X - 0.06, STAIR_MAX_X + 0.06]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, slopeLen + 0.3), steelMat);
    stringer.position.set(sx, stairMidY - 0.14, stairMidZ);
    stringer.rotation.x = -pitch;
    stairGroup.add(stringer);

    for (const rh of [RAIL_H, RAIL_H * 0.52]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, slopeLen + 0.15), steelMat);
      bar.position.set(sx, stairMidY + rh, stairMidZ);
      bar.rotation.x = -pitch;
      stairGroup.add(bar);
    }
    const postCount = Math.ceil(STAIR_LEN / 1.05) + 1;
    for (let i = 0; i < postCount; i++) {
      const f = i / (postCount - 1);
      const pz = STAIR_MIN_Z + f * STAIR_LEN;
      const py = DECK_1_Y + f * FLOOR_HEIGHT;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, RAIL_H, 0.045), steelMat);
      post.position.set(sx, py + RAIL_H / 2, pz);
      stairGroup.add(post);
    }
  }
  const stepRun = STAIR_LEN / STAIR_STEPS;
  const stepRise = FLOOR_HEIGHT / STAIR_STEPS;
  for (let i = 0; i < STAIR_STEPS; i++) {
    const f = (i + 0.5) / STAIR_STEPS;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(STAIR_WIDTH, 0.06, stepRun + 0.04), grateMat);
    tread.position.set(STAIR_MID_X, DECK_1_Y + f * FLOOR_HEIGHT - 0.03, STAIR_MIN_Z + f * STAIR_LEN);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(STAIR_WIDTH, stepRise + 0.02, 0.04), steelMat);
    riser.position.set(STAIR_MID_X, DECK_1_Y + f * FLOOR_HEIGHT - stepRise * 0.5, STAIR_MIN_Z + i * stepRun + 0.02);
    stairGroup.add(tread, riser);
  }
  // Subtle amber stair-mouth beacons at floor 1 so the roof stairs read cleanly in the club haze.
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xffaa55, toneMapped: false });
  for (const sx of [STAIR_MIN_X - 0.06, STAIR_MAX_X + 0.06]) {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), markerMat);
    beacon.position.set(sx, DECK_1_Y + RAIL_H + 0.1, STAIR_MIN_Z);
    stairGroup.add(beacon);
  }
  root.add(stairGroup);

  // 4. Velvet rope lock at the bottom of the roof stairs (z = STAIR_MIN_Z, y = 9).
  const ropeGroup = new THREE.Group();
  ropeGroup.name = 'roof_velvet_rope';
  const stanchionXs = [STAIR_MIN_X + 0.2, STAIR_MID_X, STAIR_MAX_X - 0.2];
  for (const x of stanchionXs) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 12), brassMat);
    base.position.set(x, DECK_1_Y + 0.03, STAIR_MIN_Z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.96, 10), brassMat);
    pole.position.set(x, DECK_1_Y + 0.51, STAIR_MIN_Z);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), brassMat);
    finial.position.set(x, DECK_1_Y + 1.01, STAIR_MIN_Z);
    ropeGroup.add(base, pole, finial);
  }
  // Small dark sign plate mounted on the middle stanchion ("3" badge, zero hardcoded prose).
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 128;
  signCanvas.height = 64;
  const sg = signCanvas.getContext('2d');
  if (sg) {
    sg.fillStyle = '#181418';
    sg.fillRect(0, 0, 128, 64);
    sg.strokeStyle = '#d4a94f';
    sg.lineWidth = 4;
    sg.strokeRect(4, 4, 120, 56);
    sg.fillStyle = '#ffcf70';
    sg.font = 'bold 34px ui-monospace, monospace';
    sg.textAlign = 'center';
    sg.textBaseline = 'middle';
    sg.fillText(`★ ${ROOF_UNLOCK_MEMORIES}`, 64, 33);
  }
  const signPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.22, 0.03),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas), toneMapped: false }),
  );
  signPlate.position.set(STAIR_MID_X, DECK_1_Y + 1.16, STAIR_MIN_Z);
  ropeGroup.add(signPlate);

  for (let i = 0; i < stanchionXs.length - 1; i++) {
    const x0 = stanchionXs[i];
    const x1 = stanchionXs[i + 1];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x0, DECK_1_Y + 0.92, STAIR_MIN_Z),
      new THREE.Vector3((x0 + x1) / 2, DECK_1_Y + 0.72, STAIR_MIN_Z),
      new THREE.Vector3(x1, DECK_1_Y + 0.92, STAIR_MIN_Z),
    ]);
    ropeGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.035, 8, false), velvetMat));
  }
  root.add(ropeGroup);

  const ropeCollider: Collider = {
    minX: STAIR_MIN_X - 0.2,
    maxX: STAIR_MAX_X + 0.2,
    minZ: STAIR_MIN_Z - 0.5,
    maxZ: STAIR_MIN_Z + 0.5,
    height: DECK_1_Y + 2.5,
    minY: DECK_1_Y - 0.2,
    enabled: true,
  };

  // 5. Procedural terrace furniture & Mate cooler prop (plus solid floor-2 colliders).
  const propColliders: Collider[] = [];

  for (const item of data.furniture) {
    const g = new THREE.Group();
    if (item.kind === 'bench') {
      const legGeo = new THREE.BoxGeometry(0.18, 0.42, item.sz * 0.85);
      for (const lx of [-item.sx * 0.38, item.sx * 0.38]) {
        const leg = new THREE.Mesh(legGeo, parapetMat);
        leg.position.set(lx, 0.21, 0);
        g.add(leg);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(item.sx, 0.08, item.sz), woodMat);
      seat.position.y = 0.46;
      g.add(seat);
    } else {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(item.sx * 0.48, item.sx * 0.48, 0.06, 12), steelMat);
      top.position.y = 0.76;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.74, 8), steelMat);
      stem.position.y = 0.37;
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.06, 10), parapetMat);
      foot.position.y = 0.03;
      const ashtray = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.04, 10), brassMat);
      ashtray.position.set(0.18, 0.81, -0.1);
      g.add(top, stem, foot, ashtray);
    }
    g.position.set(item.x, ROOF_Y, item.z);
    if (item.rotY) g.rotation.y = item.rotY;
    root.add(g);
    propColliders.push({
      minX: item.x - item.sx / 2,
      maxX: item.x + item.sx / 2,
      minZ: item.z - item.sz / 2,
      maxZ: item.z + item.sz / 2,
      height: ROOF_Y + 1.2,
      minY: ROOF_Y - 0.2,
      enabled: true,
    });
  }

  // Mate cooler by the south railing.
  const coolerGroup = new THREE.Group();
  coolerGroup.name = 'roof_mate_cooler';
  const coolerMat = new THREE.MeshStandardMaterial({ color: 0x2665a4, roughness: 0.45, metalness: 0.1 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, roughness: 0.38 });
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0xffb300, emissive: 0x663800, emissiveIntensity: 0.4, roughness: 0.25 });
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 0.62), coolerMat);
  chest.position.y = 0.28;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.08, 0.65), lidMat);
  lid.position.set(0, 0.6, -0.22);
  lid.rotation.x = -0.65; // tilted open against the railing
  coolerGroup.add(chest, lid);
  for (const bx of [-0.24, -0.05, 0.18]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.26, 8), bottleMat);
    b.position.set(bx, 0.58, 0.05);
    coolerGroup.add(b);
  }
  coolerGroup.position.set(data.cooler.x, ROOF_Y, data.cooler.z);
  root.add(coolerGroup);
  propColliders.push({
    minX: data.cooler.x - 0.62,
    maxX: data.cooler.x + 0.62,
    minZ: data.cooler.z - 0.42,
    maxZ: data.cooler.z + 0.42,
    height: ROOF_Y + 1.0,
    minY: ROOF_Y - 0.2,
    enabled: true,
  });

  // 6. Sunrise sky dome, horizon glow, and Berlin / Friedrichshain industrial skyline silhouettes.
  //    Toggled visible only when near/on floor 2 so it never shows inside the club downstairs.
  const skyRoot = new THREE.Group();
  skyRoot.name = 'roof_sunrise_sky';
  skyRoot.visible = false;

  // Upper hemisphere extending slightly below horizon so the golden horizon glow sits right behind the skyline.
  const skyGeo = new THREE.SphereGeometry(115, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const skyMat = new THREE.MeshBasicMaterial({
    map: makeSunriseTexture(),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(tcx, ROOF_Y + 6, tcz);
  skyRoot.add(skyDome);

  // Skyline silhouettes ringing the terrace horizon (fog: false so they read clearly against the sunrise).
  const silhouetteMat = new THREE.MeshBasicMaterial({ color: 0x161420, fog: false });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f, fog: false, toneMapped: false });
  const beacons: THREE.Mesh[] = [];

  const skylineBlocks: [number, number, number, number, number][] = [
    // [angleRad, dist, width, height, depth] around terrace center
    [0.12, 82, 16, 15, 9],
    [0.36, 78, 11, 21, 8],
    [0.64, 85, 20, 12, 10],
    [0.95, 76, 14, 18, 9],
    [1.32, 84, 18, 14, 10],
    [1.72, 80, 12, 19, 8],
    [-0.22, 84, 18, 13, 10],
    [-0.55, 78, 12, 22, 8],
    [-0.88, 86, 22, 15, 11],
    [-1.28, 79, 14, 17, 9],
    [2.35, 84, 16, 14, 9],
    [-2.45, 82, 15, 16, 9],
  ];
  for (const [ang, dist, w, h, d] of skylineBlocks) {
    const fullH = h + 18;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, fullH, d), silhouetteMat);
    b.position.set(tcx + Math.sin(ang) * dist, ROOF_Y + h - fullH / 2, tcz + Math.cos(ang) * dist);
    b.rotation.y = ang;
    skyRoot.add(b);
  }
  // Twin Friedrichshain power-plant chimneys to the southeast with blinking aviation beacons.
  for (const ang of [0.46, 0.54]) {
    const cx = tcx + Math.sin(ang) * 74;
    const cz = tcz + Math.cos(ang) * 74;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.0, 44, 10), silhouetteMat);
    stack.position.set(cx, ROOF_Y + 4, cz);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), beaconMat);
    blink.position.set(cx, ROOF_Y + 26.3, cz);
    beacons.push(blink);
    skyRoot.add(stack, blink);
  }
  // Distant TV tower silhouette (northwest/west horizon).
  {
    const tx = tcx - 58;
    const tz = tcz - 52;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.5, 42, 10), silhouetteMat);
    shaft.position.set(tx, ROOF_Y + 17, tz);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 10), silhouetteMat);
    sphere.position.set(tx, ROOF_Y + 29, tz);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 16, 8), silhouetteMat);
    spire.position.set(tx, ROOF_Y + 40, tz);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), beaconMat);
    blink.position.set(tx, ROOF_Y + 48.2, tz);
    beacons.push(blink);
    skyRoot.add(shaft, sphere, spire, blink);
  }
  root.add(skyRoot);

  // Warm sunrise terrace lighting (intensity = 0 downstairs so club mood stays untouched).
  const sunHemi = new THREE.HemisphereLight(0xffcaa0, 0x2a2e3d, 0);
  const sunWest = new THREE.PointLight(0xffb478, 0, 38, 1.35);
  sunWest.position.set(28, ROOF_Y + 5.5, 64);
  const sunEast = new THREE.PointLight(0xffc992, 0, 38, 1.35);
  sunEast.position.set(54, ROOF_Y + 5.5, 64);
  const coolerLight = new THREE.PointLight(0xffd28a, 0, 14, 1.6);
  coolerLight.position.set(data.cooler.x, ROOF_Y + 2.4, data.cooler.z - 0.8);
  root.add(sunHemi, sunWest, sunEast, coolerLight);

  // 7. State tracking: rope lock, smooth stair elevation, and roof story beats.
  let onStairs = false;
  let lastX = NaN;
  let lastZ = NaN;
  let locked = state.fragments.length < ROOF_UNLOCK_MEMORIES;
  let unlockedThisRun = !locked;
  let enteredThisRun = false;
  let calmDoneThisRun = false;
  let calmTimer = -1;
  let lastLockedMsgAt = -99;
  let clock = 0;
  let lightBlend = 0;

  const syncLock = (emitUnlock: boolean) => {
    const shouldLock = state.fragments.length < ROOF_UNLOCK_MEMORIES;
    locked = shouldLock;
    ropeGroup.visible = shouldLock;
    ropeCollider.enabled = shouldLock;
    if (!shouldLock && emitUnlock && !unlockedThisRun && state.started && !state.ending) {
      unlockedThisRun = true;
      bus.emit('ui:say', { key: 'story:roof.unlocked', seconds: 5 });
    } else if (!shouldLock) {
      unlockedThisRun = true;
    }
  };

  syncLock(false);

  bus.on('game:start', () => {
    onStairs = false;
    enteredThisRun = false;
    calmDoneThisRun = false;
    calmTimer = -1;
    lastLockedMsgAt = -99;
    syncLock(false);
  });
  bus.on('intro:land', () => {
    syncLock(false);
  });
  bus.on('fragment:found', () => {
    syncLock(true);
  });

  const stairChute = (x: number, z: number) =>
    x >= STAIR_MIN_X - 0.05 && x <= STAIR_MAX_X + 0.05 && z >= STAIR_MIN_Z && z <= STAIR_MAX_Z;

  function elevationAt(x: number, z: number, currentFloor: number, currentY: number): { floor: number; y: number } | null {
    if (Number.isFinite(lastX) && Math.hypot(x - lastX, z - lastZ) > 3.0) {
      onStairs = false;
    }
    lastX = x;
    lastZ = z;

    if (onStairs) {
      if (z < STAIR_MIN_Z) {
        onStairs = false;
        return { floor: 1, y: DECK_1_Y };
      }
      if (z > STAIR_MAX_Z) {
        onStairs = false;
        return { floor: ROOF_FLOOR, y: ROOF_Y };
      }
      if (stairChute(x, z)) {
        const sy = stairYAt(z);
        return { floor: sy >= DECK_1_Y + FLOOR_HEIGHT * 0.5 ? ROOF_FLOOR : 1, y: sy };
      }
      onStairs = false;
    }

    if (stairChute(x, z)) {
      const sy = stairYAt(z);
      const midFlight = currentY > DECK_1_Y + 0.3 && currentY < ROOF_Y - 0.3;
      const fromBottom = !locked && currentFloor === 1 && currentY <= DECK_1_Y + 0.6 && sy <= DECK_1_Y + 1.8;
      const fromTop = (currentFloor >= ROOF_FLOOR || currentY >= ROOF_Y - 0.6) && sy >= ROOF_Y - 1.8;
      if (midFlight || fromBottom || fromTop) {
        onStairs = true;
        return { floor: sy >= DECK_1_Y + FLOOR_HEIGHT * 0.5 ? ROOF_FLOOR : 1, y: sy };
      }
    }

    if (currentFloor >= ROOF_FLOOR || currentY >= ROOF_Y - 0.3) {
      return { floor: ROOF_FLOOR, y: ROOF_Y };
    }

    return null;
  }

  function handles(floor: number, y: number): boolean {
    return onStairs || floor >= ROOF_FLOOR || y > DECK_1_Y + 0.3;
  }

  function resolve(pos: THREE.Vector3, radius: number, currentFloor: number, currentY: number): void {
    if (onStairs && Number.isFinite(lastX) && Math.hypot(pos.x - lastX, pos.z - lastZ) > 3.0) {
      onStairs = false;
    }

    const eroded = ROOF_WALKABLE.map((r) => ({
      minX: r.minX + radius,
      maxX: r.maxX - radius,
      minZ: r.minZ + radius,
      maxZ: r.maxZ - radius,
    }));

    const mid = currentY > DECK_1_Y + 0.3 && currentY < ROOF_Y - 0.3;
    const inStair = stairChute(pos.x, pos.z) || (onStairs && pos.x >= STAIR_MIN_X - 1.5 && pos.x <= STAIR_MAX_X + 1.5);
    if (onStairs || (mid && inStair && pos.z >= STAIR_MIN_Z - 0.4 && pos.z <= STAIR_MAX_Z + 0.4)) {
      if (pos.z > STAIR_MAX_Z) clampToUnion(pos, eroded);
      else if (pos.z >= STAIR_MIN_Z) pos.x = Math.max(STAIR_MIN_X + radius, Math.min(pos.x, STAIR_MAX_X - radius));
      return;
    }

    if (currentY >= ROOF_Y - 0.3 || (currentFloor >= ROOF_FLOOR && currentY >= DECK_1_Y + FLOOR_HEIGHT * 0.5)) {
      clampToUnion(pos, eroded);
      resolveCircle(propColliders, pos, radius);
      clampToUnion(pos, eroded);
    }
  }

  function resolveFloor1(pos: THREE.Vector3, radius: number, currentFloor: number, currentY: number): void {
    if (currentFloor !== 1 || currentY >= DECK_1_Y + 0.6 || currentY < DECK_1_Y - 0.4) return;
    if (locked) resolveCircle([ropeCollider], pos, radius);
    const stairMouth = pos.x > STAIR_MIN_X && pos.x < STAIR_MAX_X && pos.z < STAIR_LOW_BLOCK.minZ;
    if (!stairMouth) pushOutOfRect(pos, radius, STAIR_LOW_BLOCK);
  }

  function update(dt: number, playerPos: THREE.Vector3, floor: number, y: number): void {
    clock += dt;

    // Show sky backdrop & warm sunrise lighting only when climbing to or standing on floor 2.
    const onRoofOrTopStairs = floor >= ROOF_FLOOR || y >= 14.2;
    skyRoot.visible = onRoofOrTopStairs;
    const targetLight = onRoofOrTopStairs ? 1 : 0;
    lightBlend += (targetLight - lightBlend) * (1 - Math.exp(-6 * dt));
    sunHemi.intensity = lightBlend * 1.15;
    sunWest.intensity = lightBlend * 220;
    sunEast.intensity = lightBlend * 220;
    coolerLight.intensity = lightBlend * 65;

    if (skyRoot.visible) {
      const pulse = Math.sin(clock * 2.8) > 0.35 ? 1 : 0.2;
      beacons.forEach((b) => b.scale.setScalar(pulse));
    }

    // Throttled locked-rope prompt when bumping/approaching the roped-off stairs on floor 1.
    if (locked && state.started && !state.ending && floor === 1) {
      const nearRope =
        playerPos.x >= STAIR_MIN_X - 1.0 &&
        playerPos.x <= STAIR_MAX_X + 1.0 &&
        playerPos.z >= STAIR_MIN_Z - 2.2 &&
        playerPos.z <= STAIR_MIN_Z + 1.4;
      if (nearRope && clock - lastLockedMsgAt > 5.0) {
        lastLockedMsgAt = clock;
        bus.emit('ui:say', { key: 'story:roof.locked', seconds: 4.5 });
      }
    }

    // First arrival on floor 2: intro line + delayed calm realization.
    if (state.started && !state.ending && floor === ROOF_FLOOR) {
      if (!enteredThisRun) {
        enteredThisRun = true;
        bus.emit('ui:say', { key: 'story:roof.enter', seconds: 6 });
        calmTimer = 6.5;
      }
      if (calmTimer > 0) {
        calmTimer -= dt;
        if (calmTimer <= 0 && !calmDoneThisRun) {
          calmDoneThisRun = true;
          bus.emit('ui:say', { key: 'story:roof.calm', seconds: 5 });
        }
      }
    }
  }

  return {
    root,
    mateSpot: { x: data.matePickup.x, z: data.matePickup.z, floor: ROOF_FLOOR },
    spawnSpot: { x: STAIR_MID_X, z: TERRACE.minZ + 3.0 },
    handles,
    elevationAt,
    resolve,
    resolveFloor1,
    update,
  };
}
