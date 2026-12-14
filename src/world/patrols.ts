// Security patrols. Issue #12.
// Guards walk fixed routes from levels/level1.json with a torch. If the torch finds you and stays on you,
// you're caught: player:caught, and animal control drives you back to your last checkpoint.
// A tourist selfie flash (selfie:flash) pulls the nearest guard over to look.
import * as THREE from 'three';
import { bus, state, cellCenter, CELL, FLOOR_HEIGHT } from '../contracts';
import { placeModel } from '../look/models';
import { resolveCircle, cellOnDanceFloor, colliderBlocksBody, type BuiltLevel, type Collider } from './level';
import floor1Json from '../../levels/level1_floor1.json';
import { alcoveSightWalls } from './pano-layout';

const WALK = 2;
const RUN = 3.4;
const SIGHT = 8.8; // open-floor detection distance, metres (#68 balance: open floor dangerous, crowd blocks sight).
/** Closing time: everyone moves faster and sees further. */
const FINALE_SPEED = 1.5;
const FINALE_SIGHT = 1.25;
const SIGHT_ANGLE = 0.55; // radians either side
const CATCH_SECONDS = 2; // seconds of torchlight before you're caught. Playtests: 1.1 left no time to react.
const GRACE = 4;
/** No torchlight for the first 40 s after landing, so the opening minute is safe to explore. */
const START_GRACE = 40;
const LOOK_AROUND = 4;
/** Stomp behind a guard within 3.5 m outside their torchlight to shove them 3 m and blind them 1.5 s (#254). */
const SHOVE_RANGE = 3.5;
const SHOVE_DISTANCE = 3.0;
const SHOVE_DURATION = 0.4;
const STUMBLE_SECONDS = 1.5;
const SHOVE_COOLDOWN_MS = 5000;
const FACE_STOMP_PENALTY_S = 0.5;
const SHOVE_LINES = 3;
/** Standing in a morning sunlight patch makes guards spot you 1.5x further (#245). */
const SUN_SIGHT_MULT = 1.5;

interface GuardRig {
  body?: THREE.Object3D;
  spine?: THREE.Object3D;
  head?: THREE.Object3D;
  armL?: THREE.Object3D;
  foreArmL?: THREE.Object3D;
  armR?: THREE.Object3D;
  foreArmR?: THREE.Object3D;
  legL?: THREE.Object3D;
  calfL?: THREE.Object3D;
  legR?: THREE.Object3D;
  calfR?: THREE.Object3D;
  bodyY: number;
  bodyIsRoot: boolean;
}

interface Guard {
  obj: THREE.Group;
  model: THREE.Group;
  floor: number;
  torch: THREE.SpotLight;
  beam: THREE.Mesh;
  route: { x: number; z: number }[];
  next: number;
  heading: number;
  alert: { x: number; z: number; linger: number; timeout: number } | null;
  seen: number;
  spotted: boolean;
  shoveLeft: number;
  shoveVx: number;
  shoveVz: number;
  stumbleLeft: number;
  torchLostLeft: number;
  shoveCooldownUntil: number;
  phase: number;
  lookPhase: number;
  stride: number;
  rigSource: THREE.Object3D | null;
  rig: GuardRig | null;
}

export class Patrols {
  readonly root = new THREE.Group();
  private guards: Guard[] = [];
  private grace = 0;
  private lastSeen = 0;
  private level: BuiltLevel;
  private blocker: (x: number, z: number) => boolean = () => false;
  private guardPusher: (x: number, z: number, y: number, heading: number) => void = () => {};
  private finale = false;
  private playerInSun = false;
  private shoveLine = 0;
  private torches: THREE.SpotLight[] = [];
  private beamMeshes: THREE.Mesh[] = [];
  private beams: THREE.MeshBasicMaterial;
  /** Floor-1 Panorama wall boxes (`#` in level1_floor1.json) that block gallery guard sight (#290). */
  private floor1Walls: Collider[] = [];
  /** Floor-1 Panorama solid colliders (`#` walls and `B` bar counter) so gallery guards never clip them (#290). */
  private floor1Colliders: Collider[] = [];
  private flyingTorches: { mesh: THREE.Mesh; x: number; y: number; z: number; dirX: number; dirZ: number; age: number }[] = [];

  constructor(level: BuiltLevel, routes: [number, number][][]) {
    this.root.userData.painterlyRole = 'character';
    this.level = level;
    const mat = new THREE.MeshStandardMaterial({ color: 0x15192a, roughness: 0.8 });
    const cone = new THREE.MeshBasicMaterial({
      color: 0xfff1c8,
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Guards start at route points far from spawn, staggered so two guards never walk in lockstep (#254).
    const spawn = this.level.spawn('main_hall');
    const floor1Data = floor1Json as unknown as {
      grid?: string[];
      legend?: Record<string, string>;
      patrols?: [number, number][][];
    };
    this.buildFloor1Obstacles(floor1Data.grid ?? [], floor1Data.legend ?? {});
    for (const w of alcoveSightWalls()) {
      const box: Collider = { ...w, height: 3, enabled: true };
      this.floor1Walls.push(box);
      this.floor1Colliders.push(box);
    }
    const floor1Routes = (floor1Data.patrols ?? []).map((cells) => ({
      floor: 1,
      cells,
    }));
    const level1Routes = routes.map((cells) => ({
      floor: cells.length > 0 && cells.every(([col, row]) => cellOnDanceFloor(level.data, col, row)) ? 1 : 0,
      cells,
    }));
    const allSpecs = [...level1Routes, ...floor1Routes];
    const usedStarts: { x: number; z: number; floor: number }[] = [];

    for (const spec of allSpecs) {
      const route = spec.cells.map(([c, row]) => cellCenter(c, row));
      if (!route.length) continue;
      // Pick the waypoint farthest from spawn that isn't right on top of another guard's start.
      const ranked = route
        .map((pt, i) => ({ i, pt, d: Math.hypot(pt.x - spawn.x, pt.z - spawn.z) }))
        .sort((a, b) => b.d - a.d);
      const chosen =
        ranked.find((r) => !usedStarts.some((u) => u.floor === spec.floor && Math.hypot(u.x - r.pt.x, u.z - r.pt.z) < 4)) ??
        ranked[0];
      const start = chosen.i;
      usedStarts.push({ x: route[start].x, z: route[start].z, floor: spec.floor });

      const obj = new THREE.Group();
      const model = placeModel('npc_security', { x: 0.6, y: 1.85, z: 0.4 }, mat);
      obj.add(model);

      // Torch: a real spot light plus a visible beam in the haze.
      const torch = new THREE.SpotLight(0xfff1c8, 105, SIGHT + 2, SIGHT_ANGLE, 0.5, 1.5);
      torch.position.set(0.25, 1.4, 0.3);
      torch.target.position.set(0, 0, SIGHT);
      obj.add(torch, torch.target);
      this.torches.push(torch);
      // Visible beam matches detection cone length and spread.
      const beam = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(SIGHT_ANGLE) * SIGHT * 0.62, SIGHT, 20, 1, true), cone);
      beam.rotation.x = -Math.PI / 2 - 0.12;
      beam.position.set(0.25, 1, SIGHT / 2 + 0.3);
      obj.add(beam);
      this.beamMeshes.push(beam);

      obj.position.set(route[start].x, spec.floor * FLOOR_HEIGHT, route[start].z);
      this.root.add(obj);
      this.guards.push({
        obj,
        model,
        floor: spec.floor,
        torch,
        beam,
        route,
        next: (start + 1) % route.length,
        heading: 0,
        alert: null,
        seen: 0,
        spotted: false,
        shoveLeft: 0,
        shoveVx: 0,
        shoveVz: 0,
        stumbleLeft: 0,
        torchLostLeft: 0,
        shoveCooldownUntil: -1e9,
        phase: 0,
        lookPhase: 0,
        stride: 0,
        rigSource: null,
        rig: null,
      });
    }

    this.beams = cone;
    bus.on('selfie:flash', ({ x, z }) => this.alert(x, z));
    bus.on('player:stomp', ({ x, z }) => this.onStomp(x, z));
    bus.on('player:buck', (d) => this.onBuck(d));
    bus.on('game:finale', () => {
      this.finale = true;
      this.beams.color.set(0xff3030);
      this.beams.opacity = 0.08;
      this.torches.forEach((t) => {
        t.color.set(0xff5040);
        t.distance = (SIGHT + 2) * FINALE_SIGHT;
        t.target.position.z = SIGHT * FINALE_SIGHT;
      });
      this.beamMeshes.forEach((b) => {
        b.scale.setScalar(FINALE_SIGHT);
        b.position.z = (SIGHT * FINALE_SIGHT) / 2 + 0.3;
      });
    });
    bus.on('player:respawn', () => {
      this.grace = GRACE;
      this.guards.forEach((g) => {
        g.seen = 0;
        g.spotted = false;
        g.alert = null;
      });
    });
    // The respawn grace only fires on player:respawn; the game start needs its own, longer one.
    bus.on('intro:land', () => {
      this.grace = START_GRACE;
      this.guards.forEach((g) => {
        g.seen = 0;
        g.spotted = false;
        g.alert = null;
      });
    });
  }

  update(dt: number, player: THREE.Vector3, inSun = false): void {
    this.grace = Math.max(0, this.grace - dt);
    this.playerInSun = inSun;
    const ignore = !state.started || !!state.ending || state.inputLocked || this.grace > 0;
    const sight = SIGHT * (this.finale ? FINALE_SIGHT : 1) * (inSun ? SUN_SIGHT_MULT : 1);
    const covered = !ignore && this.inCrowdCover(player.x, player.z);
    let worst = 0;

    // Update spinning disarmed torches (#239).
    for (let i = this.flyingTorches.length - 1; i >= 0; i--) {
      const ft = this.flyingTorches[i];
      ft.age += dt;
      const k = ft.age / 0.85;
      if (k >= 1) {
        this.root.remove(ft.mesh);
        ft.mesh.geometry.dispose();
        (ft.mesh.material as THREE.Material).dispose();
        this.flyingTorches.splice(i, 1);
        continue;
      }
      ft.mesh.position.set(
        ft.x + ft.dirX * k * 4.5,
        Math.max(ft.y - 1.27, ft.y + Math.sin(k * Math.PI) * 1.4 - k * 1.25),
        ft.z + ft.dirZ * k * 4.5,
      );
      ft.mesh.rotation.x += dt * 24;
      ft.mesh.rotation.z += dt * 18;
    }

    for (const g of this.guards) {
      const p = g.obj.position;
      const prevX = p.x;
      const prevZ = p.z;
      const sameFloor = g.floor === state.floor;

      if (g.shoveLeft > 0) {
        const step = Math.min(dt, g.shoveLeft);
        g.shoveLeft -= step;
        p.x += g.shoveVx * step;
        p.z += g.shoveVz * step;
        this.collideGuard(g, p);
      }

      const wasStunned = g.stumbleLeft > 0 || g.torchLostLeft > 0;
      if (g.stumbleLeft > 0) g.stumbleLeft = Math.max(0, g.stumbleLeft - dt);
      if (g.torchLostLeft > 0) g.torchLostLeft = Math.max(0, g.torchLostLeft - dt);

      if (g.torchLostLeft > 0 || g.stumbleLeft > 0) {
        g.seen = 0;
        g.spotted = false;
        if (g.torchLostLeft > 0) {
          g.torch.visible = false;
          g.beam.visible = false;
          g.heading += dt * 3.4;
          g.obj.rotation.y = g.heading;
        } else {
          g.torch.visible = true;
          g.beam.visible = true;
          g.torch.target.position.set(0, -1.35, 0.7);
          g.beam.rotation.x = -Math.PI * 0.88;
          g.beam.position.set(0.25, 0.45, 0.55);
          g.obj.rotation.y = g.heading + Math.sin(g.stumbleLeft * 14) * 0.16;
        }
        const moveSpeed = dt > 1e-4 ? Math.hypot(p.x - prevX, p.z - prevZ) / dt : 0;
        this.guardPusher(p.x, p.z, g.floor * FLOOR_HEIGHT, g.heading);
        this.animateGuard(g, moveSpeed, dt, true);
        continue;
      }

      if (wasStunned) {
        const beamSight = SIGHT * (this.finale ? FINALE_SIGHT : 1);
        g.torch.visible = true;
        g.beam.visible = true;
        g.torch.target.position.set(0, 0, beamSight);
        g.beam.rotation.x = -Math.PI / 2 - 0.12;
        g.beam.position.set(0.25, 1, beamSight / 2 + 0.3);
      }

      const canSee = !ignore && sameFloor && this.sees(g, player, covered);
      let looking = false;

      if (canSee) {
        const dx = player.x - p.x;
        const dz = player.z - p.z;
        const d = Math.hypot(dx, dz);
        const coverScale = covered && d >= 1.0 ? 0.25 : 1;
        g.seen += (dt / CATCH_SECONDS) * (1.4 - (d / sight) * 0.7) * (this.finale ? 1.3 : 1) * coverScale;
        const committed = !covered || d < 1.0 || g.seen >= 0.65;
        if (committed) {
          g.heading = turn(g.heading, Math.atan2(dx, dz), dt * 6);
          if (d > 1.8) {
            const chaseSpeed = RUN * (this.finale ? FINALE_SPEED : 1);
            p.x += (dx / d) * chaseSpeed * dt;
            p.z += (dz / d) * chaseSpeed * dt;
            this.collideGuard(g, p);
          }
          if (g.seen >= 0.12) {
            g.alert = { x: player.x, z: player.z, linger: 2.0, timeout: 4.0 };
          }
          if (!g.spotted) {
            g.spotted = true;
            bus.emit('npc:talk', { npc: 'security', lineId: 'npcs:security.lines.0' });
          }
        } else {
          looking = this.walk(g, dt);
        }
      } else {
        g.seen = Math.max(0, g.seen - dt * (covered ? 1.2 : 0.5));
        if (g.seen === 0) g.spotted = false;
        looking = this.walk(g, dt);
      }
      g.obj.rotation.y = g.heading;
      this.guardPusher(p.x, p.z, g.floor * FLOOR_HEIGHT, g.heading);
      const moveSpeed = dt > 1e-4 ? Math.hypot(p.x - prevX, p.z - prevZ) / dt : 0;
      this.animateGuard(g, moveSpeed, dt, looking);
      if (sameFloor) worst = Math.max(worst, g.seen);

      if (g.seen >= 1) {
        this.guards.forEach((o) => {
          o.seen = 0;
          o.spotted = false;
          o.alert = null;
        });
        worst = 0;
        bus.emit('player:caught', { by: 'security' });
        break;
      }
    }

    if (worst > 0 || this.lastSeen > 0) bus.emit('player:seen', { amount: Math.min(1, worst) });
    this.lastSeen = worst;
  }

  /** Returns true when the guard is paused and looking around at an alert spot. */
  private walk(g: Guard, dt: number): boolean {
    const p = g.obj.position;
    let target: { x: number; z: number };
    let speed = WALK * (this.finale ? FINALE_SPEED : 1);
    if (g.alert) {
      target = g.alert;
      speed = RUN * (this.finale ? FINALE_SPEED : 1);
      g.alert.timeout -= dt;
      if (Math.hypot(target.x - p.x, target.z - p.z) < 1.2 || g.alert.timeout <= 0) {
        // Look around where the flash was, then go back to the route.
        g.alert.linger -= dt;
        g.heading += dt * 1.8;
        if (g.alert.linger <= 0) {
          g.alert = null;
          g.next = this.nearestPoint(g);
        }
        return true;
      }
    } else {
      target = g.route[g.next];
      if (Math.hypot(target.x - p.x, target.z - p.z) < 0.3) {
        g.next = (g.next + 1) % g.route.length;
        return false;
      }
    }
    const want = Math.atan2(target.x - p.x, target.z - p.z);
    g.heading = turn(g.heading, want, dt * 4);
    p.x += Math.sin(want) * speed * dt;
    p.z += Math.cos(want) * speed * dt;
    this.collideGuard(g, p);
    return false;
  }

  /** Stomp near a guard on your floor (#254): outside their light shoves 3 m + blinds 1.5 s; inside their light adds +0.5 s seen. */
  private onStomp(px: number, pz: number): void {
    if (!state.started || state.ending || state.inputLocked) return;
    const now = performance.now();
    const sight = SIGHT * (this.finale ? FINALE_SIGHT : 1) * (this.playerInSun ? SUN_SIGHT_MULT : 1);
    let shovedAny = false;

    for (const g of this.guards) {
      if (g.floor !== state.floor) continue;
      const gx = g.obj.position.x;
      const gz = g.obj.position.z;
      const dx = gx - px;
      const dz = gz - pz;
      const d = Math.hypot(dx, dz);
      if (d > SHOVE_RANGE) continue;

      const toPlayerAngle = Math.atan2(px - gx, pz - gz);
      const off = Math.abs(Math.atan2(Math.sin(toPlayerAngle - g.heading), Math.cos(toPlayerAngle - g.heading)));
      const inLight = g.stumbleLeft <= 0 && g.torchLostLeft <= 0 && d <= sight && off <= SIGHT_ANGLE;

      if (inLight) {
        if (this.grace <= 0) {
          g.seen = Math.min(1, g.seen + FACE_STOMP_PENALTY_S / CATCH_SECONDS);
          if (!g.spotted) {
            g.spotted = true;
            bus.emit('npc:talk', { npc: 'security', lineId: 'npcs:security.lines.0' });
          }
        }
        continue;
      }

      if (now < g.shoveCooldownUntil) continue;
      g.shoveCooldownUntil = now + SHOVE_COOLDOWN_MS;
      const nx = d > 1e-4 ? dx / d : Math.sin(g.heading);
      const nz = d > 1e-4 ? dz / d : Math.cos(g.heading);
      g.shoveVx = nx * (SHOVE_DISTANCE / SHOVE_DURATION);
      g.shoveVz = nz * (SHOVE_DISTANCE / SHOVE_DURATION);
      g.shoveLeft = SHOVE_DURATION;
      g.stumbleLeft = STUMBLE_SECONDS;
      g.seen = 0;
      g.spotted = false;
      g.alert = null;
      shovedAny = true;
    }

    if (shovedAny) {
      bus.emit('ui:say', { key: `story:patrol.shoved.${this.shoveLine++ % SHOVE_LINES}`, seconds: 4 });
    }
  }

  /** Buck disarm (#239): guards within 2.5 m behind the horse lose their torch for 3 s. */
  private onBuck(d: { x: number; z: number; heading: number; floor: number }): void {
    if (!state.started || state.ending) return;
    const backX = -Math.sin(d.heading);
    const backZ = -Math.cos(d.heading);
    let disarmed = false;
    for (const g of this.guards) {
      if (g.floor !== d.floor) continue;
      const dx = g.obj.position.x - d.x;
      const dz = g.obj.position.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.5 || dist < 1e-4) continue;
      const behindDot = (dx * backX + dz * backZ) / dist;
      if (behindDot < 0.05) continue;
      g.torchLostLeft = 3.0;
      g.seen = 0;
      g.spotted = false;
      g.alert = null;
      g.torch.visible = false;
      g.beam.visible = false;
      this.spawnFlyingTorch(g.obj.position.x, g.floor * FLOOR_HEIGHT + 1.35, g.obj.position.z, dx / dist, dz / dist);
      disarmed = true;
    }
    if (disarmed) bus.emit('ui:say', { key: 'story:fight.torch_lost', seconds: 4 });
  }

  private spawnFlyingTorch(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    const geo = new THREE.CylinderGeometry(0.04, 0.05, 0.32, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    this.root.add(mesh);
    this.flyingTorches.push({ mesh, x, y, z, dirX, dirZ, age: 0 });
  }

  private getRig(g: Guard): GuardRig | null {
    const modelNode = g.model.children[0] ?? null;
    if (!modelNode) return null;
    if (g.rigSource === modelNode) return g.rig;
    const rig: GuardRig = { bodyY: 0, bodyIsRoot: false };
    let found = false;
    g.model.traverse((c) => {
      if (
        c.name === 'body' ||
        c.name === 'spine' ||
        c.name === 'head' ||
        c.name === 'armL' ||
        c.name === 'foreArmL' ||
        c.name === 'armR' ||
        c.name === 'foreArmR' ||
        c.name === 'legL' ||
        c.name === 'calfL' ||
        c.name === 'legR' ||
        c.name === 'calfR'
      ) {
        rig[c.name] = c;
        found = true;
      }
    });
    if (rig.body) {
      rig.bodyY = rig.body.position.y;
      rig.bodyIsRoot = Boolean((rig.body as THREE.Bone).isBone);
    }
    g.rigSource = modelNode;
    g.rig = found ? rig : null;
    return g.rig;
  }

  private animateGuard(g: Guard, speed: number, dt: number, looking: boolean): void {
    const rig = this.getRig(g);
    if (!rig) return;
    const moving = speed > 0.15;
    const targetAmp = moving ? Math.min(0.68, 0.25 + speed * 0.11) : 0;
    g.stride += (targetAmp - g.stride) * (1 - Math.exp(-10 * dt));
    if (moving) g.phase += dt * (3.2 + speed * 1.55);

    const strideBlend = Math.min(1, g.stride / 0.28);
    const s = Math.sin(g.phase);
    const swing = s * g.stride;

    // Articulated leg stride with rear-swing knee flexion (+rotation.x bends calf backward).
    const liftL = Math.max(0, Math.cos(g.phase - 0.35));
    const liftR = Math.max(0, -Math.cos(g.phase - 0.35));
    const kneeAmp = 0.58 + Math.min(0.28, speed * 0.08);
    if (rig.legL) rig.legL.rotation.x = -swing;
    if (rig.legR) rig.legR.rotation.x = swing;
    if (rig.calfL) rig.calfL.rotation.x = strideBlend * (0.06 + liftL * kneeAmp);
    if (rig.calfR) rig.calfR.rotation.x = strideBlend * (0.06 + liftR * kneeAmp);

    // Subtle vertical pelvis stride bob when rooted on a skinned skeleton.
    if (rig.body && rig.bodyIsRoot) {
      rig.body.position.y = rig.bodyY - 0.014 * strideBlend + Math.abs(s) * 0.032 * strideBlend;
    }

    // Torch is mounted on the +X side (armL): keep torch arm steady & aimed forward while off-hand (armR) swings.
    const torchBob = Math.abs(s) * 0.05 * strideBlend;
    if (rig.armL) {
      rig.armL.rotation.x = -0.62 - torchBob;
      rig.armL.rotation.z = 0.06;
    }
    if (rig.foreArmL) {
      rig.foreArmL.rotation.x = -0.56 + torchBob * 0.5;
    }
    if (rig.armR) {
      rig.armR.rotation.x = -swing * 0.85;
      rig.armR.rotation.z = -0.08;
    }
    if (rig.foreArmR) {
      rig.foreArmR.rotation.x = -0.34 - strideBlend * (0.12 + Math.max(0, s) * 0.28);
    }

    if (looking) g.lookPhase += dt;
    else g.lookPhase = 0;

    // Spine counter-twist during walk/run, or alert scan sweep when looking around.
    if (rig.spine) {
      if (looking) {
        rig.spine.rotation.x = 0.05;
        rig.spine.rotation.y = Math.sin(g.lookPhase * 1.6) * 0.22;
        rig.spine.rotation.z = 0;
      } else {
        rig.spine.rotation.x = 0.03 + Math.min(0.08, speed * 0.022) * strideBlend;
        rig.spine.rotation.y = swing * 0.24;
        rig.spine.rotation.z = -swing * 0.04;
      }
    }

    if (rig.head) {
      rig.head.rotation.y = looking ? Math.sin(g.lookPhase * 1.6) * 0.45 : -swing * 0.10;
      rig.head.rotation.x = moving ? Math.abs(Math.cos(g.phase)) * 0.04 : 0;
    }
  }

  /** True when dancers surround the player on multiple distinct sides, giving crowd cover. */
  private inCrowdCover(px: number, pz: number): boolean {
    let hits = 0;
    let first = -1;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      if (this.blocker(px + c * 1.15, pz + s * 1.15) || this.blocker(px + c * 1.85, pz + s * 1.85)) {
        hits++;
        if (first < 0) first = k;
        else if (hits >= 4 || (k - first >= 3 && 10 - (k - first) >= 3)) return true;
      }
    }
    return false;
  }

  private sees(g: Guard, player: THREE.Vector3, covered = false): boolean {
    const p = g.obj.position;
    const dx = player.x - p.x;
    const dz = player.z - p.z;
    const d = Math.hypot(dx, dz);
    const sight = SIGHT * (this.finale ? FINALE_SIGHT : 1) * (this.playerInSun ? SUN_SIGHT_MULT : 1);
    const effectiveSight = covered && d >= 1.0 ? sight * 0.34 : sight;
    if (d > effectiveSight || d < 0.01) return false;
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - g.heading), Math.cos(Math.atan2(dx, dz) - g.heading)));
    if (off > SIGHT_ANGLE) return false;
    // Boxes on the guard's own storey, plus the crowd on that storey. Raised pillars do not hide you from a ground torch.
    const feet = g.floor * FLOOR_HEIGHT;
    const steps = Math.ceil(d / 0.4);
    for (let i = 1; i < steps; i++) {
      const stepDist = (d * i) / steps;
      const x = p.x + (dx * i) / steps;
      const z = p.z + (dz * i) / steps;
      for (const c of this.level.colliders) {
        if (!c.enabled || !colliderBlocksBody(c, feet)) continue;
        if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return false;
      }
      // Keep a dancer right in front of the player effective unless the guard is right on top of you (< 1.0 m).
      if (d >= 1.0 && stepDist >= 0.7 && this.blocker(x, z)) return false;
    }
    if (g.floor >= 1) {
      for (const w of this.floor1Walls) {
        if (w.enabled && segmentHitsBox2D(p.x, p.z, dx, dz, w.minX, w.maxX, w.minZ, w.maxZ)) return false;
      }
    }
    return true;
  }

  /** Ground feet skip the raised dance floor. Floor 1 also meets the Panorama walls and stays off the north drop. */
  private collideGuard(g: Guard, p: THREE.Vector3): void {
    resolveCircle(this.level.colliders, p, 0.35, g.floor * FLOOR_HEIGHT);
    if (g.floor >= 1) {
      resolveCircle(this.floor1Colliders, p, 0.35);
      if (p.z < 12.4) p.z = 12.4;
    }
  }

  private buildFloor1Obstacles(grid: string[], legend: Record<string, string>): void {
    grid.forEach((line, row) => {
      [...line].forEach((ch, col) => {
        const name = legend[ch];
        if (!name || name === 'open') return;
        const c = cellCenter(col, row);
        if (name === 'pano_wall') {
          const box: Collider = {
            minX: c.x - CELL / 2,
            maxX: c.x + CELL / 2,
            minZ: c.z - CELL / 2,
            maxZ: c.z - CELL / 2 + 0.3,
            height: 3,
            enabled: true,
          };
          this.floor1Walls.push(box);
          this.floor1Colliders.push(box);
        } else if (name === 'pano_bar') {
          const oz = CELL / 2 - 0.8;
          this.floor1Colliders.push({
            minX: c.x - 2,
            maxX: c.x + 2,
            minZ: c.z + oz - 0.6,
            maxZ: c.z + oz + 0.6,
            height: 1.1,
            enabled: true,
          });
        }
      });
    });
  }

  setBlocker(blocks: (x: number, z: number) => boolean): void {
    this.blocker = blocks;
  }

  setGuardPusher(push: (x: number, z: number, y: number, heading: number) => void): void {
    this.guardPusher = push;
  }

  private alert(x: number, z: number): void {
    let best: Guard | null = null;
    let bestD = Infinity;
    for (const g of this.guards) {
      if (g.floor !== state.floor) continue;
      const d = Math.hypot(g.obj.position.x - x, g.obj.position.z - z);
      if (d < bestD) {
        best = g;
        bestD = d;
      }
    }
    if (best) best.alert = { x, z, linger: LOOK_AROUND, timeout: 12 };
  }

  private nearestPoint(g: Guard): number {
    let best = 0;
    let bestD = Infinity;
    g.route.forEach((r, i) => {
      const d = Math.hypot(r.x - g.obj.position.x, r.z - g.obj.position.z);
      if (d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  }
}

function turn(from: number, to: number, amount: number): number {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-amount, Math.min(amount, diff));
}

/** 2D slab segment-vs-AABB intersection for t in [0, 1]. Catches thin 0.3 m Panorama walls reliably. */
function segmentHitsBox2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  let tmin = 0;
  let tmax = 1;
  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return false;
  } else {
    let t1 = (minX - ox) / dx;
    let t2 = (maxX - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return false;
  } else {
    let t1 = (minZ - oz) / dz;
    let t2 = (maxZ - oz) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  return true;
}
