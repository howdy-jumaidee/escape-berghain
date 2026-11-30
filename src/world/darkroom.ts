// World: the darkroom maze behind the toilets. ROADMAP "Labyrinth mystery".
// Grid in levels/darkroom.json (3 m tiles, half a CELL). Garderobe door on row 7, speaker-stack door on row 11.
// No lights in here: every surface glows faintly, and the glow follows state.trip (higher = you see more).
// Shifter walls swap every 4 beats. Clues are flyers and stamps you read with Space. The far door is a
// secret way out to the back exit for horses carrying at least three memories.
// Talks to other systems only through the World class and the bus.
import * as THREE from 'three';
import { bus, state, TRIP_MAX, type TextKey } from '../contracts';
import { resolveCircle, type Collider } from './level';
import { makeClubSign } from './props';
import darkroomJson from '../../levels/darkroom.json';

export interface DarkroomData {
  originX: number;
  originZ: number;
  tile: number;
  wallHeight: number;
  /** Where the staff door lets you out, metres [x, z]. */
  exitTo: [number, number];
  legend: Record<string, string>;
  clues: Record<string, { kind: 'flyer' | 'stamp'; key: TextKey }>;
  grid: string[];
}

export const darkroomData = darkroomJson as unknown as DarkroomData;

/** Beats between wall swaps. */
const SWAP_EVERY = 4;
/** Beats between darkroom strobe flashes (16 bars = 64 beats). */
const FLASH_EVERY = 64;
const FLASH_SECONDS = 0.35;
/** How long a shifter takes to slide up or down, seconds. */
const SLIDE_SECONDS = 0.3;
/** A wall never rises within this many metres of the horse's centre (the horse is long). */
const CRUSH_MARGIN = 1.1;
/** Sober is dark but never black: the glow never drops below this share of full. */
const GLOW_FLOOR = 0.2;
/** Trip at which the maze is fully lit. */
const GLOW_FULL_TRIP = 75;
const CLUE_RANGE = 2.2;
const SLEEPER_RANGE = 2.4;
const EXIT_RANGE = 2.4;
/** Shadow dancer roam speed, brush radius and cooldown (issue #228). */
const SHADOW_SPEED = 3.2;
const SHADOW_BRUSH_RANGE = 1.5;
const SHADOW_COOLDOWN_S = 20;
const SHADOW_TRIP = 5;
/** Whisper triggers after standing still this many seconds inside the maze. */
const WHISPER_STILL_S = 6;
const WHISPER_COOLDOWN_S = 30;
/** Verified dead-end tiles in levels/darkroom.json for stash + sleeper. */
const STASH_MATE_TILE: [number, number] = [1, 5];
const STASH_BAG_TILE: [number, number] = [9, 9];
const SLEEPER_TILE: [number, number] = [5, 5];
/** Static-wall-free patrol loop sweeping the central darkroom corridors. */
const SHADOW_LOOP: [number, number][] = [
  [3, 7], [3, 3], [7, 3], [7, 11], [15, 11], [15, 5], [13, 5], [13, 7],
  [15, 7], [15, 11], [7, 11], [7, 3], [3, 3], [3, 11], [5, 11], [3, 11],
];
/** Memories needed before the staff door opens. */
const EXIT_MEMORIES = 3;

// Deep colours only. Bloom turns bright pixels white in a dark scene.
const WALL_GLOW = 0x5a1a8c;
const SHIFT_GLOW = 0x8c1030;
const FLOOR_GLOW = 0x3a0f52;
const FLASH_WALL = new THREE.Color(0xeef2ff);
const FLASH_SHIFT = new THREE.Color(0xffccd6);
const FLASH_FLOOR = new THREE.Color(0xd8e0f0);
const CLUE_GLOW = 0x7a3ab0;
const STAMP_GLOW = 0xa0183c;
const EXIT_GLOW = 0xa01428;

/** Peak emissive intensity per material at full trip. */
const WALL_PEAK = 2.6;
const FLOOR_PEAK = 1.6;
const CLUE_PEAK = 3.2;

export type Phase = 0 | 1;

/** True if the tile blocks the horse in this phase. Pure, so it can be checked without a scene. */
export function tileSolid(data: DarkroomData, col: number, row: number, phase: Phase): boolean {
  const ch = data.grid[row]?.[col];
  if (ch === undefined) return true;
  const name = data.legend[ch];
  if (!name || name === 'dark_wall' || name === 'dark_exit') return true;
  if (name === 'shift_a') return phase === 0;
  if (name === 'shift_b') return phase === 1;
  return false;
}

const WALKABLE_TILES = new Set([
  'dark_floor',
  'dark_entrance',
  'dark_exit',
  'clue_1',
  'clue_2',
  'clue_3',
  'clue_4',
  'shift_a',
  'shift_b',
]);

/** A maze tile you can stand on, including a shifter. Walls and the void are false. */
export function darkroomWalkable(x: number, z: number): boolean {
  const d = darkroomData;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const col = Math.floor((x - d.originX) / d.tile);
  const row = Math.floor((z - d.originZ) / d.tile);
  const ch = d.grid[row]?.[col];
  if (!ch) return false;
  const name = d.legend[ch];
  return !!name && WALKABLE_TILES.has(name);
}

/** Tiles with this legend name. */
export function tilesOf(data: DarkroomData, name: string): [number, number][] {
  const out: [number, number][] = [];
  data.grid.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (data.legend[ch] === name) out.push([col, row]);
    });
  });
  return out;
}

/** Breadth-first walk from every entrance to the tile in front of the exit door. Pure. */
export function pathExists(data: DarkroomData, phase: Phase): boolean {
  const starts = tilesOf(data, 'dark_entrance');
  const exit = tilesOf(data, 'dark_exit')[0];
  if (!starts.length || !exit) return false;
  return starts.every((start) => entranceReaches(data, phase, start, exit));
}

function entranceReaches(data: DarkroomData, phase: Phase, start: [number, number], exit: [number, number]): boolean {
  const rows = data.grid.length;
  const cols = data.grid[0].length;
  const seen = new Uint8Array(rows * cols);
  const queue: number[] = [start[1] * cols + start[0]];
  seen[queue[0]] = 1;
  for (let i = 0; i < queue.length; i++) {
    const col = queue[i] % cols;
    const row = Math.floor(queue[i] / cols);
    if (Math.abs(col - exit[0]) + Math.abs(row - exit[1]) === 1) return true;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dc;
      const r = row + dr;
      if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
      const k = r * cols + c;
      if (seen[k] || tileSolid(data, c, r, phase)) continue;
      seen[k] = 1;
      queue.push(k);
    }
  }
  return false;
}

interface Shifter {
  set: Phase;
  collider: Collider;
  index: number;
  x: number;
  z: number;
  up: boolean;
  /** Current slide offset, 0 = standing, -depth = sunk into the floor. */
  y: number;
}

interface Clue {
  key: TextKey;
  x: number;
  z: number;
}

const dummy = new THREE.Object3D();

/** A tile-sized edge texture: bright border, dim middle. The glow reads as outlines in the dark. */
function edgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1c1c1c';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 8;
  g.strokeRect(4, 4, 120, 120);
  g.strokeStyle = '#5a5a5a';
  g.lineWidth = 3;
  g.strokeRect(16, 16, 96, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A flyer: a pale sheet with blocky "type" bars. No words: the words live in content/story.json. */
function flyerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9a9a9a';
  g.fillRect(0, 0, 64, 96);
  g.fillStyle = '#ffffff';
  g.fillRect(6, 8, 52, 14);
  g.fillStyle = '#202020';
  for (let i = 0; i < 6; i++) g.fillRect(8, 32 + i * 9, 20 + ((i * 17) % 28), 4);
  g.fillRect(8, 84, 48, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A club stamp: a ring with a bar through it. */
function stampTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.fillRect(14, 29, 36, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowMaterial(glow: number, map: THREE.Texture, base = 0x060509): THREE.MeshStandardMaterial {
  // Near-black diffuse, so the hall's lights barely touch it. All you see is the emissive glow.
  return new THREE.MeshStandardMaterial({ color: base, roughness: 1, metalness: 0, emissive: glow, emissiveMap: map, emissiveIntensity: 1 });
}

export class Darkroom {
  readonly root = new THREE.Group();
  /** Static walls plus shifters. Shifters toggle `enabled` when they swap. */
  readonly colliders: Collider[] = [];
  /** Maze walls and ceiling height, metres. */
  readonly wallHeight = darkroomData.wallHeight;
  private readonly data = darkroomData;
  private readonly minX: number;
  private readonly maxX: number;
  private readonly minZ: number;
  private readonly maxZ: number;
  private readonly depth: number;
  private shifters: Shifter[] = [];
  private shiftMesh: THREE.InstancedMesh | null = null;
  private sliding = false;
  private clues: Clue[] = [];
  private exit: { x: number; z: number } | null = null;
  private phase: Phase = 0;
  private player = new THREE.Vector3(-999, 0, -999);
  private pulse = 0;
  private entered = false;
  private shiftSeen = false;
  private shutCount = 0;
  private sayAt = -99;
  private t = 0;
  private wallMat: THREE.MeshStandardMaterial;
  private shiftMat: THREE.MeshStandardMaterial;
  private floorMat: THREE.MeshStandardMaterial;
  private clueMat: THREE.MeshStandardMaterial;
  private stampMat: THREE.MeshStandardMaterial;
  private exitMat: THREE.MeshStandardMaterial;
  // Issue #228 events: 16-bar strobe flash, shadow dancer, stand-still whisper, dead-end stash & sleeper.
  private flashLeft = 0;
  private flashSeen = false;
  private flashLight: THREE.PointLight;
  private shadowGroup: THREE.Group;
  private shadowWaypoints: { x: number; z: number }[] = [];
  private shadowLeg = 0;
  private shadowAt = -999;
  private shove = new THREE.Vector2();
  private shoveLeft = 0;
  private lastStillPos = new THREE.Vector2(-999, -999);
  private stillSeconds = 0;
  private whisperAt = -999;
  private sleeper: { x: number; z: number; chest: THREE.Mesh } | null = null;
  private stashSpawned = false;
  private stashPoints: { item: 'mate' | 'bag'; x: number; z: number }[] = [];

  constructor() {
    this.root.name = 'darkroom';
    const d = this.data;
    const T = d.tile;
    const H = d.wallHeight;
    const rows = d.grid.length;
    const cols = Math.max(...d.grid.map((l) => l.length));
    this.minX = d.originX;
    this.maxX = d.originX + cols * T;
    this.minZ = d.originZ;
    this.maxZ = d.originZ + rows * T;
    this.depth = H + 0.15;

    const edge = edgeTexture();
    this.wallMat = glowMaterial(WALL_GLOW, edge);
    this.shiftMat = glowMaterial(SHIFT_GLOW, edge);
    const floorEdge = edge.clone();
    floorEdge.wrapS = floorEdge.wrapT = THREE.RepeatWrapping;
    floorEdge.repeat.set(cols, rows);
    floorEdge.needsUpdate = true;
    this.floorMat = glowMaterial(FLOOR_GLOW, floorEdge, 0x040306);
    this.clueMat = glowMaterial(CLUE_GLOW, flyerTexture());
    this.stampMat = glowMaterial(STAMP_GLOW, stampTexture());
    this.stampMat.transparent = true;
    this.stampMat.alphaMap = this.stampMat.emissiveMap;
    this.stampMat.depthWrite = false;
    this.exitMat = glowMaterial(EXIT_GLOW, edge);

    const center = (col: number, row: number) => ({ x: d.originX + (col + 0.5) * T, z: d.originZ + (row + 0.5) * T });
    const box = (col: number, row: number): Collider => ({
      minX: d.originX + col * T,
      maxX: d.originX + (col + 1) * T,
      minZ: d.originZ + row * T,
      maxZ: d.originZ + (row + 1) * T,
      height: H,
      enabled: true,
    });

    // Walls: one instanced mesh for all static tiles, one for the shifters.
    const statics: { x: number; z: number }[] = [];
    const shifts: { x: number; z: number; set: Phase; col: number; row: number }[] = [];
    d.grid.forEach((line, row) => {
      [...line].forEach((ch, col) => {
        const name = d.legend[ch];
        const c = center(col, row);
        if (name === 'dark_wall' || name === 'dark_exit') {
          statics.push(c);
          this.colliders.push(box(col, row));
        } else if (name === 'shift_a' || name === 'shift_b') {
          shifts.push({ ...c, set: name === 'shift_a' ? 0 : 1, col, row });
        } else if (name?.startsWith('clue_')) {
          this.addClue(name, col, row, center);
        }
        if (name === 'dark_exit') this.addExit(col, row, center);
      });
    });

    const wallGeo = new THREE.BoxGeometry(T, H, T);
    wallGeo.translate(0, H / 2, 0);
    const walls = new THREE.InstancedMesh(wallGeo, this.wallMat, statics.length);
    statics.forEach((c, i) => {
      dummy.position.set(c.x, 0, c.z);
      dummy.updateMatrix();
      walls.setMatrixAt(i, dummy.matrix);
    });
    walls.computeBoundingSphere();
    this.root.add(walls);

    if (shifts.length) {
      // Slightly thinner than a tile so a rising wall never z-fights its neighbours.
      const shiftGeo = new THREE.BoxGeometry(T - 0.06, H, T - 0.06);
      shiftGeo.translate(0, H / 2, 0);
      this.shiftMesh = new THREE.InstancedMesh(shiftGeo, this.shiftMat, shifts.length);
      this.shiftMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.shiftMesh.frustumCulled = false;
      shifts.forEach((s, index) => {
        const up = s.set === this.phase;
        const collider = box(s.col, s.row);
        collider.enabled = up;
        this.colliders.push(collider);
        this.shifters.push({ set: s.set, collider, index, x: s.x, z: s.z, up, y: up ? 0 : -this.depth });
      });
      this.writeShifters();
      this.root.add(this.shiftMesh);
    }

    // Floor and a low black ceiling. The ceiling keeps the hall's glow out.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(this.maxX - this.minX, this.maxZ - this.minZ), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((this.minX + this.maxX) / 2, -0.02, (this.minZ + this.maxZ) / 2);
    this.root.add(floor);
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(this.maxX - this.minX, this.maxZ - this.minZ),
      new THREE.MeshBasicMaterial({ color: 0x020203 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set((this.minX + this.maxX) / 2, H, (this.minZ + this.maxZ) / 2);
    this.root.add(ceiling);

    this.addDoorways();

    // Flash strobe light (normally off; fires 0.35 s every 64 beats while inside).
    this.flashLight = new THREE.PointLight(0xeef4ff, 0, 28, 1.4);
    this.flashLight.position.set((this.minX + this.maxX) / 2, H - 0.5, (this.minZ + this.maxZ) / 2);
    this.root.add(this.flashLight);

    // Shadow dancer roaming the corridors on a continuous loop.
    this.shadowWaypoints = SHADOW_LOOP.map(([c, r]) => center(c, r));
    this.shadowGroup = this.buildShadowDancer();
    if (this.shadowWaypoints.length) {
      this.shadowGroup.position.set(this.shadowWaypoints[0].x, 0, this.shadowWaypoints[0].z);
    }
    this.root.add(this.shadowGroup);

    // Dead-end stash coordinates (spawned via item:spawn once gameplay starts so World is listening).
    const matePt = center(STASH_MATE_TILE[0], STASH_MATE_TILE[1]);
    const bagPt = center(STASH_BAG_TILE[0], STASH_BAG_TILE[1]);
    this.stashPoints = [
      { item: 'mate', x: matePt.x, z: matePt.z },
      { item: 'bag', x: bagPt.x, z: bagPt.z },
    ];

    // Sleeping raver slumped in a dead end; Space gives a snoring exit hint.
    this.addSleeper(SLEEPER_TILE[0], SLEEPER_TILE[1], center);

    bus.on('player:moved', ({ x, z }) => this.player.set(x, 0, z));
    bus.on('beat', ({ n }) => {
      this.pulse = 1;
      if (n % SWAP_EVERY === 0) this.swap();
      if (n > 0 && n % FLASH_EVERY === 0) this.triggerFlash();
    });
    this.applyGlow();
  }

  /** True inside the maze footprint. */
  contains(x: number, z: number, margin = 0): boolean {
    return x >= this.minX - margin && x <= this.maxX + margin && z >= this.minZ - margin && z <= this.maxZ + margin;
  }

  /** Collision for the horse. Cheap when the horse is nowhere near. Mutates pos. */
  resolve(pos: THREE.Vector3, radius: number): void {
    if (!this.contains(pos.x, pos.z, radius + 1)) return;
    if (this.shoveLeft > 0) {
      pos.x += this.shove.x * 0.045;
      pos.z += this.shove.y * 0.045;
    }
    resolveCircle(this.colliders, pos, radius);
  }

  /** Something here answers Space: a clue, the sleeper, or the exit door. */
  near(x: number, z: number): boolean {
    if (!this.contains(x, z, 1)) return false;
    for (const c of this.clues) if (Math.hypot(c.x - x, c.z - z) < CLUE_RANGE) return true;
    if (this.sleeper && Math.hypot(this.sleeper.x - x, this.sleeper.z - z) < SLEEPER_RANGE) return true;
    return !!this.exit && Math.hypot(this.exit.x - x, this.exit.z - z) < EXIT_RANGE;
  }

  /** Space in the maze. Returns true if something here took it. */
  grab(x: number, z: number): boolean {
    if (!this.contains(x, z, 1)) return false;
    if (this.exit && Math.hypot(this.exit.x - x, this.exit.z - z) < EXIT_RANGE) {
      this.tryExit();
      return true;
    }
    if (this.sleeper && Math.hypot(this.sleeper.x - x, this.sleeper.z - z) < SLEEPER_RANGE) {
      bus.emit('ui:say', { key: 'story:darkroom.events.sleeper', seconds: 6 });
      return true;
    }
    let best: Clue | null = null;
    let bestD = CLUE_RANGE;
    for (const c of this.clues) {
      const dd = Math.hypot(c.x - x, c.z - z);
      if (dd < bestD) {
        best = c;
        bestD = dd;
      }
    }
    if (!best) return false;
    bus.emit('ui:say', { key: best.key, seconds: 6 });
    return true;
  }

  update(dt: number): void {
    this.t += dt;
    if (!this.stashSpawned && state.started) {
      this.stashSpawned = true;
      for (const s of this.stashPoints) bus.emit('item:spawn', { item: s.item, x: s.x, z: s.z });
    }
    const p = this.player;
    const inside = state.floor === 0 && this.contains(p.x, p.z);
    if (inside && !this.entered && state.started && !state.ending) {
      this.entered = true;
      this.say('story:darkroom.enter', 5);
    }

    if (this.flashLeft > 0) {
      this.flashLeft = Math.max(0, this.flashLeft - dt);
      this.flashLight.position.set(p.x, this.wallHeight - 0.5, p.z);
    }
    if (this.shoveLeft > 0) this.shoveLeft = Math.max(0, this.shoveLeft - dt);

    this.updateShadowDancer(dt, inside);
    this.updateWhisper(dt, inside);
    if (this.sleeper) {
      // Gentle snoring chest rise on the beat.
      this.sleeper.chest.scale.y = 1 + Math.sin(this.t * 2.2) * 0.08 + this.pulse * 0.06;
    }

    this.pulse = Math.max(0, this.pulse - dt * 4);
    this.applyGlow();

    if (this.sliding && this.shiftMesh) {
      const step = (this.depth / SLIDE_SECONDS) * dt;
      let moving = false;
      for (const s of this.shifters) {
        const target = s.up ? 0 : -this.depth;
        if (s.y === target) continue;
        s.y = s.y < target ? Math.min(target, s.y + step) : Math.max(target, s.y - step);
        if (s.y !== target) moving = true;
      }
      this.writeShifters();
      this.sliding = moving;
    }
  }

  /** Flip the shifter phase. A wall that would rise on the horse stays down this time. */
  private swap(): void {
    if (!this.shifters.length) return;
    this.phase = this.phase === 0 ? 1 : 0;
    const p = this.player;
    const half = this.data.tile / 2 + CRUSH_MARGIN;
    let changed = false;
    for (const s of this.shifters) {
      const want = s.set === this.phase;
      if (want === s.up) continue;
      if (want && state.floor === 0 && Math.abs(p.x - s.x) < half && Math.abs(p.z - s.z) < half) continue;
      s.up = want;
      s.collider.enabled = want;
      changed = true;
    }
    if (!changed) return;
    this.sliding = true;
    if (!this.shiftSeen && state.floor === 0 && this.contains(p.x, p.z) && state.started && !state.ending) {
      this.shiftSeen = true;
      this.say('story:darkroom.walls_moved', 4);
    }
  }

  private writeShifters(): void {
    const mesh = this.shiftMesh;
    if (!mesh) return;
    for (const s of this.shifters) {
      dummy.position.set(s.x, s.y, s.z);
      // Fully sunk walls shrink to nothing so they never peek through the floor.
      dummy.scale.setScalar(s.y <= -this.depth ? 0 : 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(s.index, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Glow follows the trip, with a small kick on every beat and a white strobe on 16-bar flashes. */
  private applyGlow(): void {
    const trip = Math.min(1, Math.max(0, state.trip / Math.min(TRIP_MAX, GLOW_FULL_TRIP)));
    const lit = GLOW_FLOOR + (1 - GLOW_FLOOR) * trip;
    const kick = 1 + this.pulse * 0.18;
    const flash = this.flashLeft > 0 ? Math.min(1, this.flashLeft / FLASH_SECONDS) : 0;

    if (flash > 0) {
      this.wallMat.emissive.setHex(WALL_GLOW).lerp(FLASH_WALL, flash * 0.85);
      this.shiftMat.emissive.setHex(SHIFT_GLOW).lerp(FLASH_SHIFT, flash * 0.85);
      this.floorMat.emissive.setHex(FLOOR_GLOW).lerp(FLASH_FLOOR, flash * 0.8);
      this.wallMat.emissiveIntensity = Math.max(lit * WALL_PEAK * kick, 1.55 * flash);
      this.shiftMat.emissiveIntensity = Math.max(lit * WALL_PEAK, 1.85 * flash);
      this.floorMat.emissiveIntensity = Math.max(lit * FLOOR_PEAK * kick, 1.15 * flash);
      this.flashLight.intensity = 18 * flash;
    } else {
      this.wallMat.emissive.setHex(WALL_GLOW);
      this.shiftMat.emissive.setHex(SHIFT_GLOW);
      this.floorMat.emissive.setHex(FLOOR_GLOW);
      this.wallMat.emissiveIntensity = lit * WALL_PEAK * kick;
      this.shiftMat.emissiveIntensity = lit * WALL_PEAK * (1 + this.pulse * 0.35);
      this.floorMat.emissiveIntensity = lit * FLOOR_PEAK * kick;
      this.flashLight.intensity = 0;
    }

    // Clues and the exit stay a bit easier to spot than the walls, even sober.
    const clueLit = 0.4 + 0.6 * lit;
    this.clueMat.emissiveIntensity = clueLit * CLUE_PEAK;
    this.stampMat.emissiveIntensity = clueLit * CLUE_PEAK;
    this.exitMat.emissiveIntensity = clueLit * WALL_PEAK * (1 + this.pulse * 0.25);
  }

  private triggerFlash(): void {
    if (!state.started || state.ending || state.floor !== 0 || !this.contains(this.player.x, this.player.z)) return;
    this.flashLeft = FLASH_SECONDS;
    if (!this.flashSeen) {
      this.flashSeen = true;
      bus.emit('ui:say', { key: 'story:darkroom.events.flash', seconds: 5 });
    }
  }

  private updateShadowDancer(dt: number, inside: boolean): void {
    if (this.shadowWaypoints.length < 2) return;
    const target = this.shadowWaypoints[this.shadowLeg];
    const pos = this.shadowGroup.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.2) {
      this.shadowLeg = (this.shadowLeg + 1) % this.shadowWaypoints.length;
    } else {
      const step = Math.min(d, SHADOW_SPEED * dt);
      pos.x += (dx / d) * step;
      pos.z += (dz / d) * step;
      this.shadowGroup.rotation.y = Math.atan2(dx, dz);
    }
    // Sway subtly on the beat so it reads as a shadowy dancer even in near-black.
    pos.y = Math.abs(Math.sin(this.t * 4.4)) * 0.09 + this.pulse * 0.05;

    if (!inside || !state.started || state.ending || state.inputLocked) return;
    const pdx = this.player.x - pos.x;
    const pdz = this.player.z - pos.z;
    const pd = Math.hypot(pdx, pdz);
    if (pd < SHADOW_BRUSH_RANGE && this.t - this.shadowAt >= SHADOW_COOLDOWN_S) {
      this.shadowAt = this.t;
      const nx = pd > 1e-4 ? pdx / pd : 1;
      const nz = pd > 1e-4 ? pdz / pd : 0;
      this.shove.set(nx * 2.4, nz * 2.4);
      this.shoveLeft = 0.25;
      const prev = state.trip;
      state.trip = Math.min(TRIP_MAX, state.trip + SHADOW_TRIP);
      bus.emit('trip:changed', { trip: state.trip });
      if (state.trip >= TRIP_MAX && prev < TRIP_MAX) bus.emit('trip:max', {});
      this.say('story:darkroom.events.shadow', 5);
    }
  }

  private updateWhisper(dt: number, inside: boolean): void {
    if (!inside || !state.started || state.ending || state.inputLocked) {
      this.stillSeconds = 0;
      return;
    }
    const moved = Math.hypot(this.player.x - this.lastStillPos.x, this.player.z - this.lastStillPos.y);
    if (moved > 0.25) {
      this.lastStillPos.set(this.player.x, this.player.z);
      this.stillSeconds = 0;
      return;
    }
    this.stillSeconds += dt;
    if (this.stillSeconds >= WHISPER_STILL_S && this.t - this.whisperAt >= WHISPER_COOLDOWN_S) {
      this.whisperAt = this.t;
      this.stillSeconds = 0;
      bus.emit('ui:say', { key: 'story:darkroom.events.whisper', seconds: 5.5 });
    }
  }

  private buildShadowDancer(): THREE.Group {
    const g = new THREE.Group();
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x050408,
      roughness: 0.9,
      emissive: 0x2a0f44,
      emissiveIntensity: 0.55,
    });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.95, 7), darkMat);
    torso.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 6), darkMat);
    head.position.y = 1.78;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xb878ff });
    for (const sx of [-0.055, 0.055]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 5, 5), eyeMat);
      eye.position.set(sx, 1.81, 0.14);
      g.add(eye);
    }
    const legGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.72, 6);
    for (const sx of [-0.1, 0.1]) {
      const leg = new THREE.Mesh(legGeo, darkMat);
      leg.position.set(sx, 0.36, 0);
      g.add(leg);
    }
    g.add(torso, head);
    return g;
  }

  private addSleeper(col: number, row: number, center: (c: number, r: number) => { x: number; z: number }): void {
    const c = center(col, row);
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x16141e,
      roughness: 0.9,
      emissive: 0x45206a,
      emissiveIntensity: 0.65,
    });
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.34), bodyMat);
    chest.position.set(0, 0.36, -0.35);
    chest.rotation.x = 0.28;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), bodyMat);
    head.position.set(0.08, 0.68, -0.28);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.72), bodyMat);
    legs.position.set(0, 0.12, 0.12);
    g.add(chest, head, legs);
    this.root.add(g);
    this.sleeper = { x: c.x, z: c.z, chest };
  }

  private tryExit(): void {
    if (state.ending) return;
    if (state.fragments.length >= EXIT_MEMORIES) {
      bus.emit('ui:say', { key: 'story:darkroom.exit_open', seconds: 5 });
      bus.emit('item:consumed', { item: 'mate' });
      // Respawn gives the back exit zone and a moment of grace from security; then step clear of the spawn's hoof bag.
      bus.emit('player:respawn', { zone: 'back_exit' });
      bus.emit('player:teleport', { x: this.data.exitTo[0], z: this.data.exitTo[1] });
      return;
    }
    const n = this.shutCount++ % 3;
    bus.emit('ui:say', { key: `story:darkroom.exit_shut_${n + 1}`, seconds: 5 });
  }

  private say(key: TextKey, seconds: number): void {
    if (this.t - this.sayAt < 2) return;
    this.sayAt = this.t;
    bus.emit('ui:say', { key, seconds });
  }

  private addClue(name: string, col: number, row: number, center: (c: number, r: number) => { x: number; z: number }): void {
    const spec = this.data.clues[name];
    if (!spec) return;
    const c = center(col, row);
    this.clues.push({ key: spec.key, x: c.x, z: c.z });
    const T = this.data.tile;
    if (spec.kind === 'stamp') {
      const stamp = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), this.stampMat);
      stamp.rotation.x = -Math.PI / 2;
      stamp.position.set(c.x, 0.01, c.z);
      this.root.add(stamp);
      return;
    }
    // Flyer: on the nearest static wall face around the tile.
    for (const [dc, dr] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      if (!tileSolid(this.data, col + dc, row + dr, 0) || !tileSolid(this.data, col + dc, row + dr, 1)) continue;
      const flyer = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.05), this.clueMat);
      flyer.position.set(c.x + dc * (T / 2 - 0.03), 1.55, c.z + dr * (T / 2 - 0.03));
      flyer.rotation.y = Math.atan2(-dc, -dr);
      flyer.rotation.z = (((col * 7 + row * 3) % 5) - 2) * 0.04;
      this.root.add(flyer);
      return;
    }
  }

  private addExit(col: number, row: number, center: (c: number, r: number) => { x: number; z: number }): void {
    const T = this.data.tile;
    const c = center(col, row);
    // The door sits on whichever face of the exit tile is open floor, with handle + STAFF EXIT sign.
    for (const [dc, dr] of [[-1, 0], [0, 1], [0, -1], [1, 0]]) {
      if (tileSolid(this.data, col + dc, row + dr, 0)) continue;
      const doorGroup = new THREE.Group();
      doorGroup.position.set(c.x + dc * (T / 2 + 0.08), 0, c.z + dr * (T / 2 + 0.08));
      doorGroup.rotation.y = Math.atan2(dc, dr);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.8, 0.16), this.exitMat);
      leaf.position.y = 1.4;
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.06, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xc8d0da, roughness: 0.25, metalness: 0.9 }),
      );
      handle.position.set(0.72, 1.15, 0.12);
      const staffSign = makeClubSign({
        text: 'STAFF EXIT',
        bg: '#083a1b',
        fg: '#4eff8a',
        border: '#35e874',
        width: 1.9,
        height: 0.44,
        icon: 'exit_right',
      });
      staffSign.position.set(0, 3.05, 0.08);
      doorGroup.add(leaf, handle, staffSign);
      this.root.add(doorGroup);
      this.exit = { x: c.x + dc * T, z: c.z + dr * T };
      return;
    }
  }

  /** Garderobe door first, then any later `<` as a frame on the maze face. */
  private addDoorways(): void {
    const entrances = tilesOf(this.data, 'dark_entrance');
    entrances.forEach((e, i) => {
      if (i === 0) this.addGarderobeFrame(e);
      else this.addSideFrame(e);
    });
  }

  /** The way in from the Garderobe. The lintel stops under the dance-floor slab (y = 9). */
  private addGarderobeFrame(e: [number, number]): void {
    const H = this.data.wallHeight;
    const x0 = this.minX - 6;
    const zc = this.data.originZ + (e[1] + 0.5) * this.data.tile;
    const soffit = 8.15;
    const lintelH = Math.max(0.2, soffit - H);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6, lintelH, 6), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 1 }));
    lintel.position.set(x0 + 3, H + lintelH / 2, zc);
    this.root.add(lintel);
    const frameGeo = new THREE.BoxGeometry(0.2, H, 0.2);
    for (const dz of [-2.9, 2.9]) {
      const post = new THREE.Mesh(frameGeo, this.wallMat);
      post.position.set(x0 + 0.1, H / 2, zc + dz);
      this.root.add(post);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 6), this.wallMat);
    top.position.set(x0 + 0.1, H - 0.1, zc);
    this.root.add(top);
  }

  /** Frame on a later west-edge entrance. The speaker stack in front of it is built with the cliff. */
  private addSideFrame(e: [number, number]): void {
    const H = this.data.wallHeight;
    const T = this.data.tile;
    const zc = this.data.originZ + (e[1] + 0.5) * T;
    const x = this.minX + 0.08;
    for (const dz of [-T / 2, T / 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, 0.16), this.wallMat);
      post.position.set(x, H / 2, zc + dz);
      this.root.add(post);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, T), this.wallMat);
    top.position.set(x, H - 0.08, zc);
    this.root.add(top);
    const sign = makeClubSign({ text: 'DARKROOM', bg: '#260612', fg: '#ff4275', border: '#cc1e4d', width: 1.8, height: 0.4 });
    sign.position.set(x - 0.02, H + 0.35, zc);
    sign.rotation.y = -Math.PI / 2;
    this.root.add(sign);
  }
}
