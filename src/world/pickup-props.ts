// Real procedural 3D pickup props (issue #281 + ready for #284 phone & shoe).
// Sized and tilted for follow-cam readability at 3-5 m distance, with glowing identifying accents,
// shared cached geometries/materials across copies, emissive <= 0.58 and no pure white (#172).
import * as THREE from 'three';

type SharedAssets = {
  // Glasses
  frameMat: THREE.MeshStandardMaterial;
  redLensMat: THREE.MeshStandardMaterial;
  cyanLensMat: THREE.MeshStandardMaterial;
  rimGeo: THREE.TorusGeometry;
  lensGeo: THREE.CircleGeometry;
  bridgeGeo: THREE.BoxGeometry;
  armGeo: THREE.BoxGeometry;
  tipGeo: THREE.BoxGeometry;

  // Ticket 47
  ticketMat: THREE.MeshStandardMaterial;
  tapeMat: THREE.MeshStandardMaterial;
  ticketTopGeo: THREE.PlaneGeometry;
  ticketBotGeo: THREE.PlaneGeometry;
  tapeGeo: THREE.PlaneGeometry;

  // Keys
  brassMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  charmMat: THREE.MeshStandardMaterial;
  keyringGeo: THREE.TorusGeometry;
  keyBowGeo: THREE.TorusGeometry;
  keyShaftGeo: THREE.BoxGeometry;
  keyBitGeo: THREE.BoxGeometry;

  // Mate bottle
  amberGlassMat: THREE.MeshStandardMaterial;
  mateLabelMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  bottleGeo: THREE.LatheGeometry;
  labelGeo: THREE.CylinderGeometry;
  capGeo: THREE.CylinderGeometry;

  // Hoof bag
  zipBagMat: THREE.MeshStandardMaterial;
  zipStripMat: THREE.MeshStandardMaterial;
  powderMat: THREE.MeshStandardMaterial;
  bagBodyGeo: THREE.BoxGeometry;
  zipStripGeo: THREE.BoxGeometry;
  powderGeo: THREE.BoxGeometry;

  // Phone (memory 6)
  phoneBodyMat: THREE.MeshStandardMaterial;
  phoneScreenMat: THREE.MeshStandardMaterial;
  phoneBodyGeo: THREE.BoxGeometry;
  phoneScreenGeo: THREE.PlaneGeometry;

  // Shoe (memory 7)
  soleMat: THREE.MeshStandardMaterial;
  upperMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  laceMat: THREE.MeshStandardMaterial;
  soleGeo: THREE.BoxGeometry;
  upperGeo: THREE.BoxGeometry;
  toeGeo: THREE.SphereGeometry;
  collarGeo: THREE.CylinderGeometry;
};

let cache: SharedAssets | null = null;

function makeTicketTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const g = c.getContext('2d')!;
  // Warm aged club paper (never pure white)
  g.fillStyle = '#ead6a4';
  g.fillRect(0, 0, 256, 384);
  // Dark stamp header band for silhouette contrast
  g.fillStyle = '#221a14';
  g.fillRect(14, 14, 228, 56);
  // Stamp-style border
  g.strokeStyle = '#1d1611';
  g.lineWidth = 10;
  g.strokeRect(14, 14, 228, 356);
  // Header text
  g.fillStyle = '#ead6a4';
  g.font = '900 26px monospace';
  g.textAlign = 'center';
  g.fillText('GARDEROBE', 128, 51);
  // Giant high-contrast "47"
  g.fillStyle = '#140f0c';
  g.font = '900 156px monospace';
  g.fillText('47', 128, 228);
  // Perforated stub line
  g.strokeStyle = '#221a14';
  g.setLineDash([12, 8]);
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(22, 286);
  g.lineTo(234, 286);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#140f0c';
  g.font = '900 32px monospace';
  g.fillText('NO. 47', 128, 338);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMateLabelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#eed672';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#193b72';
  g.fillRect(0, 10, 256, 26);
  g.fillStyle = '#d43624';
  g.fillRect(0, 94, 256, 18);
  g.fillStyle = '#14100c';
  g.font = '900 42px monospace';
  g.textAlign = 'center';
  g.fillText('MATE', 128, 78);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePhoneScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 280;
  const g = c.getContext('2d')!;
  g.fillStyle = '#101824';
  g.fillRect(0, 0, 160, 280);
  // Bright lock-screen clock
  g.fillStyle = '#c4dff0';
  g.font = '900 42px monospace';
  g.textAlign = 'center';
  g.fillText('06:47', 80, 102);
  // Low 1% red battery icon
  g.strokeStyle = '#ef3c3c';
  g.lineWidth = 4;
  g.strokeRect(102, 16, 40, 20);
  g.fillStyle = '#ef3c3c';
  g.fillRect(142, 21, 5, 10);
  g.fillRect(106, 20, 7, 12);
  g.font = '900 20px monospace';
  g.fillText('1%', 82, 34);
  // Glowing cyan notification pill + dot
  g.fillStyle = '#1c2f44';
  g.fillRect(18, 136, 124, 52);
  g.fillStyle = '#3ce6ff';
  g.beginPath();
  g.arc(38, 162, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c8dff0';
  g.fillRect(58, 150, 72, 8);
  g.fillRect(58, 166, 52, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function assets(): SharedAssets {
  if (cache) return cache;

  const ticketTex = makeTicketTexture();
  const mateTex = makeMateLabelTexture();
  const phoneTex = makePhoneScreenTexture();

  // Mate bottle LatheGeometry profile (0.48 m tall squat 0.5L silhouette, scaled further on group).
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.102, 0.03),
    new THREE.Vector2(0.102, 0.25),
    new THREE.Vector2(0.082, 0.31),
    new THREE.Vector2(0.042, 0.37),
    new THREE.Vector2(0.038, 0.45),
    new THREE.Vector2(0.044, 0.468),
    new THREE.Vector2(0.034, 0.48),
  ];

  // Curled ticket: top half and bottom half mapped cleanly onto V=[0.5..1] and V=[0..0.5].
  const ticketTopGeo = new THREE.PlaneGeometry(0.32, 0.25);
  const topUv = ticketTopGeo.attributes.uv;
  for (let i = 0; i < topUv.count; i++) {
    topUv.setY(i, 0.5 + topUv.getY(i) * 0.5);
  }
  const ticketBotGeo = new THREE.PlaneGeometry(0.32, 0.25);
  const botUv = ticketBotGeo.attributes.uv;
  for (let i = 0; i < botUv.count; i++) {
    botUv.setY(i, botUv.getY(i) * 0.5);
  }

  cache = {
    // 3D glasses (~0.56 m wide in world space, thick frames, glowing red/cyan lenses)
    frameMat: new THREE.MeshStandardMaterial({
      color: 0x565e70,
      emissive: 0x6a748a,
      emissiveIntensity: 0.48,
      roughness: 0.35,
      metalness: 0.3,
    }),
    redLensMat: new THREE.MeshStandardMaterial({
      color: 0xf03848,
      emissive: 0xe62436,
      emissiveIntensity: 0.56,
      transparent: true,
      opacity: 0.92,
      roughness: 0.18,
      side: THREE.DoubleSide,
    }),
    cyanLensMat: new THREE.MeshStandardMaterial({
      color: 0x2ce2ff,
      emissive: 0x18c8ee,
      emissiveIntensity: 0.56,
      transparent: true,
      opacity: 0.92,
      roughness: 0.18,
      side: THREE.DoubleSide,
    }),
    rimGeo: new THREE.TorusGeometry(0.115, 0.022, 8, 18),
    lensGeo: new THREE.CircleGeometry(0.106, 16),
    bridgeGeo: new THREE.BoxGeometry(0.082, 0.028, 0.028),
    armGeo: new THREE.BoxGeometry(0.024, 0.024, 0.36),
    tipGeo: new THREE.BoxGeometry(0.024, 0.075, 0.03),

    // Ticket 47 (~0.36 × 0.54 m curled paper, glowing "47" face)
    ticketMat: new THREE.MeshStandardMaterial({
      map: ticketTex,
      emissiveMap: ticketTex,
      emissive: 0xf0d898,
      emissiveIntensity: 0.56,
      roughness: 0.82,
      side: THREE.DoubleSide,
    }),
    tapeMat: new THREE.MeshStandardMaterial({
      color: 0xdad6c8,
      transparent: true,
      opacity: 0.48,
      roughness: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    ticketTopGeo,
    ticketBotGeo,
    tapeGeo: new THREE.PlaneGeometry(0.22, 0.06),

    // Keys + horse charm (~0.44 m tall)
    brassMat: new THREE.MeshStandardMaterial({ color: 0xe4bc4e, emissive: 0xb88622, emissiveIntensity: 0.52, metalness: 0.72, roughness: 0.26 }),
    steelMat: new THREE.MeshStandardMaterial({ color: 0xc8d2dc, emissive: 0x6e8094, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.24 }),
    charmMat: new THREE.MeshStandardMaterial({ color: 0xc2622e, emissive: 0x944018, emissiveIntensity: 0.54, roughness: 0.48 }),
    keyringGeo: new THREE.TorusGeometry(0.082, 0.013, 8, 18),
    keyBowGeo: new THREE.TorusGeometry(0.048, 0.013, 6, 12),
    keyShaftGeo: new THREE.BoxGeometry(0.024, 0.2, 0.013),
    keyBitGeo: new THREE.BoxGeometry(0.036, 0.024, 0.013),

    // Mate bottle (~0.56 m tall)
    amberGlassMat: new THREE.MeshStandardMaterial({
      color: 0xa65818,
      emissive: 0x7c3e0c,
      emissiveIntensity: 0.48,
      roughness: 0.22,
      metalness: 0.12,
    }),
    mateLabelMat: new THREE.MeshStandardMaterial({
      map: mateTex,
      emissiveMap: mateTex,
      emissive: 0xe8cc68,
      emissiveIntensity: 0.54,
      roughness: 0.62,
    }),
    capMat: new THREE.MeshStandardMaterial({ color: 0xdeb438, emissive: 0x926e18, emissiveIntensity: 0.46, metalness: 0.7, roughness: 0.28 }),
    bottleGeo: new THREE.LatheGeometry(pts, 14),
    labelGeo: new THREE.CylinderGeometry(0.106, 0.106, 0.155, 14, 1, true),
    capGeo: new THREE.CylinderGeometry(0.042, 0.044, 0.028, 12),

    // Hoof bag ziplock (~0.34 × 0.40 m, glowing red zip strip & bright powder mound)
    zipBagMat: new THREE.MeshStandardMaterial({
      color: 0xd0dae2,
      emissive: 0x788a9a,
      emissiveIntensity: 0.36,
      transparent: true,
      opacity: 0.52,
      roughness: 0.25,
      metalness: 0.1,
    }),
    zipStripMat: new THREE.MeshStandardMaterial({
      color: 0xe63848,
      emissive: 0xd02436,
      emissiveIntensity: 0.56,
      roughness: 0.35,
    }),
    powderMat: new THREE.MeshStandardMaterial({
      color: 0xdce4ea,
      emissive: 0xadc2cc,
      emissiveIntensity: 0.52,
      transparent: true,
      opacity: 0.9,
      roughness: 0.85,
    }),
    bagBodyGeo: new THREE.BoxGeometry(0.32, 0.38, 0.048),
    zipStripGeo: new THREE.BoxGeometry(0.33, 0.036, 0.054),
    powderGeo: new THREE.BoxGeometry(0.25, 0.19, 0.032),

    // Phone (memory 6, ~0.28 × 0.50 m)
    phoneBodyMat: new THREE.MeshStandardMaterial({ color: 0x202632, emissive: 0x2c3448, emissiveIntensity: 0.38, roughness: 0.25, metalness: 0.65 }),
    phoneScreenMat: new THREE.MeshStandardMaterial({
      map: phoneTex,
      emissiveMap: phoneTex,
      emissive: 0x9ad8f0,
      emissiveIntensity: 0.58,
      roughness: 0.2,
    }),
    phoneBodyGeo: new THREE.BoxGeometry(0.26, 0.034, 0.48),
    phoneScreenGeo: new THREE.PlaneGeometry(0.23, 0.44),

    // Shoe (memory 7, ~0.56 m long)
    soleMat: new THREE.MeshStandardMaterial({ color: 0xd4d8de, emissive: 0x7e8692, emissiveIntensity: 0.44, roughness: 0.8 }),
    upperMat: new THREE.MeshStandardMaterial({ color: 0x2c3242, emissive: 0x454f68, emissiveIntensity: 0.46, roughness: 0.72 }),
    accentMat: new THREE.MeshStandardMaterial({ color: 0xdc404e, emissive: 0xa82634, emissiveIntensity: 0.5, roughness: 0.5 }),
    laceMat: new THREE.MeshStandardMaterial({ color: 0xd8dce2, emissive: 0x909aa8, emissiveIntensity: 0.48, roughness: 0.75 }),
    soleGeo: new THREE.BoxGeometry(0.22, 0.082, 0.56),
    upperGeo: new THREE.BoxGeometry(0.2, 0.18, 0.35),
    toeGeo: new THREE.SphereGeometry(0.11, 10, 8),
    collarGeo: new THREE.CylinderGeometry(0.082, 0.096, 0.135, 10),
  };
  return cache;
}

/** Memory 1: cheap red/cyan 3D eyeglasses, resting on temples with glowing lenses tilted ~30 deg up toward follow-cam. */
export function buildGlassesProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const root = new THREE.Group();
  root.position.y = 0.24;
  // Tilt back (-X) ~30 deg so the glowing red & cyan lenses face up toward the follow camera.
  root.rotation.set(-0.52, 0, 0.08);

  const leftRim = new THREE.Mesh(a.rimGeo, a.frameMat);
  leftRim.position.set(-0.138, 0, 0);
  const rightRim = new THREE.Mesh(a.rimGeo, a.frameMat);
  rightRim.position.set(0.138, 0, 0);

  const leftLens = new THREE.Mesh(a.lensGeo, a.redLensMat);
  leftLens.position.set(-0.138, 0, 0);
  const rightLens = new THREE.Mesh(a.lensGeo, a.cyanLensMat);
  rightLens.position.set(0.138, 0, 0);

  const bridge = new THREE.Mesh(a.bridgeGeo, a.frameMat);
  bridge.position.set(0, 0.022, 0);

  // Two open temple arms resting back with downturned ear tips.
  const leftArm = new THREE.Mesh(a.armGeo, a.frameMat);
  leftArm.position.set(-0.245, 0.02, -0.18);
  leftArm.rotation.y = 0.14;
  const rightArm = new THREE.Mesh(a.armGeo, a.frameMat);
  rightArm.position.set(0.245, 0.02, -0.18);
  rightArm.rotation.y = -0.22;

  const leftTip = new THREE.Mesh(a.tipGeo, a.frameMat);
  leftTip.position.set(-0.275, -0.015, -0.35);
  const rightTip = new THREE.Mesh(a.tipGeo, a.frameMat);
  rightTip.position.set(0.29, -0.015, -0.35);

  root.add(leftRim, rightRim, leftLens, rightLens, bridge, leftArm, rightArm, leftTip, rightTip);
  g.add(root);
  return g;
}

/** Memory 3: curled paper club ticket showing glowing "47" angled toward the follow-cam with tape across top. */
export function buildTicket47Prop(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const holder = new THREE.Group();
  holder.position.y = 0.34;
  // Angle ~24 deg upward toward the follow-cam so it never reads edge-on.
  holder.rotation.set(-0.42, 0, 0.05);

  const topHalf = new THREE.Mesh(a.ticketTopGeo, a.ticketMat);
  topHalf.position.set(0, 0.12, 0);
  topHalf.rotation.x = 0.12;

  const botHalf = new THREE.Mesh(a.ticketBotGeo, a.ticketMat);
  botHalf.position.set(0, -0.12, 0.032);
  botHalf.rotation.x = -0.22;

  const tape = new THREE.Mesh(a.tapeGeo, a.tapeMat);
  tape.position.set(0, 0.245, -0.01);
  tape.rotation.z = -0.08;

  holder.add(topHalf, botHalf, tape);
  g.add(holder);
  return g;
}

/** Memory 4: keyring with two cut keys and a horse charm, tilted toward camera. */
export function buildKeysProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const holder = new THREE.Group();
  holder.position.y = 0.26;
  holder.rotation.set(-0.32, 0, 0);

  const ring = new THREE.Mesh(a.keyringGeo, a.steelMat);
  ring.position.y = 0.24;
  holder.add(ring);

  const makeKey = (mat: THREE.Material, rotZ: number, offsetX: number) => {
    const k = new THREE.Group();
    k.position.set(offsetX, 0.16, 0);
    k.rotation.z = rotZ;
    const bow = new THREE.Mesh(a.keyBowGeo, mat);
    const shaft = new THREE.Mesh(a.keyShaftGeo, mat);
    shaft.position.y = -0.13;
    const bit1 = new THREE.Mesh(a.keyBitGeo, mat);
    bit1.position.set(0.024, -0.168, 0);
    const bit2 = new THREE.Mesh(a.keyBitGeo, mat);
    bit2.position.set(0.02, -0.21, 0);
    k.add(bow, shaft, bit1, bit2);
    return k;
  };

  holder.add(makeKey(a.brassMat, -0.28, -0.045), makeKey(a.steelMat, 0.26, 0.045));

  // Chunky amber-bronze horse charm hanging from the ring.
  const charm = new THREE.Group();
  charm.position.set(0, 0.08, 0.036);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.05, 0.028), a.charmMat);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.058, 0.024), a.charmMat);
  neck.position.set(0.038, 0.034, 0);
  neck.rotation.z = -0.35;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.028, 0.024), a.charmMat);
  head.position.set(0.064, 0.058, 0);
  charm.add(body, neck, head);
  holder.add(charm);

  g.add(holder);
  return g;
}

/** Club Mate bottle: chunky LatheGeometry amber glass silhouette, glowing yellow MATE label, crown cap. */
export function buildMateProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const holder = new THREE.Group();
  holder.position.y = 0.06;
  holder.rotation.set(-0.22, 0, 0.14);
  holder.scale.setScalar(1.16);
  const body = new THREE.Mesh(a.bottleGeo, a.amberGlassMat);
  const label = new THREE.Mesh(a.labelGeo, a.mateLabelMat);
  label.position.y = 0.15;
  const cap = new THREE.Mesh(a.capGeo, a.capMat);
  cap.position.y = 0.486;
  holder.add(body, label, cap);
  g.add(holder);
  return g;
}

/** Hoof bag: translucent ziplock pouch with glowing crimson seal strip & bright powder mound, tilted up toward camera. */
export function buildHoofBagProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const pouch = new THREE.Group();
  pouch.position.y = 0.26;
  pouch.rotation.set(-0.48, 0, 0.1);
  const bag = new THREE.Mesh(a.bagBodyGeo, a.zipBagMat);
  const strip = new THREE.Mesh(a.zipStripGeo, a.zipStripMat);
  strip.position.y = 0.155;
  const powder = new THREE.Mesh(a.powderGeo, a.powderMat);
  powder.position.y = -0.075;
  pouch.add(bag, strip, powder);
  g.add(pouch);
  return g;
}

/** Memory 6: smartphone tilted up toward follow-cam with glowing 1% battery screen + cyan notification dot. */
export function buildPhoneProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const phone = new THREE.Group();
  phone.position.y = 0.24;
  // Tilt up (~38 deg) so the glowing 1% screen faces the elevated follow-cam cleanly.
  phone.rotation.set(0.65, 0.15, 0.06);
  const body = new THREE.Mesh(a.phoneBodyGeo, a.phoneBodyMat);
  const screen = new THREE.Mesh(a.phoneScreenGeo, a.phoneScreenMat);
  screen.rotation.x = -Math.PI / 2;
  screen.position.y = 0.0185;
  phone.add(body, screen);
  g.add(phone);
  return g;
}

/** Memory 7: human left sneaker with rubber sole, toe cap, crimson heel tab, collar, and undone trailing laces. */
export function buildShoeProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const shoe = new THREE.Group();
  shoe.position.y = 0.14;
  shoe.rotation.set(-0.2, 0.35, 0.08);

  const sole = new THREE.Mesh(a.soleGeo, a.soleMat);
  sole.position.y = 0.042;
  const upper = new THREE.Mesh(a.upperGeo, a.upperMat);
  upper.position.set(0, 0.165, -0.06);
  const toe = new THREE.Mesh(a.toeGeo, a.soleMat);
  toe.scale.set(1.0, 0.72, 1.35);
  toe.position.set(0, 0.125, 0.165);
  const collar = new THREE.Mesh(a.collarGeo, a.upperMat);
  collar.position.set(0, 0.26, -0.128);
  const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.03), a.accentMat);
  heelTab.position.set(0, 0.25, -0.23);

  // Undone laces flopping out to the sides.
  for (const sx of [-1, 1]) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.022, 0.03), a.laceMat);
    lace.position.set(sx * 0.14, 0.12, 0.045);
    lace.rotation.set(0.1, sx * 0.45, sx * -0.55);
    shoe.add(lace);
  }
  shoe.add(sole, upper, toe, collar, heelTab);
  g.add(shoe);
  return g;
}

/** Build the matching procedural 3D prop for a pickup model name (fallback when GLB is absent). */
export function buildPickupProp(model: string): THREE.Group | null {
  switch (model) {
    case 'prop_glasses':
      return buildGlassesProp();
    case 'prop_ticket':
      return buildTicket47Prop();
    case 'prop_keys':
      return buildKeysProp();
    case 'prop_mate':
      return buildMateProp();
    case 'prop_bag':
      return buildHoofBagProp();
    case 'prop_phone':
      return buildPhoneProp();
    case 'prop_shoe':
      return buildShoeProp();
    default:
      return null;
  }
}
