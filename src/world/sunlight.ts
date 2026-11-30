// Sunday morning sunlight patches after Panorama Bar shutters open. Issue #245.
// Patches lie below the south window bays on both floors: standing in one drops trip by 2/s
// (netting against trip.ts's slow rise), briefly brightens the patch, and increases guard sight 1.5x.
import * as THREE from 'three';
import { bus, state, FLOOR_HEIGHT } from '../contracts';

const SUN_PATCHES: readonly { x: number; z: number; hw: number; hd: number }[] = [
  { x: 18, z: 66, hw: 2.6, hd: 3.6 },
  { x: 30, z: 66, hw: 2.6, hd: 3.6 },
  { x: 42, z: 66, hw: 2.6, hd: 3.6 },
  { x: 52, z: 66, hw: 2.4, hd: 3.6 },
];

const TRIP_DROP_PER_SECOND = 2;
const BASE_OPACITY = 0.42;
const STING_OPACITY_BOOST = 0.28;
const STING_SECONDS = 0.45;

function inSunPatch(x: number, z: number): boolean {
  for (const s of SUN_PATCHES) {
    if (Math.abs(x - s.x) <= s.hw && Math.abs(z - s.z) <= s.hd) return true;
  }
  return false;
}

function sunPatchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 224, 150, 0.72)');
  grad.addColorStop(0.55, 'rgba(255, 196, 108, 0.36)');
  grad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Sunlight {
  readonly root = new THREE.Group();
  private shuttersOpen = false;
  private inSun = false;
  private seenFirst = false;
  private sting = 0;
  private patchMat: THREE.MeshBasicMaterial | null = null;

  constructor() {
    this.root.visible = false;
    bus.on('shutters:open', () => {
      if (this.shuttersOpen) return;
      this.shuttersOpen = true;
      this.buildPatches();
      this.root.visible = true;
    });
  }

  /** Returns true while the player is standing in an active morning sun patch. */
  update(dt: number, player: THREE.Vector3): boolean {
    const inSun = this.shuttersOpen && state.started && !state.ending && inSunPatch(player.x, player.z);
    if (inSun && !this.inSun) {
      this.sting = 1;
      if (!this.seenFirst) {
        this.seenFirst = true;
        bus.emit('ui:say', { key: 'story:sunlight.first', seconds: 5 });
      }
    }
    this.inSun = inSun;

    if (inSun && !state.inputLocked && state.trip > 0) {
      const prev = state.trip;
      state.trip = Math.max(0, state.trip - TRIP_DROP_PER_SECOND * dt);
      if (Math.floor(prev) !== Math.floor(state.trip)) {
        bus.emit('trip:changed', { trip: state.trip });
      }
    }

    if (this.sting > 0) {
      this.sting = Math.max(0, this.sting - dt / STING_SECONDS);
    }
    if (this.patchMat) {
      this.patchMat.opacity = BASE_OPACITY + this.sting * STING_OPACITY_BOOST;
    }

    return inSun;
  }

  private buildPatches(): void {
    const mat = new THREE.MeshBasicMaterial({
      map: sunPatchTexture(),
      transparent: true,
      opacity: BASE_OPACITY,
      depthWrite: false,
    });
    this.patchMat = mat;
    for (const s of SUN_PATCHES) {
      for (const y of [0.04, FLOOR_HEIGHT + 0.04]) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.hw * 2, s.hd * 2), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(s.x, y, s.z);
        this.root.add(mesh);
      }
    }
  }
}
