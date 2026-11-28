// Rare club creatures: Ring-tailed Lemur (west 9 m gallery), Chimpanzee (main hall),
// Giant Panda (Panorama Bar), and Glowing Ghoul (toilet corridor). Press Space next to any of them.
import * as THREE from 'three';
import { bus, state, FLOOR_HEIGHT, type TextKey } from '../contracts';

interface SpecialSpec {
  id: 'lemur' | 'chimp' | 'panda' | 'ghoul';
  key: TextKey;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

interface SpecialEntry extends SpecialSpec {
  group: THREE.Group;
  lastAt: number;
}

const COOLDOWN_MS = 18000;

const SPECS: SpecialSpec[] = [
  { id: 'lemur', key: 'story:specials.lemur', x: 9.5, y: FLOOR_HEIGHT, z: 26.0, yaw: Math.PI / 2 },
  { id: 'chimp', key: 'story:specials.chimp', x: 40.0, y: 0, z: 18.0, yaw: 0.4 },
  { id: 'panda', key: 'story:specials.panda', x: 16.0, y: 0, z: 62.0, yaw: 0.8 },
  { id: 'ghoul', key: 'story:specials.ghoul', x: 86.0, y: 0, z: 44.0, yaw: -1.2 },
];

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
  // Iconic tall black-and-white ringed tail curling behind.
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

function buildGhoul(): THREE.Group {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    color: 0x5c8a48,
    emissive: 0x26ff55,
    emissiveIntensity: 0.85,
    roughness: 0.7,
  });
  const rags = new THREE.MeshStandardMaterial({ color: 0x22261e, roughness: 0.95 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xbaff66, toneMapped: false });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.74, 10), rags);
  torso.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skin);
  head.position.set(0, 1.6, 0.04);
  for (const sx of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeMat);
    eye.position.set(sx, 1.63, 0.2);
    g.add(eye);
  }
  for (const sx of [-0.26, 0.26]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.56, 6, 8), skin);
    arm.position.set(sx, 1.08, 0.12);
    arm.rotation.x = -0.35;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.58, 6, 8), rags);
    leg.position.set(sx * 0.55, 0.36, 0);
    g.add(arm, leg);
  }
  g.add(torso, head);
  return g;
}

export class RareCreatures {
  readonly root = new THREE.Group();
  private entries: SpecialEntry[] = [];
  private t = 0;

  constructor() {
    this.root.name = 'rare_creatures';
    this.root.userData.painterlyRole = 'character';
    for (const s of SPECS) {
      const group =
        s.id === 'lemur' ? buildLemur() : s.id === 'chimp' ? buildChimp() : s.id === 'panda' ? buildPanda() : buildGhoul();
      group.name = `special_${s.id}`;
      group.position.set(s.x, s.y, s.z);
      group.rotation.y = s.yaw;
      this.root.add(group);
      this.entries.push({ ...s, group, lastAt: -1e9 });
    }
  }

  update(dt: number, beatPulse: number): void {
    this.t += dt;
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const bob = Math.abs(Math.sin(this.t * 3.8 + i * 1.4)) * 0.09 + beatPulse * 0.06;
      e.group.position.y = e.y + bob;
      e.group.rotation.y = e.yaw + Math.sin(this.t * 1.3 + i) * 0.28;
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
      bus.emit('ui:say', { key: e.key, seconds: 4.5 });
      if (now - e.lastAt >= COOLDOWN_MS) {
        e.lastAt = now;
        if (e.id === 'panda') {
          bus.emit('item:consumed', { item: 'ice_cream' });
        } else if (e.id === 'lemur') {
          state.trip = Math.max(0, state.trip - 8);
          bus.emit('trip:changed', { trip: state.trip });
        } else if (e.id === 'chimp') {
          bus.emit('crowd:cheer', {});
        }
      }
      return true;
    }
    return false;
  }
}
