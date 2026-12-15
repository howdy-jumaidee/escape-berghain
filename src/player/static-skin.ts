// Loader & procedural quadruped motion for static player skin models (horse_classic, horse_unicorn, horse_donkey).
import * as THREE from 'three';
import { loadModel } from '../look/models';
import type { CentaurPose } from './centaur';

export class StaticSkinRig {
  readonly group = new THREE.Group();
  loaded = false;
  private body = new THREE.Group();

  constructor(modelName: string, onReady?: () => void) {
    this.group.name = `player_${modelName}`;
    this.group.userData.painterlyRole = 'character';
    this.group.add(this.body);

    loadModel(modelName).then((model) => {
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
      });
      this.body.add(model);

      // Subtle warm aura near the unicorn horn so rare clarity reads in club fog.
      if (modelName === 'horse_unicorn' && Number.isFinite(box.max.y)) {
        const glow = new THREE.PointLight(0xffe699, 0.7, 2.8);
        glow.position.set(0, Math.max(1.2, box.max.y - box.min.y - 0.12), Math.max(0.4, box.max.z * 0.72));
        this.body.add(glow);
      }

      this.loaded = true;
      onReady?.();
    });
  }

  reset(): void {
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.body.scale.set(1, 1, 1);
  }

  animate(p: CentaurPose): void {
    if (!this.loaded) return;
    if (p.ragdoll) {
      // Whole-rig ragdoll physics in Horse drives the fall cleanly for non-skeletal skins.
      this.reset();
      return;
    }

    const phaseA = p.t * 3.0;
    const lookLift = Math.sin(p.look * Math.PI);
    const gallopHop = Math.abs(Math.sin(phaseA)) * (0.095 + p.trip * 0.03) * p.gait;
    const idlePulse = Math.abs(Math.sin(p.t * 2.0)) * 0.015;
    const jitter = p.jitter * 0.14;

    this.body.position.y = gallopHop + idlePulse + Math.abs(jitter) * 0.06;
    this.body.rotation.x = Math.sin(phaseA) * 0.08 * p.gait - p.stomp * 0.34 + lookLift * 0.24 + p.pitch * 0.15;
    this.body.rotation.z = Math.sin(phaseA) * 0.065 * p.gait + p.sway * 0.45 + jitter * 0.35;
    this.body.rotation.y = Math.sin(phaseA * 0.5) * 0.055 * p.gait + jitter * 0.65;
    const breath = 1 + Math.sin(p.t * 4.0) * 0.015 * (0.3 + p.gait * 0.7);
    this.body.scale.set(1 / Math.sqrt(breath), breath, 1 / Math.sqrt(breath));
  }
}
