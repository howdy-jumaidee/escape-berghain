// World: familiar architectural shapes & backlit club signage so no prop reads as an obscure rectangle.
import * as THREE from 'three';
import { CELL, CEILING, FLOOR_HEIGHT, cellCenter } from '../contracts';
import { level } from '../data';

const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.45, metalness: 0.78 });
const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x7b838e, roughness: 0.32, metalness: 0.88 });
const chrome = new THREE.MeshStandardMaterial({ color: 0xc8d0da, roughness: 0.18, metalness: 0.94 });
const darkWood = new THREE.MeshStandardMaterial({ color: 0x2f2016, roughness: 0.75, metalness: 0.08 });
const warmWood = new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.68, metalness: 0.08 });
const doorSteel = new THREE.MeshStandardMaterial({ color: 0x2f3b34, roughness: 0.55, metalness: 0.65 });
const doorPanel = new THREE.MeshStandardMaterial({ color: 0x232d27, roughness: 0.65, metalness: 0.55 });
const frontDoorMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.52, metalness: 0.72 });
const speakerCab = new THREE.MeshStandardMaterial({ color: 0xe6e6ea, roughness: 0.55, metalness: 0.08 });
const speakerCone = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.85, metalness: 0.2 });
const shutterMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.55, metalness: 0.75 });
const concrete = new THREE.MeshStandardMaterial({ color: 0x6e6a64, roughness: 0.92, metalness: 0.02 });
const upholsteredSeatMat = new THREE.MeshStandardMaterial({ color: 0x242226, roughness: 0.72, metalness: 0.08 });
const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xe6e5de, roughness: 0.28, metalness: 0.04 });
const seatMat = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.45, metalness: 0.08 });
const toiletWaterMat = new THREE.MeshBasicMaterial({ color: 0x1b363e });
const tpPaperMat = new THREE.MeshStandardMaterial({ color: 0xf0eee6, roughness: 0.9, metalness: 0.0 });
const occupiedRedMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
const vacantGreenMat = new THREE.MeshBasicMaterial({ color: 0x34c759 });
const troughWaterMat = new THREE.MeshBasicMaterial({ color: 0x245868 });
const glassMat = new THREE.MeshStandardMaterial({
  color: 0xb8d8e8,
  roughness: 0.15,
  metalness: 0.1,
  transparent: true,
  opacity: 0.32,
});

let cachedTileMat: THREE.MeshStandardMaterial | null = null;
function toiletTileMat(): THREE.MeshStandardMaterial {
  if (cachedTileMat) return cachedTileMat;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a504b';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#252926';
  g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 128);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(128, i);
    g.stroke();
  }
  g.fillStyle = 'rgba(20, 24, 20, 0.16)';
  g.fillRect(0, 96, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTileMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.08 });
  return cachedTileMat;
}

export interface SignStyle {
  text: string;
  bg: string;
  fg: string;
  border?: string;
  width?: number;
  height?: number;
  glowColor?: number;
  icon?: 'exit_right' | 'exit_left' | 'exit_up' | 'exit_down';
}

/** Crisp backlit club lightbox sign readable in dark haze. */
export function makeClubSign(spec: SignStyle): THREE.Group {
  const w = spec.width ?? 2.2;
  const h = spec.height ?? 0.55;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;

  g.fillStyle = spec.bg;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = spec.border ?? spec.fg;
  g.lineWidth = 8;
  g.strokeRect(6, 6, c.width - 12, c.height - 12);

  g.fillStyle = spec.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fontSize = spec.text.length > 13 ? 42 : spec.text.length > 9 ? 50 : 62;
  g.font = `700 ${fontSize}px ui-monospace, Menlo, monospace`;

  let tx = c.width / 2;
  if (spec.icon) {
    // Simple unmistakable running-exit arrow icon on the left side of green exit signs.
    const ix = 64;
    const iy = 64;
    g.beginPath();
    g.arc(ix, iy - 22, 10, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = spec.fg;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(ix, iy - 10);
    g.lineTo(ix - 4, iy + 12);
    g.lineTo(ix - 18, iy + 32);
    g.moveTo(ix - 4, iy + 12);
    g.lineTo(ix + 16, iy + 30);
    g.moveTo(ix - 18, iy + 2);
    g.lineTo(ix + 16, iy - 4);
    g.stroke();
    tx = c.width / 2 + 28;
  }
  g.fillText(spec.text, tx, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const group = new THREE.Group();
  group.name = `sign_${spec.text.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const housing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.14), darkSteel);
  const faceMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  front.position.z = 0.075;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  back.rotation.y = Math.PI;
  back.position.z = -0.075;
  group.add(housing, front, back);
  return group;
}

/** Build a familiar, detailed architectural prop for any named level module. Returns null if handled elsewhere. */
export function buildFamiliarModule(name: string): THREE.Group | null {
  switch (name) {
    case 'exit_door':
      return buildExitDoor();
    case 'front_door':
      return buildFrontDoor();
    case 'gate_shortcut':
      return buildSecurityGate();
    case 'hall_speaker':
      return buildSpeakerStack();
    case 'hall_dj_booth':
      return buildDjBooth();
    case 'bar_counter':
      return buildBarCounter(4.0, true);
    case 'cloakroom_counter':
      return buildCloakroomCounter();
    case 'panorama_ice_cream':
      return buildIceCreamCounter();
    case 'toilet_cubicle':
      return buildToiletCubicle();
    case 'panorama_shutter':
      return buildShutter();
    case 'staircase_up':
      return buildStairThreshold();
    case 'kassa_booth':
      return buildKassaBooth();
    case 'saule':
      return buildSaule();
    case 'concrete_bench':
      return buildConcreteBench();
    default:
      return null;
  }
}

/** Steel fire-exit door with frame, inset panels, stainless push crash-bar handle, and glowing green EXIT sign above. */
function buildExitDoor(): THREE.Group {
  const g = new THREE.Group();
  // Frame posts & header.
  const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.75, 0.28), darkSteel);
  leftPost.position.set(-1.04, 1.375, 0);
  const rightPost = leftPost.clone();
  rightPost.position.x = 1.04;
  const header = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.18, 0.28), darkSteel);
  header.position.set(0, 2.74, 0);
  // Door leaf + inset industrial panels.
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.62, 0.14), doorSteel);
  leaf.position.set(0, 1.31, 0);
  const upperPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.92, 0.16), doorPanel);
  upperPanel.position.set(0, 1.92, 0);
  const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.82, 0.16), doorPanel);
  lowerPanel.position.set(0, 0.62, 0);
  // Stainless steel horizontal panic push-bar + lever handle on BOTH sides so it's unmistakable as a door.
  for (const side of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.06), chrome);
    bar.position.set(0, 1.12, side * 0.12);
    const mountL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), brushedSteel);
    mountL.position.set(-0.62, 1.12, side * 0.09);
    const mountR = mountL.clone();
    mountR.position.x = 0.62;
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.05), chrome);
    lever.position.set(0.68, 1.12, side * 0.15);
    g.add(bar, mountL, mountR, lever);
  }
  // Glowing green EXIT sign directly above the exit door.
  const exitSign = makeClubSign({
    text: 'EXIT',
    bg: '#083a1b',
    fg: '#4eff8a',
    border: '#35e874',
    width: 1.9,
    height: 0.52,
    icon: 'exit_right',
  });
  exitSign.position.set(0, 3.22, -0.05);
  g.add(leftPost, rightPost, header, leaf, upperPanel, lowerPanel, exitSign);
  return g;
}

/** Heavy steel club front entrance door with frame, twin panels, steel handle bar, and EINLASS sign. */
function buildFrontDoor(): THREE.Group {
  const g = new THREE.Group();
  const postA = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.1, 0.18), darkSteel);
  postA.position.set(0, 1.55, -1.28);
  const postB = postA.clone();
  postB.position.z = 1.28;
  const header = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 2.74), darkSteel);
  header.position.set(0, 3.05, 0);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.95, 2.4), frontDoorMat);
  leaf.position.set(0, 1.475, 0);
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.9, 0.04), darkSteel);
  seam.position.set(0, 1.475, 0);
  // Twin vertical industrial pull handles + red NO PHOTOS sticker.
  for (const zOff of [-0.22, 0.22]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 8), chrome);
    handle.position.set(0.16, 1.2, zOff);
    const topPin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), brushedSteel);
    topPin.position.set(0.1, 1.42, zOff);
    const botPin = topPin.clone();
    botPin.position.y = 0.98;
    g.add(handle, topPin, botPin);
  }
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), new THREE.MeshBasicMaterial({ color: 0xcc2233 }));
  sticker.rotation.y = Math.PI / 2;
  sticker.position.set(0.105, 1.75, 0.55);
  const sign = makeClubSign({
    text: 'FRONT DOOR',
    bg: '#2b0d12',
    fg: '#ff6b6b',
    border: '#ff4444',
    width: 2.1,
    height: 0.48,
  });
  sign.rotation.y = Math.PI / 2;
  sign.position.set(0.18, 3.5, 0);
  g.add(postA, postB, header, leaf, seam, sticker, sign);
  return g;
}

/** Barred steel security roll-up gate (shortcut between toilets and back exit) with vertical bars and lockbox. */
function buildSecurityGate(): THREE.Group {
  const g = new THREE.Group();
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.24, 0.24), darkSteel);
  topBar.position.y = 2.95;
  const midBar = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.14, 0.18), darkSteel);
  midBar.position.y = 1.45;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.16, 0.2), darkSteel);
  botBar.position.y = 0.12;
  g.add(topBar, midBar, botBar);
  const bars = 11;
  for (let i = 0; i < bars; i++) {
    const x = -CELL / 2 + 0.3 + (i / (bars - 1)) * (CELL - 0.6);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.9, 8), brushedSteel);
    rod.position.set(x, 1.5, 0);
    g.add(rod);
  }
  const lockBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.26), darkSteel);
  lockBox.position.set(0.6, 1.25, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.34), chrome);
  handle.position.set(0.6, 1.22, 0);
  g.add(lockBox, handle);
  return g;
}

/** Club speaker tower stack. White cabinet, black cones. Local +z is the cone face. */
export function buildSpeakerStack(): THREE.Group {
  const g = new THREE.Group();
  // Bottom double-sub cabinet + mid cabinet + top horn cabinet.
  const sub = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.6, 2.25), speakerCab);
  sub.position.y = 1.3;
  const mid = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 2.1), speakerCab);
  mid.position.y = 3.7;
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.55, 1.95), speakerCab);
  top.position.y = 5.6;
  const trim1 = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.12, 2.32), darkSteel);
  trim1.position.y = 2.62;
  const trim2 = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 2.16), darkSteel);
  trim2.position.y = 4.78;
  g.add(sub, mid, top, trim1, trim2);

  // Recessed circular speaker cones on front (+Z) and side faces so it's unmistakably a speaker stack.
  const cones: [number, number, number][] = [
    [0, 1.0, 0.62],
    [0, 2.05, 0.48],
    [0, 3.7, 0.52],
    [0, 5.55, 0.38],
  ];
  for (const [cx, cy, r] of cones) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 8, 18), brushedSteel);
    rim.position.set(cx, cy, 1.13);
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.45, 0.14, 16), speakerCone);
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(cx, cy, 1.09);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 10, 8), brushedSteel);
    cap.position.set(cx, cy, 1.12);
    g.add(rim, woofer, cap);
  }
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0x22ff66, toneMapped: false }));
  led.position.set(0.82, 6.1, 1.0);
  g.add(led);
  return g;
}

/** DJ console desk with twin glowing CDJ platters, central mixer, VU strip, and monitor speakers. */
function buildDjBooth(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.08, 1.65), darkSteel);
  base.position.y = 0.54;
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.1, 1.85), brushedSteel);
  top.position.y = 1.12;
  g.add(base, top);

  // Twin CDJ decks with illuminated jog wheels.
  for (const x of [-0.85, 0.85]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.72), speakerCab);
    deck.position.set(x, 1.22, 0.1);
    const jog = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), chrome);
    jog.position.set(x, 1.28, 0.15);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.018, 8, 20),
      new THREE.MeshBasicMaterial({ color: x < 0 ? 0x33aaff : 0xff4488, toneMapped: false }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 1.3, 0.15);
    g.add(deck, jog, ring);
  }
  // Mixer + glowing VU bar.
  const mixer = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.72), speakerCab);
  mixer.position.set(0, 1.22, 0.1);
  const vu = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.08), new THREE.MeshBasicMaterial({ color: 0x22ff66, toneMapped: false }));
  vu.position.set(0, 1.28, -0.05);
  // Side booth monitor speakers.
  for (const sx of [-1.42, 1.42]) {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.36), speakerCab);
    mon.position.set(sx, 1.43, -0.35);
    mon.rotation.y = sx < 0 ? 0.35 : -0.35;
    g.add(mon);
  }
  g.add(mixer, vu);
  return g;
}

/** Bar counter with overhang, foot-rail, glowing beer/Mate tap tower, and bottles. */
export function buildBarCounter(width = 4.0, withSign = false): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(width - 0.15, 1.0, 1.05), darkWood);
  base.position.y = 0.5;
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 1.26), warmWood);
  top.position.y = 1.06;
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, width - 0.2, 8), brushedSteel);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 0.22, 0.64);
  g.add(base, top, rail);

  // Tap tower + backlit amber bar bottles so it reads immediately as a bar.
  const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.44, 10), chrome);
  tap.position.set(-0.6, 1.34, 0.0);
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.14), chrome);
  spout.position.set(-0.6, 1.5, 0.08);
  g.add(tap, spout);

  const bottleCols = [0xd99b26, 0x3b8c52, 0xb8522a, 0xd9a520, 0x6280a8];
  for (let i = 0; i < 5; i++) {
    const bMat = new THREE.MeshStandardMaterial({ color: bottleCols[i], roughness: 0.25, metalness: 0.15 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.28, 8), bMat);
    b.position.set(0.25 + i * 0.26, 1.26, -0.2);
    g.add(b);
  }
  if (withSign) {
    const sign = makeClubSign({ text: 'BAR', bg: '#2c1708', fg: '#ffb357', border: '#ff8a2b', width: 1.8, height: 0.48 });
    sign.position.set(0, 2.75, 0);
    g.add(sign);
  }
  return g;
}

/** Cloakroom / Garderobe counter with overhang, coat-rack rail behind, service bell, and GARDEROBE sign. */
function buildCloakroomCounter(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.85, 1.0, 1.05), darkSteel);
  base.position.y = 0.5;
  const top = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.12, 1.25), warmWood);
  top.position.y = 1.06;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), chrome);
  bell.position.set(-0.8, 1.12, 0.25);
  // Coat-hook rail rising behind the counter.
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8), brushedSteel);
  postL.position.set(-1.7, 1.1, -0.52);
  const postR = postL.clone();
  postR.position.x = 1.7;
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.5, 8), brushedSteel);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 2.15, -0.52);
  const sign = makeClubSign({ text: 'COAT CHECK', bg: '#151b24', fg: '#d8e8ff', border: '#8cb4e8', width: 2.6, height: 0.5 });
  sign.position.set(0, 2.8, 0);
  g.add(base, top, bell, postL, postR, crossbar, sign);
  return g;
}

/** Panorama ice-cream counter. Glass and sign sit on local +z. */
export function buildIceCreamCounter(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.92, 1.15), darkSteel);
  base.position.y = 0.46;
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 1.22), brushedSteel);
  top.position.y = 0.96;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.46, 0.95), glassMat);
  glass.position.set(0, 1.23, 0.04);
  g.add(base, top, glass);

  const flavors = [0xf7d8e0, 0xd4f0c0, 0xfff0b8, 0xc8e4ff];
  for (let i = 0; i < flavors.length; i++) {
    const tub = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.16, 0.52),
      new THREE.MeshBasicMaterial({ color: flavors[i] }),
    );
    tub.position.set(-0.95 + i * 0.64, 1.06, 0.04);
    g.add(tub);
  }
  const sign = makeClubSign({ text: 'EIS / ICE CREAM', bg: '#2b1222', fg: '#ffd6ee', border: '#ff7ec4', width: 2.5, height: 0.48 });
  sign.position.set(0, 2.65, 0);
  g.add(sign);
  return g;
}

/** Toilet cubicle stall with tiled walls, recessed door seam, silver lever handle, and occupied lock dial. */
function buildToiletCubicle(): THREE.Group {
  const g = new THREE.Group();
  const tile = toiletTileMat();
  // Side & back walls with tiled texture.
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.96, 2.4, 0.14), tile);
  back.position.set(0, 1.2, -0.93);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 2.0), tile);
  left.position.set(-1.93, 1.2, 0);
  const right = left.clone();
  right.position.x = 1.93;
  // Front wall with two clearly defined cubicle doors + lever handles + occupied red/green indicators.
  const midPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.14), darkSteel);
  midPost.position.set(0, 1.2, 0.93);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.14, 0.14), darkSteel);
  topRail.position.set(0, 2.33, 0.93);
  g.add(back, left, right, midPost, topRail);

  for (const dx of [-0.96, 0.96]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.68, 2.02, 0.08), doorPanel);
    door.position.set(dx, 1.18, 0.94);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.08), chrome);
    handle.position.set(dx + 0.62, 1.05, 1.01);
    const lockDial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10),
      new THREE.MeshBasicMaterial({ color: dx < 0 ? 0xff3b30 : 0x34c759 }),
    );
    lockDial.rotation.x = Math.PI / 2;
    lockDial.position.set(dx + 0.62, 1.16, 0.99);
    g.add(door, handle, lockDial);
  }
  return g;
}

/** Iconic Berghain Panorama Bar steel louvered window shutters. */
function buildShutter(): THREE.Group {
  const g = new THREE.Group();
  const h = 16;
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.42), darkSteel);
  frameL.position.set(-CELL / 2 + 0.11, h / 2, 0);
  const frameR = frameL.clone();
  frameR.position.x = CELL / 2 - 0.11;
  g.add(frameL, frameR);
  // Horizontal louvered slats.
  const slats = 14;
  for (let i = 0; i < slats; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(CELL - 0.3, 0.85, 0.18), shutterMat);
    slat.position.set(0, 0.65 + (i / slats) * (h - 1.2), 0);
    slat.rotation.x = 0.22;
    g.add(slat);
  }
  return g;
}

/** Floor stair threshold with visible ribbed steel steps. */
function buildStairThreshold(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.08, 0.85), i % 2 === 0 ? darkSteel : brushedSteel);
    step.position.set(0, 0.04 + i * 0.06, -1.4 + i * 0.92);
    g.add(step);
  }
  return g;
}

/** Kassa booth: a low wooden counter, a glass window, and a stamp pad. */
function buildKassaBooth(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.05, 1.05, 1.0), darkWood);
  base.position.y = 0.525;
  const top = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 1.15), warmWood);
  top.position.y = 1.09;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.48, 0.06), glassMat);
  glass.position.set(0, 1.4, 0.42);
  const stamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0x8a1830, roughness: 0.45 }),
  );
  stamp.position.set(1.7, 1.15, 0.1);
  const sign = makeClubSign({ text: 'KASSA', bg: '#1a120c', fg: '#ffd7a8', border: '#e0a060', width: 1.6, height: 0.4 });
  sign.position.set(-1.6, 1.55, 0.5);
  g.add(base, top, glass, stamp, sign);
  return g;
}

/** The Säule: a concrete pillar with a wooden bar wrapped around it. */
function buildSaule(): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.3, 0.95), concrete);
  shaft.position.y = 1.65;
  const barY = 1.05;
  const span = 2.15;
  const depth = 0.28;
  const north = new THREE.Mesh(new THREE.BoxGeometry(span, 0.12, depth), warmWood);
  north.position.set(0, barY, 0.95);
  const south = north.clone();
  south.position.z = -0.95;
  const east = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.12, span), warmWood);
  east.position.set(0.95, barY, 0);
  const west = east.clone();
  west.position.x = -0.95;
  g.add(shaft, north, south, east, west);
  return g;
}

/** A low concrete bench. The seat top sits at 0.48 m. */
function buildConcreteBench(): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 2.6), concrete);
  seat.position.y = 0.4;
  const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 0.22), concrete);
  leg.position.set(0, 0.16, -0.85);
  const leg2 = leg.clone();
  leg2.position.z = 0.85;
  g.add(seat, leg, leg2);
  return g;
}

export type ClubBenchStyle = 'wood' | 'upholstered' | 'brutalist';

/**
 * Reusable Panorama-style club bench, origin on floor at centre, long axis along local X.
 * Matches Panorama Bar's low wood/upholstered/brutalist benches with clean low-poly meshes.
 */
export function buildClubBench(width = 2.6, depth = 0.85, style: ClubBenchStyle = 'wood'): THREE.Group {
  const g = new THREE.Group();
  g.name = `club_bench_${style}`;
  const legInsetX = Math.max(0.18, width / 2 - 0.24);
  const legInsetZ = Math.max(0.12, depth / 2 - 0.12);

  if (style === 'brutalist') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, depth), concrete);
    slab.position.y = 0.41;
    g.add(slab);
    for (const sx of [-legInsetX, legInsetX]) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, depth - 0.12), concrete);
      plinth.position.set(sx, 0.17, 0);
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, depth + 0.02), darkSteel);
      bracket.position.set(sx, 0.34, 0);
      g.add(plinth, bracket);
    }
    return g;
  }

  // Steel frame legs & stretcher shared by wood and upholstered styles.
  for (const sx of [-legInsetX, legInsetX]) {
    for (const sz of [-legInsetZ, legInsetZ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.06), darkSteel);
      leg.position.set(sx, 0.18, sz);
      g.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, legInsetZ * 2), darkSteel);
    cross.position.set(sx, 0.16, 0);
    g.add(cross);
  }
  const stretcher = new THREE.Mesh(new THREE.BoxGeometry(legInsetX * 2, 0.045, 0.05), darkSteel);
  stretcher.position.set(0, 0.16, 0);
  g.add(stretcher);

  if (style === 'upholstered') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.07, depth - 0.04), darkWood);
    plinth.position.y = 0.365;
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, depth), upholsteredSeatMat);
    cushion.position.y = 0.445;
    g.add(plinth, cushion);
    return g;
  }

  // 'wood': warm timber slats on a dark steel apron.
  const apron = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.06, depth - 0.12), darkSteel);
  apron.position.y = 0.36;
  g.add(apron);
  const slats = 3;
  const gap = 0.025;
  const slatD = (depth - gap * (slats - 1)) / slats;
  for (let i = 0; i < slats; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, slatD), warmWood);
    slat.position.set(0, 0.435, -depth / 2 + slatD / 2 + i * (slatD + gap));
    g.add(slat);
  }
  return g;
}

export interface Aabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** The two-cell washroom. Mesh and boxes share these rects. */
export interface ToiletLayout {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** East door (the ground washroom). Ignored when `door` is `north`. */
  doorZ0: number;
  doorZ1: number;
  stall: Aabb;
  trough: Aabb;
  /** Default `east`, the ground washroom. `north` opens doorX0–doorX1 in the minZ wall. */
  door?: 'east' | 'north';
  doorX0?: number;
  doorX1?: number;
  /** Stall bays along the stall rect. Default 6. */
  stalls?: number;
  /** Mirror strip over the trough. The ground washroom leaves this off. */
  mirrors?: boolean;
}

export interface SolidBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Top of the box, metres. The box starts at y = 0. */
  height: number;
}

const TOILET_WALL = 0.18;
const TOILET_WALL_H = 3.5;

/**
 * Narrow unisex washroom. Ground call: stalls on the north, trough on the south, east door, no mirrors.
 * `door: 'north'` puts the opening in the minZ wall (doorX0–doorX1) and closes the east wall.
 * The returned boxes are the colliders. Same numbers as the meshes. Floor is y = 0; the caller lifts the group.
 */
export function buildToiletWashroom(spec: ToiletLayout): { group: THREE.Group; boxes: SolidBox[] } {
  const g = new THREE.Group();
  g.name = 'toilet_washroom';
  const boxes: SolidBox[] = [];
  const tile = toiletTileMat();

  const add = (minX: number, maxX: number, minZ: number, maxZ: number, height: number, mat: THREE.Material, name: string) => {
    if (maxX - minX < 0.04 || maxZ - minZ < 0.04) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, height, maxZ - minZ), mat);
    mesh.name = name;
    mesh.position.set((minX + maxX) / 2, height / 2, (minZ + maxZ) / 2);
    g.add(mesh);
    boxes.push({ minX, maxX, minZ, maxZ, height });
  };

  const { minX, maxX, minZ, maxZ, doorZ0, doorZ1 } = spec;
  if (spec.door === 'north') {
    const x0 = spec.doorX0 ?? minX;
    const x1 = spec.doorX1 ?? maxX;
    add(minX, x0, minZ, minZ + TOILET_WALL, TOILET_WALL_H, tile, 'toilet_wall_n_w');
    add(x1, maxX, minZ, minZ + TOILET_WALL, TOILET_WALL_H, tile, 'toilet_wall_n_e');
    add(minX, maxX, maxZ - TOILET_WALL, maxZ, TOILET_WALL_H, tile, 'toilet_wall_s');
    add(minX, minX + TOILET_WALL, minZ, maxZ, TOILET_WALL_H, tile, 'toilet_wall_w');
    add(maxX - TOILET_WALL, maxX, minZ, maxZ, TOILET_WALL_H, tile, 'toilet_wall_e');
  } else {
    add(minX, maxX, minZ, minZ + TOILET_WALL, TOILET_WALL_H, tile, 'toilet_wall_n');
    add(minX, maxX, maxZ - TOILET_WALL, maxZ, TOILET_WALL_H, tile, 'toilet_wall_s');
    add(minX, minX + TOILET_WALL, minZ, maxZ, TOILET_WALL_H, tile, 'toilet_wall_w');
    add(maxX - TOILET_WALL, maxX, minZ, doorZ0, TOILET_WALL_H, tile, 'toilet_wall_e_n');
    add(maxX - TOILET_WALL, maxX, doorZ1, maxZ, TOILET_WALL_H, tile, 'toilet_wall_e_s');
  }

  const st = spec.stall;
  // Preserve the exact stall collider footprint while rendering open recessed bays inside.
  boxes.push({ minX: st.minX, maxX: st.maxX, minZ: st.minZ, maxZ: st.maxZ, height: 2.15 });
  const stalls = spec.stalls ?? 6;
  const stallW = (st.maxX - st.minX) / stalls;
  const stallD = st.maxZ - st.minZ;
  // Doors sit on the corridor face. A north stall (ground washroom) faces +z. A south stall faces −z.
  const stallOnSouth = (st.minZ + st.maxZ) / 2 > (minZ + maxZ) / 2;
  const faceZ = stallOnSouth ? st.minZ + 0.05 : st.maxZ - 0.05;
  const backZ = stallOnSouth ? st.maxZ - 0.04 : st.minZ + 0.04;
  const dirToFront = stallOnSouth ? -1 : 1;

  // Back wall and tiled bay dividers.
  const stallBack = new THREE.Mesh(new THREE.BoxGeometry(st.maxX - st.minX, 2.15, 0.08), tile);
  stallBack.name = 'toilet_stall_back';
  stallBack.position.set((st.minX + st.maxX) / 2, 1.075, backZ);
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(st.maxX - st.minX, 0.1, 0.08), darkSteel);
  topHeader.position.set((st.minX + st.maxX) / 2, 2.08, faceZ);
  g.add(stallBack, topHeader);

  for (let i = 0; i <= stalls; i++) {
    const px = st.minX + i * stallW;
    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.08, Math.max(0.2, stallD - 0.08)), tile);
    divider.position.set(px, 1.04, (st.minZ + st.maxZ) / 2);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.08, 0.08), darkSteel);
    post.position.set(px, 1.04, faceZ);
    g.add(divider, post);
  }

  const ajarStalls = new Set<number>(stalls >= 4 ? [1, stalls - 2] : [0]);
  const ajarAngle = stallD < 1.0 ? 0.16 : 0.48;
  const bowlOffset = Math.min(0.34, Math.max(0.24, stallD * 0.36));

  for (let i = 0; i < stalls; i++) {
    const cx = st.minX + (i + 0.5) * stallW;
    const isAjar = ajarStalls.has(i);

    // Ceramic toilet bowl, cistern, flush button, and toilet paper roll inside every bay.
    const bowlZ = backZ + dirToFront * bowlOffset;
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), porcelainMat);
    pedestal.position.set(cx, 0.15, bowlZ);
    const bowl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.38), porcelainMat);
    bowl.position.set(cx, 0.34, bowlZ);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.34), seatMat);
    seat.position.set(cx, 0.415, bowlZ);
    const bowlWater = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.22), toiletWaterMat);
    bowlWater.position.set(cx, 0.405, bowlZ);

    const cistern = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.1), porcelainMat);
    cistern.position.set(cx, 0.94, backZ + dirToFront * 0.08);
    const flushPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.02), chrome);
    flushPlate.position.set(cx, 0.98, backZ + dirToFront * 0.135);

    const tpBracket = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.12), darkSteel);
    tpBracket.position.set(cx - stallW / 2 + 0.055, 0.72, bowlZ);
    const tpRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), tpPaperMat);
    tpRoll.rotation.z = Math.PI / 2;
    tpRoll.position.set(cx - stallW / 2 + 0.1, 0.72, bowlZ);
    g.add(pedestal, bowl, seat, bowlWater, cistern, flushPlate, tpBracket, tpRoll);

    // Stall door pivoted at its hinge post so ajar doors swing cleanly inward without blocking the corridor.
    const doorW = stallW - 0.14;
    const hingeX = st.minX + i * stallW + 0.07;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(hingeX, 0, faceZ);
    if (isAjar) {
      doorPivot.rotation.y = stallOnSouth ? ajarAngle : -ajarAngle;
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, 1.88, 0.05), doorPanel);
    door.position.set(doorW / 2, 1.0, 0);
    const handleZ = stallOnSouth ? -0.05 : 0.05;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), chrome);
    handle.position.set(doorW * 0.82, 0.98, handleZ);
    const lockDial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.025, 10),
      isAjar ? vacantGreenMat : occupiedRedMat,
    );
    lockDial.rotation.x = Math.PI / 2;
    lockDial.position.set(doorW * 0.82, 1.08, handleZ * 0.8);
    doorPivot.add(door, handle, lockDial);
    g.add(doorPivot);
  }

  const tr = spec.trough;
  // Preserve exact trough collider footprint.
  boxes.push({ minX: tr.minX, maxX: tr.maxX, minZ: tr.minZ, maxZ: tr.maxZ, height: 0.82 });
  const spanX = tr.maxX - tr.minX;
  const spanZ = tr.maxZ - tr.minZ;
  const trCx = (tr.minX + tr.maxX) / 2;
  const trCz = (tr.minZ + tr.maxZ) / 2;

  if (spanX >= spanZ) {
    const south = trCz > (minZ + maxZ) / 2;
    const wallSideZ = south ? tr.maxZ - 0.03 : tr.minZ + 0.03;
    const frontZ = south ? tr.minZ + 0.03 : tr.maxZ - 0.03;
    const inward = south ? -1 : 1;

    const base = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.68, spanZ), brushedSteel);
    base.name = 'toilet_trough';
    base.position.set(trCx, 0.34, trCz);
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.14, 0.06), brushedSteel);
    frontLip.position.set(trCx, 0.75, frontZ);
    const splash = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.5, 0.06), brushedSteel);
    splash.position.set(trCx, 0.93, wallSideZ);
    const water = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.2, spanX - 0.16), 0.03, Math.max(0.08, spanZ - 0.16)), troughWaterMat);
    water.position.set(trCx, 0.7, trCz);
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, Math.max(0.08, spanZ - 0.24)), darkSteel);
    grate.position.set(trCx, 0.705, trCz);
    const supplyPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, spanX - 0.3, 8), chrome);
    supplyPipe.rotation.z = Math.PI / 2;
    supplyPipe.position.set(trCx, 1.08, wallSideZ + inward * 0.05);
    g.add(base, frontLip, splash, water, grate, supplyPipe);

    const spigots = Math.max(2, Math.floor(spanX / 2.1));
    for (let i = 0; i < spigots; i++) {
      const sx = tr.minX + (i + 0.5) * (spanX / spigots);
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), chrome);
      drop.position.set(sx, 1.0, wallSideZ + inward * 0.06);
      const spout = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.1), chrome);
      spout.position.set(sx, 0.92, wallSideZ + inward * 0.1);
      g.add(drop, spout);
    }

    // Soap dispenser & paper-towel bin at the west end of the trough wall.
    const soap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.1), brushedSteel);
    soap.position.set(tr.minX + 0.28, 1.18, wallSideZ + inward * 0.06);
    const bin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.22), darkSteel);
    bin.position.set(tr.minX - 0.26, 0.26, wallSideZ + inward * 0.14);
    g.add(soap, bin);
  } else {
    const east = trCx > (minX + maxX) / 2;
    const wallSideX = east ? tr.maxX - 0.03 : tr.minX + 0.03;
    const frontX = east ? tr.minX + 0.03 : tr.maxX - 0.03;
    const inward = east ? -1 : 1;

    const base = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.68, spanZ), brushedSteel);
    base.name = 'toilet_trough';
    base.position.set(trCx, 0.34, trCz);
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, spanZ), brushedSteel);
    frontLip.position.set(frontX, 0.75, trCz);
    const splash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, spanZ), brushedSteel);
    splash.position.set(wallSideX, 0.93, trCz);
    const water = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.08, spanX - 0.16), 0.03, Math.max(0.2, spanZ - 0.16)), troughWaterMat);
    water.position.set(trCx, 0.7, trCz);
    const grate = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.08, spanX - 0.24), 0.035, 0.24), darkSteel);
    grate.position.set(trCx, 0.705, trCz);
    const supplyPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, spanZ - 0.2, 8), chrome);
    supplyPipe.rotation.x = Math.PI / 2;
    supplyPipe.position.set(wallSideX + inward * 0.05, 1.08, trCz);
    g.add(base, frontLip, splash, water, grate, supplyPipe);

    for (const f of [0.3, 0.7]) {
      const sz = tr.minZ + f * spanZ;
      const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), chrome);
      drop.position.set(wallSideX + inward * 0.06, 1.0, sz);
      const spout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.03), chrome);
      spout.position.set(wallSideX + inward * 0.1, 0.92, sz);
      g.add(drop, spout);
    }

    const soap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.12), brushedSteel);
    soap.position.set(wallSideX + inward * 0.06, 1.18, tr.minZ + 0.14);
    g.add(soap);
  }

  if (spec.mirrors) {
    // A wide trough sits on the north or south wall. A narrow one sits on the east or west.
    // The glass faces into the room. Ground washroom trough is wide and south, so it stays put.
    const mirrorLen = Math.max(0.4, (spanX >= spanZ ? spanX : spanZ) - 0.24);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(mirrorLen, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xd5dde6, metalness: 0.9, roughness: 0.1 }),
    );
    const frame = new THREE.Mesh(new THREE.BoxGeometry(mirrorLen + 0.06, 0.68, 0.03), darkSteel);
    glass.name = 'toilet_mirror';
    if (spanX >= spanZ) {
      const south = trCz > (minZ + maxZ) / 2;
      const mz = south ? tr.minZ + 0.02 : tr.maxZ - 0.02;
      glass.position.set(trCx, 1.58, mz);
      frame.position.set(trCx, 1.58, mz + (south ? 0.02 : -0.02));
      if (south) glass.rotation.y = Math.PI;
    } else {
      const east = trCx > (minX + maxX) / 2;
      const mx = east ? tr.minX + 0.02 : tr.maxX - 0.02;
      glass.position.set(mx, 1.58, trCz);
      glass.rotation.y = east ? -Math.PI / 2 : Math.PI / 2;
      frame.rotation.y = glass.rotation.y;
      frame.position.set(mx + (east ? 0.02 : -0.02), 1.58, trCz);
    }
    g.add(frame, glass);
  }

  const ceil = new THREE.Mesh(
    new THREE.BoxGeometry(maxX - minX, 0.08, maxZ - minZ),
    new THREE.MeshStandardMaterial({ color: 0x2a2c2a, roughness: 1 }),
  );
  ceil.name = 'toilet_ceiling';
  ceil.position.set((minX + maxX) / 2, 3.54, (minZ + maxZ) / 2);
  g.add(ceil);
  return { group: g, boxes };
}

/**
 * Long white bar. Slots and the BAR sign sit on local +z, which is world +z when rotation.y is 0.
 * length runs along local x. The group origin is the floor centre of the counter.
 */
export function buildLongWhiteBar(length: number, depth: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'turbine_bar';
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: 0.38, metalness: 0.04 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(length, 1.02, depth), white);
  body.position.y = 0.51;
  const top = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, depth), brushedSteel);
  top.position.y = 1.05;
  g.add(body, top);
  const slots = Math.max(4, Math.round(length / 1.6));
  for (let i = 0; i < slots; i++) {
    const x = -length / 2 + (i + 0.5) * (length / slots);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.03), new THREE.MeshBasicMaterial({ color: 0xffb060 }));
    slot.position.set(x, 0.52, depth / 2);
    g.add(slot);
  }
  const sign = makeClubSign({ text: 'BAR', bg: '#2c1708', fg: '#ffb357', border: '#ff8a2b', width: 1.6, height: 0.42 });
  sign.position.set(0, 1.55, depth / 2);
  g.add(sign);
  return g;
}

/** Wayfinding & zone signs mounted cleanly around the club so players always orient themselves. */
export function buildClubSignage(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'club_signage';

  // 1. North corridor, east edge of [11, 1], pointing toward the bar and toilets.
  const toBar = makeClubSign({ text: 'BAR / WC ->', bg: '#181c22', fg: '#e6eef8', border: '#8fa4bf', width: 2.6, height: 0.52 });
  const cBar = cellCenter(11, 1);
  toBar.rotation.y = -Math.PI / 2;
  toBar.position.set(cBar.x + CELL / 2 - 0.15, 3.2, cBar.z);
  root.add(toBar);

  // 2. Ground Panorama, clear of the south ramp (ramp x stays under 17.2).
  const toPano = makeClubSign({ text: 'PANORAMA BAR', bg: '#2b1024', fg: '#ff8ad4', border: '#ff52b8', width: 2.8, height: 0.52 });
  toPano.position.set(32, 3.4, 62);
  root.add(toPano);

  // 3. Lobby side of the stair mouth (stair x 8.4–11.8, mouth at z 36.6).
  const stairsSign = makeClubSign({ text: 'UP: PANORAMA BAR', bg: '#2c1708', fg: '#ffbc6b', border: '#ff8a2b', width: 3.1, height: 0.54 });
  stairsSign.position.set(7.2, 3.2, 34.2);
  root.add(stairsSign);

  // 4. Upstairs 9 m Panorama Bar entrance sign.
  const upstairsSign = makeClubSign({ text: 'PANORAMA BAR', bg: '#2c1708', fg: '#ffb357', border: '#ff8a2b', width: 3.0, height: 0.54 });
  upstairsSign.position.set(42, FLOOR_HEIGHT + 3.15, 48.3);
  root.add(upstairsSign);

  // 5. East door of the two-cell washroom (layoutB.toilet). Front (+z) turned to face +x, the hallway.
  const wcSign = makeClubSign({ text: 'WC / TOILETS', bg: '#0f221b', fg: '#a8ffd0', border: '#5de09e', width: 2.5, height: 0.5 });
  const toilet = (level as { layoutB?: { toilet?: { maxX: number; doorZ0: number; doorZ1: number } } }).layoutB?.toilet;
  if (toilet) {
    wcSign.rotation.y = Math.PI / 2;
    wcSign.position.set(toilet.maxX + 0.2, 2.85, (toilet.doorZ0 + toilet.doorZ1) / 2);
    root.add(wcSign);
  }

  // 6. Green directional EXIT sign above the shortcut gate ([13, 9]) pointing south toward the back exit.
  const gateExit = makeClubSign({
    text: 'EXIT',
    bg: '#083a1b',
    fg: '#4eff8a',
    border: '#35e874',
    width: 2.0,
    height: 0.5,
    icon: 'exit_down',
  });
  const cGate = cellCenter(13, 9);
  gateExit.position.set(cGate.x, 3.7, cGate.z);
  root.add(gateExit);

  // 7. Green directional EXIT -> sign in the back exit corridor ([12, 10]) guiding straight to the door.
  const hallExit = makeClubSign({
    text: 'EXIT ->',
    bg: '#083a1b',
    fg: '#4eff8a',
    border: '#35e874',
    width: 2.2,
    height: 0.5,
    icon: 'exit_right',
  });
  const cExitHall = cellCenter(12, 10);
  hallExit.position.set(cExitHall.x, 3.4, cExitHall.z - CELL / 2 + 0.35);
  root.add(hallExit);

  // 8. Darkroom crimson sign on the west edge of the Garderobe door [2, 5].
  const darkSign = makeClubSign({ text: 'DARKROOM', bg: '#260612', fg: '#ff4275', border: '#cc1e4d', width: 2.3, height: 0.48 });
  const cDark = cellCenter(2, 5);
  darkSign.rotation.y = -Math.PI / 2;
  darkSign.position.set(cDark.x - CELL / 2 + 0.15, 3.45, cDark.z);
  root.add(darkSign);

  // Keep CEILING imported/used cleanly if needed for future high signs.
  void CEILING;
  return root;
}
