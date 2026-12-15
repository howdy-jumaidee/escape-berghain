// Ground-floor architecture pass: South Garten shutter lounge, North aluminum-tile tunnel,
// and Back-Exit loading lobby. Shared colliders read from levels/ground_floor.json.
import * as THREE from 'three';
import groundFloorJson from '../../levels/ground_floor.json';
import {
  applyWorldUVs,
  boardConcreteTextures,
  CONCRETE_DARK_COLOR,
  CONCRETE_LIGHT_COLOR,
  CONCRETE_TILE_SIZE,
  concreteBox,
  mergeNonIndexed,
} from './architecture';
import { buildClubBench, type ClubBenchStyle, type SolidBox } from './props';

interface GroundFloorData {
  decks: { minX: number; maxX: number; minZ: number; maxZ: number }[];
  planters: { id: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
  solids: (SolidBox & { id: string })[];
}

const data = groundFloorJson as unknown as GroundFloorData;

let cachedAlumTex: THREE.CanvasTexture | null = null;
let cachedTimberWallTex: THREE.CanvasTexture | null = null;
let cachedDeckWoodTex: THREE.CanvasTexture | null = null;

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

/** Piotr Nathan-inspired brushed aluminum tile wall panels (8x4 grid, 512x512 cached). */
function aluminumTileTex(): THREE.CanvasTexture {
  if (cachedAlumTex) return cachedAlumTex;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const rand = mulberry32(20040812);
    ctx.fillStyle = '#383e46';
    ctx.fillRect(0, 0, size, size);

    const cols = 8;
    const rows = 4;
    const cw = size / cols;
    const rh = size / rows;
    const seam = 3;

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + seam * 0.5;
        const y = r * rh + seam * 0.5;
        const w = cw - seam;
        const h = rh - seam;
        const v = Math.round(132 + (rand() - 0.5) * 18);
        const grad = ctx.createLinearGradient(x, y, x + w, y + h);
        grad.addColorStop(0, `rgb(${v + 8}, ${v + 12}, ${v + 16})`);
        grad.addColorStop(0.5, `rgb(${v - 4}, ${v}, ${v + 6})`);
        grad.addColorStop(1, `rgb(${v - 14}, ${v - 10}, ${v - 4})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);

        // Brushed horizontal metal grain & subtle geometric architectural relief.
        for (let s = 0; s < 14; s++) {
          const sy = y + 4 + rand() * (h - 8);
          ctx.fillStyle = rand() > 0.5 ? 'rgba(215, 224, 232, 0.07)' : 'rgba(20, 26, 32, 0.08)';
          ctx.fillRect(x + 2, sy, w - 4, 1.5);
        }
        if ((r + col) % 2 === 0) {
          ctx.strokeStyle = 'rgba(42, 50, 58, 0.28)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 8, y + 10, w - 16, h - 20);
        }

        // Four corner aluminum rivets.
        ctx.fillStyle = '#252a30';
        for (const [rx, ry] of [
          [x + 5, y + 5],
          [x + w - 5, y + 5],
          [x + 5, y + h - 5],
          [x + w - 5, y + h - 5],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedAlumTex = tex;
  return tex;
}

/** Dark acoustic timber-slatted wall texture for Garten lounge perimeter (512x512 cached). */
function timberSlatsTex(): THREE.CanvasTexture {
  if (cachedTimberWallTex) return cachedTimberWallTex;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const rand = mulberry32(19981101);
    ctx.fillStyle = '#120e0b';
    ctx.fillRect(0, 0, size, size);
    const slats = 16;
    const step = size / slats;
    for (let i = 0; i < slats; i++) {
      const x = i * step + 4;
      const w = step - 8;
      const v = Math.round(44 + (rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${v + 8}, ${v - 2}, ${v - 10})`;
      ctx.fillRect(x, 0, w, size);
      for (let g = 0; g < 18; g++) {
        const gy = rand() * size;
        const gh = 16 + rand() * 54;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(18, 12, 8, 0.22)' : 'rgba(120, 88, 60, 0.1)';
        ctx.fillRect(x + 2, gy, w - 4, gh);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedTimberWallTex = tex;
  return tex;
}

/** Weathered dark outdoor wood deck plank texture for Garten lounge pads (512x512 cached). */
function deckWoodTex(): THREE.CanvasTexture {
  if (cachedDeckWoodTex) return cachedDeckWoodTex;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const rand = mulberry32(20110620);
    ctx.fillStyle = '#191410';
    ctx.fillRect(0, 0, size, size);
    const rows = 8;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh + 2;
      const h = rh - 4;
      const v = Math.round(54 + (rand() - 0.5) * 12);
      ctx.fillStyle = `rgb(${v + 8}, ${v - 2}, ${v - 10})`;
      ctx.fillRect(0, y, size, h);
      const joint = Math.floor(rand() * size);
      ctx.fillStyle = '#16110d';
      ctx.fillRect(joint, y, 3, h);
      ctx.fillStyle = 'rgba(20, 14, 10, 0.2)';
      ctx.fillRect(0, y + h - 3, size, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedDeckWoodTex = tex;
  return tex;
}

function makeWorldBox(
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

/** Builds South Garten lounge, North aluminum-tile corridor, and Back-Exit loading lobby. */
export function buildGroundFloor(): { group: THREE.Group; boxes: SolidBox[]; tall: THREE.Object3D[] } {
  const group = new THREE.Group();
  group.name = 'ground_floor_architecture';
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
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.48, metalness: 0.78 });
  const brushedSteelMat = new THREE.MeshStandardMaterial({ color: 0x76808b, roughness: 0.32, metalness: 0.86 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.18, metalness: 0.92 });
  const warmWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.68, metalness: 0.08 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x2c1d13, roughness: 0.78, metalness: 0.06 });
  const timberWallMat = new THREE.MeshStandardMaterial({ map: timberSlatsTex(), roughness: 0.82, metalness: 0.04 });
  const deckWoodMat = new THREE.MeshStandardMaterial({ map: deckWoodTex(), roughness: 0.76, metalness: 0.05 });
  const alumMat = new THREE.MeshStandardMaterial({ map: aluminumTileTex(), roughness: 0.28, metalness: 0.82 });

  const darkConcreteParts: THREE.BufferGeometry[] = [];
  const lightConcreteParts: THREE.BufferGeometry[] = [];
  const steelParts: THREE.BufferGeometry[] = [];
  const timberWallParts: THREE.BufferGeometry[] = [];

  // ---------------------------------------------------------------------------
  // 1. South Garten / Shutter Lounge (x = 6..66, z = 60..72)
  // ---------------------------------------------------------------------------
  // Steel pergola truss grid at y = 6.2..6.8 m. North beam splits clear of both Floor-1 descent stair chutes.
  for (const [bx, bw] of [
    [9.1, 5.8],
    [27.0, 18.0],
    [53.9, 23.8],
  ]) {
    steelParts.push(plainBox(bw, 0.45, 0.24, bx, 6.525, 61.5));
  }
  for (const pz of [66.0, 70.5]) {
    steelParts.push(plainBox(59.6, 0.45, 0.24, 36.0, 6.525, pz));
  }
  for (const px of [12, 18, 24, 30, 36, 42, 48, 54, 60]) {
    steelParts.push(plainBox(0.24, 0.4, 11.6, px, 6.4, 66.0));
  }
  for (const px of [6.3, 11.7, 18.3, 24, 30, 35.7, 42.3, 48, 54, 60, 65.7]) {
    lightConcreteParts.push(concreteBox(0.46, 2.9, 0.36, px, 5.05, 60.2));
  }

  // Translucent dark Garten shade-netting strips over bays x = 19..35 and 43..64.
  const netMat = new THREE.MeshStandardMaterial({
    color: 0x1e2422,
    roughness: 0.9,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const [nx, nw] of [
    [27.0, 16.0],
    [53.5, 21.0],
  ]) {
    const net = new THREE.Mesh(new THREE.PlaneGeometry(nw, 8.4), netMat);
    net.rotation.x = -Math.PI / 2;
    net.position.set(nx, 6.05, 65.8);
    group.add(net);
  }

  // Warm festoon string lights (instanced bulbs + thin catenary wires + 2 local lights).
  // North rows skip both Floor-1 descent stair bays so wires never cross the descending camera.
  const bulbPositions: [number, number, number][] = [];
  const gartenClearBays: [number, number][] = [
    [8.0, 11.8],
    [18.4, 35.6],
    [42.4, 64.0],
  ];
  for (const sz of [62.6, 64.9, 67.2, 69.5]) {
    const spans: [number, number][] = sz < 65.5 ? gartenClearBays : [[8.0, 64.0]];
    for (const [x0, x1] of spans) {
      for (let x = x0; x <= x1 + 0.01; x += 1.8) {
        const bayT = ((x - x0) % 8.0) / 8.0;
        const sag = Math.sin(bayT * Math.PI) * 0.38;
        bulbPositions.push([x, 5.88 - sag, sz]);
      }
      steelParts.push(plainBox(x1 - x0, 0.025, 0.025, (x0 + x1) / 2, 5.85, sz));
    }
  }
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffb86a,
    emissive: 0xffb86a,
    emissiveIntensity: 0.58,
    roughness: 0.3,
  });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 6, 5), bulbMat, bulbPositions.length);
  bulbs.name = 'garten_festoon_bulbs';
  const dummy = new THREE.Object3D();
  bulbPositions.forEach(([bx, by, bz], i) => {
    dummy.position.set(bx, by, bz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(bulbs);

  const gartenLightW = new THREE.PointLight(0xff9654, 95, 24, 1.6);
  gartenLightW.position.set(24, 4.6, 65.5);
  const gartenLightE = new THREE.PointLight(0xff9654, 95, 24, 1.6);
  gartenLightE.position.set(54, 4.6, 65.5);
  group.add(gartenLightW, gartenLightE);

  // Timber-slatted acoustic wall panels along solid Garten perimeter walls.
  timberWallParts.push(makeWorldBox(5.8, 3.6, 0.06, 9.1, 1.8, 60.04));
  timberWallParts.push(makeWorldBox(17.6, 3.6, 0.06, 27.0, 1.8, 60.04));
  timberWallParts.push(makeWorldBox(23.8, 3.6, 0.06, 53.9, 1.8, 60.04));
  timberWallParts.push(makeWorldBox(0.06, 3.6, 11.6, 6.04, 1.8, 66.0));
  timberWallParts.push(makeWorldBox(0.06, 3.6, 5.7, 65.96, 1.8, 63.05));

  // Walkable timber-deck lounge floor rugs.
  for (const dk of data.decks) {
    const dw = dk.maxX - dk.minX;
    const dd = dk.maxZ - dk.minZ;
    const geo = new THREE.PlaneGeometry(dw, dd);
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (dw / 2.4), uv.getY(i) * (dd / 2.4));
    }
    uv.needsUpdate = true;
    const rug = new THREE.Mesh(geo, deckWoodMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set((dk.minX + dk.maxX) / 2, 0.015, (dk.minZ + dk.maxZ) / 2);
    group.add(rug);
  }

  // West Garden Side Bar (garten_bar: 6.2..7.6, 64.0..68.0).
  const gBar = new THREE.Group();
  gBar.name = 'garten_bar';
  const gBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.02, 3.88), darkWoodMat);
  gBase.position.set(6.88, 0.51, 66.0);
  const gTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 3.96), brushedSteelMat);
  gTop.position.set(6.9, 1.055, 66.0);
  const gRail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 3.7, 8), chromeMat);
  gRail.rotation.x = Math.PI / 2;
  gRail.position.set(7.55, 0.22, 66.0);
  const gGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.07, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xd48838, emissive: 0xd48838, emissiveIntensity: 0.48, roughness: 0.4 }),
  );
  gGlow.position.set(6.32, 1.42, 66.0);
  const tapPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.4, 8), chromeMat);
  tapPole.position.set(7.05, 1.28, 65.4);
  const tapHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.26), chromeMat);
  tapHead.position.set(7.1, 1.46, 65.4);
  gBar.add(gBase, gTop, gRail, gGlow, tapPole, tapHead);
  const bottleMats = [0xd48a28, 0x3b8c52, 0xc99c30].map(
    (col) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.28 }),
  );
  const bottleGeo = new THREE.CylinderGeometry(0.04, 0.048, 0.27, 7);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(bottleGeo, bottleMats[i % bottleMats.length]);
    b.position.set(6.85, 1.22, 66.1 + i * 0.28);
    gBar.add(b);
  }
  group.add(gBar);

  // Four concrete birch planters (planter_1..4).
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x1a1510, roughness: 0.95 });
  const birchBarkMat = new THREE.MeshStandardMaterial({ color: 0xb6b8b0, roughness: 0.78 });
  const barkBandMat = new THREE.MeshStandardMaterial({ color: 0x282624, roughness: 0.85 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1b2b1e, roughness: 0.88 });
  for (const pl of data.planters) {
    const pw = pl.maxX - pl.minX;
    const pd = pl.maxZ - pl.minZ;
    const px = (pl.minX + pl.maxX) / 2;
    const pz = (pl.minZ + pl.maxZ) / 2;
    lightConcreteParts.push(concreteBox(pw, 0.74, pd, px, 0.37, pz));
    const soil = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.16, 0.06, pd - 0.16), soilMat);
    soil.position.set(px, 0.72, pz);
    group.add(soil);
    for (const [ox, h] of [
      [-pw * 0.24, 4.4],
      [pw * 0.22, 4.8],
    ]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, h, 8), birchBarkMat);
      trunk.position.set(px + ox, 0.72 + h / 2, pz);
      group.add(trunk);
      for (const by of [1.4, 2.3, 3.2]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.09, 0.12, 8), barkBandMat);
        band.position.set(px + ox, by, pz);
        group.add(band);
      }
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), foliageMat);
      canopy.scale.set(1.2, 0.75, 0.9);
      canopy.position.set(px + ox, 0.72 + h - 0.2, pz + 0.1);
      group.add(canopy);
    }
  }

  // Three Garten lounge islands (bench + wood crate side table inside collider).
  const islandSpecs: [number, number, number, ClubBenchStyle][] = [
    [23.8, 65.85, 25.4, 'wood'],
    [31.1, 65.85, 32.8, 'upholstered'],
    [57.0, 65.85, 58.8, 'brutalist'],
  ];
  for (const [bx, bz, cx, style] of islandSpecs) {
    const bench = buildClubBench(2.3, 0.84, style);
    bench.position.set(bx, 0, bz);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.55), warmWoodMat);
    crate.position.set(cx, 0.21, bz);
    const b1 = new THREE.Mesh(bottleGeo, bottleMats[0]);
    b1.position.set(cx - 0.08, 0.55, bz + 0.06);
    const b2 = new THREE.Mesh(bottleGeo, bottleMats[1]);
    b2.position.set(cx + 0.1, 0.55, bz - 0.08);
    group.add(bench, crate, b1, b2);
  }

  // East-wall bench + overhead speaker (garten_east_bench: 64.5..65.85, 60.6..64.8).
  const eastBench = buildClubBench(3.8, 0.88, 'wood');
  eastBench.rotation.y = Math.PI / 2;
  eastBench.position.set(65.18, 0, 62.7);
  const wallSpeaker = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.5), darkSteelMat);
  wallSpeaker.position.set(65.5, 2.75, 62.7);
  wallSpeaker.rotation.z = 0.2;
  group.add(eastBench, wallSpeaker);

  // ---------------------------------------------------------------------------
  // 2. North Aluminum-Tile Corridor (x = 6..72, z = 6..12)
  // ---------------------------------------------------------------------------
  const alumWall = new THREE.Mesh(makeWorldBox(53.2, 3.2, 0.05, 45.0, 1.9, 11.94, 4.0), alumMat);
  alumWall.name = 'foyer_aluminum_wall';
  group.add(alumWall);
  steelParts.push(
    plainBox(53.3, 0.08, 0.08, 45.0, 3.52, 11.94),
    plainBox(53.3, 0.3, 0.08, 45.0, 0.15, 11.94),
  );

  // Overhead industrial steel cross-baffles, dual conduit pipes & bulkhead lamps (start at x = 18 where dance_cliff begins).
  for (let px = 18; px <= 71.5; px += 6) {
    steelParts.push(
      plainBox(0.22, 0.36, 5.8, px, 4.42, 9.0),
      plainBox(0.18, 0.85, 0.18, px, 4.05, 6.2),
      plainBox(0.18, 0.85, 0.18, px, 4.05, 11.8),
    );
  }
  const pipeGeo = new THREE.CylinderGeometry(0.08, 0.08, 54.0, 8);
  for (const pz of [7.4, 10.6]) {
    const pipe = new THREE.Mesh(pipeGeo, darkSteelMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(45.0, 4.45, pz);
    group.add(pipe);
  }
  const bulkheadMat = new THREE.MeshStandardMaterial({
    color: 0xc6d8ea,
    emissive: 0xc6d8ea,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  for (const lx of [18, 30, 42, 54, 66]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.28), darkSteelMat);
    housing.position.set(lx, 4.2, 9.0);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.2), bulkheadMat);
    lens.position.set(lx, 4.13, 9.0);
    group.add(housing, lens);
  }
  const corridorLight = new THREE.PointLight(0x7ca2c4, 70, 26, 1.6);
  corridorLight.position.set(42, 3.6, 9.0);
  group.add(corridorLight);

  // Walkable stainless drainage trench grate along the south curb of the north corridor.
  const trench = new THREE.Mesh(new THREE.BoxGeometry(52.6, 0.014, 0.42), brushedSteelMat);
  trench.position.set(44.7, 0.012, 11.2);
  group.add(trench);

  // ---------------------------------------------------------------------------
  // 3. Back-Exit Loading Lobby (x = 72..96, z = 60..72)
  // ---------------------------------------------------------------------------
  const exitCeilGeo = new THREE.PlaneGeometry(24, 12);
  exitCeilGeo.rotateX(Math.PI / 2);
  const exitUv = exitCeilGeo.getAttribute('uv');
  for (let i = 0; i < exitUv.count; i++) {
    exitUv.setXY(i, exitUv.getX(i) * (24 / CONCRETE_TILE_SIZE), exitUv.getY(i) * (12 / CONCRETE_TILE_SIZE));
  }
  exitUv.needsUpdate = true;
  const exitCeil = new THREE.Mesh(exitCeilGeo, darkConcreteMat);
  exitCeil.name = 'back_exit_ceiling';
  exitCeil.position.set(84, 5.4, 66);
  group.add(exitCeil);

  for (const bz of [64, 68]) {
    steelParts.push(plainBox(23.4, 0.32, 0.22, 84.0, 5.24, bz));
  }
  // Muted industrial yellow/charcoal loading baseboard trim along north (split clear of shortcut gate x=78..84) & east walls.
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x6e5c26, roughness: 0.75 });
  const stripeNW = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.3, 0.04), stripeMat);
  stripeNW.position.set(75.1, 0.15, 60.04);
  const stripeNE = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.3, 0.04), stripeMat);
  stripeNE.position.set(89.9, 0.15, 60.04);
  const stripeE = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 11.6), stripeMat);
  stripeE.position.set(95.95, 0.15, 66.0);
  group.add(stripeNW, stripeNE, stripeE);

  const exitCageMat = new THREE.MeshStandardMaterial({
    color: 0x9ce8b4,
    emissive: 0x9ce8b4,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  for (const [fx, fz] of [
    [79.0, 65.5],
    [91.0, 66.5],
  ]) {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.3), darkSteelMat);
    hood.position.set(fx, 5.02, fz);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 8), exitCageMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(fx, 4.92, fz);
    group.add(hood, tube);
  }

  // Touring flight case helper.
  const caseMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.65, metalness: 0.25 });
  const addFlightCase = (parent: THREE.Group, w: number, h: number, d: number, lx: number, ly: number, lz: number) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), caseMat);
    box.position.set(lx, ly + h / 2, lz);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.05, d + 0.04), brushedSteelMat);
    trim.position.set(lx, ly + h * 0.7, lz);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.04), chromeMat);
    latch.position.set(lx, ly + h * 0.68, lz + d / 2 + 0.015);
    parent.add(box, trim, latch);
  };

  // NW Flight Cases (exit_cases_nw: 72.2..75.4, 60.2..61.6, h = 1.65).
  const casesNw = new THREE.Group();
  casesNw.name = 'exit_cases_nw';
  casesNw.position.set(73.8, 0, 60.9);
  addFlightCase(casesNw, 1.5, 0.85, 1.05, -0.75, 0, 0);
  addFlightCase(casesNw, 1.35, 0.72, 0.95, 0.78, 0, 0);
  addFlightCase(casesNw, 1.15, 0.56, 0.85, -0.68, 0.85, 0);
  const coilNw = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 7, 14), darkSteelMat);
  coilNw.rotation.x = Math.PI / 2;
  coilNw.position.set(0.75, 0.77, 0);
  casesNw.add(coilNw);
  group.add(casesNw);
  tall.push(casesNw);

  // NE Flight Cases + Gear Rack (exit_cases_ne: 89.2..95.6, 60.2..61.8, h = 1.85).
  const casesNe = new THREE.Group();
  casesNe.name = 'exit_cases_ne';
  casesNe.position.set(92.4, 0, 61.0);
  addFlightCase(casesNe, 1.6, 0.95, 1.15, -2.2, 0, 0);
  addFlightCase(casesNe, 1.4, 0.78, 1.0, -2.2, 0.95, 0);
  addFlightCase(casesNe, 1.25, 0.76, 1.05, -0.65, 0, 0.05);
  const coilNe = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 7, 14), darkSteelMat);
  coilNe.rotation.x = Math.PI / 2;
  coilNe.position.set(-0.65, 0.82, 0.05);
  // Rolling gear/coat rack inside east half of collider (x = 0.4..2.8).
  const rackL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.72, 6), brushedSteelMat);
  rackL.position.set(0.55, 0.86, 0);
  const rackR = rackL.clone();
  rackR.position.x = 2.65;
  const rackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6), chromeMat);
  rackBar.rotation.z = Math.PI / 2;
  rackBar.position.set(1.6, 1.68, 0);
  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.5), darkSteelMat);
  rackBase.position.set(1.6, 0.08, 0);
  casesNe.add(coilNe, rackL, rackR, rackBar, rackBase);
  group.add(casesNe);
  tall.push(casesNe);

  // Safety bollards (exit_bollard_w, exit_bollard_e).
  const bollardBandMat = new THREE.MeshStandardMaterial({ color: 0xc29c2c, roughness: 0.45 });
  for (const [bx, bz] of [
    [89.9, 70.9],
    [95.5, 65.7],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.95, 10), darkSteelMat);
    post.position.set(bx, 0.475, bz);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.16, 10), bollardBandMat);
    band.position.set(bx, 0.74, bz);
    group.add(post, band);
  }

  // Exit door dawn light jamb strips & walkable ribbed exit mat.
  const dawnJambMat = new THREE.MeshStandardMaterial({
    color: 0xffd89c,
    emissive: 0xffd89c,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  for (const jx of [92.0, 94.0]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.6, 0.05), dawnJambMat);
    strip.position.set(jx, 1.3, 71.86);
    group.add(strip);
  }
  const exitMat = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.015, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.92 }),
  );
  exitMat.position.set(93.0, 0.012, 70.9);
  group.add(exitMat);

  // Merge static architectural batches.
  if (darkConcreteParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(darkConcreteParts), darkConcreteMat);
    m.name = 'ground_concrete_dark';
    group.add(m);
  }
  if (lightConcreteParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(lightConcreteParts), lightConcreteMat);
    m.name = 'ground_concrete_light';
    group.add(m);
  }
  if (steelParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(steelParts), darkSteelMat);
    m.name = 'ground_steel_trusses';
    group.add(m);
  }
  if (timberWallParts.length > 0) {
    const m = new THREE.Mesh(mergeNonIndexed(timberWallParts), timberWallMat);
    m.name = 'ground_garten_timber';
    group.add(m);
  }

  return { group, boxes, tall };
}
