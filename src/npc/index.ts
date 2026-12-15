// NPCs: the crowd, the named weirdos, dialogue from content/npcs.json, the riddle horse, the herd, the spirit guide.
// Issues #14, #15, #16. Model names: npc_<id>.glb in public/models/, e.g. npc_patrick.glb. Missing models are grey boxes.
import * as THREE from 'three';
import { bus, state, cellCenter, CELL, FLOOR_HEIGHT, ROOF_FLOOR, MEMORY_ORDER, BeatCounter, lock, unlock, type FragmentId, type NpcId, type TextKey, type ZoneId } from '../contracts';
import { placeModel, loadModel } from '../look/models';
import { level, npcText, story } from '../data';
import floor2Json from '../../levels/level1_floor2.json';
import eastWingJson from '../../levels/east_wing.json';
import groundFloorJson from '../../levels/ground_floor.json';
import { Crowd, type Spot } from './crowd';
import { startMateRun } from './quests/mate_run';
import { Djs } from './djs';
import { RareCreatures } from './specials';
import { startTheEx } from './quests/the_ex';
import { animateCharacter, bindRig, type DanceArchetype } from './motion';
import { startGuestList, grantGuestStamp } from './quests/guest_list';
import { startHerdRescue } from './quests/herd_rescue';
import { startToiletPhone } from './quests/toilet_phone';
import { startPupLeash } from './quests/pup_leash';
import { startNpcReveals } from './reveals';
import { startShoveOff } from './quests/shove_off';
import { startRaverLighter } from './quests/raver_lighter';
import { startBearGlasses } from './quests/bear_glasses';
import { cellOnDanceFloor, danceFloorY } from './dance-floor';

const TALK_RANGE = 4.6;
/** Room the crowd gives a conversation. The camera sits 2.25 m from the face, so this covers the whole line. */
const CONVO_CLEAR_RADIUS = 2.7;
/** Regulars are bigger than dancers, so they keep a little more room. */
const REGULAR_CLEAR_RADIUS = 3.1;
/** How close a unicorn has to be before audio plays its shimmer. */
const UNICORN_HEAR_RANGE = 6;
/** Keep passing NPC callouts readable as you walk past instead of cutting them off immediately. */
const WALK_AWAY = 10.5;
const HERD_STOMPS = 4;
const SELFIE_RANGE = 3.4;
const CHOIR_RANGE = 4;
const BARK_EVERY_MS = 2200;
const MOP_EVERY = 11;
const PUDDLE_RADIUS = 1.8;

const HORSES = new Set<NpcId>(['riddle_horse', 'patrick', 'herd', 'ice_cream_horse']);
const COLOURS: Partial<Record<NpcId, number>> = {
  riddle_horse: 0x3d2a1e,
  patrick: 0x6d6a5a,
  herd: 0x2a2a2a,
  ice_cream_horse: 0xd8c8b0,
  friday_guy: 0x5a1e3a,
  coat_check: 0x303844,
  philosopher: 0x40406a,
  tourists: 0xb07a3a,
  bouncer: 0x0e0e0e,
  leather_choir: 0x050505,
  cleaner: 0x2a5a8a,
  leather_daddy: 0x0b0b0b,
  bartender_bear: 0x5a3a22,
  drag_oracle: 0xc81e8c,
  rubber_knight: 0x111418,
  old_raver: 0x5a5a3a,
  glitter_boy: 0xd8d0ff,
  darkroom_keeper: 0x050507,
  lighting_tech: 0x2a2a2a,
  toilet_junkie: 0x4a4a3a,
  toilet_dealer: 0x5a3a2a,
  pup: 0x141414,
  roof_smoker: 0x3b4248,
};
/** How many figures stand at one NPC spot. */
const GROUP: Partial<Record<NpcId, number>> = { herd: 3, tourists: 2, leather_choir: 5 };
/** Temporary stand-in figures until dedicated npc_<id>.glb files land (issue #236).
 *  Always tries npc_<id>.glb first so real models win automatically once dropped into public/models/. */
const STAND_INS: Partial<Record<NpcId, string>> = {
  toilet_junkie: 'crowd_3',
  toilet_dealer: 'crowd_6',
  pup: 'crowd_1',
  roof_smoker: 'crowd_4',
};

function placeNpcModel(
  primary: string,
  standIn: string | undefined,
  size: THREE.Vector3Like,
  mat: THREE.Material,
  tintHex?: number,
): THREE.Group {
  if (!standIn) return placeModel(primary, size, mat);
  const group = new THREE.Group();
  group.name = primary;
  group.userData.painterlyRole = 'character';
  const box = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), mat);
  box.position.y = size.y / 2;
  group.add(box);

  const swap = (model: THREE.Object3D, applyTint: boolean) => {
    if (applyTint && tintHex !== undefined) {
      const tint = new THREE.Color(tintHex);
      model.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) m.color.lerp(tint, 0.28);
        }
      });
    }
    group.remove(box);
    box.geometry.dispose();
    group.add(model);
  };

  loadModel(primary).then((model) => {
    if (model) {
      swap(model, false);
      return;
    }
    loadModel(standIn).then((fallback) => {
      if (fallback) swap(fallback, true);
    });
  });
  return group;
}

function xzDist(a: THREE.Vector3, b: THREE.Vector3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

interface Npc {
  id: NpcId;
  /** 0 on the ground, 1 on the dance floor. Talk and herd checks use this, not a 3D distance. */
  floor: number;
  objects: THREE.Object3D[];
  holders: THREE.Object3D[];
  beacon?: THREE.Mesh;
  /** Where each figure started, where it's drifting to, and when it picks a new spot. */
  homes: THREE.Vector3[];
  targets: THREE.Vector3[];
  prevPos: THREE.Vector3[];
  retarget: number[];
  seeds: number[];
  pos: THREE.Vector3;
  line: number;
}

const ARCHETYPES: Partial<Record<NpcId, DanceArchetype>> = {
  herd: 'herd_sync',
  riddle_horse: 'herd_sync',
  patrick: 'herd_sync',
  ice_cream_horse: 'herd_sync',
  leather_choir: 'choir_trance',
  philosopher: 'choir_trance',
  leather_daddy: 'leather_groove',
  rubber_knight: 'leather_groove',
  bartender_bear: 'leather_groove',
  darkroom_keeper: 'leather_groove',
  drag_oracle: 'diva_sway',
  glitter_boy: 'diva_sway',
  coat_check: 'chill_nod',
  bouncer: 'chill_nod',
  lighting_tech: 'chill_nod',
  cleaner: 'chill_nod',
  spirit_guide: 'chill_nod',
  roof_smoker: 'chill_nod',
  friday_guy: 'techno_pump',
  tourists: 'techno_pump',
  old_raver: 'techno_pump',
};

/** How each regular dances: hop height, side step, twist, and how far they wander from their spot (metres). */
interface DanceStyle {
  hop: number;
  step: number;
  twist: number;
  wander: number;
}
const DEFAULT_STYLE: DanceStyle = { hop: 0.12, step: 0.12, twist: 0.3, wander: 1.4 };
const STYLES: Partial<Record<NpcId, DanceStyle>> = {
  friday_guy: { hop: 0.3, step: 0.2, twist: 0.9, wander: 2.2 },
  patrick: { hop: 0.05, step: 0.3, twist: 0.15, wander: 1.6 },
  tourists: { hop: 0.18, step: 0.05, twist: 0.2, wander: 1.2 },
  philosopher: { hop: 0.03, step: 0.08, twist: 0.4, wander: 1 },
  riddle_horse: { hop: 0.04, step: 0.05, twist: 0.25, wander: 0.5 },
  ice_cream_horse: { hop: 0.06, step: 0.1, twist: 0.2, wander: 0.4 },
  // Working: they stay put and just nod along.
  coat_check: { hop: 0.03, step: 0, twist: 0.1, wander: 0 },
  bouncer: { hop: 0.02, step: 0, twist: 0, wander: 0 },
  cleaner: { hop: 0.02, step: 0, twist: 0.15, wander: 0 },
  bartender_bear: { hop: 0.03, step: 0.1, twist: 0.1, wander: 0.6 },
  drag_oracle: { hop: 0.05, step: 0.06, twist: 0.6, wander: 0.4 },
  rubber_knight: { hop: 0.08, step: 0.05, twist: 0.1, wander: 1 },
  old_raver: { hop: 0.1, step: 0.12, twist: 0.3, wander: 0.5 },
  glitter_boy: { hop: 0.28, step: 0.18, twist: 0.8, wander: 1.8 },
  darkroom_keeper: { hop: 0, step: 0, twist: 0.05, wander: 0 },
  lighting_tech: { hop: 0.02, step: 0, twist: 0.4, wander: 0.3 },
  toilet_junkie: { hop: 0.02, step: 0.04, twist: 0.15, wander: 0.4 },
  toilet_dealer: { hop: 0, step: 0, twist: 0.05, wander: 0 },
  pup: { hop: 0.06, step: 0.1, twist: 0.5, wander: 0.8 },
  roof_smoker: { hop: 0.02, step: 0, twist: 0.08, wander: 0 },
};
const WANDER_SPEED = 0.6;
/** Special NPCs: press Space next to them and you get a face to face conversation. */
const FOCUS = new Set<NpcId>([
  'friday_guy', 'patrick', 'philosopher', 'tourists', 'ice_cream_horse', 'bouncer', 'cleaner', 'leather_choir', 'riddle_horse', 'coat_check',
  'leather_daddy', 'bartender_bear', 'drag_oracle', 'rubber_knight', 'old_raver', 'glitter_boy', 'darkroom_keeper', 'lighting_tech',
  'toilet_junkie', 'toilet_dealer', 'pup', 'roof_smoker',
]);
/** The strangest and the story-important regulars: stumble close and they pull you into a conversation themselves. */
const AUTO_TALK = new Set<NpcId>([
  'riddle_horse', 'coat_check', 'drag_oracle', 'ice_cream_horse', 'pup', 'leather_choir',
  'friday_guy', 'patrick', 'bartender_bear', 'philosopher', 'glitter_boy', 'rubber_knight',
]);
/** Figures that aren't the standard 1.8 m box. */
const SIZES: Partial<Record<NpcId, { x: number; y: number; z: number }>> = {
  bartender_bear: { x: 0.8, y: 1.9, z: 0.5 },
  drag_oracle: { x: 0.55, y: 2.15, z: 0.35 },
  rubber_knight: { x: 0.62, y: 1.95, z: 0.42 },
  glitter_boy: { x: 0.45, y: 1.7, z: 0.3 },
  leather_daddy: { x: 0.65, y: 1.88, z: 0.42 },
};
/** How close you have to stumble before they grab you. */
const BUMP_RANGE = 2.6;
/** Range at which regulars call out a passing one-liner to invite you to press Space. */
const GREET_RANGE = 6.8;
/** Walk this far away before they can grab you again. */
const REARM_RANGE = 4.5;
/** Global cooldown on every forced conversation (bump-ins and guide nudges alike). Issue #227. */
const FORCED_COOLDOWN_MS = 45_000;
const GUIDE_WALK_SPEED = 3;
const GUIDE_MAX_DIST = 25;
const GUIDE_TALK_DIST = 2.8;
const GUIDE_GIVE_UP_S = 12;
const GUIDE_STUCK_S = 0.8;
const NPC_COLLIDE_RADIUS = 0.45;
const GUIDE_EXCLUDED = new Set<NpcId>(['bouncer', 'riddle_horse', 'leather_choir', 'tourists']);

interface NpcBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled: boolean;
  /** -1 blocks every storey. 0 or 1 only blocks that floor. */
  floor: number;
  isGate?: boolean;
}

/** Solid module footprints mirrored from levels/level1.json so walking regulars never clip through walls/counters. */
const SOLID_FOOTPRINTS: Record<string, { x: number; z: number; ox?: number; oz?: number }> = {
  hall_wall: { x: CELL, z: CELL },
  hall_pillar: { x: 2.2, z: 2.2 },
  hall_speaker: { x: 2.4, z: 2.4 },
  hall_dj_booth: { x: 3, z: 2 },
  bar_counter: { x: 4, z: 1.2 },
  cloakroom_counter: { x: 4, z: 1.2, oz: 1.7 },
  kassa_booth: { x: 5.2, z: 1.15, oz: -1.75 },
  concrete_bench: { x: 1.3, z: 2.6 },
  saule: { x: 2.4, z: 2.4, oz: -0.55 },
  toilet_cubicle: { x: 4, z: 2, oz: -1 },
  panorama_ice_cream: { x: 3, z: 1.2 },
  gate_shortcut: { x: CELL, z: 0.6 },
  front_door: { x: 0.3, z: CELL, ox: CELL / 2 - 0.15 },
  panorama_shutter: { x: CELL, z: 0.4, oz: -CELL / 2 + 0.2 },
};

function buildNpcColliders(): NpcBox[] {
  const out: NpcBox[] = [];
  level.grid.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      const name = level.legend[ch];
      const spec = name ? SOLID_FOOTPRINTS[name] : undefined;
      if (!spec) return;
      const c = cellCenter(col, row);
      const cx = c.x + (spec.ox ?? 0);
      const cz = c.z + (spec.oz ?? 0);
      const blocksBoth = name === 'hall_wall' || name === 'panorama_shutter' || name === 'gate_shortcut';
      out.push({
        minX: cx - spec.x / 2,
        maxX: cx + spec.x / 2,
        minZ: cz - spec.z / 2,
        maxZ: cz + spec.z / 2,
        enabled: true,
        floor: blocksBoth ? -1 : cellOnDanceFloor(col, row) ? 1 : 0,
        isGate: name === 'gate_shortcut',
      });
    });
  });
  // Ground-floor raised dance-floor shell walls (0.4 m thick) and two-cell washroom walls.
  const df = (level as { danceFloor?: [[number, number], [number, number]] }).danceFloor;
  if (df) {
    const x0 = df[0][0] * CELL;
    const x1 = (df[1][0] + 1) * CELL;
    const z0 = df[0][1] * CELL;
    const z1 = (df[1][1] + 1) * CELL;
    out.push({ minX: x0, maxX: x1, minZ: z0 + 0.02, maxZ: z0 + 0.42, enabled: true, floor: 0 });
    out.push({ minX: x0 + 0.02, maxX: x0 + 0.42, minZ: z0, maxZ: z1, enabled: true, floor: 0 });
  }
  const toilet = (level as { layoutB?: { toilet?: { minX: number; maxX: number; minZ: number; maxZ: number; doorZ0: number; doorZ1: number } } }).layoutB?.toilet;
  if (toilet) {
    const t = 0.25;
    out.push({ minX: toilet.minX, maxX: toilet.maxX, minZ: toilet.minZ, maxZ: toilet.minZ + t, enabled: true, floor: 0 });
    out.push({ minX: toilet.minX, maxX: toilet.maxX, minZ: toilet.maxZ - t, maxZ: toilet.maxZ, enabled: true, floor: 0 });
    out.push({ minX: toilet.minX, maxX: toilet.minX + t, minZ: toilet.minZ, maxZ: toilet.maxZ, enabled: true, floor: 0 });
    out.push({ minX: toilet.maxX - t, maxX: toilet.maxX, minZ: toilet.minZ, maxZ: toilet.doorZ0, enabled: true, floor: 0 });
    out.push({ minX: toilet.maxX - t, maxX: toilet.maxX, minZ: toilet.doorZ1, maxZ: toilet.maxZ, enabled: true, floor: 0 });
  }
  const ew = eastWingJson as { solids: { minX: number; maxX: number; minZ: number; maxZ: number }[] };
  for (const s of ew.solids) {
    out.push({ minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ, enabled: true, floor: 0 });
  }
  const gf = groundFloorJson as { solids: { minX: number; maxX: number; minZ: number; maxZ: number }[] };
  for (const s of gf.solids) {
    out.push({ minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ, enabled: true, floor: 0 });
  }
  return out;
}

function resolveNpcCircle(boxes: NpcBox[], pos: THREE.Vector3, radius: number, floor = 0): void {
  for (const b of boxes) {
    if (!b.enabled || (b.floor !== -1 && b.floor !== floor)) continue;
    const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      const push = radius - d;
      pos.x += (dx / d) * push;
      pos.z += (dz / d) * push;
    } else {
      const left = pos.x - b.minX;
      const right = b.maxX - pos.x;
      const top = pos.z - b.minZ;
      const bottom = b.maxZ - pos.z;
      const m = Math.min(left, right, top, bottom);
      if (m === left) pos.x = b.minX - radius;
      else if (m === right) pos.x = b.maxX + radius;
      else if (m === top) pos.z = b.minZ - radius;
      else pos.z = b.maxZ + radius;
    }
  }
}

function zoneAtPos(x: number, z: number): ZoneId | null {
  const col = Math.floor(x / CELL);
  const row = Math.floor(z / CELL);
  for (const [id, [[c0, r0], [c1, r1]]] of Object.entries(level.zones)) {
    if (col >= c0 && col <= c1 && row >= r0 && row <= r1) return id as ZoneId;
  }
  return null;
}

const TALK_BACK_NPCS = new Set<NpcId>([
  'friday_guy', 'bartender_bear', 'philosopher', 'leather_daddy', 'drag_oracle',
  'old_raver', 'glitter_boy', 'darkroom_keeper', 'lighting_tech', 'rubber_knight', 'cleaner',
  'patrick', 'tourists', 'bouncer', 'toilet_junkie', 'toilet_dealer', 'pup',
]);

/** What picking a talk-back answer does. Set per choice in content/npcs.json as `effect`. */
type TalkEffect =
  | 'sober' | 'trip_up' | 'mate' | 'brain_freeze' | 'cheer'
  | 'hint' | 'lie' | 'shortcut' | 'wrong_way' | 'snitch' | 'chaos' | 'stamp';
const CHAOS: TalkEffect[] = ['sober', 'trip_up', 'mate', 'brain_freeze', 'cheer', 'shortcut', 'wrong_way'];
type NextStep = FragmentId | 'done';
/** Where a shortcut drops you for the next missing memory. */
const STEP_ZONE: Record<string, ZoneId> = {
  1: 'main_hall', 2: 'main_hall', 3: 'bar_cloakroom', 4: 'bar_cloakroom',
  6: 'panorama_bar', 7: 'toilet_corridor', 5: 'toilet_corridor', done: 'back_exit',
};
const ALL_ZONES: ZoneId[] = ['main_hall', 'bar_cloakroom', 'toilet_corridor', 'panorama_bar', 'back_exit'];

interface TalkChoiceEntry {
  id: string;
  text: string;
  reply?: string;
  reply_used?: string;
  effect?: TalkEffect;
  /** Chance (0..1) that `effect` happens; otherwise `otherwise` does. Liars use it. */
  chance?: number;
  otherwise?: TalkEffect;
  /** Story flag added the first time this choice's effect fires. NPCs with `by_flag` lines react to it. */
  sets?: string;
}

interface Convo {
  npc: Npc;
  holderIndex: number;
  keys: string[];
  i: number;
  after?: () => void;
  /** Stay face to face after the last line (the riddle or choices are shown in your face). */
  keepFocus?: boolean;
  /** Jump straight to choices after showing the opening/summary line (used on repeat talks). */
  immediateChoices?: boolean;
}
const STOP_FOR_PLAYER = 3.5;

export class Npcs {
  readonly root = new THREE.Group();
  readonly crowd: Crowd;
  private djs = new Djs();
  private specials = new RareCreatures();
  private npcs: Npc[] = [];
  private player = new THREE.Vector3();
  private nearCheck = 0;
  /** Regulars pushed aside for a conversation, so the ones that never wander can be put back. */
  private madeRoom = new Set<Npc>();
  private wasNear = false;
  private wasTalk = false;
  private wasNearUnicorn = false;
  private talking: Npc | null = null;
  private riddleSolved = false;
  private riddleMateSpawned = false;
  private riddleTimer = 0;
  private beatN = 0;
  private beatPulse = 0;
  private cheerLeft = 0;
  private herd = new BeatCounter(210);
  private herdSynced = false;
  private herdHintAt = -1e9;
  private herdMissAt = -1e9;
  private unicornAt = -1e9;
  private iceCreamNpcAt = -1e9;
  private selfieTaken = false;
  private crowdLooksAt: THREE.Vector3 | null = null;
  private guide: THREE.Group;
  private guideMat: THREE.MeshStandardMaterial;
  private guidePulse = 0;
  private guideVisible = false;
  private barkAt = 0;
  private crowdBarkAt = -1e9;
  private animalBarkAt = -1e9;
  private greetAt = -1e9;
  private greetedAt = new Map<NpcId, number>();
  private beaconGeo = new THREE.OctahedronGeometry(0.11, 0);
  private beaconMat = new THREE.MeshBasicMaterial({ color: 0xffdca0, transparent: true, opacity: 0.72, toneMapped: false });
  private choirNear = false;
  private mopTimer = MOP_EVERY;
  private cleanerPhase = 0;
  private t = 0;
  private puddleGeo = new THREE.CircleGeometry(PUDDLE_RADIUS, 24);
  private puddles: { mesh: THREE.Mesh; left: number }[] = [];
  private convo: Convo | null = null;
  private replyActive = false;
  private replyTimer = 0;
  private talkCooldownUntil = 0;
  private usedChoices = new Set<string>();
  /** Story flags earned by talk-back answers (choice `sets` in content/npcs.json). Drives `by_flag` lines. */
  private storyFlags = new Set<string>();
  /** The outcome of the last talk-back pick. It lands when the reply closes. */
  private pendingOutcome: { effect: TalkEffect; npc: Npc } | null = null;
  /** Currently focused NPC figure (covers active convo plus keepFocus riddle state until npc:unfocus). */
  private focused: { npc: Npc; holderIndex: number } | null = null;
  /** Optional world XZ target for the focused NPC to face (e.g. when focus camera dodges a wall). */
  private focusLookTarget: { x: number; z: number } | null = null;
  /** Who has already had their say and is waiting for you to walk away first. */
  private disarmed = new Set<Npc>();
  /** Has this NPC done their full conversation once? After that, they just say one line. */
  private heard = new Set<NpcId>();
  /** Timestamp of the last forced conversation (bump-in or guide nudge), enforcing the 45 s global cooldown. */
  private lastForcedAt = -1e9;
  /** Active regular walking over to nudge a stuck player (#227). */
  private guideWalk: { npc: Npc; holderIndex: number; step: FragmentId | 'exit'; nudgeIndex: 0 | 1; left: number; stuckS: number } | null = null;
  private guideNudgeCounts = new Map<string, number>();
  private colliders: NpcBox[] = buildNpcColliders();

  constructor() {
    this.root.userData.painterlyRole = 'character';
    const startCell = level.spawns.main_hall;
    if (startCell) {
      const c = cellCenter(startCell[0], startCell[1]);
      this.player.set(c.x, 0, c.z);
    }
    for (const { id, cell } of level.npcs) this.spawn(id, cell[0], cell[1]);
    startGuestList();
    startHerdRescue(this.root, this.npcs.find((n) => n.id === 'herd'));
    startToiletPhone(this.root);
    startPupLeash(this.root, this.npcs.find((n) => n.id === 'pup'));
    startNpcReveals();
    startShoveOff(this.root);
    startRaverLighter(this.root, this.npcs.find((n) => n.id === 'old_raver'));
    startBearGlasses(this.root, this.npcs.find((n) => n.id === 'bartender_bear'));
    const f2 = floor2Json as { roofSmoker: { x: number; z: number } };
    this.spawnAt('roof_smoker', f2.roofSmoker.x, f2.roofSmoker.z, ROOF_FLOOR);

    // The crowd fills everything else. Keep clear of NPCs, pickups, doors and the start.
    const avoid: Spot[] = this.npcs.map((n) => ({ x: n.pos.x, z: n.pos.z, r: n.id === 'herd' ? 3.4 : n.id === 'leather_choir' ? 3 : 1.6 }));
    for (const name of ['player_start', 'fragment_1', 'fragment_3', 'mate', 'exit_door', 'staircase_up']) {
      level.grid.forEach((line, row) =>
        [...line].forEach((ch, col) => {
          if (level.legend[ch] !== name) return;
          const c = cellCenter(col, row);
          avoid.push({ x: c.x, z: c.z, r: name === 'player_start' ? 3.2 : 1.8 });
        }),
      );
    }
    const booth = level.markers.dj_booth;
    if (booth) {
      const c = cellCenter(booth[0], booth[1]);
      avoid.push({ x: c.x, z: c.z + 2, r: 2 });
    }
    this.crowd = new Crowd(level, avoid, this.colliders);
    this.root.add(this.crowd.root);
    this.root.add(this.djs.root);
    this.root.add(this.specials.root);
    startMateRun(this.crowd);
    startTheEx();

    bus.on('player:moved', ({ x, z }) => {
      this.player.set(x, 0, z);
      this.animalBark(x, z);
      if (this.talking && (this.talking.floor !== state.floor || xzDist(this.talking.pos, this.player) > WALK_AWAY)) {
        this.talking = null;
        bus.emit('npc:silent', {});
      }
      this.herdHint();
      this.choir();
      this.bumpInto();
      this.ambientGreet();
      this.specials.ambientGreet(x, z, state.floor * FLOOR_HEIGHT);
    });
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (this.replyActive) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          this.closeReply();
        }
        return;
      }
      if (!this.convo) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.nextLine();
      } else if (e.code === 'Escape') {
        this.endConvo(false);
      }
    });
    bus.on('npc:choice-picked', ({ npc, choiceId, index }) => this.handleChoicePicked(npc, choiceId, index));
    bus.on('player:grab', ({ x, z }) => this.talk(new THREE.Vector3(x, 0, z)));
    bus.on('player:stomp', ({ x, z, time }) => this.stomp(x, z, time));
    bus.on('beat', ({ n, time }) => {
      this.beatN = n;
      this.beatPulse = 1;
      this.herd.beat(n, time);
    });
    bus.on('riddle:answered', ({ correct }) => this.riddleAnswered(correct));
    bus.on('npc:unfocus', () => {
      this.flushOutcome();
      clearTimeout(this.replyTimer);
      this.replyTimer = 0;
      this.replyActive = false;
      this.focused = null;
      this.focusLookTarget = null;
      this.talkCooldownUntil = performance.now() + 250;
      unlock('talk');
    });
    const abortConvo = () => {
      this.pendingOutcome = null;
      clearTimeout(this.riddleTimer);
      this.riddleTimer = 0;
      clearTimeout(this.replyTimer);
      this.replyTimer = 0;
      this.replyActive = false;
      if (this.convo) {
        this.endConvo(false);
      } else if (this.focused) {
        this.focused = null;
        this.focusLookTarget = null;
        bus.emit('npc:unfocus', {});
        bus.emit('npc:silent', {});
      }
      unlock('talk');
      unlock('choice');
      this.guideWalk = null;
    };
    bus.on('game:start', () => {
      this.lastForcedAt = -1e9;
      this.guideWalk = null;
      this.guideNudgeCounts.clear();
    });
    bus.on('player:caught', abortConvo);
    bus.on('trip:max', abortConvo);
    bus.on('ending:show', abortConvo);
    bus.on('guide:nudge', ({ step }) => this.beginGuideNudge(step));
    bus.on('riddle:answered', ({ correct }) => {
      if (correct) this.colliders.forEach((b) => { if (b.isGate) b.enabled = false; });
    });
    bus.on('quest:done', ({ id }) => {
      if (id === 'toilet_phone') this.colliders.forEach((b) => { if (b.isGate) b.enabled = false; });
    });
    bus.on('door:refused', () => {
      if (state.quests.includes('guest_list')) return;
      bus.emit('npc:talk', { npc: 'bouncer', lineId: 'npcs:bouncer.lines.0' });
    });
    bus.on('secret:dj', () => {
      if (!booth) return;
      const c = cellCenter(booth[0], booth[1]);
      this.crowdLooksAt = new THREE.Vector3(c.x, 0, c.z);
      this.crowd.turnTo(c.x, c.z);
    });
    bus.on('crowd:cheer', () => {
      this.crowd.cheerNow(2.5);
      this.cheerLeft = Math.max(this.cheerLeft, 2.5);
    });
    bus.on('game:finale', () => {
      this.crowd.cheerNow(3);
      this.cheerLeft = Math.max(this.cheerLeft, 3);
    });

    // The spirit guide: a tiny faint ghost of human you. More solid with every memory, fades when you forget.
    this.guideMat = new THREE.MeshStandardMaterial({
      color: 0xbfe9ff,
      emissive: 0x6fb8ff,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.guide = new THREE.Group();
    this.guide.add(placeModel('npc_spirit_guide', { x: 0.3, y: 0.9, z: 0.2 }, this.guideMat));
    this.guide.visible = false;
    this.root.add(this.guide);
    bus.on('intro:land', () => {
      this.guideVisible = true;
      this.guide.visible = true;
      this.guide.position.copy(this.player).add(new THREE.Vector3(-1.2, 0, -0.8));
    });
    bus.on('ui:say', ({ key }) => {
      if (key.startsWith('story:spirit_guide') || key.startsWith('story:intro') || key.startsWith('story:finale')) this.guidePulse = 1;
    });
  }

  /** Push the horse out of the crowd. Wired into the horse's collision by game-boot. Mutates pos. */
  pushPlayer(pos: THREE.Vector3, radius: number, y = 0): void {
    const storey = y >= 2 * FLOOR_HEIGHT - 0.3 ? ROOF_FLOOR : y >= FLOOR_HEIGHT - 0.3 ? 1 : y < 3 ? 0 : -1;
    if (storey >= 0) {
      for (const npc of this.npcs) {
        if (npc.floor !== storey || !FOCUS.has(npc.id)) continue;
        for (const h of npc.holders) {
          const dx = pos.x - h.position.x;
          const dz = pos.z - h.position.z;
          const d = Math.hypot(dx, dz);
          const min = radius + 0.38;
          if (d < min && d > 1e-4) {
            pos.x = h.position.x + (dx / d) * min;
            pos.z = h.position.z + (dz / d) * min;
          }
        }
      }
    }
    if (!this.crowd.push(pos, radius, y)) return;
    const now = performance.now();
    if (now - this.barkAt < BARK_EVERY_MS || !state.started || state.ending) return;
    this.barkAt = now;
    bus.emit('crowd:bump', {});
    // Crowd dancers shout short passing remarks when you brush through them so the dancefloor feels alive.
    if (!this.convo && !this.replyActive && !state.inputLocked && now - this.crowdBarkAt > 4200 && now - this.greetAt > 2000) {
      this.crowdBarkAt = now;
      bus.emit('ui:say', { key: `story:crowd_barks.${Math.floor(Math.random() * 16)}`, seconds: 3.2 });
    }
  }

  /** True if a dancer stands at (x, z): torches can't see through them. */
  blocks(x: number, z: number): boolean {
    return this.crowd.blocks(x, z);
  }

  /** Push dancers aside around a patrolling guard. Wired by game-boot. */
  partCrowd(x: number, z: number, y: number, heading?: number): void {
    this.crowd.partAround(x, z, y, 1.4, heading);
  }

  update(dt: number): void {
    this.t += dt;
    this.nearCheck -= dt;
    if (this.nearCheck <= 0) {
      this.nearCheck = 0.2;
      this.announceNear();
    }
    this.updateGuide(dt);
    this.checkSelfie();
    this.mop(dt);
    this.beatPulse = Math.max(0, this.beatPulse - dt * 4);
    this.cheerLeft = Math.max(0, this.cheerLeft - dt);
    this.specials.update(dt, this.beatPulse);
    // While you talk to someone, the crowd gives you room: nobody walks through the conversation camera.
    // Clear around the figure the camera actually frames, on the floor the conversation is on.
    const talk = this.convo ?? this.focused;
    const figure = talk ? (talk.npc.holders[talk.holderIndex]?.position ?? talk.npc.pos) : this.replyActive ? this.talking?.pos : null;
    if (figure) {
      this.crowd.clearRing(figure.x, figure.z, CONVO_CLEAR_RADIUS, ((talk?.npc ?? this.talking)?.floor ?? 0) * FLOOR_HEIGHT);
      // Named regulars too (the start crown stands right where the camera goes). Pushed, never hidden.
      const own = talk?.npc ?? (this.replyActive ? this.talking : null);
      for (const other of this.npcs) {
        if (other === own) continue;
        for (const h of other.holders) {
          const dx = h.position.x - figure.x;
          const dz = h.position.z - figure.z;
          const d = Math.hypot(dx, dz);
          if (d >= REGULAR_CLEAR_RADIUS) continue;
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          h.position.x = figure.x + nx * REGULAR_CLEAR_RADIUS;
          h.position.z = figure.z + nz * REGULAR_CLEAR_RADIUS;
          this.madeRoom.add(other);
        }
      }
    } else if (this.madeRoom.size) {
      // Conversation over: regulars who never wander (coat check, bouncer...) go straight back to their spot.
      for (const other of this.madeRoom) {
        if ((STYLES[other.id] ?? DEFAULT_STYLE).wander > 0) continue;
        other.holders.forEach((h, i) => h.position.copy(other.homes[i]));
      }
      this.madeRoom.clear();
    }
    this.crowd.update(dt, this.beatPulse, this.beatN);
    this.djs.update(dt, this.beatPulse, this.beatN);
    const bounce = this.beatPulse * this.beatPulse;
    const cheering = this.cheerLeft > 0 || !!this.crowdLooksAt;

    for (const npc of this.npcs) {
      const activeFocus = this.convo?.npc === npc ? this.convo : this.focused?.npc === npc ? this.focused : null;
      const archetype = ARCHETYPES[npc.id] ?? 'techno_pump';

      npc.objects.forEach((o, i) => {
        const h = npc.holders[i];
        const prev = npc.prevPos[i];
        let moveSpeed = 0;

        if (activeFocus && i === activeFocus.holderIndex) {
          this.holdForConvo(npc, i, o, dt, archetype);
          prev.copy(h.position);
        } else if (this.crowdLooksAt) {
          o.lookAt(this.crowdLooksAt.x, o.position.y, this.crowdLooksAt.z);
          o.position.y = bounce * 0.2;
          const rig = bindRig(o);
          if (rig) {
            animateCharacter(rig, {
              dt,
              t: this.t,
              beatN: this.beatN,
              beatPulse: this.beatPulse,
              archetype,
              moveSpeed: 0,
              attentive: false,
              talking: false,
              cheer: true,
              finale: state.finale,
              seed: npc.seeds[i],
            });
          }
          prev.copy(h.position);
        } else if (npc.id === 'herd') {
          // Perfect sync: hop and twist on every beat, all three the same.
          o.position.x = 0;
          o.position.z = 0;
          o.position.y = bounce * 0.25;
          o.rotation.y = Math.PI + Math.sin(this.beatN * Math.PI * 0.5) * 0.6;
          o.rotation.z = 0;
          const rig = bindRig(o);
          if (rig) {
            animateCharacter(rig, {
              dt,
              t: this.t,
              beatN: this.beatN,
              beatPulse: this.beatPulse,
              archetype: 'herd_sync',
              moveSpeed: 0,
              attentive: false,
              talking: false,
              cheer: cheering,
              finale: state.finale,
              seed: 0,
            });
          }
          prev.copy(h.position);
        } else if (npc.id === 'leather_choir') {
          // Heads together, swaying as one, humming the bassline.
          o.position.set(0, 0, 0);
          o.rotation.y = Math.atan2(npc.pos.x - h.position.x, npc.pos.z - h.position.z);
          o.rotation.z = Math.sin(this.t * 1.1) * 0.08;
          const rig = bindRig(o);
          if (rig) {
            animateCharacter(rig, {
              dt,
              t: this.t,
              beatN: this.beatN,
              beatPulse: this.beatPulse,
              archetype: 'choir_trance',
              moveSpeed: 0,
              attentive: false,
              talking: false,
              cheer: false,
              finale: state.finale,
              seed: 0,
            });
          }
          prev.copy(h.position);
        } else if (this.guideWalk && this.guideWalk.npc === npc && this.guideWalk.holderIndex === i) {
          this.stepGuideWalker(npc, i, o, dt, archetype, cheering);
        } else {
          moveSpeed = this.danceAndWander(npc, i, o, bounce, dt, archetype, cheering, !!activeFocus);
        }
        // Keep prevPos synced even if moveSpeed was measured inside danceAndWander.
        void moveSpeed;
      });
      // Keep the talk spot on the figures as they move, and bob their talkable beacon when nearby.
      if (npc.id !== 'cleaner' && npc.holders.length) {
        npc.pos.set(0, 0, 0);
        npc.holders.forEach((h) => npc.pos.add(h.position));
        npc.pos.multiplyScalar(1 / npc.holders.length);
      }
      if (npc.beacon) {
        const dPlayer = npc.floor === state.floor ? xzDist(npc.pos, this.player) : Infinity;
        npc.beacon.visible = state.started && !this.convo && dPlayer < 12;
        if (npc.beacon.visible) {
          npc.beacon.position.set(npc.pos.x, npc.pos.y + 2.38 + Math.sin(this.t * 3.2 + npc.seeds[0]) * 0.08, npc.pos.z);
          npc.beacon.rotation.y = this.t * 1.8;
        }
      }
    }
  }

  /** Point the focused NPC toward the actual camera spot (used when focus cam dodges a wall). */
  setFocusFacing(x: number, z: number): void {
    this.focusLookTarget = { x, z };
    const f = this.focused;
    if (!f) return;
    const h = f.npc.holders[f.holderIndex] ?? f.npc.holders[0];
    const o = f.npc.objects[f.holderIndex] ?? f.npc.objects[0];
    if (h && o) o.rotation.y = Math.atan2(x - h.position.x, z - h.position.z);
  }

  /** Keep the focused NPC centred, facing the camera (or player), and expressively alive while talking. */
  private holdForConvo(npc: Npc, i: number, o: THREE.Object3D, dt: number, archetype: DanceArchetype): void {
    const h = npc.holders[i];
    const k = 1 - Math.exp(-14 * dt);
    o.position.multiplyScalar(1 - k);
    o.rotation.z *= 1 - k;
    const lookX = this.focusLookTarget?.x ?? this.player.x;
    const lookZ = this.focusLookTarget?.z ?? this.player.z;
    const targetYaw = Math.atan2(lookX - h.position.x, lookZ - h.position.z);
    const diff = Math.atan2(Math.sin(targetYaw - o.rotation.y), Math.cos(targetYaw - o.rotation.y));
    o.rotation.y += diff * (1 - Math.exp(-12 * dt));
    const rig = bindRig(o);
    if (rig) {
      animateCharacter(rig, {
        dt,
        t: this.t,
        beatN: this.beatN,
        beatPulse: this.beatPulse,
        archetype,
        moveSpeed: 0,
        attentive: true,
        talking: true,
        cheer: false,
        finale: false,
        seed: npc.seeds[i],
      });
    }
  }

  /** Regulars dance on the beat and drift around their spot. Walk up to one and they stop and look at you. */
  private danceAndWander(
    npc: Npc,
    i: number,
    o: THREE.Object3D,
    bounce: number,
    dt: number,
    archetype: DanceArchetype,
    cheering: boolean,
    freezeWander = false,
  ): number {
    const style = STYLES[npc.id] ?? DEFAULT_STYLE;
    const h = npc.holders[i];
    const prev = npc.prevPos[i];
    const toPlayer = npc.floor === state.floor ? Math.hypot(this.player.x - h.position.x, this.player.z - h.position.z) : Infinity;
    const attentive = toPlayer < STOP_FOR_PLAYER;
    let yaw = o.rotation.y;

    if (!attentive && !freezeWander && state.started) {
      const home = npc.homes[i];
      const homeDist = Math.hypot(home.x - h.position.x, home.z - h.position.z);
      if (homeDist > Math.max(1.5, style.wander + 0.8)) {
        // Returning home after a guide nudge walk; stay clear of walls and counters.
        const step = Math.min(homeDist, 1.2 * dt);
        h.position.x += ((home.x - h.position.x) / homeDist) * step;
        h.position.z += ((home.z - h.position.z) / homeDist) * step;
        resolveNpcCircle(this.colliders, h.position, NPC_COLLIDE_RADIUS, npc.floor);
        yaw = Math.atan2(home.x - h.position.x, home.z - h.position.z);
      } else if (style.wander > 0) {
        npc.retarget[i] -= dt;
        const tgt = npc.targets[i];
        const dx = tgt.x - h.position.x;
        const dz = tgt.z - h.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.1 || npc.retarget[i] <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * style.wander;
          tgt.set(home.x + Math.cos(a) * r, 0, home.z + Math.sin(a) * r);
          npc.retarget[i] = 3 + Math.random() * 5;
        } else {
          const step = Math.min(d, WANDER_SPEED * dt);
          h.position.x += (dx / d) * step;
          h.position.z += (dz / d) * step;
          resolveNpcCircle(this.colliders, h.position, NPC_COLLIDE_RADIUS, npc.floor);
          yaw = Math.atan2(dx, dz);
        }
      }
    }

    // Measure actual horizontal movement speed (covers wandering regulars AND the mopping cleaner!).
    const movedX = h.position.x - prev.x;
    const movedZ = h.position.z - prev.z;
    const moveSpeed = dt > 1e-4 ? Math.hypot(movedX, movedZ) / dt : 0;
    prev.copy(h.position);

    // Let the mopping cleaner face its direction of travel when not looking at the player.
    if (npc.id === 'cleaner' && moveSpeed > 0.08 && !attentive) {
      const moveYaw = Math.atan2(movedX, movedZ);
      const diff = Math.atan2(Math.sin(moveYaw - yaw), Math.cos(moveYaw - yaw));
      yaw += diff * (1 - Math.exp(-8 * dt));
    }

    if (attentive) yaw = Math.atan2(this.player.x - h.position.x, this.player.z - h.position.z);

    // Dance translation: damped when walking so locomotion stride stays grounded.
    const danceWeight = Math.max(0, 1 - moveSpeed * 1.4);
    const side = this.beatN % 2 === 0 ? 1 : -1;
    o.position.y = bounce * style.hop * (attentive ? 0.4 : 1) * danceWeight;
    o.position.x = Math.cos(yaw) * side * style.step * (1 - this.beatPulse * 0.5) * danceWeight;
    o.position.z = -Math.sin(yaw) * side * style.step * (1 - this.beatPulse * 0.5) * danceWeight;
    o.rotation.y = yaw + (attentive ? 0 : Math.sin(this.beatN * Math.PI * 0.5 + i) * style.twist * danceWeight);
    o.rotation.z = 0;

    const rig = bindRig(o);
    if (rig) {
      animateCharacter(rig, {
        dt,
        t: this.t,
        beatN: this.beatN,
        beatPulse: this.beatPulse,
        archetype,
        moveSpeed,
        attentive,
        talking: false,
        cheer: cheering,
        finale: state.finale,
        seed: npc.seeds[i],
      });
    }
    return moveSpeed;
  }

  private spawn(id: NpcId, col: number, row: number): void {
    const c = cellCenter(col, row);
    const nudge = (level as { layoutB?: { nudges?: Partial<Record<NpcId, [number, number]>> } }).layoutB?.nudges?.[id];
    // The ice cream horse stands on the mezzanine. [2, 4] is the Säule cell on the ground, so danceFloorY is 0.
    const standY = id === 'ice_cream_horse' ? FLOOR_HEIGHT : danceFloorY(col, row);
    this.spawnAt(id, c.x + (nudge?.[0] ?? 0), c.z + (nudge?.[1] ?? 0), Math.round(standY / FLOOR_HEIGHT), col * 0.37 + row * 0.91);
  }

  private spawnAt(id: NpcId, x: number, z: number, floor: number, seedBase = x * 0.13 + z * 0.29): void {
    const standY = floor * FLOOR_HEIGHT;
    const pos = new THREE.Vector3(x, standY, z);
    const horse = HORSES.has(id);
    const size = SIZES[id] ?? (horse ? { x: 0.6, y: 2.2, z: 0.45 } : { x: 0.55, y: 1.8, z: 0.35 });
    const mat = new THREE.MeshStandardMaterial({ color: COLOURS[id] ?? 0x555555, roughness: id === 'leather_choir' ? 0.35 : 0.85 });
    const count = GROUP[id] ?? 1;
    const objects: THREE.Object3D[] = [];
    const holders: THREE.Object3D[] = [];
    for (let i = 0; i < count; i++) {
      const o = new THREE.Group();
      // Herd and the tourist pair use a second and third figure. Stand-ins cover NPCs awaiting dedicated GLBs (#236).
      const variant = id === 'tourists' ? ['npc_tourists', 'npc_tourists_1'] : id === 'herd' ? ['npc_herd', 'npc_herd_1', 'npc_herd_2'] : null;
      o.add(placeNpcModel(variant?.[i] ?? `npc_${id}`, STAND_INS[id], size, mat, COLOURS[id]));
      const holder = new THREE.Group();
      if (id === 'leather_choir') {
        // A tight circle.
        const a = (i / count) * Math.PI * 2;
        holder.position.set(pos.x + Math.cos(a) * 0.9, standY, pos.z + Math.sin(a) * 0.9);
      } else {
        holder.position.set(pos.x + (i - (count - 1) / 2) * 1.4, standY, pos.z);
      }
      holder.add(o);
      this.root.add(holder);
      objects.push(o);
      holders.push(holder);
    }
    let beacon: THREE.Mesh | undefined;
    if (TALK_BACK_NPCS.has(id) || id === 'riddle_horse' || id === 'coat_check' || id === 'ice_cream_horse' || id === 'roof_smoker') {
      beacon = new THREE.Mesh(this.beaconGeo, this.beaconMat);
      beacon.position.set(pos.x, standY + 2.38, pos.z);
      beacon.visible = false;
      this.root.add(beacon);
    }
    this.npcs.push({
      id,
      floor,
      objects,
      holders,
      beacon,
      homes: holders.map((h) => h.position.clone()),
      targets: holders.map((h) => h.position.clone()),
      prevPos: holders.map((h) => h.position.clone()),
      retarget: holders.map(() => Math.random() * 4),
      seeds: holders.map((_, i) => i * 1.73 + seedBase),
      pos,
      line: 0,
    });
  }

  private closestHolder(npc: Npc, at: THREE.Vector3): number {
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < npc.holders.length; i++) {
      const h = npc.holders[i];
      const d = Math.hypot(h.position.x - at.x, h.position.z - at.z);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private talk(at: THREE.Vector3): void {
    if (state.ending || this.convo || this.replyActive || performance.now() < this.talkCooldownUntil) return;
    let best: Npc | null = null;
    let bestHolder = 0;
    let bestD = TALK_RANGE;
    for (const npc of this.npcs) {
      if (npc.floor !== state.floor) continue;
      const idx = this.closestHolder(npc, at);
      const h = npc.holders[idx];
      const dHolder = h ? Math.hypot(h.position.x - at.x, h.position.z - at.z) : xzDist(npc.pos, at);
      const d = Math.min(dHolder, xzDist(npc.pos, at) - (npc.id === 'herd' || npc.id === 'leather_choir' ? 1.2 : 0));
      if (d < bestD) {
        best = npc;
        bestHolder = idx;
        bestD = d;
      }
    }
    if (!best) {
      // Rare creatures (Lemur on floor 1, Chimp, Panda, Ghoul on floor 0) and rare unicorns.
      const py = state.floor * FLOOR_HEIGHT;
      if (this.specials.interact(at.x, at.z, py, TALK_RANGE)) return;
      const now = performance.now();
      if (now - this.unicornAt > 25000 && this.crowd.nearUnicorn(at.x, at.z, py, TALK_RANGE)) {
        this.unicornAt = now;
        bus.emit('item:consumed', { item: 'ice_cream' });
        bus.emit('heads:claim', { by: 'unicorn' });
        bus.emit('crowd:cheer', {});
        bus.emit('ui:say', { key: 'story:unicorn.blessing', seconds: 4.5 });
      }
      return;
    }
    this.talking = best;
    const npc = best;
    if (FOCUS.has(npc.id)) return this.startConvo(npc, bestHolder);
    const say = (key: string) => bus.emit('npc:talk', { npc: npc.id, lineId: `npcs:${npc.id}.${key}` });

    switch (npc.id) {
      case 'herd':
        say(state.passOuts > 0 ? 'warning' : `lines.${npc.line++ % 2}`);
        return bus.emit('ui:say', { key: 'story:herd.hint', seconds: 4 });
      default: {
        const lines = npcText[npc.id]?.lines ?? [];
        if (!lines.length) return;
        say(`lines.${npc.line++ % lines.length}`);
      }
    }
  }

  /** The leather choir: stand with them and the music opens up. */
  private choir(): void {
    const c = this.npcs.find((n) => n.id === 'leather_choir');
    if (!c) return;
    const near = c.floor === state.floor && xzDist(c.pos, this.player) < CHOIR_RANGE;
    if (near === this.choirNear) return;
    this.choirNear = near;
    bus.emit('music:choir', { near });
    if (near) bus.emit('npc:talk', { npc: 'leather_choir', lineId: 'npcs:leather_choir.lines.0' });
  }

  /** The 6 am cleaner wanders and mops. Wet floor: the horse slides. */
  private mop(dt: number): void {
    const cleaner = this.npcs.find((n) => n.id === 'cleaner');
    for (const p of this.puddles) {
      p.left -= dt;
      const mat = p.mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.min(0.55, p.left * 0.1);
      if (p.left <= 0) {
        this.root.remove(p.mesh);
        mat.dispose();
      }
    }
    this.puddles = this.puddles.filter((p) => p.left > 0);
    if (!cleaner || !state.started) return;
    // Pause patrol translation and mopping while talking so the cleaner stays in frame.
    if (this.convo?.npc === cleaner || this.focused?.npc === cleaner) return;
    // Shuffle back and forth along the bar.
    this.cleanerPhase += dt * 0.15;
    const h = cleaner.holders[0];
    const homeX = cellCenter(level.npcs.find((n) => n.id === 'cleaner')!.cell[0], 0).x;
    h.position.x = homeX + Math.sin(this.cleanerPhase) * 4;
    cleaner.pos.x = h.position.x;
    this.mopTimer -= dt;
    if (this.mopTimer > 0) return;
    this.mopTimer = MOP_EVERY;
    const seconds = 14;
    const radius = PUDDLE_RADIUS;
    const mesh = new THREE.Mesh(
      this.puddleGeo,
      new THREE.MeshStandardMaterial({ color: 0x8fb4d0, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(h.position.x, 0.02, h.position.z + 1);
    this.root.add(mesh);
    this.puddles.push({ mesh, left: seconds });
    bus.emit('floor:wet', { x: mesh.position.x, z: mesh.position.z, radius, seconds });
  }

  private updateGuide(dt: number): void {
    if (!this.guideVisible) return;
    this.guidePulse = Math.max(0, this.guidePulse - dt * 0.8);
    const want = this.player.clone().add(new THREE.Vector3(-1.2, 0, -0.8));
    this.guide.position.lerp(want, 1 - Math.exp(-2.5 * dt));
    this.guide.position.y = state.floor * FLOOR_HEIGHT + 0.4 + Math.sin(performance.now() / 600) * 0.12;
    this.guide.lookAt(this.player.x, this.guide.position.y, this.player.z);
    const solid = 0.12 + state.fragments.length * 0.13;
    // Forgetting: past trip 85 the guide fades away.
    const forget = Math.max(0, Math.min(1, (state.trip - 85) / 15));
    const opacity = Math.min(0.85, solid + this.guidePulse * 0.25) * (1 - forget * 0.9);
    const emissiveIntensity = 0.4 + this.guidePulse;
    this.guide.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        if (!m.transparent) {
          m.transparent = true;
          m.depthWrite = false;
          m.needsUpdate = true;
        }
        m.opacity = opacity;
        if ('emissiveIntensity' in m) (m as THREE.MeshStandardMaterial).emissiveIntensity = emissiveIntensity;
      }
    });
  }

  private checkSelfie(): void {
    if (this.selfieTaken || !state.started || state.ending) return;
    const t = this.npcs.find((n) => n.id === 'tourists');
    if (!t || t.floor !== state.floor || xzDist(t.pos, this.player) > SELFIE_RANGE) return;
    this.selfieTaken = true;
    this.talking = t;
    bus.emit('npc:talk', { npc: 'tourists', lineId: 'npcs:tourists.lines.0' });
    bus.emit('selfie:flash', { x: t.pos.x, z: t.pos.z });
    setTimeout(() => bus.emit('ui:say', { key: 'story:selfie_after', seconds: 3 }), 3500);
  }

  // ---------- Conversations: forced, face to face, like an old RPG ----------

  /** Stumble into an auto-talk NPC and they pull you into a conversation. Everyone else waits for Space. */
  private bumpInto(): void {
    if (this.guideWalk) return;
    const now = performance.now();
    for (const npc of this.npcs) {
      if (!AUTO_TALK.has(npc.id) || npc.floor !== state.floor) continue;
      const holderIndex = this.closestHolder(npc, this.player);
      const h = npc.holders[holderIndex];
      const d = h ? Math.hypot(h.position.x - this.player.x, h.position.z - this.player.z) : xzDist(npc.pos, this.player);
      if (d > REARM_RANGE && xzDist(npc.pos, this.player) > REARM_RANGE) this.disarmed.delete(npc);
      const range = npc.id === 'leather_choir' ? 2.2 : BUMP_RANGE;
      if (d < range && !this.disarmed.has(npc) && !this.convo && state.started && !state.ending && !state.inputLocked) {
        if (now - this.lastForcedAt < FORCED_COOLDOWN_MS) continue;
        this.lastForcedAt = now;
        this.startConvo(npc, holderIndex);
        return;
      }
    }
  }

  /** Pick the nearest eligible FOCUS regular in the player's zone within 25 m and send them walking over (#227). */
  private beginGuideNudge(step: FragmentId | 'exit'): void {
    if (!state.started || state.ending || this.convo || this.replyActive || state.inputLocked || this.guideWalk) {
      return;
    }
    const now = performance.now();
    if (now - this.lastForcedAt < FORCED_COOLDOWN_MS) return;

    const playerZone = zoneAtPos(this.player.x, this.player.z) ?? state.zone;
    let best: Npc | null = null;
    let bestHolder = 0;
    let bestD = GUIDE_MAX_DIST;
    for (const npc of this.npcs) {
      if (!FOCUS.has(npc.id) || GUIDE_EXCLUDED.has(npc.id)) continue;
      // #335: zones are 2D rects shared by both floors, so match the floor explicitly.
      if (npc.floor !== state.floor) continue;
      const idx = this.closestHolder(npc, this.player);
      const h = npc.holders[idx];
      if (!h) continue;
      if (zoneAtPos(h.position.x, h.position.z) !== playerZone) continue;
      const d = Math.hypot(h.position.x - this.player.x, h.position.z - this.player.z);
      if (d < bestD) {
        best = npc;
        bestHolder = idx;
        bestD = d;
      }
    }
    if (!best) return;
    const key = String(step);
    const seen = this.guideNudgeCounts.get(key) ?? 0;
    const nudgeIndex: 0 | 1 = seen === 0 ? 0 : 1;
    this.guideWalk = { npc: best, holderIndex: bestHolder, step, nudgeIndex, left: GUIDE_GIVE_UP_S, stuckS: 0 };
  }

  /** Walk the chosen regular toward the player at 3 m/s with wall collision, giving up early if blocked. */
  private stepGuideWalker(
    npc: Npc,
    i: number,
    o: THREE.Object3D,
    dt: number,
    archetype: DanceArchetype,
    cheering: boolean,
  ): void {
    const gw = this.guideWalk;
    if (!gw) return;
    gw.left -= dt;
    // #335: the walker only moves in x/z on its own floor; give up if the player changed floor.
    if (gw.left <= 0 || state.floor !== npc.floor || state.ending || this.convo || this.replyActive || state.inputLocked) {
      this.guideWalk = null;
      return;
    }
    const h = npc.holders[i];
    const prev = npc.prevPos[i];
    const dx = this.player.x - h.position.x;
    const dz = this.player.z - h.position.z;
    const d = Math.hypot(dx, dz);

    if (d <= GUIDE_TALK_DIST) {
      this.guideWalk = null;
      const now = performance.now();
      if (now - this.lastForcedAt < FORCED_COOLDOWN_MS) return;
      this.lastForcedAt = now;
      const key = String(gw.step);
      this.guideNudgeCounts.set(key, (this.guideNudgeCounts.get(key) ?? 0) + 1);
      if (gw.step !== 'exit') {
        bus.emit('map:reveal', { id: gw.step, level: gw.nudgeIndex === 0 ? 'area' : 'exact', by: 'guide' });
      }
      this.startConvo(npc, i, [`story:guide.${gw.step}.${gw.nudgeIndex}`]);
      return;
    }

    const startX = h.position.x;
    const startZ = h.position.z;
    const step = Math.min(d - GUIDE_TALK_DIST * 0.85, GUIDE_WALK_SPEED * dt);
    if (step > 0 && d > 1e-4) {
      h.position.x += (dx / d) * step;
      h.position.z += (dz / d) * step;
      resolveNpcCircle(this.colliders, h.position, NPC_COLLIDE_RADIUS, npc.floor);
    }
    const actualMove = Math.hypot(h.position.x - startX, h.position.z - startZ);
    if (step > 0.01 && actualMove < step * 0.35) {
      gw.stuckS += dt;
      if (gw.stuckS >= GUIDE_STUCK_S) {
        this.guideWalk = null;
        return;
      }
    } else {
      gw.stuckS = Math.max(0, gw.stuckS - dt * 2);
    }
    const moved = dt > 1e-4 ? Math.hypot(h.position.x - prev.x, h.position.z - prev.z) / dt : 0;
    prev.copy(h.position);
    o.position.set(0, 0, 0);
    o.rotation.z = 0;
    o.rotation.y = Math.atan2(dx, dz);
    const rig = bindRig(o);
    if (rig) {
      animateCharacter(rig, {
        dt,
        t: this.t,
        beatN: this.beatN,
        beatPulse: this.beatPulse,
        archetype,
        moveSpeed: moved,
        attentive: true,
        talking: false,
        cheer: cheering,
        finale: state.finale,
        seed: npc.seeds[i],
      });
    }
  }

  /** Regulars call out a short one-liner in passing so the club feels alive and invites Space talks. */
  private ambientGreet(): void {
    if (!state.started || state.ending || this.convo || this.replyActive || state.inputLocked) return;
    const now = performance.now();
    if (now - this.greetAt < 2600) return;
    for (const npc of this.npcs) {
      if (npc.id === 'bouncer' || npc.floor !== state.floor) continue;
      const lines = npcText[npc.id]?.lines ?? [];
      if (!lines.length) continue;
      if (now - (this.greetedAt.get(npc.id) ?? -1e9) < 9000) continue;
      const h = npc.holders[this.closestHolder(npc, this.player)];
      const d = h ? Math.hypot(h.position.x - this.player.x, h.position.z - this.player.z) : xzDist(npc.pos, this.player);
      if (d < GREET_RANGE) {
        this.greetAt = now;
        this.greetedAt.set(npc.id, now);
        this.talking = npc;
        bus.emit('npc:talk', { npc: npc.id, lineId: `npcs:${npc.id}.lines.${npc.line++ % lines.length}` });
        return;
      }
    }
  }

  private startConvo(npc: Npc, holderIndex = this.closestHolder(npc, this.player), overrideKeys?: string[]): void {
    if (this.convo || this.replyActive || state.ending) return;
    clearTimeout(this.riddleTimer);
    this.riddleTimer = 0;
    clearTimeout(this.replyTimer);
    this.replyTimer = 0;
    const { keys, after, keepFocus, immediateChoices } = overrideKeys
      ? { keys: overrideKeys, after: undefined, keepFocus: false, immediateChoices: false }
      : this.script(npc);
    if (!keys.length) return;
    this.convo = { npc, holderIndex, keys, i: 0, after, keepFocus, immediateChoices };
    this.focused = { npc, holderIndex };
    this.disarmed.add(npc);
    this.talking = npc;
    lock('talk');
    const h = npc.holders[holderIndex] ?? npc.holders[0];
    const o = npc.objects[holderIndex] ?? npc.objects[0];
    // Zero dance offset and turn the figure to face the player immediately so the camera frames them cleanly.
    if (o && h) {
      o.position.set(0, 0, 0);
      o.rotation.z = 0;
      o.rotation.y = Math.atan2(this.player.x - h.position.x, this.player.z - h.position.z);
    }
    // Eye height, so their eyes sit right in the middle of the frame.
    const face = (SIZES[npc.id]?.y ?? (HORSES.has(npc.id) ? 2.2 : 1.8)) - 0.32;
    bus.emit('npc:focus', { npc: npc.id, x: h.position.x, y: npc.floor * FLOOR_HEIGHT + face, z: h.position.z });
    this.sayLine();
    if (immediateChoices) this.endConvo(true);
  }

  /** What an NPC says, given where you are in the story. Some of it is true. Some of it isn't. */
  private script(npc: Npc): { keys: string[]; after?: () => void; keepFocus?: boolean; immediateChoices?: boolean } {
    const talk = (npcText[npc.id]?.talk as string[] | undefined) ?? [];
    const full = talk.map((_, i) => `talk.${i}`);
    const once = (keys: string[]) => {
      const first = !this.heard.has(npc.id);
      this.heard.add(npc.id);
      return first ? keys : keys.slice(-1);
    };
    if (TALK_BACK_NPCS.has(npc.id)) {
      const choices = (npcText[npc.id]?.choices as TalkChoiceEntry[] | undefined) ?? [];
      if (choices.length) {
        const first = !this.heard.has(npc.id);
        this.heard.add(npc.id);
        // Story flags beat fragment tiers: if the player holds a flag this NPC has `by_flag` lines for, those win.
        const flagged = this.flagLines(npc.id);
        const tier = flagged.length ? flagged : this.fragmentTier(npc.id);
        const base = full.length ? (first ? full : [full[full.length - 1]]) : ['lines.0'];
        // Repeat visits swap the last intro line for the fragment-tier lines, if the NPC has them.
        const keys = tier.length ? (first ? [...base, ...tier] : tier) : base;
        return {
          keys,
          keepFocus: true,
          immediateChoices: !first,
          after: () => this.openChoices(npc),
        };
      }
    }
    switch (npc.id) {
      case 'riddle_horse':
        if (this.riddleSolved) return { keys: ['riddle.right'] };
        // The bike riddle waits for your keys (4), phone (6) and left shoe (7) (#284).
        if (!state.fragments.includes(4) || !state.fragments.includes(6) || !state.fragments.includes(7)) {
          return { keys: ['talk.0', 'not_yet'] };
        }
        return { keys: once(full), after: () => bus.emit('riddle:show', {}), keepFocus: true };
      case 'coat_check':
        if (!state.fragments.includes(3)) return { keys: ['lines.0'] };
        if (state.fragments.includes(4)) return { keys: ['empty'] };
        // Ticket in, jacket out, keys in the pocket.
        return { keys: ['jacket'], after: () => bus.emit('fragment:claim', { id: 4 }) };
      case 'ice_cream_horse':
        return {
          keys: once(full.length ? full : ['lines.0']),
          after: () => {
            const now = performance.now();
            if (now - this.iceCreamNpcAt < 15000) return;
            this.iceCreamNpcAt = now;
            bus.emit('item:consumed', { item: 'ice_cream' });
            bus.emit('ui:say', { key: 'story:items.ice_cream', seconds: 3 });
          },
        };
      default: {
        // Optional `by_flag` in content: lines keyed by story flags the player holds. First matching flag wins.
        // Optional `by_fragments` in content: lines keyed by the fewest fragments needed. Repeat visits get only these.
        const flagged = this.flagLines(npc.id);
        const tier = flagged.length ? flagged : this.fragmentTier(npc.id);
        if (tier.length) {
          const first = !this.heard.has(npc.id);
          this.heard.add(npc.id);
          return { keys: first ? [...full, ...tier] : tier };
        }
        return { keys: once(full.length ? full : ['lines.0']) };
      }
    }
  }

  private openChoices(npc: Npc): void {
    if (state.ending) {
      this.focused = null;
      bus.emit('npc:unfocus', {});
      bus.emit('npc:silent', {});
      return;
    }
    const raw = (npcText[npc.id]?.choices as TalkChoiceEntry[] | undefined) ?? [];
    if (!raw.length) {
      this.focused = null;
      bus.emit('npc:unfocus', {});
      bus.emit('npc:silent', {});
      return;
    }
    const choices = raw.map((c, i) => ({
      id: c.id,
      textKey: `npcs:${npc.id}.choices.${i}.text` as TextKey,
      used: this.usedChoices.has(`${npc.id}:${c.id}`),
    }));
    bus.emit('npc:choices', { npc: npc.id, choices });
  }

  private handleChoicePicked(npcId: NpcId, choiceId: string, index: number): void {
    if (state.ending) return;
    const npc = this.npcs.find((n) => n.id === npcId);
    const raw = (npcText[npcId]?.choices as TalkChoiceEntry[] | undefined) ?? [];
    const choice = raw[index];
    if (!npc || !choice) {
      this.focused = null;
      bus.emit('npc:unfocus', {});
      bus.emit('npc:silent', {});
      return;
    }

    const actionKey = `${npcId}:${choiceId}`;
    const alreadyUsed = this.usedChoices.has(actionKey);
    let lineId: TextKey = `npcs:${npcId}.choices.${index}.${alreadyUsed && choice.reply_used ? 'reply_used' : 'reply'}`;

    if (npcId === 'drag_oracle' && choiceId === 'next') {
      const step = this.nextStep();
      lineId = `npcs:drag_oracle.choices.0.next_${step}`;
    }
    if (choice.effect && !alreadyUsed) {
      this.usedChoices.add(actionKey);
      if (choice.sets) this.storyFlags.add(choice.sets);
      const roll = choice.chance === undefined || Math.random() < choice.chance;
      const effect = roll ? choice.effect : choice.otherwise;
      if (effect) this.pendingOutcome = { effect: effect === 'chaos' ? CHAOS[Math.floor(Math.random() * CHAOS.length)] : effect, npc };
    }

    this.talking = npc;
    this.replyActive = true;
    lock('talk');
    bus.emit('npc:talk', { npc: npcId, lineId });
    clearTimeout(this.replyTimer);
    this.replyTimer = window.setTimeout(() => this.closeReply(), 3800);
  }

  private nextStep(): NextStep {
    return MEMORY_ORDER.find((id) => !state.fragments.includes(id)) ?? 'done';
  }

  /** Apply the outcome of the last talk-back pick, once, and tell the player what happened. */
  private flushOutcome(): void {
    const o = this.pendingOutcome;
    this.pendingOutcome = null;
    if (!o || state.ending) return;
    const step = this.nextStep();
    const say = (key: TextKey, seconds = 3.5) => bus.emit('ui:say', { key, seconds });
    switch (o.effect) {
      case 'sober':
        state.trip = Math.max(0, state.trip - 12);
        bus.emit('trip:changed', { trip: state.trip });
        return say('story:talk_outcomes.sober');
      case 'trip_up':
        // Never straight to a blackout: a bad tip should hurt, not end the run.
        if (state.trip < 90) state.trip = Math.min(90, state.trip + 12);
        bus.emit('trip:changed', { trip: state.trip });
        return say('story:talk_outcomes.trip_up');
      case 'mate':
        bus.emit('item:spawn', { item: 'mate', x: o.npc.pos.x + 1.2, z: o.npc.pos.z + 1.0 });
        return say('story:talk_outcomes.mate');
      case 'brain_freeze':
        bus.emit('item:consumed', { item: 'ice_cream' });
        return say('story:talk_outcomes.brain_freeze');
      case 'cheer':
        bus.emit('crowd:cheer', {});
        return say('story:talk_outcomes.cheer');
      case 'hint': {
        const k = String(step);
        if (k in story.talk_hints) return say(`story:talk_hints.${k}`, 5);
        if (k in story.guide) return say(`story:guide.${k}.0`, 5);
        return say('story:talk_hints.5', 5);
      }
      case 'lie': {
        const k = String(step);
        if (k in story.talk_lies) return say(`story:talk_lies.${k}`, 5);
        return say(step === 6 ? 'story:talk_lies.1' : 'story:talk_lies.3', 5);
      }
      case 'snitch':
        bus.emit('selfie:flash', { x: this.player.x, z: this.player.z });
        return say('story:talk_outcomes.snitch');
      // No teleports from conversations (Dee, 30 Nov): they read as a bug. Shortcut = a true hint, wrong way = a lie.
      case 'shortcut': {
        const k = String(step);
        if (k in story.talk_hints) return say(`story:talk_hints.${k}`, 5);
        return say('story:talk_hints.5', 5);
      }
      case 'wrong_way': {
        const k = String(step);
        if (k in story.talk_lies) return say(`story:talk_lies.${k}`, 5);
        return say('story:talk_lies.3', 5);
      }
      case 'chaos':
        return say('story:talk_outcomes.nothing');
      case 'stamp':
        return grantGuestStamp(o.npc.id);
    }
  }

  private closeReply(): void {
    this.flushOutcome();
    if (!this.replyActive && !this.replyTimer) return;
    clearTimeout(this.replyTimer);
    this.replyTimer = 0;
    this.replyActive = false;
    this.focused = null;
    this.focusLookTarget = null;
    this.talkCooldownUntil = performance.now() + 250;
    unlock('talk');
    bus.emit('npc:unfocus', {});
    bus.emit('npc:silent', {});
  }

  /** Tell the bus when a talkable NPC or a unicorn comes into or leaves range. Only sends on change. */
  private announceNear(): void {
    const p = this.player;
    const py = state.floor * FLOOR_HEIGHT;
    let near = false;
    let talk = false;
    if (state.started && !state.ending && !this.convo) {
      for (const npc of this.npcs) {
        if (npc.floor !== state.floor) continue;
        const h = npc.holders[this.closestHolder(npc, p)];
        const dHolder = h ? Math.hypot(h.position.x - p.x, h.position.z - p.z) : xzDist(npc.pos, p);
        const d = Math.min(dHolder, xzDist(npc.pos, p) - (npc.id === 'herd' || npc.id === 'leather_choir' ? 1.2 : 0));
        if (d < TALK_RANGE) {
          near = true;
          if (!AUTO_TALK.has(npc.id)) talk = true;
        }
      }
      if (!talk && (this.specials.near(p.x, p.z, py, TALK_RANGE) || this.crowd.nearUnicorn(p.x, p.z, py, TALK_RANGE))) {
        near = true;
        talk = true;
      }
    }
    if (near !== this.wasNear || talk !== this.wasTalk) {
      this.wasNear = near;
      this.wasTalk = talk;
      bus.emit('player:near', { by: 'npc', near, kind: talk ? 'talk' : undefined });
    }
    const uni = state.started && this.crowd.nearUnicorn(p.x, p.z, py, UNICORN_HEAR_RANGE);
    if (uni !== this.wasNearUnicorn) {
      this.wasNearUnicorn = uni;
      bus.emit('unicorn:near', { near: uni });
    }
  }

  /** Keys for the highest `by_fragments` tier the player has reached, or none. */
  private fragmentTier(id: NpcId): string[] {
    const tiers = npcText[id]?.by_fragments as Record<string, string[]> | undefined;
    if (!tiers) return [];
    const have = state.fragments.length;
    const min = Object.keys(tiers).map(Number).filter((n) => n <= have).sort((a, b) => b - a)[0];
    if (min === undefined) return [];
    return tiers[String(min)].map((_, i) => `by_fragments.${min}.${i}`);
  }

  /** Keys for the first `by_flag` entry whose story flag the player holds, or none. First matching flag in object order wins. */
  private flagLines(id: NpcId): string[] {
    const byFlag = npcText[id]?.by_flag as Record<string, string[]> | undefined;
    if (!byFlag) return [];
    for (const flag of Object.keys(byFlag)) {
      if (!this.storyFlags.has(flag)) continue;
      return byFlag[flag].map((_, i) => `by_flag.${flag}.${i}`);
    }
    return [];
  }

  private sayLine(): void {
    const c = this.convo;
    if (!c) return;
    const raw = c.keys[c.i];
    const lineId = raw.includes(':') ? raw : `npcs:${c.npc.id}.${raw}`;
    bus.emit('npc:talk', { npc: c.npc.id, lineId });
  }

  private nextLine(): void {
    const c = this.convo;
    if (!c) return;
    c.i++;
    if (c.i >= c.keys.length) return this.endConvo(true);
    this.sayLine();
  }

  private endConvo(finished: boolean): void {
    clearTimeout(this.riddleTimer);
    this.riddleTimer = 0;
    const c = this.convo;
    if (!c) return;
    this.convo = null;
    unlock('talk');
    if (finished && c.keepFocus) return c.after?.();
    this.focused = null;
    bus.emit('npc:unfocus', {});
    bus.emit('npc:silent', {});
    if (finished) c.after?.();
  }

  private riddleAnswered(correct: boolean): void {
    const horse = this.npcs.find((n) => n.id === 'riddle_horse');
    if (!horse) return;
    this.talking = horse;
    bus.emit('npc:talk', { npc: 'riddle_horse', lineId: `npcs:riddle_horse.riddle.${correct ? 'right' : 'wrong'}` });
    // Let his answer land in your face, then let go.
    clearTimeout(this.riddleTimer);
    this.riddleTimer = window.setTimeout(() => {
      this.riddleTimer = 0;
      if (this.convo) return;
      this.focused = null;
      bus.emit('npc:unfocus', {});
      bus.emit('npc:silent', {});
    }, 3000);
    if (correct) {
      this.riddleSolved = true;
      bus.emit('fragment:claim', { id: 5 });
    } else if (!this.riddleMateSpawned) {
      // The long way, with a bonus Mate on the floor next to him.
      this.riddleMateSpawned = true;
      bus.emit('item:spawn', { item: 'mate', x: horse.pos.x - 1.6, z: horse.pos.z - 1 });
    }
  }

  private inHerdLine(x: number, z: number): boolean {
    const herd = this.npcs.find((n) => n.id === 'herd');
    if (!herd || herd.floor !== state.floor) return false;
    return Math.abs(z - herd.pos.z) < 2.6 && Math.abs(x - herd.pos.x) < 6.5;
  }

  /** An animal guest nearby says something crazy, at most every 4.5 s. */
  private animalBark(x: number, z: number): void {
    if (!state.started || state.ending || this.convo) return;
    const now = performance.now();
    if (now - this.animalBarkAt < 4500) return;
    if (this.crowd.animalNear(x, z, 4.2) === 0) return;
    this.animalBarkAt = now;
    bus.emit('ui:say', { key: `story:animals.lines.${Math.floor(Math.random() * 6)}`, seconds: 3 });
  }

  private herdHint(): void {
    if (this.herdSynced || !this.inHerdLine(this.player.x, this.player.z)) return;
    const now = performance.now();
    if (now - this.herdHintAt < 20000) return;
    this.herdHintAt = now;
    bus.emit('ui:say', { key: 'story:herd.hint', seconds: 4 });
  }

  private stomp(x: number, z: number, time: number): void {
    if (this.herdSynced || !this.inHerdLine(x, z)) return;
    const streak = this.herd.stomp(time);
    if (streak === 0) {
      if (time - this.herdMissAt > 3000) {
        this.herdMissAt = time;
        bus.emit('ui:say', { key: 'story:herd.miss', seconds: 2 });
      }
      return;
    }
    if (streak < HERD_STOMPS) return;
    this.herdSynced = true;
    bus.emit('herd:synced', {});
    bus.emit('crowd:cheer', {});
    bus.emit('ui:say', { key: 'story:herd.synced', seconds: 4 });
  }
}
