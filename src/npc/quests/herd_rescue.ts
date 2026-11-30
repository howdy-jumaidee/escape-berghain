// Side quest #242: rescue Kevin from the herd by landing 8 on-beat stomps in a row next to him.
// Self-contained module registered by one line in src/npc/index.ts.
import * as THREE from 'three';
import { BeatCounter, bus, state } from '../../contracts';
import { placeModel } from '../../look/models';

const RESCUE_STOMPS = 8;
const RESCUE_RANGE = 5.2;

export interface HerdTarget {
  holders: THREE.Object3D[];
  objects: THREE.Object3D[];
}

export function startHerdRescue(root: THREE.Group, herd: HerdTarget | undefined): void {
  if (!herd || !herd.holders[0] || !herd.objects[0]) return;
  const holder = herd.holders[0];
  const figure = herd.objects[0];

  const counter = new BeatCounter(150);
  let streak = 0;
  let done = state.quests.includes('herd_rescue');
  // Only arm Kevin after the main-chain herd sync (or Continue with ticket 47 already found)
  // so Kevin's lines never collide with the story's 4-stomp herd sync.
  let armed = state.fragments.includes(3);

  // Subtle cyan glance-marker above Kevin while armed and unrescued so players spot which horse is watching them.
  const markerGeo = new THREE.OctahedronGeometry(0.11, 0);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x7ee8ff, transparent: true, opacity: 0.78, depthWrite: false });
  const marker = new THREE.Mesh(markerGeo, markerMat);
  marker.position.set(0, 2.55, 0);
  marker.visible = false;
  holder.add(marker);

  bus.on('herd:synced', () => {
    armed = true;
  });
  bus.on('fragment:found', ({ id }) => {
    if (id === 3) armed = true;
  });

  const player = new THREE.Vector3();
  bus.on('player:moved', ({ x, z }) => {
    player.set(x, 0, z);
    if (armed && !done && state.floor === 1) {
      const d = Math.hypot(x - holder.position.x, z - holder.position.z);
      marker.visible = state.started && d < 14;
      if (d < 9) {
        // Kevin glances toward you from the herd.
        figure.rotation.y = Math.atan2(x - holder.position.x, z - holder.position.z);
      }
    } else {
      marker.visible = false;
    }
  });

  bus.on('beat', ({ n, time }) => {
    counter.beat(n, time);
    if (armed && !done && marker.visible) {
      marker.rotation.y += 0.45;
      marker.position.y = 2.55 + (n % 2 === 0 ? 0.08 : 0);
    }
  });

  const spawnPuff = (x: number, z: number) => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd8f4ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const geo = new THREE.RingGeometry(0.35, 0.55, 24);
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, holder.position.y + 0.08, z);
    root.add(ring);
    const t0 = performance.now();
    const tick = () => {
      const k = (performance.now() - t0) / 550;
      if (k >= 1) {
        root.remove(ring);
        geo.dispose();
        mat.dispose();
        return;
      }
      ring.scale.setScalar(1 + k * 4.2);
      ring.position.y = holder.position.y + 0.08 + k * 0.9;
      mat.opacity = (1 - k) * 0.9;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  bus.on('player:stomp', ({ x, z, time }) => {
    if (!armed || done || state.floor !== 1 || state.ending || !state.started) return;
    const d = Math.hypot(x - holder.position.x, z - holder.position.z);
    if (d > RESCUE_RANGE) return;

    const count = counter.stomp(time);
    if (count === 0) {
      if (streak > 0) {
        streak = 0;
        bus.emit('ui:say', { key: 'story:quests.herd_rescue.miss', seconds: 3.5 });
      }
      return;
    }

    streak = count;
    if (streak === 2 || streak === 4 || streak === 6) {
      const idx = streak / 2 - 1;
      bus.emit('ui:say', { key: `story:quests.herd_rescue.remember.${idx}`, seconds: 3.2 });
      return;
    }

    if (streak >= RESCUE_STOMPS) {
      done = true;
      marker.visible = false;
      // Swap Kevin from horse figure back into a human crowd dancer.
      while (figure.children.length > 0) figure.remove(figure.children[0]);
      figure.add(placeModel('crowd_4', { x: 0.55, y: 1.8, z: 0.35 }));
      spawnPuff(holder.position.x, holder.position.z);

      if (!state.quests.includes('herd_rescue')) state.quests.push('herd_rescue');
      bus.emit('quest:done', { id: 'herd_rescue' });
      bus.emit('heads:claim', { by: 'herd_rescue' });
      bus.emit('crowd:cheer', {});
      bus.emit('ui:say', { key: 'story:quests.herd_rescue.remember.3', seconds: 2.6 });
      window.setTimeout(() => {
        if (!state.ending) bus.emit('ui:say', { key: 'story:quests.herd_rescue.done', seconds: 5.5 });
      }, 2700);
    }
  });

  // Once Kevin is rescued, herd pass-out warnings get a hopeful coda.
  bus.on('ui:say', ({ key }) => {
    if (!state.quests.includes('herd_rescue')) return;
    if (key !== 'story:spirit_guide.herd_warning_1' && key !== 'story:spirit_guide.herd_warning_2') return;
    window.setTimeout(() => {
      if (!state.ending) bus.emit('ui:say', { key: 'story:quests.herd_rescue.hopeful', seconds: 4.5 });
    }, 5200);
  });
}
