// Side quest #238 (part 1): dirty toilet phone.
// Talk to toilet_junkie -> pick up plunger in toilet corridor -> hold Space in cubicle [14, 5] for 4 beats ->
// return phone to toilet_junkie for +1 horse head (heads:claim) and shortcut gate opening (quest:done -> world).
import * as THREE from 'three';
import { bus, cellCenter, state } from '../../contracts';

const PLUNGER_CELL: [number, number] = [12, 8];
const CUBICLE_CELL: [number, number] = [14, 5];
const JUNKIE_CELL: [number, number] = [14, 6];
const FISHING_BEATS = 4;

type Stage = 'idle' | 'need_plunger' | 'have_plunger' | 'have_phone' | 'done';

export function startToiletPhone(root: THREE.Group): void {
  let stage: Stage = state.quests.includes('toilet_phone') ? 'done' : 'idle';
  let spaceHeld = false;
  let beatsHeld = 0;
  let fishingHintShown = false;
  const player = new THREE.Vector3();

  const plungerPos = cellCenter(PLUNGER_CELL[0], PLUNGER_CELL[1]);
  const cubiclePos = cellCenter(CUBICLE_CELL[0], CUBICLE_CELL[1]);
  const junkiePos = cellCenter(JUNKIE_CELL[0], JUNKIE_CELL[1]);

  // Visible plunger leaning against the toilet corridor wall.
  const plunger = new THREE.Group();
  plunger.position.set(plungerPos.x - 1.6, 0, plungerPos.z + 1.6);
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

  // Faint cyan screen glint inside the cubicle bowl while the player holds the plunger.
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
      beatsHeld = 0;
      fishingHintShown = false;
      plunger.visible = true;
      phoneGlint.visible = false;
    }
  });

  bus.on('player:moved', ({ x, z }) => player.set(x, 0, z));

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
      plunger.visible = false;
      phoneGlint.visible = true;
      bus.emit('ui:say', { key: 'story:quests.toilet_phone.plunger', seconds: 4.5 });
      return;
    }

    if (stage === 'have_plunger' && Math.hypot(x - cubiclePos.x, z - cubiclePos.z) < 3.4) {
      if (!fishingHintShown) {
        fishingHintShown = true;
        bus.emit('ui:say', { key: 'story:quests.toilet_phone.fishing', seconds: 4.5 });
      }
      return;
    }

    if (stage === 'have_phone' && Math.hypot(x - junkiePos.x, z - junkiePos.z) < 4.5) {
      finishQuest();
    }
  });

  addEventListener('keydown', (e) => {
    if (e.code === 'Space') spaceHeld = true;
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      spaceHeld = false;
      beatsHeld = 0;
    }
  });
  addEventListener('blur', () => {
    spaceHeld = false;
    beatsHeld = 0;
  });

  bus.on('beat', () => {
    if (stage !== 'have_plunger' || state.floor !== 0 || state.ending || state.inputLocked) return;
    const inCubicle = Math.hypot(player.x - cubiclePos.x, player.z - cubiclePos.z) < 3.4;
    if (!inCubicle || !spaceHeld) {
      beatsHeld = 0;
      return;
    }
    if (!fishingHintShown) {
      fishingHintShown = true;
      bus.emit('ui:say', { key: 'story:quests.toilet_phone.fishing', seconds: 4.5 });
    }
    beatsHeld++;
    phoneGlint.position.y = 0.35 + (beatsHeld / FISHING_BEATS) * 0.45;
    if (beatsHeld >= FISHING_BEATS) {
      stage = 'have_phone';
      phoneGlint.visible = false;
      bus.emit('crowd:cheer', {});
    }
  });
}
