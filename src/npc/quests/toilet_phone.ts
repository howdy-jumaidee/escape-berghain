// Side quest #238 (part 1): dirty toilet phone.
// Talk to toilet_junkie -> pick up the plunger -> tap Space on the beat 4 times in a row
// at the east stall (works on keyboard and mobile touch via player:grab + BeatCounter) ->
// return the phone to toilet_junkie for +1 horse head (heads:claim) and the shortcut gate (quest:done -> world).
// Spots come from layoutB.toilet in levels/level1.json so they stay on the two-cell washroom.
import * as THREE from 'three';
import { BeatCounter, bus, cellCenter, state } from '../../contracts';
import { level } from '../../data';

interface ToiletSpots {
  plunger?: [number, number];
  fishing?: [number, number];
}
const spots = (level as { layoutB?: { toilet?: ToiletSpots } }).layoutB?.toilet;
const PLUNGER_AT: [number, number] = spots?.plunger ?? [76.9, 34.45];
const FISHING_AT: [number, number] = spots?.fishing ?? [82.72, 32.32];
const JUNKIE_CELL: [number, number] = level.npcs.find((n) => n.id === 'toilet_junkie')?.cell ?? [13, 5];
const FISHING_BEATS = 4;
const CUBICLE_RANGE = 2.6;

type Stage = 'idle' | 'need_plunger' | 'have_plunger' | 'have_phone' | 'done';

export function startToiletPhone(root: THREE.Group): void {
  let stage: Stage = state.quests.includes('toilet_phone') ? 'done' : 'idle';
  const counter = new BeatCounter(180);
  let streak = 0;

  const cubiclePos = { x: FISHING_AT[0], z: FISHING_AT[1] };
  const junkiePos = cellCenter(JUNKIE_CELL[0], JUNKIE_CELL[1]);
  const junkieNudge = (level as { layoutB?: { nudges?: Record<string, [number, number]> } }).layoutB?.nudges?.toilet_junkie;
  if (junkieNudge) {
    junkiePos.x += junkieNudge[0];
    junkiePos.z += junkieNudge[1];
  }

  // Plunger in the corridor, clear of both regulars.
  const plunger = new THREE.Group();
  plunger.position.set(PLUNGER_AT[0], 0, PLUNGER_AT[1]);
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6),
    new THREE.MeshStandardMaterial({ color: 0xb88b58, roughness: 0.8 }),
  );
  handle.position.y = 0.55;
  handle.rotation.z = 0.22;
  const cup = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6),
    new THREE.MeshStandardMaterial({ color: 0xc22b2b, roughness: 0.5, emissive: 0x551010, emissiveIntensity: 0.45 }),
  );
  cup.position.set(-0.08, 0.1, 0);
  plunger.add(handle, cup);
  plunger.visible = stage !== 'done';
  root.add(plunger);

  // Faint cyan screen glint at the east stall door while the player holds the plunger.
  const phoneGlint = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.03, 0.22),
    new THREE.MeshBasicMaterial({ color: 0x7ceeff, transparent: true, opacity: 0.85 }),
  );
  phoneGlint.position.set(cubiclePos.x, 0.35, cubiclePos.z);
  phoneGlint.visible = false;
  root.add(phoneGlint);

  bus.on('game:start', () => {
    if (!state.quests.includes('toilet_phone')) {
      stage = 'idle';
      streak = 0;
      plunger.visible = true;
      phoneGlint.visible = false;
    }
  });

  bus.on('beat', ({ n, time }) => {
    counter.beat(n, time);
  });

  const offerQuest = () => {
    if (stage !== 'idle' || state.ending) return;
    stage = 'need_plunger';
    bus.emit('ui:say', { key: 'story:quests.toilet_phone.offer', seconds: 5 });
  };

  const finishQuest = () => {
    if (stage !== 'have_phone' || state.ending) return;
    stage = 'done';
    phoneGlint.visible = false;
    if (!state.quests.includes('toilet_phone')) state.quests.push('toilet_phone');
    bus.emit('quest:done', { id: 'toilet_phone' });
    bus.emit('heads:claim', { by: 'toilet_phone' });
    bus.emit('crowd:cheer', {});
    bus.emit('ui:say', { key: 'story:quests.toilet_phone.done', seconds: 5.5 });
  };

  bus.on('npc:focus', ({ npc }) => {
    if (npc !== 'toilet_junkie') return;
    if (stage === 'idle') offerQuest();
    else if (stage === 'have_phone') finishQuest();
  });

  bus.on('player:grab', ({ x, z }) => {
    if (state.floor !== 0 || state.ending || stage === 'done') return;

    if (stage === 'idle' && Math.hypot(x - junkiePos.x, z - junkiePos.z) < 4.5) {
      offerQuest();
      return;
    }

    if ((stage === 'idle' || stage === 'need_plunger') && Math.hypot(x - plunger.position.x, z - plunger.position.z) < 3.0) {
      stage = 'have_plunger';
      streak = 0;
      plunger.visible = false;
      phoneGlint.visible = true;
      bus.emit('ui:say', { key: 'story:quests.toilet_phone.plunger', seconds: 4.5 });
      return;
    }

    // Tap Space (player:grab) on the beat 4 times in a row at the east stall. Works on desktop and mobile touch.
    if (stage === 'have_plunger' && Math.hypot(x - cubiclePos.x, z - cubiclePos.z) < CUBICLE_RANGE) {
      const count = counter.stomp(performance.now());
      if (count === 0) {
        streak = 0;
        phoneGlint.position.y = 0.35;
        bus.emit('ui:say', { key: 'story:quests.toilet_phone.fishing', seconds: 4 });
        return;
      }
      streak = count;
      if (streak === 1) bus.emit('ui:say', { key: 'story:quests.toilet_phone.fishing', seconds: 3.5 });
      phoneGlint.position.y = 0.35 + (streak / FISHING_BEATS) * 0.45;
      if (streak >= FISHING_BEATS) {
        stage = 'have_phone';
        phoneGlint.visible = false;
        bus.emit('crowd:cheer', {});
      }
      return;
    }

    if (stage === 'have_phone' && Math.hypot(x - junkiePos.x, z - junkiePos.z) < 4.5) {
      finishQuest();
    }
  });
}
