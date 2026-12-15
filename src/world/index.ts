// World: level, collisions, zones, pickups, checkpoints, the exit. Issues #9 and #11.
// Talks to other systems only through the bus. game-boot calls update() and resolve().
import * as THREE from 'three';
import { bus, state, cellCenter, CELL, FLOOR_HEIGHT, ROOF_FLOOR, type FragmentId, type ItemId } from '../contracts';
import { level as levelData, story, debug } from '../data';
import { placeModel, loadModel } from '../look/models';
import { buildPickupProp, buildKeysProp } from './pickup-props';
import { buildLevel, resolveCircle, cellOnDanceFloor, colliderBlocksBody, colliderBlocksSegment, iceCreamSpot, type BuiltLevel } from './level';
import { buildGalleries, type Galleries } from './galleries';
import { buildPanorama, type Panorama } from './panorama';
import { buildRoof, type RoofTerrace } from './roof';
import { Darkroom, darkroomData, darkroomWalkable } from './darkroom';
import { startLostSocks } from './quests/lost_socks';
import { Patrols } from './patrols';
import { Sunlight } from './sunlight';

/** Panorama Bar shutters open after this much play time. */
const SHUTTERS_AFTER = 600;
const DOOR_RANGE = 1.5;

const GRAB_RANGE = 2.2;
const EXIT_RANGE = 2.4;
/** Memory 6 (phone, #284): upstairs on the Panorama Bar south gallery (floor 1, in front of the lit window, clear of stairs). */
const FRAGMENT_6_SPOT = { x: 51.5, z: 51.2, floor: 1 };
/** Memory 7 (left shoe, #284): deep unused dead-end tile [15, 13] in levels/darkroom.json (past shifter wall b). */
const FRAGMENT_7_TILE: [number, number] = [15, 13];

/** Second-floor (9 m galleries, catwalk, upstairs Panorama Bar) collectibles: verified inside walkable deck bounds. */
const FLOOR1_PICKUPS: { item: ItemId; x: number; z: number }[] = [
  // West balcony (x: 6.5..12.5, z: 12..53.5)
  { item: 'mate', x: 9.5, z: 17.0 },
  { item: 'bag', x: 7.4, z: 32.0 },
  { item: 'mate', x: 7.2, z: 51.2 },
  // Catwalk bridge (x: 12.5..59.5, z: 26..30.5, clear of pillars at x=21 & x=45)
  { item: 'mate', x: 15.5, z: 29.0 },
  { item: 'bag', x: 33.0, z: 28.5 },
  { item: 'bag', x: 53.5, z: 28.5 },
  // East balcony (x: 59.5..65.5, z: 12..53.5)
  { item: 'bag', x: 62.5, z: 18.0 },
  { item: 'mate', x: 62.5, z: 38.0 },
  { item: 'bag', x: 62.5, z: 49.5 },
  // South balcony & upstairs Panorama Bar (x: 6.5..65.5, z: 47.5..53.5, stairs land at x=25.5..29.1)
  { item: 'bag', x: 20.0, z: 50.5 },
  // Clear of the phase C washroom (x 26.6–35.2, z 50.2–53.3), smoking room, and alcoves.
  { item: 'mate', x: 30.4, z: 49.15 },
  { item: 'bag', x: 44.8, z: 49.15 },
  { item: 'mate', x: 57.1, z: 49.15 },
];

interface Pickup {
  kind: 'fragment' | 'item';
  fragment?: FragmentId;
  item?: ItemId;
  object: THREE.Object3D;
  /** How many more grabs slip before it sticks. */
  slips: number;
  baseY: number;
  floor: number;
  hinted: boolean;
}

interface PopAnim {
  object: THREE.Object3D;
  startY: number;
  age: number;
  hold: number;
  duration: number;
}

/** Prop GLB names actually shipped in public/models/; add names here when Emma exports them to avoid 404s. */
const SHIPPED_PROP_MODELS = new Set<string>();

function disposePerPickup(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child instanceof THREE.Sprite || child instanceof THREE.Mesh) && child.userData.disposeMat) {
      (child.material as THREE.Material).dispose();
    }
    if (child instanceof THREE.Mesh && child.userData.disposeGeo) {
      child.geometry.dispose();
    }
  });
}

export class World {
  readonly level: BuiltLevel;
  readonly root: THREE.Group;
  private galleries: Galleries;
  private pano: Panorama;
  private roof: RoofTerrace;
  /** The darkroom maze east of the toilets (levels/darkroom.json). */
  readonly darkroom: Darkroom;
  private pickups: Pickup[] = [];
  /** Pop-up & scale-out animations on consumed pickups and the coat-check keys reveal (#281). */
  private popping: PopAnim[] = [];
  /** Respawn queue: taken Mate and hoof bags randomize and regenerate elsewhere in the club. */
  private pendingRespawns: { item: ItemId; left: number }[] = [];
  private roofMateLeft = -1;
  private openFloor0Spots: { x: number; z: number }[] = [];
  private exitPos: { x: number; z: number } | null = null;
  private exitDone = false;
  private gateOpen = false;
  private gateHintAt = -99;
  private iceCreamAt = -99;
  private t = 0;
  private player = new THREE.Vector3();
  private playerY = 0;
  private wasNear = false;
  private beam: THREE.Mesh | null = null;
  private patrols: Patrols;
  private sunlight: Sunlight;
  private playTime = debug.time;
  private shuttersOpen = false;
  private morning: THREE.SpotLight;
  private doorPos: { x: number; z: number } | null = null;
  private doorAt = -99;
  private djScreen: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } | null = null;

  constructor() {
    this.level = buildLevel(levelData);
    this.root = this.level.root;
    this.player.set(this.level.start.x, 0, this.level.start.z);

    // Walkable 9 m mezzanine galleries, catwalk bridge, and monumental steel staircase.
    this.galleries = buildGalleries(levelData);
    this.root.add(this.galleries.root);

    // Panorama Bar: a real room on the 9 m south gallery (floor 1), grid in levels/level1_floor1.json.
    this.pano = buildPanorama();
    this.root.add(this.pano.root);

    // Floor 2 (18 m): open-air sunrise roof terrace above Panorama Bar (#237).
    this.roof = buildRoof();
    this.root.add(this.roof.root);

    // The darkroom maze under the dance floor, through the Garderobe door cell [2, 5].
    this.darkroom = new Darkroom();
    this.root.add(this.darkroom.root);
    startLostSocks(this.root);

    const frag1Cells = this.level.cells.get('fragment_1') ?? [];
    for (const [col, row] of frag1Cells) {
      this.addPickup({ kind: 'fragment', fragment: 1, slips: 2 }, 'prop_glasses', { x: 0.45, y: 0.12, z: 0.18 }, 0x9fe8ff, col, row);
    }
    const frag3Cells = this.level.cells.get('fragment_3') ?? [];
    for (const [col, row] of frag3Cells) {
      this.addPickup({ kind: 'fragment', fragment: 3, slips: 0 }, 'prop_ticket', { x: 0.3, y: 0.45, z: 0.05 }, 0xffe08a, col, row);
    }
    // Memory 6: your phone on the Panorama Bar gallery (floor 1, #284).
    this.addPickupAt(
      { kind: 'fragment', fragment: 6, slips: 0 },
      'prop_phone',
      { x: 0.28, y: 0.08, z: 0.5 },
      0x6ce8ff,
      FRAGMENT_6_SPOT.x,
      FRAGMENT_6_SPOT.z,
      FRAGMENT_6_SPOT.floor,
    );
    // Memory 7: your left shoe in a deep dead end of the darkroom labyrinth (floor 0, #284).
    const shoeX = darkroomData.originX + FRAGMENT_7_TILE[0] * darkroomData.tile + darkroomData.tile / 2;
    const shoeZ = darkroomData.originZ + FRAGMENT_7_TILE[1] * darkroomData.tile + darkroomData.tile / 2;
    this.addPickupAt(
      { kind: 'fragment', fragment: 7, slips: 0 },
      'prop_shoe',
      { x: 0.24, y: 0.3, z: 0.56 },
      0xffc6a8,
      shoeX,
      shoeZ,
      0,
    );
    for (const [col, row] of this.level.cells.get('mate') ?? []) {
      this.addPickup({ kind: 'item', item: 'mate', slips: 0 }, 'prop_mate', { x: 0.14, y: 0.45, z: 0.14 }, 0xffb300, col, row);
    }
    // Hoof bags: small square packets scattered all over the club, more common than mate.
    for (const [col, row] of this.level.cells.get('hoof_bag') ?? []) {
      this.addPickup({ kind: 'item', item: 'bag', slips: 0 }, 'prop_bag', { x: 0.12, y: 0.05, z: 0.12 }, 0xffb300, col, row);
    }
    // Collect all open walkable ground-floor cells for randomized Mate / hoof-bag regeneration.
    for (const key of ['hall_floor', 'mate', 'hoof_bag']) {
      for (const [col, row] of this.level.cells.get(key) ?? []) {
        if (cellOnDanceFloor(this.level.data, col, row)) continue;
        this.openFloor0Spots.push(cellCenter(col, row));
      }
    }
    // Second-floor collectibles on the 9 m galleries, catwalk, and upstairs Panorama Bar.
    for (const spot of FLOOR1_PICKUPS) {
      const isMate = spot.item === 'mate';
      this.addPickupAt(
        { kind: 'item', item: spot.item, slips: 0 },
        isMate ? 'prop_mate' : 'prop_bag',
        isMate ? { x: 0.14, y: 0.45, z: 0.14 } : { x: 0.12, y: 0.05, z: 0.12 },
        0xffb300,
        spot.x,
        spot.z,
        1,
      );
    }
    // Roof terrace (floor 2): Club Mate in the cooler by the railing (#237).
    this.addPickupAt(
      { kind: 'item', item: 'mate', slips: 0 },
      'prop_mate',
      { x: 0.14, y: 0.45, z: 0.14 },
      0xffb300,
      this.roof.mateSpot.x,
      this.roof.mateSpot.z,
      this.roof.mateSpot.floor,
    );
    const exit = this.level.cells.get('exit_door')?.[0];
    if (exit) {
      const c = cellCenter(exit[0], exit[1]);
      this.exitPos = { x: c.x, z: c.z + 1 };
    }

    // Security and Sunday morning sunlight patches (#245).
    this.patrols = new Patrols(this.level, this.level.data.patrols ?? []);
    this.root.add(this.patrols.root);
    this.sunlight = new Sunlight();
    this.root.add(this.sunlight.root);

    // Front door: the bouncer never lets you out this way.
    const door = this.level.cells.get('front_door')?.[0];
    if (door) {
      const c = cellCenter(door[0], door[1]);
      this.doorPos = { x: c.x + CELL / 2, z: c.z };
    }

    // Morning light for when the shutters go up. Created now at zero, so the light count never changes.
    this.morning = new THREE.SpotLight(0xffd9a0, 0, 40, Math.PI / 4, 0.8);
    this.morning.position.set(5 * CELL, 8, 13.5 * CELL);
    this.morning.target.position.set(5 * CELL, 0, 10 * CELL);
    this.root.add(this.morning, this.morning.target);

    // DJ booth screen with the track names. Unreadable until you find your glasses.
    const booth = this.level.data.markers?.dj_booth;
    if (booth) {
      const c = cellCenter(booth[0], booth[1]);
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 160;
      const texture = new THREE.CanvasTexture(canvas);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.8), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
      const boothY = cellOnDanceFloor(this.level.data, booth[0], booth[1]) ? FLOOR_HEIGHT : 0;
      screen.position.set(c.x, boothY + 2.2, c.z - 0.6);
      screen.rotation.x = -0.5;
      this.root.add(screen);
      this.djScreen = { canvas, texture };
      this.drawDjScreen(false);
    }
    bus.on('fragment:found', ({ id }) => {
      if (id === 1) this.drawDjScreen(true);
    });

    bus.on('player:moved', ({ x, z }) => this.player.set(x, 0, z));
    // Announce every mapped memory spot on start: pickups (1, 3, 6, 7) plus NPC-held spots (4 coat check, 5 riddle horse).
    bus.on('game:start', () => {
      for (const pu of this.pickups) this.announceSpot(pu);
      const coatNpc = this.level.data.npcs.find((n) => n.id === 'coat_check');
      if (coatNpc) {
        const c = cellCenter(coatNpc.cell[0], coatNpc.cell[1]);
        bus.emit('fragment:spot', { id: 4, x: c.x, z: c.z, floor: 0 });
      }
      const riddleNpc = this.level.data.npcs.find((n) => n.id === 'riddle_horse');
      if (riddleNpc) {
        const c = cellCenter(riddleNpc.cell[0], riddleNpc.cell[1]);
        bus.emit('fragment:spot', { id: 5, x: c.x, z: c.z, floor: 0 });
      }
    });
    bus.on('player:grab', ({ x, z }) => this.grab(x, z));
    bus.on('player:respawn', ({ zone }) => {
      if (zone === 'roof_terrace') {
        if (state.floor !== ROOF_FLOOR) {
          state.floor = ROOF_FLOOR;
          bus.emit('player:floor', { floor: ROOF_FLOOR });
        }
        bus.emit('player:teleport', this.roof.spawnSpot);
        return;
      }
      const cell = this.level.data.spawns[zone];
      const floor = cell && cellOnDanceFloor(this.level.data, cell[0], cell[1]) ? 1 : 0;
      if (state.floor !== floor) {
        state.floor = floor;
        bus.emit('player:floor', { floor });
      }
      const p = this.level.spawn(zone);
      bus.emit('player:teleport', p);
    });
    bus.on('item:spawn', ({ item, x, z }) => {
      const isMate = item === 'mate';
      this.addPickupAt(
        { kind: 'item', item, slips: 0 },
        isMate ? 'prop_mate' : 'prop_bag',
        isMate ? { x: 0.14, y: 0.45, z: 0.14 } : { x: 0.12, y: 0.05, z: 0.12 },
        0xffb300,
        x,
        z,
        state.floor,
      );
    });
    bus.on('riddle:answered', ({ correct }) => {
      if (correct) this.openGate();
    });
    bus.on('quest:done', ({ id }) => {
      if (id === 'toilet_phone') this.openGate();
    });
    bus.on('herd:synced', () => this.showTicketBeam());
    bus.on('fragment:found', ({ id }) => {
      if (id === 4) this.spawnKeysReveal();
    });
  }

  /** Collision for the horse on floor 0, the stairs, the 9 m galleries, or the 18 m roof terrace. Mutates pos. */
  resolve(pos: THREE.Vector3, radius: number, floor = state.floor, y = 0): void {
    this.playerY = y;
    if (y < 0.5) {
      resolveCircle(this.level.colliders, pos, radius, y);
      this.darkroom.resolve(pos, radius);
    } else if (y >= 8.7) {
      resolveCircle(this.level.colliders, pos, radius, y);
    }
    if (this.roof.handles(floor, y)) {
      this.roof.resolve(pos, radius, floor, y);
      return;
    }
    this.galleries.resolve(pos, radius, floor, y);
    this.roof.resolveFloor1(pos, radius, floor, y);
    // Upstairs room walls (Panorama Bar) only block once you are up on the deck.
    if (floor >= 1 || y >= 8.7) resolveCircle(this.pano.colliders, pos, radius);
  }

  /**
   * Stairs and the ramp win while you are between floors. A horse already inside the maze
   * stays at y = 0 even though that footprint sits under the dance floor.
   */
  elevationAt(x: number, z: number, currentFloor: number, currentY: number): { floor: number; y: number } {
    const r = this.roof.elevationAt(x, z, currentFloor, currentY);
    if (r) {
      this.playerY = r.y;
      return r;
    }
    const g = this.galleries.elevationAt(x, z, currentFloor, currentY);
    if (g.y > 0.05 && g.y < FLOOR_HEIGHT - 0.05) {
      this.playerY = g.y;
      return g;
    }
    if (currentY < 3 && darkroomWalkable(x, z)) {
      this.playerY = 0;
      return { floor: 0, y: 0 };
    }
    this.playerY = g.y;
    return g;
  }

  /**
   * Pull a camera target `to` forward along the ray from `from` so it never sits inside or behind a wall,
   * and keep it above the active floor. Mutates `to`.
   */
  clipCamera(from: THREE.Vector3, to: THREE.Vector3, margin = 0.35, minFloorY = 0): void {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const minY = Math.min(from.y, to.y);
    let bestT = 1;
    if (dx * dx + dz * dz > 1e-6) {
      for (const c of this.level.colliders) {
        if (!c.enabled || !colliderBlocksSegment(c, from.y, to.y)) continue;
        const t = rayBox2D(from.x, from.z, dx, dz, c.minX - margin, c.maxX + margin, c.minZ - margin, c.maxZ + margin);
        if (t !== null && t < bestT) bestT = t;
      }
      if (minY < this.darkroom.wallHeight && this.darkroom.contains(from.x, from.z, 8)) {
        for (const c of this.darkroom.colliders) {
          if (!c.enabled || c.height < minY) continue;
          const t = rayBox2D(from.x, from.z, dx, dz, c.minX - margin, c.maxX + margin, c.minZ - margin, c.maxZ + margin);
          if (t !== null && t < bestT) bestT = t;
        }
      }
    }
    if (bestT < 1) {
      const clamped = Math.max(0.05, bestT);
      to.x = from.x + dx * clamped;
      to.z = from.z + dz * clamped;
    }
    const tall = this.level.colliders.filter((c) => c.enabled && colliderBlocksSegment(c, from.y, to.y));
    resolveCircle(tall, to, margin);
    if (minY < this.darkroom.wallHeight) this.darkroom.resolve(to, margin);
    const floorCap = Math.max(0.45, minFloorY + 0.45);
    if (to.y < floorCap) to.y = floorCap;
  }

  update(dt: number, cameraPos: THREE.Vector3, useCutaway = false): void {
    this.t += dt;
    const p = this.player;
    this.announceNear();
    this.darkroom.update(dt);
    this.roof.update(dt, p, state.floor, this.playerY);

    // Zones. Floor 2 is always roof_terrace; upstairs in Panorama Bar is panorama_bar; anywhere else
    // on floor 1 the hall zone below still applies.
    const zone =
      state.floor >= ROOF_FLOOR
        ? 'roof_terrace'
        : state.floor >= 1 && this.pano.contains(p.x, p.z)
          ? 'panorama_bar'
          : this.level.zoneAt(p.x, p.z);
    if (zone && zone !== state.zone && !state.ending) {
      state.zone = zone;
      bus.emit('zone:entered', { zone });
    }

    // Pickups bob and spin so they read in the dark. Works on both ground floor and 9 m galleries.
    for (const pu of this.pickups) {
      pu.object.rotation.y += dt * 0.9;
      pu.object.position.y = pu.baseY + Math.sin(this.t * 3 + pu.object.position.x * 0.3) * 0.08;
      if (state.floor === pu.floor && pu.kind === 'item' && !pu.hinted && dist(pu.object.position, p) < 2.5) {
        pu.hinted = true;
        bus.emit('ui:say', { key: pu.item === 'bag' ? 'story:items.bag_found' : 'story:items.mate_found', seconds: 3 });
      }
    }

    // Pop-up (+0.4 m) & scale-to-0 over 0.3 s on consumed pickups and the coat-check keys reveal (#281).
    for (let i = this.popping.length - 1; i >= 0; i--) {
      const a = this.popping[i];
      a.age += dt;
      a.object.rotation.y += dt * 3.2;
      if (a.age <= a.hold) {
        a.object.position.y = a.startY + Math.sin(this.t * 4) * 0.06;
        continue;
      }
      const k = Math.min(1, (a.age - a.hold) / a.duration);
      a.object.position.y = a.startY + k * 0.4;
      a.object.scale.setScalar(Math.max(0.001, 1 - k));
      if (k >= 1) {
        this.root.remove(a.object);
        disposePerPickup(a.object);
        this.popping.splice(i, 1);
      }
    }

    // Regenerate consumed Mate and hoof bags at fresh random locations across both floors.
    if (state.started && !state.ending && this.pendingRespawns.length) {
      for (let i = this.pendingRespawns.length - 1; i >= 0; i--) {
        this.pendingRespawns[i].left -= dt;
        if (this.pendingRespawns[i].left <= 0) {
          const { item } = this.pendingRespawns.splice(i, 1)[0];
          this.spawnRandomItem(item);
        }
      }
    }
    if (state.started && !state.ending && this.roofMateLeft > 0) {
      this.roofMateLeft -= dt;
      if (this.roofMateLeft <= 0) {
        this.roofMateLeft = -1;
        this.addPickupAt(
          { kind: 'item', item: 'mate', slips: 0 },
          'prop_mate',
          { x: 0.14, y: 0.45, z: 0.14 },
          0xffb300,
          this.roof.mateSpot.x,
          this.roof.mateSpot.z,
          this.roof.mateSpot.floor,
        );
      }
    }

    // Club Mate is picked up by walking into it (on any floor). Hoof bags are Space-only (grab), like fragments:
    // they punish you, so they should never fire by accident on the crowded floor.
    if (!state.ending && state.started && !state.inputLocked) {
      let nearest: Pickup | null = null;
      let nearestD = 1.25;
      for (const pu of this.pickups) {
        if (pu.floor !== state.floor || pu.kind !== 'item' || pu.item !== 'mate') continue;
        const d = dist(pu.object.position, p);
        if (d < nearestD) {
          nearest = pu;
          nearestD = d;
        }
      }
      if (nearest) this.consume(nearest);
    }

    // Gate hint.
    const gate = this.level.gates.get('gate_shortcut');
    if (state.floor === 0 && gate && !this.gateOpen && dist(gate.object.position, p) < 2.6 && this.t - this.gateHintAt > 10) {
      this.gateHintAt = this.t;
      bus.emit('ui:say', { key: 'story:gate.locked', seconds: 4 });
    }
    if (gate && this.gateOpen && gate.object.position.y < 3.2) {
      gate.object.position.y = Math.min(3.2, gate.object.position.y + dt * 1.5);
    }

    // Exit.
    if (state.floor === 0 && this.exitPos && !this.exitDone && !state.ending) {
      const dx = p.x - this.exitPos.x;
      const dz = p.z - this.exitPos.z;
      if (dx * dx + dz * dz < EXIT_RANGE * EXIT_RANGE) {
        this.exitDone = true;
        bus.emit('exit:reached', {});
      }
    }

    if (this.beam) (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(this.t * 4) * 0.05;

    // Front door.
    if (state.floor === 0 && this.doorPos && !state.ending && Math.hypot(p.x - this.doorPos.x, p.z - this.doorPos.z) < DOOR_RANGE && this.t - this.doorAt > 1.5) {
      this.doorAt = this.t;
      bus.emit('door:refused', {});
      bus.emit('player:teleport', { x: this.doorPos.x + 3, z: this.doorPos.z });
    }

    // Morning.
    if (state.started && !state.ending) this.playTime += dt;
    if (!this.shuttersOpen && this.playTime > SHUTTERS_AFTER) {
      this.shuttersOpen = true;
      bus.emit('shutters:open', {});
    }
    if (this.shuttersOpen) {
      this.morning.intensity = Math.min(900, this.morning.intensity + dt * 200);
      for (const o of this.root.children) {
        if (o.name === 'panorama_shutter' && o.position.y < 9) o.position.y += dt * 1.2;
      }
    }

    // Sunday sunlight patches + patrols (each guard checks state.floor against its own floor).
    const inSun = this.sunlight.update(dt, p);
    this.patrols.update(dt, p, inSun);
    this.cutaway(dt, cameraPos, useCutaway);
  }

  private drawDjScreen(sharp: boolean): void {
    if (!this.djScreen) return;
    const { canvas, texture } = this.djScreen;
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#050805';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#22ff66';
    g.font = '600 30px ui-monospace, Menlo, monospace';
    const lines = sharp ? story.dj.tracks : [story.dj.screen_blurry, story.dj.screen_blurry, story.dj.screen_blurry];
    lines.forEach((line, i) => g.fillText(line, 18, 46 + i * 44));
    if (!sharp) {
      g.filter = 'blur(6px)';
      g.drawImage(canvas, 0, 0);
      g.filter = 'none';
    }
    texture.needsUpdate = true;
  }

  private addPickup(
    base: Pick<Pickup, 'kind' | 'fragment' | 'item' | 'slips'>,
    model: string,
    size: THREE.Vector3Like,
    color: number,
    col: number,
    row: number,
  ): void {
    const c = cellCenter(col, row);
    const floor = cellOnDanceFloor(this.level.data, col, row) ? 1 : 0;
    this.addPickupAt(base, model, size, color, c.x, c.z, floor);
  }

  private addPickupAt(
    base: Pick<Pickup, 'kind' | 'fragment' | 'item' | 'slips'>,
    model: string,
    size: THREE.Vector3Like,
    color: number,
    x: number,
    z: number,
    floor = 0,
  ): void {
    // Procedural 3D prop immediately (#281); if Emma ships public/models/<model>.glb later, it swaps in.
    const procedural = buildPickupProp(model);
    const object = procedural ? new THREE.Group() : placeModel(model, size);
    object.name = model;
    if (procedural) {
      object.add(procedural);
      if (SHIPPED_PROP_MODELS.has(model)) {
        loadModel(model).then((glb) => {
          if (!glb) return;
          object.remove(procedural);
          object.add(glb);
        });
      }
    }
    const baseY = floor * FLOOR_HEIGHT + 0.56;
    object.position.set(x, baseY, z);
    // Soft floor glow pool underneath the prop so it beacons from across the club without washing out the prop.
    const poolRadius = model === 'prop_mate' ? 0.65 : model === 'prop_bag' ? 0.55 : 0.85;
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(poolRadius * 2, poolRadius * 2),
      new THREE.MeshBasicMaterial({
        map: haloTexture(),
        color,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.34,
      }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = -0.44;
    pool.userData.disposeMat = true;
    pool.userData.disposeGeo = true;
    object.add(pool);
    // Faint behind-prop aura kept low & dim so the glowing lenses/"47"/label read cleanly in front.
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTexture(),
        color,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.16,
      }),
    );
    halo.userData.disposeMat = true;
    halo.scale.setScalar(model === 'prop_mate' ? 0.95 : model === 'prop_bag' ? 0.85 : 1.15);
    halo.position.y = -0.06;
    halo.renderOrder = -1;
    object.add(halo);
    this.root.add(object);
    this.pickups.push({ ...base, object, baseY, floor, hinted: false });
  }

  /** Show a floating keyring + horse charm in front of coat check for ~2 s when memory 4 is found (#281). */
  private spawnKeysReveal(): void {
    const cell = this.level.cells.get('cloakroom_counter')?.[0];
    const c = cell ? cellCenter(cell[0], cell[1]) : { x: 93, z: 9 };
    const holder = new THREE.Group();
    holder.name = 'prop_keys';
    const keys = buildKeysProp();
    holder.add(keys);
    if (SHIPPED_PROP_MODELS.has('prop_keys')) {
      loadModel('prop_keys').then((glb) => {
        if (!glb) return;
        holder.remove(keys);
        holder.add(glb);
      });
    }
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTexture(),
        color: 0xffd880,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.22,
      }),
    );
    halo.userData.disposeMat = true;
    halo.scale.setScalar(1.1);
    halo.position.y = 0.04;
    halo.renderOrder = -1;
    holder.add(halo);
    const startY = 1.35;
    holder.position.set(c.x, startY, c.z + 1.5);
    this.root.add(holder);
    this.popping.push({ object: holder, startY, age: 0, hold: 2.0, duration: 0.3 });
  }

  private announceSpot(pu: Pickup): void {
    if (pu.kind !== 'fragment' || !pu.fragment) return;
    bus.emit('fragment:spot', { id: pu.fragment, x: pu.object.position.x, z: pu.object.position.z, floor: pu.floor });
  }

  /** Tell the bus when a Space-only pickup, darkroom clue or ice cream counter comes into or leaves range. Only sends on change. */
  private announceNear(): void {
    let near = false;
    if (state.started && !state.ending) {
      if (state.floor === 0) near = this.darkroom.near(this.player.x, this.player.z);
      if (!near && state.floor === 1 && this.t - this.iceCreamAt > 15) {
        const ice = iceCreamSpot(this.level.data);
        if (ice && Math.hypot(ice.x - this.player.x, ice.z - this.player.z) < 2.6) near = true;
      }
      if (!near) {
        for (const pu of this.pickups) {
          if (pu.floor !== state.floor) continue;
          // Club Mate picks up on walk-in, so don't flash a Space Grab prompt for it.
          if (pu.kind === 'item' && pu.item === 'mate') continue;
          if (Math.hypot(pu.object.position.x - this.player.x, pu.object.position.z - this.player.z) < GRAB_RANGE) {
            near = true;
            break;
          }
        }
      }
    }
    if (near !== this.wasNear) {
      this.wasNear = near;
      bus.emit('player:near', { by: 'world', near, kind: near ? 'grab' : undefined });
    }
  }

  private grab(x: number, z: number): void {
    if (state.ending) return;
    if (state.floor === 0 && this.darkroom.grab(x, z)) return;
    const here = new THREE.Vector3(x, 0, z);

    // Ice cream counter on the mezzanine (layoutB.iceCream).
    if (state.floor === 1) {
      const ice = iceCreamSpot(this.level.data);
      if (ice && dist(new THREE.Vector3(ice.x, 0, ice.z), here) < 2.6 && this.t - this.iceCreamAt > 15) {
        this.iceCreamAt = this.t;
        bus.emit('item:consumed', { item: 'ice_cream' });
        bus.emit('ui:say', { key: 'story:items.ice_cream', seconds: 3 });
        return;
      }
    }

    let best: Pickup | null = null;
    let bestD = GRAB_RANGE;
    for (const pu of this.pickups) {
      if (pu.floor !== state.floor) continue;
      const d = dist(pu.object.position, here);
      if (d < bestD) {
        best = pu;
        bestD = d;
      }
    }
    if (!best) return;

    if (best.slips > 0) {
      const n = 3 - best.slips;
      best.slips--;
      bus.emit('item:slipped', {});
      bus.emit('ui:say', { key: `story:items.glasses_slip_${n}`, seconds: 2.5 });
      // Hop away a little, never into a wall.
      const a = Math.random() * Math.PI * 2;
      const pos = best.object.position.clone();
      pos.x += Math.cos(a) * 1.4;
      pos.z += Math.sin(a) * 1.4;
      this.resolve(pos, 0.4);
      best.object.position.x = pos.x;
      best.object.position.z = pos.z;
      this.announceSpot(best);
      return;
    }

    this.consume(best);
  }

  /** Pop a pickup up (+0.4 m) and scale to 0 over 0.3 s, firing its gameplay effect right away (#281). */
  private consume(best: Pickup): void {
    const idx = this.pickups.indexOf(best);
    if (idx >= 0) this.pickups.splice(idx, 1);
    this.popping.push({ object: best.object, startY: best.object.position.y, age: 0, hold: 0, duration: 0.3 });
    if (best.kind === 'item' && best.item) {
      bus.emit('item:consumed', { item: best.item });
      if (best.item === 'mate') bus.emit('ui:say', { key: 'story:spirit_guide.mate', seconds: 3 });
      if (best.item === 'bag') bus.emit('ui:say', { key: 'story:items.hooved', seconds: 3 });
      // Schedule randomized regeneration somewhere else in the club (10 to 18 s), or back in the roof cooler.
      if (best.floor === ROOF_FLOOR && best.item === 'mate') {
        this.roofMateLeft = 25;
      } else if (best.item === 'mate' || best.item === 'bag') {
        const nextItem: ItemId = Math.random() < 0.25 ? (best.item === 'mate' ? 'bag' : 'mate') : best.item;
        this.pendingRespawns.push({ item: nextItem, left: 10 + Math.random() * 8 });
      }
      return;
    }
    if (best.fragment) this.foundFragment(best.fragment);
    if (best.fragment === 3) this.hideTicketBeam();
  }

  /** Pick a fresh random open spot on floor 0 or floor 1 away from the player and other pickups. */
  private spawnRandomItem(item: ItemId): void {
    const useFloor1 = Math.random() < 0.28;
    const pool = useFloor1 ? FLOOR1_PICKUPS : this.openFloor0Spots;
    if (!pool.length) return;
    let chosen: { x: number; z: number } | null = null;
    const floor = useFloor1 ? 1 : 0;
    for (let tries = 0; tries < 24; tries++) {
      const base = pool[Math.floor(Math.random() * pool.length)];
      const jx = useFloor1 ? (Math.random() - 0.5) * 1.4 : (Math.random() - 0.5) * 2.4;
      const jz = useFloor1 ? (Math.random() - 0.5) * 1.4 : (Math.random() - 0.5) * 2.4;
      const x = base.x + jx;
      const z = base.z + jz;
      if (floor === state.floor && Math.hypot(x - this.player.x, z - this.player.z) < 11) continue;
      if (
        floor === 0 &&
        this.level.colliders.some(
          (c) => c.enabled && colliderBlocksBody(c, 0) && x >= c.minX - 0.45 && x <= c.maxX + 0.45 && z >= c.minZ - 0.45 && z <= c.maxZ + 0.45,
        )
      ) {
        continue;
      }
      if (this.pickups.some((p) => p.floor === floor && Math.hypot(p.object.position.x - x, p.object.position.z - z) < 3.2)) continue;
      chosen = { x, z };
      break;
    }
    const spot = chosen ?? pool[Math.floor(Math.random() * pool.length)];
    const isMate = item === 'mate';
    this.addPickupAt(
      { kind: 'item', item, slips: 0 },
      isMate ? 'prop_mate' : 'prop_bag',
      isMate ? { x: 0.14, y: 0.45, z: 0.14 } : { x: 0.12, y: 0.05, z: 0.12 },
      0xffb300,
      spot.x,
      spot.z,
      floor,
    );
  }

  private foundFragment(id: FragmentId): void {
    bus.emit('fragment:claim', { id });
  }

  /** Something other than walls that blocks a torch beam at (x, z), e.g. dancers. Wired by game-boot. */
  setTorchBlocker(blocks: (x: number, z: number) => boolean): void {
    this.patrols.setBlocker(blocks);
  }

  /** Push dancers aside around patrolling guards without cross-system imports. Wired by game-boot. */
  setGuardPusher(push: (x: number, z: number, y: number, heading: number) => void): void {
    this.patrols.setGuardPusher(push);
  }

  private openGate(): void {
    const gate = this.level.gates.get('gate_shortcut');
    if (!gate || this.gateOpen) return;
    this.gateOpen = true;
    gate.collider.enabled = false;
    bus.emit('ui:say', { key: 'story:gate.open', seconds: 3 });
  }

  private showTicketBeam(): void {
    const ticket = this.pickups.find((p) => p.fragment === 3);
    if (!ticket || this.beam) return;
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 1.2, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.beam.position.set(ticket.object.position.x, 7, ticket.object.position.z);
    this.root.add(this.beam);
  }

  private hideTicketBeam(): void {
    if (this.beam) this.root.remove(this.beam);
    this.beam = null;
  }

  /** Fade walls between the camera and the horse. Follow and first person leave them solid. */
  private cutaway(dt: number, cam: THREE.Vector3, active: boolean): void {
    const p = this.player;
    for (const o of this.level.tall) {
      const dz = o.position.z - p.z;
      const dx = o.position.x - p.x;
      const between = active && dz > 0.6 && o.position.z < cam.z + 2 && Math.abs(dx) < 3.2 + dz * 0.15;
      const target = between ? 0.18 : 1;
      const cur: number = o.userData.opacity ?? 1;
      if (Math.abs(cur - target) < 0.01) {
        if (cur < 0.99) setOpacity(o, cur);
        continue;
      }
      const next = cur + (target - cur) * (1 - Math.exp(-10 * dt));
      o.userData.opacity = Math.abs(next - target) < 0.01 ? target : next;
      setOpacity(o, o.userData.opacity);
    }
  }
}

/** 2D slab ray-vs-AABB intersection for t in [0, 1]. Returns entry t or null. */
function rayBox2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): number | null {
  let tmin = 0;
  let tmax = 1;
  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return null;
  } else {
    let t1 = (minX - ox) / dx;
    let t2 = (maxX - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    let t1 = (minZ - oz) / dz;
    let t2 = (maxZ - oz) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}

function setOpacity(o: THREE.Object3D, opacity: number): void {
  o.traverse((m) => {
    const mesh = m as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.userData.ownMaterial) {
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((x) => x.clone()) : mesh.material.clone();
      mesh.userData.ownMaterial = true;
    }
    for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      mat.transparent = opacity < 0.99;
      mat.opacity = opacity;
      mat.depthWrite = opacity >= 0.99;
    }
  });
}

let halo: THREE.Texture | null = null;
function haloTexture(): THREE.Texture {
  if (halo) return halo;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  halo = new THREE.CanvasTexture(c);
  return halo;
}

function dist(a: THREE.Vector3, b: THREE.Vector3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}
