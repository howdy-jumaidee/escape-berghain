// Player centaur rig binder & procedural quadruped/club animation for public/models/centaur.glb (31 bones).
// Uses delta rotations over each bone's rest quaternion so Blender bone orientations stay exact.
import * as THREE from 'three';
import { loadModel } from '../look/models';

export interface CentaurPose {
  t: number;
  gait: number;
  trip: number;
  sway: number;
  pitch: number;
  stomp: number;
  look: number;
  jitter: number;
  ragdoll: boolean;
}

const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
const _delta = new THREE.Quaternion();

export class CentaurRig {
  readonly group = new THREE.Group();
  loaded = false;
  private bones = new Map<string, THREE.Object3D>();
  private rest = new Map<string, THREE.Quaternion>();

  constructor(onReady?: () => void) {
    this.group.name = 'player_centaur';
    this.group.userData.painterlyRole = 'character';

    loadModel('centaur').then((model) => {
      if (!model) return;
      model.userData.painterlyRole = 'character';
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.005) {
        model.position.y -= box.min.y;
      }
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.frustumCulled = false;
        if (o.name && !this.bones.has(o.name)) {
          this.bones.set(o.name, o);
          this.rest.set(o.name, o.quaternion.clone());
        }
      });
      this.group.add(model);
      this.loaded = true;
      onReady?.();
    });
  }

  /** Apply delta local rotation (rx, ry, rz) on top of a named bone's rest quaternion. */
  private rot(name: string, rx: number, ry: number, rz: number): void {
    // Three.js GLTFLoader strips dots from Blender bone names (e.g. front_thigh.L -> front_thighL).
    const key = this.bones.has(name) ? name : name.replace(/\./g, '');
    const b = this.bones.get(key);
    const r = this.rest.get(key);
    if (!b || !r) return;
    _euler.set(rx, ry, rz, 'XYZ');
    _delta.setFromEuler(_euler);
    b.quaternion.copy(r).multiply(_delta);
  }

  reset(): void {
    if (!this.loaded) return;
    for (const [name, b] of this.bones) {
      const r = this.rest.get(name);
      if (r) b.quaternion.copy(r);
    }
  }

  animate(p: CentaurPose): void {
    if (!this.loaded) return;

    if (p.ragdoll) {
      const w = Math.sin(p.t * 5);
      this.rot('spine_01', 0.35 + w * 0.12, 0, p.sway * 0.6);
      this.rot('chest', 0.2, 0, -p.sway * 0.4);
      this.rot('neck', 0.35, 0, w * 0.25);
      this.rot('head', 0.25, w * 0.2, 0);
      this.rot('front_thigh.L', -0.7, 0, 0.4);
      this.rot('front_thigh.R', 0.55, 0, -0.45);
      this.rot('hind_thigh.L', 0.5, 0, 0.4);
      this.rot('hind_thigh.R', -0.6, 0, -0.4);
      this.rot('front_shin.L', 0.6, 0, 0);
      this.rot('front_shin.R', 0.7, 0, 0);
      this.rot('hind_shin.L', -0.5, 0, 0);
      this.rot('hind_shin.R', -0.5, 0, 0);
      this.rot('upper_arm.L', -0.5, 0, 0.55);
      this.rot('upper_arm.R', -0.4, 0, -0.55);
      this.rot('tail_01', 0.3, w * 0.4, 0);
      return;
    }

    const amp = (0.36 + p.trip * 0.16) * p.gait;
    const phaseA = p.t * 3.0;
    const phaseB = phaseA + Math.PI;
    const fl = Math.sin(phaseA) * amp + p.jitter;
    const fr = Math.sin(phaseB) * amp - p.jitter;
    const hl = Math.sin(phaseB) * amp;
    const hr = Math.sin(phaseA) * amp;
    const lookLift = Math.sin(p.look * Math.PI);

    // 4 horse legs: diagonal trot + knee bend on lift + stomp + wrist-stamp leg lift.
    this.rot('front_thigh.L', fl - p.stomp * 0.75 - lookLift * 0.95, 0, Math.sin(phaseA * 0.5) * 0.06 * p.trip);
    this.rot('front_shin.L', Math.max(0, -fl) * 0.9 + p.stomp * 0.55 + lookLift * 0.7, 0, 0);
    this.rot('front_hoof.L', Math.max(0, fl) * 0.3, 0, 0);

    this.rot('front_thigh.R', fr - p.stomp * 0.75, 0, -Math.sin(phaseB * 0.5) * 0.06 * p.trip);
    this.rot('front_shin.R', Math.max(0, -fr) * 0.9 + p.stomp * 0.55, 0, 0);
    this.rot('front_hoof.R', Math.max(0, fr) * 0.3, 0, 0);

    this.rot('hind_thigh.L', hl, 0, Math.sin(phaseB * 0.5) * 0.05 * p.trip);
    this.rot('hind_shin.L', -Math.max(0, hl) * 0.75, 0, 0);
    this.rot('hind_hoof.L', Math.max(0, -hl) * 0.25, 0, 0);

    this.rot('hind_thigh.R', hr, 0, -Math.sin(phaseA * 0.5) * 0.05 * p.trip);
    this.rot('hind_shin.R', -Math.max(0, hr) * 0.75, 0, 0);
    this.rot('hind_hoof.R', Math.max(0, -hr) * 0.25, 0, 0);

    // Upper torso, spine, neck, head: club groove + drunk sway + look down at wrist stamp.
    const groove = Math.sin(p.t * 2.0) * (0.04 + 0.04 * p.gait);
    this.rot('spine_01', p.pitch * 0.22 + groove + lookLift * 0.22, 0, p.sway * 0.7);
    this.rot('spine_02', groove * 0.8 + lookLift * 0.2, Math.sin(phaseA) * 0.06 * p.gait, p.sway * 0.5);
    this.rot('chest', groove * 0.6, Math.sin(phaseA) * 0.07 * p.gait, p.sway * 0.35);
    this.rot('neck', 0.06 + lookLift * 0.45 + groove, 0, p.sway * 0.4);
    this.rot('head', lookLift * 0.5 - p.stomp * 0.14 + Math.sin(p.t * 1.6) * 0.04, Math.sin(p.t * 0.8) * 0.07, -p.sway * 0.3);

    // Human arms: relaxed club bounce + counter-swing while trotting.
    const armSwing = Math.sin(phaseA) * 0.22 * p.gait;
    const bounce = Math.abs(Math.sin(p.t * 2.0)) * 0.08;
    this.rot('upper_arm.L', -armSwing - bounce - lookLift * 0.35, 0, 0.12 + p.sway * 0.25);
    this.rot('forearm.L', -0.22 - bounce * 1.4 - lookLift * 0.55, 0, 0);
    this.rot('upper_arm.R', armSwing - bounce, 0, -0.12 + p.sway * 0.25);
    this.rot('forearm.R', -0.22 - bounce * 1.4, 0, 0);

    // Horse tail swish.
    const tailSwish = Math.sin(p.t * (1.8 + p.gait * 2.4)) * (0.18 + 0.24 * p.gait);
    this.rot('tail_01', 0.08 * p.gait, tailSwish, 0);
    this.rot('tail_02', 0.06 * p.gait, tailSwish * 0.9, 0);
    this.rot('tail_03', 0.05 * p.gait, tailSwish * 0.8, 0);
  }
}
