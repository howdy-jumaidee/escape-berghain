// Rare club creatures & extra side-quest weirdos across both ground floor and 9 m galleries.
// Press Space next to any of them for a Berlin club encounter and side-quest perk.
// Issue #280: all 6 side-quest weirdos and the humanoid ghoul use skinned crowd GLB models with
// outfit tints, bone-attached signature props, and 11-bone techno dance (primitive fallback on 404).
import * as THREE from 'three';
import { bus, state, FLOOR_HEIGHT, type TextKey } from '../contracts';
import { loadModel } from '../look/models';
import { animateCharacter, bindRig, type DanceArchetype, type DanceRig } from './motion';

type SpecialId =
  | 'lemur'
  | 'chimp'
  | 'panda'
  | 'ghoul'
  | 'vinyl_nerd'
  | 'techno_monk'
  | 'lost_dj'
  | 'panorama_diva'
  | 'coatless_tourist'
  | 'strobe_mystic';

type WeirdoProp = 'vinyl' | 'headphones' | 'aura' | 'hat' | 'shades' | 'ghoul_eyes';

interface SpecialSpec {
  id: SpecialId;
  key: TextKey;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface CrowdFigureSpec {
  model: string;
  outfit: number;
  tintStrength: number;
  accent: number;
  prop: WeirdoProp;
  archetype: DanceArchetype;
  emissive?: number;
}

interface SpecialEntry extends SpecialSpec {
  group: THREE.Group;
  figure: THREE.Group;
  beacon: THREE.Mesh;
  rig: DanceRig | null;
  archetype: DanceArchetype;
  seed: number;
  lastAt: number;
  greetedAt: number;
}

const COOLDOWN_MS = 18000;
const GREET_RANGE = 5.5;
const GREET_COOLDOWN_MS = 14000;

const SPECS: SpecialSpec[] = [
  // 4 rare creatures
  { id: 'lemur', key: 'story:specials.lemur', x: 9.5, y: FLOOR_HEIGHT, z: 26.0, yaw: Math.PI / 2 },
  { id: 'chimp', key: 'story:specials.chimp', x: 40.0, y: 0, z: 18.0, yaw: 0.4 },
  { id: 'panda', key: 'story:specials.panda', x: 16.0, y: 0, z: 62.0, yaw: 0.8 },
  { id: 'ghoul', key: 'story:specials.ghoul', x: 86.0, y: 0, z: 44.0, yaw: -1.2 },
  // +6 extra side-quest weirdos (+25% cast across main hall, bar, Panorama, and the 9 m galleries)
  { id: 'vinyl_nerd', key: 'story:weirdos.vinyl_nerd', x: 24.0, y: 0, z: 15.0, yaw: -0.3 },
  { id: 'techno_monk', key: 'story:weirdos.techno_monk', x: 9.5, y: FLOOR_HEIGHT, z: 43.0, yaw: Math.PI / 2 },
  { id: 'lost_dj', key: 'story:weirdos.lost_dj', x: 39.0, y: FLOOR_HEIGHT, z: 28.5, yaw: Math.PI },
  { id: 'panorama_diva', key: 'story:weirdos.panorama_diva', x: 52.0, y: FLOOR_HEIGHT, z: 50.5, yaw: -Math.PI / 2 },
  { id: 'coatless_tourist', key: 'story:weirdos.coatless_tourist', x: 74.0, y: 0, z: 19.0, yaw: 0.9 },
  { id: 'strobe_mystic', key: 'story:weirdos.strobe_mystic', x: 50.0, y: 0, z: 62.0, yaw: -0.6 },
];

/** Distinct skinned crowd GLB for each humanoid weirdo + ghoul so none matches its neighbours (#280). */
const CROWD_SPECS: Partial<Record<SpecialId, CrowdFigureSpec>> = {
  vinyl_nerd: { model: 'crowd_0', outfit: 0x282b34, tintStrength: 0.35, accent: 0x3fa7ff, prop: 'vinyl', archetype: 'chill_nod' },
  techno_monk: { model: 'crowd_2', outfit: 0x3a2a1e, tintStrength: 0.35, accent: 0xffaa44, prop: 'aura', archetype: 'choir_trance' },
  lost_dj: { model: 'crowd_4', outfit: 0x181a20, tintStrength: 0.35, accent: 0x44ff88, prop: 'headphones', archetype: 'techno_pump' },
  panorama_diva: { model: 'crowd_5', outfit: 0x4a1638, tintStrength: 0.38, accent: 0xff62c8, prop: 'hat', archetype: 'diva_sway' },
  coatless_tourist: { model: 'crowd_7', outfit: 0x6b3a24, tintStrength: 0.35, accent: 0xffe066, prop: 'shades', archetype: 'techno_pump' },
  strobe_mystic: { model: 'crowd_1', outfit: 0x22163a, tintStrength: 0.38, accent: 0xc255ff, prop: 'aura', archetype: 'choir_trance' },
  ghoul: {
    model: 'crowd_3',
    outfit: 0x4b8a3b,
    tintStrength: 0.45,
    accent: 0x98ff4d,
    prop: 'ghoul_eyes',
    archetype: 'leather_groove',
    emissive: 0x1d4e16,
  },
};

function buildLemur(): THREE.Group {
  const g = new THREE.Group();
  const grey = new THREE.MeshStandardMaterial({ color: 0x8b9099, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: 0xeaeef2, roughness: 0.85 });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffc038 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.38, 6, 10), grey);
  body.position.y = 0.46;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), white);
  belly.position.set(0, 0.44, 0.08);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), white);
  head.position.set(0, 0.82, 0.05);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 8), dark);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.79, 0.19);
  for (const sx of [-0.06, 0.06]) {
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), dark);
    mask.position.set(sx, 0.84, 0.15);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), amber);
    eye.position.set(sx, 0.84, 0.19);
    g.add(mask, eye);
  }
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.14, 8), i % 2 === 0 ? white : dark);
    seg.position.set(0, 0.38 + i * 0.12, -0.22 - Math.sin(i * 0.35) * 0.14);
    seg.rotation.x = -0.3 + i * 0.06;
    g.add(seg);
  }
  g.add(body, belly, head, snout);
  return g;
}

function buildChimp(): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x261d18, roughness: 0.9 });
  const face = new THREE.MeshStandardMaterial({ color: 0x8f6b54, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.46, 6, 10), fur);
  torso.position.y = 0.72;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), fur);
  head.position.set(0, 1.22, 0.04);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), face);
  muzzle.position.set(0, 1.18, 0.17);
  for (const sx of [-0.21, 0.21]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), face);
    ear.position.set(sx, 1.24, 0.02);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.48, 6, 8), fur);
    arm.position.set(sx * 1.45, 0.96, 0.1);
    arm.rotation.z = sx < 0 ? 0.55 : -0.55;
    arm.rotation.x = -0.45;
    g.add(ear, arm);
  }
  for (const lx of [-0.13, 0.13]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 8), fur);
    leg.position.set(lx, 0.26, 0);
    g.add(leg);
  }
  g.add(torso, head, muzzle);
  return g;
}

function buildPanda(): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xedeff2, roughness: 0.9 });
  const black = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.85 });

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), white);
  belly.scale.set(1, 1.12, 0.92);
  belly.position.y = 0.78;
  const chestBand = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.39, 0.28, 12), black);
  chestBand.position.y = 1.04;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), white);
  head.position.set(0, 1.44, 0.04);
  for (const sx of [-0.18, 0.18]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), black);
    ear.position.set(sx * 1.15, 1.68, 0.02);
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), black);
    patch.position.set(sx * 0.62, 1.47, 0.24);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), black);
    arm.position.set(sx * 2.15, 0.96, 0.08);
    arm.rotation.z = sx < 0 ? 0.35 : -0.35;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.34, 6, 8), black);
    leg.position.set(sx * 1.05, 0.28, 0);
    g.add(ear, patch, arm, leg);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), black);
  nose.position.set(0, 1.38, 0.31);
  g.add(belly, chestBand, head, nose);
  return g;
}

/** Fallback primitive humanoid used ONLY if a crowd GLB fails to load (never crashes on 404). */
function buildPrimitiveFallback(outfit: number, accent: number, prop: WeirdoProp): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: outfit, roughness: 0.75, metalness: 0.18 });
  const skinMat = new THREE.MeshStandardMaterial({ color: prop === 'ghoul_eyes' ? 0x5c8a48 : 0xd4b29c, roughness: 0.75 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.85 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.76, 10), bodyMat);
  torso.position.y = 1.06;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
  head.position.y = 1.62;
  for (const sx of [-0.28, 0.28]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.5, 6, 8), bodyMat);
    arm.position.set(sx, 1.05, 0.06);
    arm.rotation.z = sx < 0 ? 0.18 : -0.18;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.56, 6, 8), darkMat);
    leg.position.set(sx * 0.48, 0.36, 0);
    g.add(arm, leg);
  }
  g.add(torso, head);
  attachProp(g, null, prop, accent);
  return g;
}

/** Build the character's signature prop and attach it to head/hand bone when present, else 1.8 m fixed offsets. */
function attachProp(model: THREE.Object3D, rig: DanceRig | null, prop: WeirdoProp, accent: number): void {
  const accentMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.42,
    roughness: 0.4,
  });

  if (prop === 'vinyl') {
    const sleeveGroup = new THREE.Group();
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.025), accentMat);
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.012, 16),
      new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.25, metalness: 0.6 }),
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0.08, 0.02, -0.005);
    sleeveGroup.add(sleeve, disc);
    if (rig?.foreArmR) {
      sleeveGroup.position.set(0.06, -0.22, 0.14);
      sleeveGroup.rotation.set(0.15, -0.35, 0.1);
      rig.foreArmR.add(sleeveGroup);
    } else {
      sleeveGroup.position.set(-0.28, 1.02, 0.2);
      sleeveGroup.rotation.y = -0.3;
      model.add(sleeveGroup);
    }
    return;
  }

  if (prop === 'headphones') {
    const hp = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 16, Math.PI), accentMat);
    band.position.y = 0.08;
    for (const sx of [-0.145, 0.145]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.042, 10), accentMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(sx, 0.05, 0);
      hp.add(cup);
    }
    hp.add(band);
    if (rig?.head) {
      hp.position.set(0, 0.07, 0);
      rig.head.add(hp);
    } else {
      hp.position.set(0, 1.64, 0);
      model.add(hp);
    }
    return;
  }

  if (prop === 'hat') {
    const hat = new THREE.Group();
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 14), accentMat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 12), accentMat);
    crown.position.y = 0.09;
    hat.add(brim, crown);
    if (rig?.head) {
      hat.position.set(0, 0.22, 0);
      rig.head.add(hat);
    } else {
      hat.position.set(0, 1.78, 0);
      model.add(hat);
    }
    return;
  }

  if (prop === 'shades') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), accentMat);
    if (rig?.head) {
      visor.position.set(0, 0.09, 0.12);
      rig.head.add(visor);
    } else {
      visor.position.set(0, 1.64, 0.14);
      model.add(visor);
    }
    return;
  }

  if (prop === 'ghoul_eyes') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xaaff55 });
    const eyes = new THREE.Group();
    for (const sx of [-0.055, 0.055]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), eyeMat);
      eye.position.set(sx, 0, 0);
      eyes.add(eye);
    }
    if (rig?.head) {
      eyes.position.set(0, 0.1, 0.13);
      rig.head.add(eyes);
    } else {
      eyes.position.set(0, 1.64, 0.15);
      model.add(eyes);
    }
    return;
  }

  // Aura ring (techno_monk & strobe_mystic).
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 18), accentMat);
  ring.rotation.x = Math.PI / 2;
  if (rig?.head) {
    ring.position.set(0, 0.3, 0);
    rig.head.add(ring);
  } else {
    ring.position.set(0, 1.9, 0);
    model.add(ring);
  }
}

function disposeTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) m?.dispose();
  });
}

function buildInitialFigure(id: SpecialId): THREE.Group {
  if (id === 'lemur') return buildLemur();
  if (id === 'chimp') return buildChimp();
  if (id === 'panda') return buildPanda();
  const c = CROWD_SPECS[id]!;
  return buildPrimitiveFallback(c.outfit, c.accent, c.prop);
}

export class RareCreatures {
  readonly root = new THREE.Group();
  private entries: SpecialEntry[] = [];
  private t = 0;
  private beatN = 0;
  private lastGreetAt = -1e9;

  constructor() {
    this.root.name = 'rare_creatures';
    this.root.userData.painterlyRole = 'character';
    const beaconGeo = new THREE.OctahedronGeometry(0.11, 0);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.78, toneMapped: false });

    bus.on('beat', ({ n }) => {
      this.beatN = n;
    });

    for (let i = 0; i < SPECS.length; i++) {
      const s = SPECS[i];
      const group = new THREE.Group();
      group.name = `special_${s.id}`;
      group.position.set(s.x, s.y, s.z);
      group.rotation.y = s.yaw;

      const figure = buildInitialFigure(s.id);
      group.add(figure);

      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, s.id === 'lemur' ? 1.45 : 2.32, 0);
      group.add(beacon);
      this.root.add(group);

      const crowdSpec = CROWD_SPECS[s.id];
      const entry: SpecialEntry = {
        ...s,
        group,
        figure,
        beacon,
        rig: null,
        archetype: crowdSpec?.archetype ?? 'chill_nod',
        seed: i * 2.13 + 0.7,
        lastAt: -1e9,
        greetedAt: -1e9,
      };
      this.entries.push(entry);

      if (crowdSpec) {
        loadModel(crowdSpec.model).then((model) => {
          if (!model) return;
          const tint = new THREE.Color(crowdSpec.outfit);
          model.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh || !mesh.material) return;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m instanceof THREE.MeshStandardMaterial) {
                m.color.lerp(tint, crowdSpec.tintStrength);
                if (crowdSpec.emissive !== undefined) {
                  m.emissive.setHex(crowdSpec.emissive);
                  m.emissiveIntensity = 0.28;
                }
              }
            }
          });
          const rig = bindRig(model);
          attachProp(model, rig, crowdSpec.prop, crowdSpec.accent);

          group.remove(entry.figure);
          disposeTree(entry.figure);
          const holder = new THREE.Group();
          holder.add(model);
          group.add(holder);
          entry.figure = holder;
          entry.rig = rig;
        });
      }
    }
  }

  update(dt: number, beatPulse: number): void {
    this.t += dt;
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (e.rig) {
        e.group.position.y = e.y;
        e.group.rotation.y = e.yaw + Math.sin(this.t * 0.9 + i) * 0.16;
        animateCharacter(e.rig, {
          dt,
          t: this.t,
          beatN: this.beatN,
          beatPulse,
          archetype: e.archetype,
          moveSpeed: 0,
          attentive: false,
          talking: false,
          cheer: false,
          finale: state.finale,
          seed: e.seed,
        });
      } else {
        const bob = Math.abs(Math.sin(this.t * 3.8 + i * 1.4)) * 0.09 + beatPulse * 0.06;
        e.group.position.y = e.y + bob;
        e.group.rotation.y = e.yaw + Math.sin(this.t * 1.3 + i) * 0.28;
        e.figure.rotation.z = Math.sin(this.t * 3.8 + i * 1.1) * 0.05;
      }
      e.beacon.rotation.y = this.t * 2.1;
    }
  }

  /** Rare creatures and side-quest weirdos call out when you walk nearby on either floor. */
  ambientGreet(x: number, z: number, playerY: number): void {
    if (!state.started || state.ending || state.inputLocked) return;
    const now = performance.now();
    if (now - this.lastGreetAt < 3500) return;
    const r2 = GREET_RANGE * GREET_RANGE;
    for (const e of this.entries) {
      if (Math.abs(e.y - playerY) > 2.2) continue;
      if (now - e.greetedAt < GREET_COOLDOWN_MS) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      if (dx * dx + dz * dz < r2) {
        this.lastGreetAt = now;
        e.greetedAt = now;
        bus.emit('ui:say', { key: e.key, seconds: 4.5 });
        return;
      }
    }
  }

  near(x: number, z: number, playerY: number, range: number): boolean {
    const r2 = range * range;
    for (const e of this.entries) {
      if (Math.abs(e.y - playerY) > 2.2) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  interact(x: number, z: number, playerY: number, range: number): boolean {
    const r2 = range * range;
    const now = performance.now();
    for (const e of this.entries) {
      if (Math.abs(e.y - playerY) > 2.2) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      if (dx * dx + dz * dz >= r2) continue;
      bus.emit('ui:say', { key: e.key, seconds: 5 });
      if (now - e.lastAt >= COOLDOWN_MS) {
        e.lastAt = now;
        if (e.id === 'panda' || e.id === 'panorama_diva') {
          bus.emit('item:consumed', { item: 'ice_cream' });
        } else if (e.id === 'lemur' || e.id === 'techno_monk') {
          state.trip = Math.max(0, state.trip - 10);
          bus.emit('trip:changed', { trip: state.trip });
        } else if (e.id === 'lost_dj') {
          bus.emit('item:spawn', { item: 'mate', x: e.x + 1.0, z: e.z });
        } else if (e.id === 'strobe_mystic') {
          if (Math.random() < 0.5) {
            state.trip = Math.max(0, state.trip - 12);
            bus.emit('trip:changed', { trip: state.trip });
          } else {
            bus.emit('item:spawn', { item: 'mate', x: e.x - 1.2, z: e.z });
          }
        } else if (e.id === 'chimp' || e.id === 'vinyl_nerd' || e.id === 'coatless_tourist') {
          bus.emit('crowd:cheer', {});
        }
      }
      return true;
    }
    return false;
  }
}
