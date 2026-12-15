// World: builds a level from grid JSON and answers collision queries. Issue #9.
import * as THREE from 'three';
import { CELL, CEILING, FLOOR_HEIGHT, cellCenter, type ZoneId } from '../contracts';
import { placeModel } from '../look/models';
import {
  applyWorldUVs,
  boardConcreteTextures,
  buildArchitecture,
  CONCRETE_DARK_COLOR,
  CONCRETE_LIGHT_COLOR,
  CONCRETE_PLINTH_COLOR,
  CONCRETE_TILE_SIZE,
  FLOOR_CONCRETE_COLOR,
  FLOOR_TILE_SIZE,
  floorConcreteTextures,
} from './architecture';
import { buildClubBench, buildClubSignage, buildFamiliarModule, buildIceCreamCounter, buildLongWhiteBar, buildSpeakerStack, buildToiletWashroom, type ClubBenchStyle, type ToiletLayout } from './props';
import { buildEastWing } from './east-wing';
import { buildGroundFloor } from './ground-floor';
import darkroomJson from '../../levels/darkroom.json';

export type { LevelData } from '../data';
import type { LevelData } from '../data';

/** A solid box on the floor plan, in world metres. */
export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /**
   * Top of the box, metres. Cameras whose whole segment sits above this are not clipped.
   * Unset minY means the box starts at y = 0, which is every pre-#298 collider.
   */
  height: number;
  /** Bottom of the box. Raised dance-floor pillars start here so the maze underneath ignores them. */
  minY?: number;
  /** Top, when it differs from `height`. Ground props under the mezzanine set this so y = 9 walks over them. */
  maxY?: number;
  /** Turned off by gates when they open. */
  enabled: boolean;
}

/** Greybox size per module, metres. Emma's .glb of the same name replaces the box. */
interface ModuleSpec {
  size: { x: number; y: number; z: number };
  /** Footprint that blocks the horse. Omit for walkable modules. */
  solid?: { x: number; z: number };
  /** Offset of the model inside the cell, metres. */
  offset?: { x: number; z: number };
  material: THREE.Material;
  /** Tall things fade out when they block the camera's view of the horse. */
  tall?: boolean;
  /** On a danceFloor cell the mesh and collider move up to y = 9. Pillars also shorten so they still meet the roof. */
  raises?: boolean;
  /** Collision top in metres. Ground counters under the mezzanine use this so the dance floor does not hit them. */
  maxY?: number;
}

const concrete = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.95 });
const darkConcrete = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 1 });
const steel = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.5, metalness: 0.7 });
const wood = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.8 });
const tile = new THREE.MeshStandardMaterial({ color: 0x4a4f4a, roughness: 0.6 });
const grate = new THREE.MeshStandardMaterial({ color: 0x202022, roughness: 0.7, metalness: 0.5 });
const door = new THREE.MeshStandardMaterial({ color: 0x3b4a3b, roughness: 0.6, metalness: 0.6 });

/** Outer walls go most of the way up. Follow and first person see them. */
const WALL_HEIGHT = 16;

const MODULES: Record<string, ModuleSpec> = {
  hall_wall: { size: { x: CELL, y: WALL_HEIGHT, z: CELL }, solid: { x: CELL, z: CELL }, material: darkConcrete, tall: true },
  hall_pillar: { size: { x: 2.2, y: CEILING, z: 2.2 }, solid: { x: 2.2, z: 2.2 }, material: concrete, tall: true, raises: true },
  hall_speaker: { size: { x: 2.4, y: 6.5, z: 2.4 }, solid: { x: 2.4, z: 2.4 }, material: steel, tall: true, raises: true },
  hall_dj_booth: { size: { x: 3, y: 1.2, z: 2 }, solid: { x: 3, z: 2 }, material: steel, raises: true },
  bar_counter: { size: { x: 4, y: 1.1, z: 1.2 }, solid: { x: 4, z: 1.2 }, material: wood },
  cloakroom_counter: { size: { x: 4, y: 1.1, z: 1.2 }, solid: { x: 4, z: 1.2 }, offset: { x: 0, z: 1.7 }, material: wood, maxY: 4 },
  kassa_booth: { size: { x: 5.2, y: 1.7, z: 1.15 }, solid: { x: 5.2, z: 1.15 }, offset: { x: 0, z: -1.75 }, material: wood, maxY: 4 },
  concrete_bench: { size: { x: 1.3, y: 0.48, z: 2.6 }, solid: { x: 1.3, z: 2.6 }, material: concrete, maxY: 3 },
  saule: { size: { x: 2.4, y: 3.3, z: 2.4 }, solid: { x: 2.4, z: 2.4 }, offset: { x: 0, z: -0.55 }, material: concrete, maxY: 5.5 },
  toilet_cubicle: { size: { x: 4, y: 2.4, z: 2 }, solid: { x: 4, z: 2 }, offset: { x: 0, z: -1 }, material: tile, tall: true },
  panorama_ice_cream: { size: { x: 3, y: 1.1, z: 1.2 }, solid: { x: 3, z: 1.2 }, material: wood },
  staircase_up: { size: { x: 3, y: 0.25, z: 4 }, material: grate },
  exit_door: { size: { x: 2, y: 2.6, z: 0.2 }, offset: { x: 0, z: CELL / 2 - 0.1 }, material: door },
  gate_shortcut: { size: { x: CELL, y: 3, z: 0.3 }, solid: { x: CELL, z: 0.6 }, material: steel, tall: true },
  front_door: { size: { x: 0.3, y: 3, z: 2.4 }, solid: { x: 0.3, z: CELL }, offset: { x: CELL / 2 - 0.15, z: 0 }, material: door },
  panorama_shutter: { size: { x: CELL, y: WALL_HEIGHT, z: 0.4 }, solid: { x: CELL, z: 0.4 }, offset: { x: 0, z: -CELL / 2 + 0.2 }, material: steel, tall: true },
};

/** Grid characters that are just markers on an ordinary floor cell. */
const FLOOR_MARKERS = new Set([
  'hall_floor', 'entrance_floor', 'player_start', 'fragment_1', 'fragment_3', 'mate', 'hoof_bag', 'darkroom_door',
]);

type Corner = [number, number];

/** True when [col, row] is inside level1.json `danceFloor`. World and npc each read the same rect. */
export function cellOnDanceFloor(data: LevelData, col: number, row: number): boolean {
  const d = (data as { danceFloor?: [Corner, Corner] }).danceFloor;
  if (!d) return false;
  return col >= d[0][0] && col <= d[1][0] && row >= d[0][1] && row <= d[1][1];
}

/** True when the metre position lands in a danceFloor cell. The boundary x/z belongs to the next cell. */
export function pointOnDanceFloor(data: LevelData, x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return cellOnDanceFloor(data, Math.floor(x / CELL), Math.floor(z / CELL));
}

/** A body standing at `feetY` overlaps this box. Omitted feetY is not used; callers that pass it filter by storey. */
export function colliderBlocksBody(c: Collider, feetY: number): boolean {
  const bot = c.minY ?? 0;
  const top = c.maxY ?? c.height;
  return feetY + 1.7 > bot && feetY < top;
}

/** A camera segment from y0 to y1 overlaps this box. Unset minY/maxY keeps the old full-height test. */
export function colliderBlocksSegment(c: Collider, y0: number, y1: number): boolean {
  const bot = c.minY ?? 0;
  const top = c.maxY ?? c.height;
  const segBot = Math.min(y0, y1);
  const segTop = Math.max(y0, y1);
  return top >= segBot && bot <= segTop;
}

export interface BuiltLevel {
  root: THREE.Group;
  colliders: Collider[];
  /** Objects that fade when they hide the horse. */
  tall: THREE.Object3D[];
  /** Cells by legend name, e.g. cells.get('fragment_1') = [[5, 3]]. */
  cells: Map<string, [number, number][]>;
  /** Collider and model for each gate, keyed by legend name. */
  gates: Map<string, { collider: Collider; object: THREE.Object3D }>;
  start: { x: number; z: number };
  zoneAt(x: number, z: number): ZoneId | null;
  spawn(zone: ZoneId): { x: number; z: number };
  data: LevelData;
}

/** Recomputes world-scale UVs on placeModel's fallback box geometry (keeps future .glb swaps intact). */
function applyWorldUVsToPlaceholder(
  group: THREE.Group,
  tileSize: number,
  offsetX: number,
  offsetY: number,
  offsetZ: number,
): void {
  const mesh = group.children[0] as THREE.Mesh | undefined;
  if (mesh?.isMesh && mesh.geometry) {
    applyWorldUVs(mesh.geometry, tileSize, offsetX, offsetY, offsetZ);
  }
}

export function buildLevel(data: LevelData): BuiltLevel {
  const root = new THREE.Group();
  root.name = 'level';
  const colliders: Collider[] = [];
  const tall: THREE.Object3D[] = [];
  const cells = new Map<string, [number, number][]>();
  const gates = new Map<string, { collider: Collider; object: THREE.Object3D }>();
  let start = cellCenter(1, 1);

  // Shared cold brutalist Sichtbeton & scuffed poured-concrete floor materials (reusing GPU textures).
  const concreteTex = boardConcreteTextures();
  const floorTex = floorConcreteTextures();

  const wallConcreteMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_DARK_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.12,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });

  const pillarConcreteMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_LIGHT_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.14,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });

  const plinthConcreteMat = new THREE.MeshStandardMaterial({
    color: CONCRETE_PLINTH_COLOR,
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.13,
    roughnessMap: concreteTex.roughnessMap,
    roughness: 0.95,
    metalness: 0.05,
  });

  const floorConcreteMat = new THREE.MeshStandardMaterial({
    color: FLOOR_CONCRETE_COLOR,
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.05,
    roughnessMap: floorTex.roughnessMap,
    roughness: 1.0, // roughnessMap directly encodes 0.45..0.92 damp/scuffed dance-floor sheen
    metalness: 0.08,
  });

  const baseFloorMat = new THREE.MeshStandardMaterial({
    color: 0x3a3f47,
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.04,
    roughnessMap: floorTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.06,
  });

  data.grid.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      const name = data.legend[ch];
      if (!name) return;
      const list = cells.get(name) ?? [];
      list.push([col, row]);
      cells.set(name, list);

      const c = cellCenter(col, row);
      if (name === 'player_start') start = c;
      const onDance = cellOnDanceFloor(data, col, row);

      // Ground slab. Dance-floor cells skip it: the maze floor already sits at y = -0.02 under that slab.
      if (name !== 'hall_wall' && !onDance) {
        const floor = placeModel('hall_floor', { x: CELL, y: 0.05, z: CELL }, floorConcreteMat);
        applyWorldUVsToPlaceholder(floor, FLOOR_TILE_SIZE, c.x, 0.025, c.z);
        floor.position.set(c.x, -0.05, c.z);
        root.add(floor);
      }
      if (FLOOR_MARKERS.has(name)) return;

      const spec = MODULES[name];
      if (!spec) return;
      const raised = !!spec.raises && onDance;
      const baseY = raised ? FLOOR_HEIGHT : 0;
      // A pillar that starts on the dance floor must stop at the same roof. Capitals in architecture.ts still meet it.
      const drawH = name === 'hall_pillar' && raised ? CEILING - FLOOR_HEIGHT : spec.size.y;
      const mat =
        name === 'hall_wall' ? wallConcreteMat : name === 'hall_pillar' ? pillarConcreteMat : spec.material;
      const obj = placeModel(name, { x: spec.size.x, y: drawH, z: spec.size.z }, mat);
      const ox = spec.offset?.x ?? 0;
      const oz = spec.offset?.z ?? 0;

      // Replace plain fallback boxes for doors, counters, speakers, booths, cubicles, and shutters with familiar shapes.
      const familiar = buildFamiliarModule(name);
      if (familiar) {
        obj.clear();
        obj.add(familiar);
      } else if (name === 'hall_wall' || name === 'hall_pillar') {
        applyWorldUVsToPlaceholder(obj, CONCRETE_TILE_SIZE, c.x + ox, baseY + drawH / 2, c.z + oz);
      }

      // Monumental dark concrete plinth base collar anchoring every 19 m column (non-blocking visual flange).
      if (name === 'hall_pillar') {
        const plinthH = 0.85;
        const plinthGeo = new THREE.BoxGeometry(2.55, plinthH, 2.55);
        applyWorldUVs(plinthGeo, CONCRETE_TILE_SIZE, c.x + ox, baseY + plinthH / 2, c.z + oz);
        const plinth = new THREE.Mesh(plinthGeo, plinthConcreteMat);
        plinth.name = 'hall_pillar_plinth';
        plinth.position.y = plinthH / 2;
        obj.add(plinth);
      }

      obj.position.set(c.x + ox, baseY, c.z + oz);
      root.add(obj);
      if (spec.tall) tall.push(obj);

      if (spec.solid) {
        const top = spec.maxY ?? baseY + drawH;
        const col: Collider = {
          minX: c.x + ox - spec.solid.x / 2,
          maxX: c.x + ox + spec.solid.x / 2,
          minZ: c.z + oz - spec.solid.z / 2,
          maxZ: c.z + oz + spec.solid.z / 2,
          height: top,
          minY: raised ? FLOOR_HEIGHT - 1 : undefined,
          maxY: spec.maxY,
          enabled: true,
        };
        colliders.push(col);
        if (name.startsWith('gate_')) gates.set(name, { collider: col, object: obj });
      }
    });
  });

  addDanceFloorShell(data, root, colliders, wallConcreteMat);
  addPhaseB(data, root, colliders, tall);

  // Monumental Berghain hall architecture: flared pillar capitals, hanging coal hoppers, beams, 19 m ceiling, tall tiled windows.
  root.add(buildArchitecture(data));
  // Backlit club wayfinding & zone signs (EXIT, BAR, COAT CHECK, WC, PANORAMA BAR, DARKROOM).
  root.add(buildClubSignage());

  // The floor under the walls, so the fog has something to sit on at the edges.
  const rows = data.grid.length;
  const cols = Math.max(...data.grid.map((l) => l.length));
  const baseW = cols * CELL + 40;
  const baseD = rows * CELL + 40;
  const baseGeo = new THREE.PlaneGeometry(baseW, baseD);
  const baseUv = baseGeo.getAttribute('uv');
  if (baseUv) {
    for (let i = 0; i < baseUv.count; i++) {
      baseUv.setXY(i, baseUv.getX(i) * (baseW / FLOOR_TILE_SIZE), baseUv.getY(i) * (baseD / FLOOR_TILE_SIZE));
    }
    baseUv.needsUpdate = true;
  }
  const base = new THREE.Mesh(baseGeo, baseFloorMat);
  base.rotation.x = -Math.PI / 2;
  base.position.set((cols * CELL) / 2, -0.06, (rows * CELL) / 2);
  root.add(base);

  function zoneAt(x: number, z: number): ZoneId | null {
    const col = Math.floor(x / CELL);
    const row = Math.floor(z / CELL);
    for (const [zone, [[c0, r0], [c1, r1]]] of Object.entries(data.zones) as [ZoneId, [[number, number], [number, number]]][]) {
      if (col >= c0 && col <= c1 && row >= r0 && row <= r1) return zone;
    }
    return null;
  }

  function spawn(zone: ZoneId): { x: number; z: number } {
    const cell = data.spawns[zone];
    return cell ? cellCenter(cell[0], cell[1]) : start;
  }

  return { root, colliders, tall, cells, gates, start, zoneAt, spawn, data };
}

/**
 * The vertical face of the raised dance floor, plus the low Kassa ceiling.
 * Mesh and collider come from the same box. No collider on the ceiling: it is only there so the
 * search room reads as a low booth under the mezzanine.
 */
function addDanceFloorShell(
  data: LevelData,
  root: THREE.Group,
  colliders: Collider[],
  material: THREE.Material,
): void {
  const d = (data as { danceFloor?: [Corner, Corner] }).danceFloor;
  if (!d) return;
  const x0 = d[0][0] * CELL;
  const x1 = (d[1][0] + 1) * CELL;
  const z0 = d[0][1] * CELL;
  const z1 = (d[1][1] + 1) * CELL;
  const cliffH = 8.2;

  const addCliff = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    if (maxX - minX < 0.05 || maxZ - minZ < 0.05) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, cliffH, maxZ - minZ), material);
    mesh.name = 'dance_cliff';
    mesh.position.set((minX + maxX) / 2, cliffH / 2, (minZ + maxZ) / 2);
    root.add(mesh);
    colliders.push({
      minX,
      maxX,
      minZ,
      maxZ,
      height: cliffH,
      maxY: cliffH,
      enabled: true,
    });
  };

  // Every west-edge `<` is a hole. The cliff sits 2 cm inside the maze wall so it shows
  // above the 4 m maze walls and does not pinch the Garderobe or the speaker door.
  const maze = darkroomJson as { originX: number; originZ: number; tile: number; grid: string[] };
  const holes = maze.grid.map((line, row) => (line[0] === '<' ? row : -1)).filter((row) => row >= 0);
  const edge = maze.originX;
  let zCursor = z0;
  for (const row of holes) {
    const hz0 = maze.originZ + row * maze.tile - 0.3;
    const hz1 = maze.originZ + (row + 1) * maze.tile + 0.3;
    addCliff(edge + 0.02, edge + 0.42, zCursor, Math.min(hz0, z1));
    zCursor = Math.max(hz1, zCursor);
  }
  addCliff(edge + 0.02, edge + 0.42, Math.max(zCursor, z0), z1);

  // Second door: a white stack 1.35 m west of the maze face and 1.4 m south of that tile's centre.
  // The north side of the 3 m tile stays open. Cones face west (local +z → world −x).
  const sideRow = holes[1];
  if (sideRow !== undefined) {
    const zc = maze.originZ + (sideRow + 0.5) * maze.tile;
    const x = maze.originX - 1.35;
    const z = zc + 1.4;
    const speaker = buildSpeakerStack();
    speaker.name = 'darkroom_speaker_door';
    speaker.position.set(x, 0, z);
    speaker.rotation.y = -Math.PI / 2;
    root.add(speaker);
    const half = 1.2;
    colliders.push({
      minX: x - half,
      maxX: x + half,
      minZ: z - half,
      maxZ: z + half,
      height: 6.5,
      maxY: 6.5,
      enabled: true,
    });
  }
  // North face, just inside the maze, so the row-1 corridor to the bar stays open.
  addCliff(x0, x1, z0 + 0.02, z0 + 0.42);

  // Kassa dropped ceiling over the search-room cells [1, 3] and [2, 3]. Visual only.
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(CELL * 2, 0.18, CELL), material);
  ceil.name = 'kassa_ceiling';
  ceil.position.set(CELL * 2, 3.35, CELL * 3 + CELL / 2);
  root.add(ceil);
}

interface LayoutB {
  toilet?: ToiletLayout;
  bar?: { minX: number; maxX: number; minZ: number; maxZ: number };
  iceCream?: { x: number; z: number };
}

function layoutOf(data: LevelData): LayoutB | null {
  return (data as { layoutB?: LayoutB }).layoutB ?? null;
}

/** Mezzanine ice cream counter, metres. Null when layoutB has no counter. */
export function iceCreamSpot(data: LevelData): { x: number; z: number } | null {
  const ice = layoutOf(data)?.iceCream;
  if (!ice || !Number.isFinite(ice.x) || !Number.isFinite(ice.z)) return null;
  return { x: ice.x, z: ice.z };
}

interface BenchPlacement {
  x: number;
  z: number;
  w: number;
  d: number;
  rotY: number;
  style: ClubBenchStyle;
}

const GALLERY_BENCHES: BenchPlacement[] = [
  // Raised turbine-hall dance floor north railing (west & east of the long white bar).
  { x: 27.0, z: 12.85, w: 2.8, d: 0.85, rotY: 0, style: 'wood' },
  { x: 55.0, z: 12.85, w: 2.6, d: 0.85, rotY: 0, style: 'upholstered' },
  // Perimeter east deck wall edges (clear of [10,4] bear_glasses & [10,3]..[10,7] patrols).
  { x: 64.95, z: 21.0, w: 2.8, d: 0.85, rotY: Math.PI / 2, style: 'brutalist' },
  { x: 64.95, z: 51.0, w: 2.8, d: 0.85, rotY: Math.PI / 2, style: 'wood' },
  // Perimeter west deck & mezzanine railing (clear of Garderobe stair, catwalk, and iceCream).
  { x: 7.05, z: 18.0, w: 2.8, d: 0.85, rotY: Math.PI / 2, style: 'upholstered' },
  { x: 15.2, z: 12.85, w: 2.8, d: 0.85, rotY: 0, style: 'brutalist' },
];

/** Place Panorama-style benches along open floor-1 edges with solid floor-1 colliders. */
function addGalleryBenches(root: THREE.Group, colliders: Collider[]): void {
  for (const b of GALLERY_BENCHES) {
    const bench = buildClubBench(b.w, b.d, b.style);
    bench.position.set(b.x, FLOOR_HEIGHT, b.z);
    bench.rotation.y = b.rotY;
    root.add(bench);
    const rotated = Math.abs(Math.sin(b.rotY)) > 0.7;
    const halfX = (rotated ? b.d : b.w) / 2;
    const halfZ = (rotated ? b.w : b.d) / 2;
    colliders.push({
      minX: b.x - halfX,
      maxX: b.x + halfX,
      minZ: b.z - halfZ,
      maxZ: b.z + halfZ,
      height: FLOOR_HEIGHT + 0.52,
      minY: FLOOR_HEIGHT - 0.2,
      maxY: FLOOR_HEIGHT + 0.52,
      enabled: true,
    });
  }
}

/** Phase B rooms that are not grid glyphs: the washroom, the long bar, the mezzanine counter, and east-wing bathhouse. */
function addPhaseB(data: LevelData, root: THREE.Group, colliders: Collider[], tall: THREE.Object3D[]): void {
  const eastWing = buildEastWing();
  root.add(eastWing.group);
  for (const box of eastWing.boxes) colliders.push({ ...box, maxY: box.height, enabled: true });
  tall.push(...eastWing.tall);

  const groundFloor = buildGroundFloor();
  root.add(groundFloor.group);
  for (const box of groundFloor.boxes) colliders.push({ ...box, maxY: box.height, enabled: true });
  tall.push(...groundFloor.tall);

  const layout = layoutOf(data);
  if (!layout) return;
  addGalleryBenches(root, colliders);
  if (layout.toilet) {
    const built = buildToiletWashroom(layout.toilet);
    root.add(built.group);
    for (const box of built.boxes) colliders.push({ ...box, maxY: box.height, enabled: true });
  }
  if (layout.bar) {
    const b = layout.bar;
    const bar = buildLongWhiteBar(b.maxX - b.minX, b.maxZ - b.minZ);
    bar.position.set((b.minX + b.maxX) / 2, FLOOR_HEIGHT, (b.minZ + b.maxZ) / 2);
    root.add(bar);
    colliders.push({
      minX: b.minX,
      maxX: b.maxX,
      minZ: b.minZ,
      maxZ: b.maxZ,
      height: FLOOR_HEIGHT + 1.08,
      minY: FLOOR_HEIGHT - 0.2,
      maxY: FLOOR_HEIGHT + 1.08,
      enabled: true,
    });
  }
  const ice = iceCreamSpot(data);
  if (!ice) return;
  const counter = buildIceCreamCounter();
  counter.name = 'ice_cream_mezz';
  counter.position.set(ice.x, FLOOR_HEIGHT, ice.z);
  // Glass sits on local +z. PI turns that face toward world −z, the catwalk.
  counter.rotation.y = Math.PI;
  root.add(counter);
  colliders.push({
    minX: ice.x - 1.5,
    maxX: ice.x + 1.5,
    minZ: ice.z - 0.6,
    maxZ: ice.z + 0.6,
    height: FLOOR_HEIGHT + 1.15,
    minY: FLOOR_HEIGHT - 0.2,
    maxY: FLOOR_HEIGHT + 1.15,
    enabled: true,
  });
}

/** Push a circle of `radius` at `pos` out of every enabled collider. Mutates pos. */
export function resolveCircle(colliders: Collider[], pos: THREE.Vector3, radius: number, feetY?: number): void {
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (!c.enabled) continue;
      if (feetY !== undefined && !colliderBlocksBody(c, feetY)) continue;
      const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - nx;
      const dz = pos.z - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        pos.x = nx + (dx / d) * radius;
        pos.z = nz + (dz / d) * radius;
      } else {
        // Centre is inside the box: push out along the shortest axis.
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
  }
}
