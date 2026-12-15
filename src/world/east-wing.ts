// East wing bathhouse & drained plunge pool ("Stattbad meets Berghain", x = 72..96, z = 6..54).
// Shared geometry & colliders read from levels/east_wing.json so world, NPCs, and minimap stay in sync.
import * as THREE from 'three';
import eastWingJson from '../../levels/east_wing.json';
import {
  applyWorldUVs,
  boardConcreteTextures,
  CONCRETE_DARK_COLOR,
  CONCRETE_LIGHT_COLOR,
  CONCRETE_TILE_SIZE,
  concreteBox,
  glassBlockTexture,
  mergeNonIndexed,
} from './architecture';
import { buildClubBench, type ClubBenchStyle, type SolidBox } from './props';

interface EastWingData {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  pool: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    innerMinX: number;
    innerMaxX: number;
    innerMinZ: number;
    innerMaxZ: number;
  };
  cabanas: { id: string; minZ: number; maxZ: number; benchStyle: ClubBenchStyle }[];
  drums: { id: string; x: number; z: number }[];
  solids: (SolidBox & { id: string })[];
}

const data = eastWingJson as unknown as EastWingData;

let cachedTileTex: THREE.CanvasTexture | null = null;
let cachedPoolMosaicTex: THREE.CanvasTexture | null = null;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Damp Berlin bathhouse subway tile texture (512x512, cached). */
function bathhouseTileTex(): THREE.CanvasTexture {
  if (cachedTileTex) return cachedTileTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = mulberry32(19070412);
    ctx.fillStyle = '#182022';
    ctx.fillRect(0, 0, size, size);

    const cols = 8;
    const rows = 16;
    const cw = size / cols;
    const rh = size / rows;
    const grout = 3;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      const isBand = r === 11 || r === 12;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset + grout * 0.5;
        const y = r * rh + grout * 0.5;
        const w = cw - grout;
        const h = rh - grout;
        const shift = Math.round((rand() - 0.5) * 14);
        const rr = (isBand ? 31 : 47) + shift;
        const gg = (isBand ? 72 : 63) + shift;
        const bb = (isBand ? 75 : 64) + shift;
        ctx.fillStyle = `rgb(${rr}, ${gg}, ${bb})`;
        ctx.fillRect(x, y, w, h);

        ctx.fillStyle = 'rgba(195, 215, 215, 0.08)';
        ctx.fillRect(x + 1, y + 1, w - 2, 2);
      }
    }

    // Damp condensation streaks near bottom of wainscoting.
    for (let i = 0; i < 22; i++) {
      const sx = rand() * size;
      const sw = 4 + rand() * 14;
      const sh = 60 + rand() * 180;
      const sy = size - sh;
      const grad = ctx.createLinearGradient(sx, sy, sx, size);
      grad.addColorStop(0, 'rgba(12, 16, 18, 0)');
      grad.addColorStop(1, 'rgba(12, 16, 18, 0.34)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx, sy, sw, sh);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedTileTex = tex;
  return tex;
}

/** Wet turquoise-slate pool mosaic floor with three dark-cobalt swimming lanes (512x512, cached). */
function poolMosaicTex(): THREE.CanvasTexture {
  if (cachedPoolMosaicTex) return cachedPoolMosaicTex;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = mulberry32(20150501);
    ctx.fillStyle = '#0c181a';
    ctx.fillRect(0, 0, size, size);

    const grid = 32;
    const step = size / grid;
    const grout = 1.8;
    const laneCols = new Set([6, 15, 16, 25]);

    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const inLane =
          (laneCols.has(c) && r >= 2 && r <= grid - 3) ||
          ((r === 2 || r === grid - 3) && (Math.abs(c - 6) <= 1 || Math.abs(c - 15.5) <= 1.5 || Math.abs(c - 25) <= 1));
        const edgeGrime = r === 0 || r === grid - 1 || c === 0 || c === grid - 1;
        const j = Math.round((rand() - 0.5) * 10);
        let rr = 28 + j;
        let gg = 58 + j;
        let bb = 64 + j;
        if (inLane) {
          rr = 14 + j;
          gg = 32 + j;
          bb = 54 + j;
        } else if (edgeGrime) {
          rr -= 6;
          gg -= 8;
          bb -= 8;
        }
        ctx.fillStyle = `rgb(${Math.max(8, rr)}, ${Math.max(16, gg)}, ${Math.max(20, bb)})`;
        ctx.fillRect(c * step + grout * 0.5, r * step + grout * 0.5, step - grout, step - grout);
      }
    }

    // Subtle damp mineral rings.
    for (let i = 0; i < 16; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 22 + rand() * 52;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, 'rgba(10, 18, 20, 0.24)');
      g.addColorStop(1, 'rgba(10, 18, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedPoolMosaicTex = tex;
  return tex;
}

/** Small dark ceramic pool-depth plaque ("2.40 m", "1.60 m"). */
function depthPlaqueTex(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#162024';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#6f9294';
    g.lineWidth = 6;
    g.strokeRect(5, 5, c.width - 10, c.height - 10);
    g.fillStyle = '#c8dedc';
    g.font = '700 44px ui-monospace, Menlo, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, c.height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeTiledBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  tileScale = 2.0,
): THREE.BufferGeometry {
  const src = new THREE.BoxGeometry(w, h, d);
  src.translate(x, y, z);
  const g = src.index ? src.toNonIndexed() : src;
  if (g !== src) src.dispose();
  g.computeVertexNormals();
  applyWorldUVs(g, tileScale);
  return g;
}

function plainBox(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const src = new THREE.BoxGeometry(w, h, d);
  src.translate(x, y, z);
  const g = src.index ? src.toNonIndexed() : src;
  if (g !== src) src.dispose();
  return g;
}

/** Builds the Stattbad-meets-Berghain east wing bathhouse interior, drained pool, and props. */
export function buildEastWing(): { group: THREE.Group; boxes: SolidBox[]; tall: THREE.Object3D[] } {
  const group = new THREE.Group();
  group.name = 'east_wing_bathhouse';
  const tall: THREE.Object3D[] = [];
  const boxes: SolidBox[] = data.solids.map(({ minX, maxX, minZ, maxZ, height }) => ({
    minX,
    maxX,
    minZ,
    maxZ,
    height,
  }));

  const concreteTex = boardConcreteTextures();
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_DARK_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  const lightConcreteMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_LIGHT_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.13,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.9,
    metalness: 0.05,
  });
  const bathTileMat = new THREE.MeshStandardMaterial({
    map: bathhouseTileTex(),
    roughness: 0.42,
    metalness: 0.08,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.48, metalness: 0.78 });
  const brushedSteelMat = new THREE.MeshStandardMaterial({ color: 0x76808b, roughness: 0.34, metalness: 0.86 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.18, metalness: 0.92 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb68a44, roughness: 0.34, metalness: 0.82 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x5c3a2b, roughness: 0.56, metalness: 0.62 });
  const valveRedMat = new THREE.MeshStandardMaterial({ color: 0x7a2620, roughness: 0.5, metalness: 0.35 });
  const warmWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.68, metalness: 0.08 });
  const slateLockerMat = new THREE.MeshStandardMaterial({ color: 0x262d32, roughness: 0.55, metalness: 0.52 });
  const bullnoseMat = new THREE.MeshStandardMaterial({ color: 0xc4ccca, roughness: 0.36, metalness: 0.06 });
  const pumpTankMat = new THREE.MeshStandardMaterial({ color: 0x213542, roughness: 0.46, metalness: 0.64 });

  // ---------------------------------------------------------------------------
  // 1. Perimeter bathhouse tile wainscoting, lowered 11.2 m ceiling, trusses,
  //    steam pipe mains, clerestory glass-block windows, and pendant tube cages.
  // ---------------------------------------------------------------------------
  const WAIN_H = 3.6;
  const CEIL_Y = 11.2;
  const tileParts: THREE.BufferGeometry[] = [];
  const darkConcreteParts: THREE.BufferGeometry[] = [];
  const lightConcreteParts: THREE.BufferGeometry[] = [];
  const steelTrimParts: THREE.BufferGeometry[] = [];

  const addWainscotSpan = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    tileParts.push(makeTiledBox(w, WAIN_H, d, cx, WAIN_H / 2, cz));
    const capW = w > d ? w : Math.max(w, 0.13);
    const capD = d > w ? d : Math.max(d, 0.13);
    const capX = w > d ? cx : minX < 84 ? minX + capW / 2 : maxX - capW / 2;
    const capZ = d > w ? cz : minZ < 30 ? minZ + capD / 2 : maxZ - capD / 2;
    darkConcreteParts.push(concreteBox(capW, 0.14, capD, capX, WAIN_H + 0.05, capZ));
  };

  addWainscotSpan(72.05, 95.95, 6.01, 6.05); // North wall
  addWainscotSpan(95.92, 95.98, 6.05, 53.95); // East wall
  addWainscotSpan(72.02, 72.08, 12.05, 30.1); // West wall north of washroom
  addWainscotSpan(72.02, 72.08, 35.9, 53.95); // West wall south of washroom
  addWainscotSpan(72.05, 78.0, 53.92, 53.98); // South wall west of security gate
  addWainscotSpan(84.0, 95.95, 53.92, 53.98); // South wall east of security gate

  // Lowered bathhouse ceiling slab at y = 11.2 m (plane facing down).
  const ceilGeo = new THREE.PlaneGeometry(24, 48);
  ceilGeo.rotateX(Math.PI / 2);
  const ceilUv = ceilGeo.getAttribute('uv');
  for (let i = 0; i < ceilUv.count; i++) {
    ceilUv.setXY(i, ceilUv.getX(i) * (24 / CONCRETE_TILE_SIZE), ceilUv.getY(i) * (48 / CONCRETE_TILE_SIZE));
  }
  ceilUv.needsUpdate = true;
  const ceilMesh = new THREE.Mesh(ceilGeo, darkConcreteMat);
  ceilMesh.name = 'east_wing_ceiling';
  ceilMesh.position.set(84, CEIL_Y, 30);
  group.add(ceilMesh);

  // Transverse concrete trusses, stepped corbels, and upper pilasters (above wainscoting).
  for (const bz of [12, 24, 36, 48]) {
    lightConcreteParts.push(concreteBox(23.8, 1.7, 0.9, 84, CEIL_Y - 0.85, bz));
    // Wall pilasters from dado cap up to beams, plus corbel brackets.
    lightConcreteParts.push(concreteBox(0.36, 5.8, 0.9, 72.22, 3.7 + 2.9, bz));
    lightConcreteParts.push(concreteBox(0.36, 5.8, 0.9, 95.78, 3.7 + 2.9, bz));
    lightConcreteParts.push(concreteBox(1.1, 0.9, 0.9, 72.7, 9.1, bz));
    lightConcreteParts.push(concreteBox(1.1, 0.9, 0.9, 95.3, 9.1, bz));
  }
  // Longitudinal tie beams and ceiling girder ribs.
  darkConcreteParts.push(concreteBox(0.6, 1.4, 48, 72.3, CEIL_Y - 0.7, 30));
  darkConcreteParts.push(concreteBox(0.6, 1.4, 48, 95.7, CEIL_Y - 0.7, 30));
  for (const rx of [78, 84, 90]) {
    darkConcreteParts.push(concreteBox(0.45, 0.65, 48, rx, CEIL_Y - 0.325, 30));
  }

  // Clerestory frosted glass-block windows along East wall (y = 4.6..9.0 m).
  const glassMat = new THREE.MeshStandardMaterial({
    map: glassBlockTexture(),
    emissiveMap: glassBlockTexture(),
    emissive: new THREE.Color(0x264452),
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.08,
  });
  const winPaneGeo = new THREE.PlaneGeometry(4.2, 4.4);
  for (const wz of [15, 21, 27, 33, 39, 45, 51]) {
    const pane = new THREE.Mesh(winPaneGeo, glassMat);
    pane.rotation.y = -Math.PI / 2;
    pane.position.set(95.88, 6.8, wz);
    group.add(pane);
    steelTrimParts.push(
      plainBox(0.14, 0.16, 4.4, 95.88, 9.04, wz),
      plainBox(0.14, 0.16, 4.4, 95.88, 4.56, wz),
      plainBox(0.14, 4.5, 0.14, 95.88, 6.8, wz - 2.13),
      plainBox(0.14, 4.5, 0.14, 95.88, 6.8, wz + 2.13),
      plainBox(0.12, 0.1, 4.2, 95.88, 6.8, wz),
    );
  }

  // Overhead steel steam & water mains at y = 8.6 m with couplings, hangers, and red valve wheels.
  const pipeGroup = new THREE.Group();
  pipeGroup.name = 'bathhouse_overhead_pipes';
  const mainPipeGeo = new THREE.CylinderGeometry(0.22, 0.22, 47, 10);
  const flangeGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.09, 10);
  const hangerGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6);
  const valveWheelGeo = new THREE.TorusGeometry(0.22, 0.035, 6, 14);
  for (const px of [76.0, 91.5]) {
    const mainPipe = new THREE.Mesh(mainPipeGeo, darkSteelMat);
    mainPipe.rotation.x = Math.PI / 2;
    mainPipe.position.set(px, 8.6, 30);
    pipeGroup.add(mainPipe);
    for (const fz of [9, 15, 21, 27, 33, 39, 45, 51]) {
      const flange = new THREE.Mesh(flangeGeo, brushedSteelMat);
      flange.rotation.x = Math.PI / 2;
      flange.position.set(px, 8.6, fz);
      pipeGroup.add(flange);
    }
    for (const hz of [12, 24, 36, 48]) {
      const hanger = new THREE.Mesh(hangerGeo, darkSteelMat);
      hanger.position.set(px, 9.9, hz);
      pipeGroup.add(hanger);
    }
    const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), brassMat);
    valveStem.position.set(px, 8.28, 24);
    const valve = new THREE.Mesh(valveWheelGeo, valveRedMat);
    valve.rotation.x = Math.PI / 2;
    valve.position.set(px, 8.1, 24);
    pipeGroup.add(valveStem, valve);
  }
  // Branch feed pipe connecting boiler to main header.
  const boilerFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8), copperMat);
  boilerFeed.rotation.z = Math.PI / 2;
  boilerFeed.position.set(93.2, 8.6, 7.2);
  pipeGroup.add(boilerFeed);
  group.add(pipeGroup);

  // Suspended vapor-tight fluorescent tube cages at y = 5.6 m.
  const fixtures: [number, number, number, number][] = [
    [80.5, 12.0, 0xe8a858, 0.55], // warm amber near bar
    [80.5, 22.6, 0x6fd8d0, 0.55], // pale aqua over pool
    [90.0, 18.0, 0x6fd8d0, 0.50], // pale aqua east of pool
    [80.5, 38.0, 0xb4dfc8, 0.52], // cool green-white near showers & locker
    [90.0, 43.0, 0xdf9f64, 0.52], // warm tungsten south-east lounge
    [80.5, 49.0, 0xdf9f64, 0.52], // warm tungsten near gate
  ];
  const cageDropH = CEIL_Y - 5.68;
  const rodGeo = new THREE.CylinderGeometry(0.02, 0.02, cageDropH, 6);
  const hoodGeo = new THREE.BoxGeometry(2.1, 0.12, 0.32);
  const tubeGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8);
  for (const [fx, fz, hex, ei] of fixtures) {
    const fg = new THREE.Group();
    fg.position.set(fx, 5.6, fz);
    for (const sx of [-0.75, 0.75]) {
      const rod = new THREE.Mesh(rodGeo, darkSteelMat);
      rod.position.set(sx, 0.08 + cageDropH / 2, 0);
      fg.add(rod);
    }
    const hood = new THREE.Mesh(hoodGeo, darkSteelMat);
    hood.position.y = 0.06;
    const tube = new THREE.Mesh(
      tubeGeo,
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: ei,
        roughness: 0.25,
      }),
    );
    tube.rotation.z = Math.PI / 2;
    tube.position.y = -0.04;
    fg.add(hood, tube);
    group.add(fg);
  }

  // Two short-range atmosphere lights so the pool and south bathhouse read clearly in dark fog.
  const poolLight = new THREE.PointLight(0x45c4be, 110, 22, 1.55);
  poolLight.position.set(80.5, 2.8, 22.6);
  const southLight = new THREE.PointLight(0xe09a64, 85, 20, 1.6);
  southLight.position.set(91.0, 3.8, 45.0);
  group.add(poolLight, southLight);

  // ---------------------------------------------------------------------------
  // 2. Drained Plunge Pool Basin, Coping Rims, Starting Blocks, Ladders & Diving Board
  // ---------------------------------------------------------------------------
  const pool = data.pool;
  const poolW = pool.innerMaxX - pool.innerMinX;
  const poolD = pool.innerMaxZ - pool.innerMinZ;
  const poolCx = (pool.innerMinX + pool.innerMaxX) / 2;
  const poolCz = (pool.innerMinZ + pool.innerMaxZ) / 2;

  const mosaicMat = new THREE.MeshStandardMaterial({
    map: poolMosaicTex(),
    roughness: 0.32,
    metalness: 0.14,
  });
  const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(poolW, poolD), mosaicMat);
  poolFloor.name = 'drained_pool_floor';
  poolFloor.rotation.x = -Math.PI / 2;
  poolFloor.position.set(poolCx, 0.015, poolCz);
  group.add(poolFloor);

  // Central stainless pool drain grate.
  const drainFrame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.014, 0.85), brushedSteelMat);
  drainFrame.position.set(poolCx, 0.02, poolCz);
  group.add(drainFrame);
  for (let i = -4; i <= 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.72), darkSteelMat);
    slat.position.set(poolCx + i * 0.12, 0.022, poolCz);
    group.add(slat);
  }

  // Subtle damp puddle discs on the empty pool bottom.
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x162b30,
    roughness: 0.08,
    metalness: 0.55,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  for (const [px, pz, r] of [
    [poolCx - 1.3, poolCz - 1.8, 0.95],
    [poolCx + 1.1, poolCz + 0.5, 1.15],
    [poolCx - 0.5, poolCz + 2.4, 0.8],
  ]) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(r, 16), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(px, 0.018, pz);
    group.add(puddle);
  }

  // 7 tiled pool rim walls + overhanging ceramic bullnose coping slabs matching eastWingJson.solids (flush at corners).
  for (const s of data.solids) {
    if (!s.id.startsWith('pool_rim_')) continue;
    const rw = s.maxX - s.minX;
    const rd = s.maxZ - s.minZ;
    const rx = (s.minX + s.maxX) / 2;
    const rz = (s.minZ + s.maxZ) / 2;
    tileParts.push(makeTiledBox(rw, s.height, rd, rx, s.height / 2, rz));
    let bw = rw + 0.08;
    let bd = rd + 0.08;
    let bz = rz;
    if (s.id === 'pool_rim_w') {
      bd = rd - 0.08;
    } else if (s.id === 'pool_rim_en') {
      bd = rd;
      bz = rz + 0.04;
    } else if (s.id === 'pool_rim_es') {
      bd = rd;
      bz = rz - 0.04;
    }
    const bullnose = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.06, bd), bullnoseMat);
    bullnose.position.set(rx, s.height + 0.01, bz);
    group.add(bullnose);
  }

  // Recessed cyan-teal underwater cove glow strips along the inside face of the pool walls.
  const coveMat = new THREE.MeshStandardMaterial({
    color: 0x3ec8c2,
    emissive: 0x3ec8c2,
    emissiveIntensity: 0.56,
    roughness: 0.25,
  });
  const coveSpans: [number, number, number, number, number, number][] = [
    [pool.innerMinX + 0.015, 0.28, poolCz, 0.03, 0.06, poolD - 0.4], // west inner
    [pool.innerMaxX - 0.015, 0.28, 19.7, 0.03, 0.06, 2.7], // east north inner
    [pool.innerMaxX - 0.015, 0.28, 25.5, 0.03, 0.06, 2.7], // east south inner
    [78.3, 0.28, pool.innerMinZ + 0.015, 1.9, 0.06, 0.03], // north west inner
    [83.0, 0.28, pool.innerMinZ + 0.015, 1.3, 0.06, 0.03], // north east inner
    [78.3, 0.28, pool.innerMaxZ - 0.015, 1.9, 0.06, 0.03], // south west inner
    [83.0, 0.28, pool.innerMaxZ - 0.015, 1.3, 0.06, 0.03], // south east inner
  ];
  for (const [cx, cy, cz, sx, sy, sz] of coveSpans) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), coveMat);
    strip.position.set(cx, cy, cz);
    group.add(strip);
  }

  // Depth plaques ("2.40 m" deep north end, "1.60 m" shallow south end) above cove glow strip & below coping.
  for (const [label, px, pz, rotY] of [
    ['2.40 m', 78.2, pool.innerMinZ + 0.025, 0],
    ['1.60 m', 83.0, pool.innerMaxZ - 0.025, Math.PI],
  ] as const) {
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.19),
      new THREE.MeshStandardMaterial({ map: depthPlaqueTex(label), roughness: 0.4 }),
    );
    plaque.position.set(px, 0.425, pz);
    plaque.rotation.y = rotY;
    group.add(plaque);
  }

  // 2 Starting blocks ("Startblöcke") mounted on top of pool_rim_nw and pool_rim_ne.
  for (const sx of [77.9, 83.2]) {
    const block = new THREE.Group();
    block.position.set(sx, 0.56, 17.9);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.52), lightConcreteMat);
    base.position.y = 0.18;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.56), darkSteelMat);
    plate.position.set(0, 0.39, 0.03);
    plate.rotation.x = 0.14;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.24, 0.28);
    block.add(base, plate, bar);
    group.add(block);
  }

  // 3 Chrome swimming pool ladders anchored into the coping rims.
  const addPoolLadder = (x: number, z: number, rotY: number) => {
    const lad = new THREE.Group();
    lad.position.set(x, 0, z);
    lad.rotation.y = rotY;
    for (const side of [-0.25, 0.25]) {
      const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), chromeMat);
      vert.position.set(side, 0.41, 0.12);
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8), chromeMat);
      topBar.rotation.x = Math.PI / 2;
      topBar.position.set(side, 0.8, -0.04);
      const legBack = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), chromeMat);
      legBack.position.set(side, 0.68, -0.2);
      lad.add(vert, topBar, legBack);
    }
    for (const ry of [0.22, 0.44]) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.08), brushedSteelMat);
      rung.position.set(0, ry, 0.12);
      lad.add(rung);
    }
    group.add(lad);
  };
  addPoolLadder(77.22, 20.0, Math.PI / 2); // west rim facing east into pool
  addPoolLadder(83.78, 19.7, -Math.PI / 2); // east rim facing west into pool
  addPoolLadder(78.2, 26.98, Math.PI); // south rim facing north into pool

  // Overhead cantilevered vintage diving board at y = 4.4 m projecting from west wall over the pool.
  const board = new THREE.Group();
  board.name = 'diving_board';
  board.position.set(72.1, 3.6, 22.6);
  const wallBracket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.34, 0.9), lightConcreteMat);
  wallBracket.position.set(0.65, -0.17, 0);
  const strut = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.16, 0.16), darkSteelMat);
  strut.rotation.z = Math.atan2(1.26, 3.0);
  strut.position.set(1.55, -0.67, 0);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.1, 0.62), bullnoseMat);
  plank.position.set(3.2, 0.05, 0);
  const gripPad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.025, 0.56), darkSteelMat);
  gripPad.position.set(4.95, 0.11, 0);
  board.add(wallBracket, strut, plank, gripPad);
  for (const sz of [-0.32, 0.32]) {
    const railTop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.6, 8), chromeMat);
    railTop.rotation.z = Math.PI / 2;
    railTop.position.set(1.9, 0.85, sz);
    for (const rx of [0.35, 2.0, 3.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.82, 8), chromeMat);
      post.position.set(rx, 0.44, sz);
      board.add(post);
    }
    board.add(railTop);
  }
  group.add(board);

  // ---------------------------------------------------------------------------
  // 3. North Back-Bar Shelving & Corner Boiler Tank
  // ---------------------------------------------------------------------------
  const backBar = new THREE.Group();
  backBar.name = 'east_back_bar';
  const barBackMesh = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.6, 0.96), darkSteelMat);
  barBackMesh.position.set(86.2, 1.3, 6.55);
  const barGlowStrip = new THREE.Mesh(
    new THREE.BoxGeometry(14.6, 0.08, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xd48838, emissive: 0xd48838, emissiveIntensity: 0.45, roughness: 0.4 }),
  );
  barGlowStrip.position.set(86.2, 2.35, 7.03);
  backBar.add(barBackMesh, barGlowStrip);
  for (const sy of [1.22, 1.72, 2.2]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.05, 0.38), brushedSteelMat);
    shelf.position.set(86.2, sy, 6.9);
    backBar.add(shelf);
  }
  // Bottle rows & under-counter kegs.
  const bottleColors = [0xd48a28, 0x3b8c52, 0x9e3428, 0x5c80a6, 0xc99c30];
  const bottleMats = bottleColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.25 }),
  );
  const bottleGeo = new THREE.CylinderGeometry(0.042, 0.05, 0.28, 7);
  for (let i = 0; i < 28; i++) {
    const bx = 79.3 + i * 0.5;
    const rowY = i % 2 === 0 ? 1.38 : 1.88;
    const b = new THREE.Mesh(bottleGeo, bottleMats[i % bottleMats.length]);
    b.position.set(bx, rowY, 6.9);
    backBar.add(b);
  }
  const kegGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.62, 10);
  for (const kx of [80.0, 81.0, 86.2, 91.5, 92.4]) {
    const keg = new THREE.Mesh(kegGeo, brushedSteelMat);
    keg.position.set(kx, 0.31, 6.82);
    backBar.add(keg);
  }
  group.add(backBar);

  // Corner boiler tank (ne_boiler: 93.9..95.85, 6.05..7.85, h = 4.2 m).
  const boiler = new THREE.Group();
  boiler.name = 'ne_boiler_tank';
  boiler.position.set(94.88, 0, 6.95);
  const tankBody = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 3.6, 16), copperMat);
  tankBody.position.y = 2.1;
  const tankCap = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), copperMat);
  tankCap.position.y = 3.9;
  boiler.add(tankBody, tankCap);
  for (const by of [0.9, 2.1, 3.3]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.845, 0.845, 0.09, 16), darkSteelMat);
    band.position.y = by;
    boiler.add(band);
  }
  for (const [fx, fz] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.18), darkSteelMat);
    foot.position.set(fx, 0.19, fz);
    boiler.add(foot);
  }
  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12), brassMat);
  gauge.rotation.x = Math.PI / 2;
  gauge.position.set(-0.35, 1.85, 0.84);
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.6, 8), copperMat);
  riser.position.set(-0.25, 6.3, 0.2);
  boiler.add(gauge, riser);
  group.add(boiler);

  // ---------------------------------------------------------------------------
  // 4. Center-South Changing-Room Locker & Bench Island (locker_island)
  // ---------------------------------------------------------------------------
  const lockers = new THREE.Group();
  lockers.name = 'locker_island';
  lockers.position.set(80.6, 0, 41.2);
  const lockerCore = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.08, 0.9), slateLockerMat);
  lockerCore.position.y = 1.07;
  const lockerCap = new THREE.Mesh(new THREE.BoxGeometry(5.08, 0.08, 0.98), darkSteelMat);
  lockerCap.position.y = 2.11;
  lockers.add(lockerCore, lockerCap);

  // Recessed door seams, louvers, brass number tags, and one ajar locker on north side.
  for (let b = 0; b < 8; b++) {
    const lx = -2.18 + b * 0.62;
    for (const side of [-1, 1]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.94, 0.02), darkSteelMat);
      seam.position.set(lx + 0.3, 1.04, side * 0.455);
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.015), brassMat);
      tag.position.set(lx, 1.72, side * 0.458);
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.02), darkSteelMat);
      louver.position.set(lx, 1.5, side * 0.458);
      lockers.add(seam, tag, louver);
    }
  }
  const ajarDoor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.9, 0.04), slateLockerMat);
  ajarDoor.position.set(-0.78, 1.04, -0.64);
  ajarDoor.rotation.y = 0.72;
  const ajarGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 1.78, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xdc9a4c, emissive: 0xdc9a4c, emissiveIntensity: 0.4, roughness: 0.5 }),
  );
  ajarGlow.position.set(-0.94, 1.04, -0.45);
  lockers.add(ajarDoor, ajarGlow);

  // Slatted wooden changing benches hugging north and south sides (within z = 40.2..42.2).
  for (const sz of [-0.72, 0.72]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.07, 0.46), warmWoodMat);
    seat.position.set(0, 0.46, sz);
    lockers.add(seat);
    for (const bx of [-2.1, -0.7, 0.7, 2.1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.43, 0.4), darkSteelMat);
      leg.position.set(bx, 0.215, sz);
      lockers.add(leg);
    }
  }
  group.add(lockers);
  tall.push(lockers);

  // ---------------------------------------------------------------------------
  // 5. West Wall Communal Bathhouse Showers (shower_wall: x = 72.0..72.55, z = 36.8..42.8)
  // ---------------------------------------------------------------------------
  tileParts.push(makeTiledBox(0.45, 2.4, 6.0, 72.31, 1.2, 39.8));
  darkConcreteParts.push(concreteBox(0.48, 0.1, 6.04, 72.32, 2.42, 39.8));
  for (const dz of [36.88, 38.35, 39.8, 41.25, 42.72]) {
    tileParts.push(makeTiledBox(0.46, 2.15, 0.1, 72.32, 1.075, dz));
  }

  const showers = new THREE.Group();
  showers.name = 'communal_showers';
  for (const sz of [37.6, 39.1, 40.6, 42.1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.8, 8), chromeMat);
    pipe.position.set(72.57, 1.45, sz);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), chromeMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(72.69, 2.3, sz);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 0.08, 10), chromeMat);
    bell.rotation.z = -0.35;
    bell.position.set(72.81, 2.24, sz);
    for (const vz of [-0.11, 0.11]) {
      const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 8), brassMat);
      tap.rotation.z = Math.PI / 2;
      tap.position.set(72.58, 1.25, sz + vz);
      showers.add(tap);
    }
    showers.add(pipe, arm, bell);
  }
  // Walkable flush drain strip & damp concrete puddle along the shower line.
  const showerDrain = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 5.8), brushedSteelMat);
  showerDrain.position.set(72.76, 0.012, 39.8);
  const showerWet = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 6.2), puddleMat);
  showerWet.rotation.x = -Math.PI / 2;
  showerWet.position.set(73.3, 0.014, 39.8);
  showers.add(showerDrain, showerWet);
  group.add(showers);

  // ---------------------------------------------------------------------------
  // 6. Four Enterable East-Wall Tiled Changing Cabanas & 2 Oil-Drum High-Tops
  // ---------------------------------------------------------------------------
  for (const cab of data.cabanas) {
    const midZ = (cab.minZ + cab.maxZ) / 2;
    const cabGroup = new THREE.Group();
    cabGroup.name = cab.id;
    cabGroup.position.set(95.05, 0, midZ);

    const halfSpan = (cab.maxZ - cab.minZ) / 2;
    const partGeo = makeTiledBox(1.7, 2.35, 0.18, 0, 1.175, 0);
    const capGeo = plainBox(1.72, 0.06, 0.2, 0, 2.36, 0);
    for (const dir of [-1, 1]) {
      const wall = new THREE.Mesh(partGeo, bathTileMat);
      wall.position.z = dir * (halfSpan - 0.09);
      const cap = new THREE.Mesh(capGeo, darkSteelMat);
      cap.position.z = dir * (halfSpan - 0.09);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.04), brassMat);
      hook.position.set(0.2, 1.68, dir * (halfSpan - 0.2));
      cabGroup.add(wall, cap, hook);
    }
    const bench = buildClubBench(2.3, 0.78, cab.benchStyle);
    bench.rotation.y = Math.PI / 2;
    bench.position.set(0.41, 0, 0);
    const sconce = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.22, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xe6a65a, emissive: 0xe6a65a, emissiveIntensity: 0.5, roughness: 0.35 }),
    );
    sconce.position.set(0.84, 1.95, 0);
    cabGroup.add(bench, sconce);
    group.add(cabGroup);
    tall.push(cabGroup);
  }

  // 2 Oil-drum high-top tables (90.6, 18.0) and (90.6, 48.0).
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x24292e, roughness: 0.58, metalness: 0.65 });
  const drumGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.98, 14);
  const ribGeo = new THREE.TorusGeometry(0.385, 0.018, 6, 16);
  const topGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16);
  for (const d of data.drums) {
    const dg = new THREE.Group();
    dg.name = d.id;
    dg.position.set(d.x, 0, d.z);
    const body = new THREE.Mesh(drumGeo, drumMat);
    body.position.y = 0.49;
    const top = new THREE.Mesh(topGeo, brushedSteelMat);
    top.position.y = 1.0;
    dg.add(body, top);
    for (const ry of [0.32, 0.66]) {
      const rib = new THREE.Mesh(ribGeo, darkSteelMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      dg.add(rib);
    }
    for (const [bx, bz, bi] of [
      [-0.14, 0.08, 0],
      [0.16, -0.1, 1],
    ] as const) {
      const bot = new THREE.Mesh(bottleGeo, bottleMats[bi]);
      bot.position.set(bx, 1.16, bz);
      dg.add(bot);
    }
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 10), chromeMat);
    tray.position.set(0.02, 1.03, 0.14);
    dg.add(tray);
    group.add(dg);
  }

  // ---------------------------------------------------------------------------
  // 7. South Security Gate Frame, SW Pump Station & SE Poolside Bench + Lifebuoy
  // ---------------------------------------------------------------------------
  for (const s of data.solids) {
    if (s.id === 'gate_pier_w' || s.id === 'gate_pier_e') {
      const pw = s.maxX - s.minX;
      const pd = s.maxZ - s.minZ;
      const px = (s.minX + s.maxX) / 2;
      const pz = (s.minZ + s.maxZ) / 2;
      tileParts.push(makeTiledBox(pw, s.height, pd, px, s.height / 2, pz));
    }
  }
  steelTrimParts.push(plainBox(7.0, 0.65, 0.68, 81.0, 3.475, 53.6));

  // SW Pump Station (sw_pump_station: 72.2..76.6, 52.4..53.9).
  const pump = new THREE.Group();
  pump.name = 'sw_pump_station';
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.18, 1.4), darkConcreteMat);
  plinth.position.set(74.4, 0.09, 53.15);
  pump.add(plinth);
  for (const fx of [72.9, 74.25]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 2.05, 14), pumpTankMat);
    cyl.position.set(fx, 1.2, 53.15);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), pumpTankMat);
    dome.position.set(fx, 2.225, 53.15);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 10), brassMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(fx, 1.55, 52.6);
    const pipeUp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.9, 8), darkSteelMat);
    pipeUp.position.set(fx, 5.65, 53.15);
    pump.add(cyl, dome, dial, pipeUp);
  }
  const pumpManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.4, 8), darkSteelMat);
  pumpManifold.rotation.z = Math.PI / 2;
  pumpManifold.position.set(74.45, 8.6, 53.15);
  pump.add(pumpManifold);
  const crateYellow = new THREE.MeshStandardMaterial({ color: 0x9c822a, roughness: 0.72, metalness: 0.06 });
  const crateOlive = new THREE.MeshStandardMaterial({ color: 0x3b5836, roughness: 0.72, metalness: 0.06 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.56), crateYellow);
  c1.position.set(75.75, 0.39, 53.1);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.56), crateOlive);
  c2.position.set(75.78, 0.81, 53.12);
  c2.rotation.y = 0.08;
  pump.add(c1, c2);
  group.add(pump);

  // SE Poolside Bench (se_pool_bench: 85.4..90.8, 52.5..53.8) + wall-mounted lifebuoy.
  const seBench = buildClubBench(4.8, 0.9, 'brutalist');
  seBench.position.set(88.1, 0, 53.15);
  group.add(seBench);

  const buoy = new THREE.Group();
  buoy.name = 'bathhouse_lifebuoy';
  buoy.position.set(88.1, 1.95, 53.84);
  const ringWhite = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.09, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0xd0d4d0, roughness: 0.65 }),
  );
  buoy.add(ringWhite);
  const bandGeo = new THREE.TorusGeometry(0.38, 0.094, 8, 8, Math.PI * 0.28);
  const buoyRedMat = new THREE.MeshStandardMaterial({ color: 0xa62a28, roughness: 0.58 });
  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(bandGeo, buoyRedMat);
    band.rotation.z = i * (Math.PI / 2) - Math.PI * 0.14;
    buoy.add(band);
  }
  group.add(buoy);

  // Merge static architectural batches to keep draw calls lean.
  if (tileParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(tileParts), bathTileMat);
    m.name = 'bathhouse_tiles';
    group.add(m);
  }
  if (darkConcreteParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(darkConcreteParts), darkConcreteMat);
    m.name = 'bathhouse_concrete_dark';
    group.add(m);
  }
  if (lightConcreteParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(lightConcreteParts), lightConcreteMat);
    m.name = 'bathhouse_concrete_trusses';
    group.add(m);
  }
  if (steelTrimParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(steelTrimParts), darkSteelMat);
    m.name = 'bathhouse_steel_trim';
    group.add(m);
  }

  return { group, boxes, tall };
}
