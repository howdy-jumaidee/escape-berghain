// Real procedural 3D pickup props (issue #281 + ready for #284 phone & shoe).
// One builder per prop, real-world proportions (slightly scaled for follow-cam readability),
// shared cached geometries/materials across copies, emissive <= 0.55 and no pure white (#172).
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
  // Warm aged paper (never pure white)
  g.fillStyle = '#e2cfa0';
  g.fillRect(0, 0, 256, 384);
  // Subtle paper grain band
  g.fillStyle = '#d4be88';
  g.fillRect(0, 0, 256, 54);
  // Stamp-style border
  g.strokeStyle = '#221c18';
  g.lineWidth = 8;
  g.strokeRect(14, 14, 228, 356);
  g.lineWidth = 2;
  g.strokeRect(24, 24, 208, 336);
  // Header
  g.fillStyle = '#1d1815';
  g.font = '700 22px monospace';
  g.textAlign = 'center';
  g.fillText('GARDEROBE', 128, 48);
  // Big readable "47"
  g.fillStyle = '#181310';
  g.font = '900 132px monospace';
  g.fillText('47', 128, 210);
  // Perforated stub line
  g.setLineDash([10, 8]);
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(20, 286);
  g.lineTo(236, 286);
  g.stroke();
  g.setLineDash([]);
  g.font = '700 28px monospace';
  g.fillText('NO. 47', 128, 334);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMateLabelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e5cf78';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1c3b6b';
  g.fillRect(0, 14, 256, 26);
  g.fillStyle = '#c83424';
  g.fillRect(0, 92, 256, 16);
  g.fillStyle = '#181410';
  g.font = '900 36px monospace';
  g.textAlign = 'center';
  g.fillText('MATE', 128, 76);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePhoneScreenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 280;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0d1118';
  g.fillRect(0, 0, 160, 280);
  // Faint lock-screen clock
  g.fillStyle = '#9bb2c8';
  g.font = '700 38px monospace';
  g.textAlign = 'center';
  g.fillText('06:47', 80, 96);
  // Low 1% battery icon (red bar)
  g.strokeStyle = '#cf3a3a';
  g.lineWidth = 3;
  g.strokeRect(108, 18, 34, 16);
  g.fillStyle = '#cf3a3a';
  g.fillRect(142, 22, 4, 8);
  g.fillRect(111, 21, 5, 10);
  g.font = '700 16px monospace';
  g.fillText('1%', 92, 32);
  // Glowing cyan notification pill + dot
  g.fillStyle = '#1a2736';
  g.fillRect(22, 134, 116, 46);
  g.fillStyle = '#4ad8f0';
  g.beginPath();
  g.arc(38, 157, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#b8d0e2';
  g.fillRect(54, 148, 72, 6);
  g.fillRect(54, 160, 52, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function assets(): SharedAssets {
  if (cache) return cache;

  const ticketTex = makeTicketTexture();
  const mateTex = makeMateLabelTexture();
  const phoneTex = makePhoneScreenTexture();

  // Mate bottle LatheGeometry profile (0.44 m tall silhouette, iconic squat 0.5L bottle).
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.082, 0.0),
    new THREE.Vector2(0.088, 0.025),
    new THREE.Vector2(0.088, 0.23),
    new THREE.Vector2(0.072, 0.285),
    new THREE.Vector2(0.036, 0.34),
    new THREE.Vector2(0.032, 0.415),
    new THREE.Vector2(0.037, 0.43),
    new THREE.Vector2(0.028, 0.44),
  ];

  // Curled ticket: top half and bottom half mapped cleanly onto V=[0.5..1] and V=[0..0.5].
  const ticketTopGeo = new THREE.PlaneGeometry(0.24, 0.2);
  const topUv = ticketTopGeo.attributes.uv;
  for (let i = 0; i < topUv.count; i++) {
    topUv.setY(i, 0.5 + topUv.getY(i) * 0.5);
  }
  const ticketBotGeo = new THREE.PlaneGeometry(0.24, 0.2);
  const botUv = ticketBotGeo.attributes.uv;
  for (let i = 0; i < botUv.count; i++) {
    botUv.setY(i, botUv.getY(i) * 0.5);
  }

  cache = {
    // 3D glasses
    frameMat: new THREE.MeshStandardMaterial({ color: 0x16171c, roughness: 0.45, metalness: 0.25, emissive: 0x262a34, emissiveIntensity: 0.35 }),
    redLensMat: new THREE.MeshStandardMaterial({
      color: 0xe23646,
      emissive: 0xd82838,
      emissiveIntensity: 0.52,
      transparent: true,
      opacity: 0.82,
      roughness: 0.2,
      side: THREE.DoubleSide,
    }),
    cyanLensMat: new THREE.MeshStandardMaterial({
      color: 0x32d2ee,
      emissive: 0x24b8d8,
      emissiveIntensity: 0.52,
      transparent: true,
      opacity: 0.82,
      roughness: 0.2,
      side: THREE.DoubleSide,
    }),
    rimGeo: new THREE.TorusGeometry(0.078, 0.014, 8, 18),
    lensGeo: new THREE.CircleGeometry(0.072, 16),
    bridgeGeo: new THREE.BoxGeometry(0.055, 0.018, 0.018),
    armGeo: new THREE.BoxGeometry(0.016, 0.016, 0.28),
    tipGeo: new THREE.BoxGeometry(0.016, 0.055, 0.022),

    // Ticket 47
    ticketMat: new THREE.MeshStandardMaterial({
      map: ticketTex,
      emissiveMap: ticketTex,
      emissive: 0xdcc890,
      emissiveIntensity: 0.42,
      roughness: 0.85,
      side: THREE.DoubleSide,
    }),
    tapeMat: new THREE.MeshStandardMaterial({
      color: 0xdad6c8,
      transparent: true,
      opacity: 0.42,
      roughness: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    ticketTopGeo,
    ticketBotGeo,
    tapeGeo: new THREE.PlaneGeometry(0.16, 0.045),

    // Keys + horse charm
    brassMat: new THREE.MeshStandardMaterial({ color: 0xdcb44e, emissive: 0x9c7620, emissiveIntensity: 0.4, metalness: 0.78, roughness: 0.28 }),
    steelMat: new THREE.MeshStandardMaterial({ color: 0xbac4d0, emissive: 0x5c6b7c, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.24 }),
    charmMat: new THREE.MeshStandardMaterial({ color: 0x8a522e, emissive: 0x5a3014, emissiveIntensity: 0.45, roughness: 0.55 }),
    keyringGeo: new THREE.TorusGeometry(0.055, 0.008, 8, 18),
    keyBowGeo: new THREE.TorusGeometry(0.032, 0.008, 6, 12),
    keyShaftGeo: new THREE.BoxGeometry(0.016, 0.13, 0.008),
    keyBitGeo: new THREE.BoxGeometry(0.024, 0.016, 0.008),

    // Mate bottle
    amberGlassMat: new THREE.MeshStandardMaterial({
      color: 0x8f4c16,
      emissive: 0x582c08,
      emissiveIntensity: 0.38,
      roughness: 0.2,
      metalness: 0.12,
    }),
    mateLabelMat: new THREE.MeshStandardMaterial({
      map: mateTex,
      emissiveMap: mateTex,
      emissive: 0xd0ba64,
      emissiveIntensity: 0.4,
      roughness: 0.65,
    }),
    capMat: new THREE.MeshStandardMaterial({ color: 0xc8a432, emissive: 0x705614, emissiveIntensity: 0.35, metalness: 0.75, roughness: 0.3 }),
    bottleGeo: new THREE.LatheGeometry(pts, 14),
    labelGeo: new THREE.CylinderGeometry(0.091, 0.091, 0.13, 14, 1, true),
    capGeo: new THREE.CylinderGeometry(0.035, 0.036, 0.022, 12),

    // Hoof bag ziplock
    zipBagMat: new THREE.MeshStandardMaterial({
      color: 0xcdd6de,
      emissive: 0x62707c,
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.48,
      roughness: 0.25,
      metalness: 0.1,
    }),
    zipStripMat: new THREE.MeshStandardMaterial({
      color: 0xc23846,
      emissive: 0x84202a,
      emissiveIntensity: 0.42,
      roughness: 0.4,
    }),
    powderMat: new THREE.MeshStandardMaterial({
      color: 0xd8dce0,
      emissive: 0x9aa2aa,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.85,
      roughness: 0.9,
    }),
    bagBodyGeo: new THREE.BoxGeometry(0.22, 0.26, 0.032),
    zipStripGeo: new THREE.BoxGeometry(0.224, 0.022, 0.036),
    powderGeo: new THREE.BoxGeometry(0.175, 0.13, 0.02),

    // Phone (memory 6)
    phoneBodyMat: new THREE.MeshStandardMaterial({ color: 0x181c24, emissive: 0x202634, emissiveIntensity: 0.3, roughness: 0.25, metalness: 0.7 }),
    phoneScreenMat: new THREE.MeshStandardMaterial({
      map: phoneTex,
      emissiveMap: phoneTex,
      emissive: 0x86c8e0,
      emissiveIntensity: 0.55,
      roughness: 0.2,
    }),
    phoneBodyGeo: new THREE.BoxGeometry(0.17, 0.022, 0.32),
    phoneScreenGeo: new THREE.PlaneGeometry(0.15, 0.29),

    // Shoe (memory 7)
    soleMat: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, emissive: 0x5c626b, emissiveIntensity: 0.32, roughness: 0.85 }),
    upperMat: new THREE.MeshStandardMaterial({ color: 0x232630, emissive: 0x353b4d, emissiveIntensity: 0.38, roughness: 0.78 }),
    laceMat: new THREE.MeshStandardMaterial({ color: 0xd0d4da, emissive: 0x6e7580, emissiveIntensity: 0.35, roughness: 0.8 }),
    soleGeo: new THREE.BoxGeometry(0.15, 0.055, 0.38),
    upperGeo: new THREE.BoxGeometry(0.135, 0.12, 0.24),
    toeGeo: new THREE.SphereGeometry(0.074, 10, 8),
    collarGeo: new THREE.CylinderGeometry(0.055, 0.064, 0.09, 10),
  };
  return cache;
}

/** Memory 1: cheap red/cyan 3D eyeglasses, dropped at a slight tilt. */
export function buildGlassesProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const root = new THREE.Group();
  root.position.y = 0.14;
  root.rotation.set(0.24, 0, 0.16);

  const leftRim = new THREE.Mesh(a.rimGeo, a.frameMat);
  leftRim.position.set(-0.092, 0, 0);
  const rightRim = new THREE.Mesh(a.rimGeo, a.frameMat);
  rightRim.position.set(0.092, 0, 0);

  const leftLens = new THREE.Mesh(a.lensGeo, a.redLensMat);
  leftLens.position.set(-0.092, 0, 0);
  const rightLens = new THREE.Mesh(a.lensGeo, a.cyanLensMat);
  rightLens.position.set(0.092, 0, 0);

  const bridge = new THREE.Mesh(a.bridgeGeo, a.frameMat);
  bridge.position.set(0, 0.015, 0);

  // Two half-open temple arms with ear tips.
  const leftArm = new THREE.Mesh(a.armGeo, a.frameMat);
  leftArm.position.set(-0.165, 0.015, -0.14);
  leftArm.rotation.y = 0.18;
  const rightArm = new THREE.Mesh(a.armGeo, a.frameMat);
  rightArm.position.set(0.165, 0.015, -0.14);
  rightArm.rotation.y = -0.28;

  const leftTip = new THREE.Mesh(a.tipGeo, a.frameMat);
  leftTip.position.set(-0.19, -0.01, -0.27);
  const rightTip = new THREE.Mesh(a.tipGeo, a.frameMat);
  rightTip.position.set(0.205, -0.01, -0.27);

  root.add(leftRim, rightRim, leftLens, rightLens, bridge, leftArm, rightArm, leftTip, rightTip);
  g.add(root);
  return g;
}

/** Memory 3: curled paper club ticket showing "47" with a translucent strip of tape across the top. */
export function buildTicket47Prop(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const holder = new THREE.Group();
  holder.position.y = 0.24;

  const topHalf = new THREE.Mesh(a.ticketTopGeo, a.ticketMat);
  topHalf.position.set(0, 0.095, 0);
  topHalf.rotation.x = 0.14;

  const botHalf = new THREE.Mesh(a.ticketBotGeo, a.ticketMat);
  botHalf.position.set(0, -0.095, 0.025);
  botHalf.rotation.x = -0.22;

  const tape = new THREE.Mesh(a.tapeGeo, a.tapeMat);
  tape.position.set(0, 0.195, -0.008);
  tape.rotation.z = -0.08;

  holder.add(topHalf, botHalf, tape);
  g.add(holder);
  return g;
}

/** Memory 4: keyring with two cut keys and a tiny horse charm. */
export function buildKeysProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();

  const ring = new THREE.Mesh(a.keyringGeo, a.steelMat);
  ring.position.y = 0.22;
  g.add(ring);

  const makeKey = (mat: THREE.Material, rotZ: number, offsetX: number) => {
    const k = new THREE.Group();
    k.position.set(offsetX, 0.17, 0);
    k.rotation.z = rotZ;
    const bow = new THREE.Mesh(a.keyBowGeo, mat);
    const shaft = new THREE.Mesh(a.keyShaftGeo, mat);
    shaft.position.y = -0.085;
    const bit1 = new THREE.Mesh(a.keyBitGeo, mat);
    bit1.position.set(0.016, -0.11, 0);
    const bit2 = new THREE.Mesh(a.keyBitGeo, mat);
    bit2.position.set(0.014, -0.138, 0);
    k.add(bow, shaft, bit1, bit2);
    return k;
  };

  g.add(makeKey(a.brassMat, -0.26, -0.03), makeKey(a.steelMat, 0.24, 0.03));

  // Tiny horse charm hanging from the ring.
  const charm = new THREE.Group();
  charm.position.set(0, 0.11, 0.025);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.018), a.charmMat);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.038, 0.016), a.charmMat);
  neck.position.set(0.025, 0.022, 0);
  neck.rotation.z = -0.35;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.016), a.charmMat);
  head.position.set(0.042, 0.038, 0);
  charm.add(body, neck, head);
  g.add(charm);

  return g;
}

/** Club Mate bottle: LatheGeometry amber glass silhouette, cream label band, crown cap. */
export function buildMateProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const body = new THREE.Mesh(a.bottleGeo, a.amberGlassMat);
  const label = new THREE.Mesh(a.labelGeo, a.mateLabelMat);
  label.position.y = 0.135;
  const cap = new THREE.Mesh(a.capGeo, a.capMat);
  cap.position.y = 0.445;
  g.add(body, label, cap);
  return g;
}

/** Hoof bag: translucent ziplock pouch with darker seal strip and soft powder inside. */
export function buildHoofBagProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const pouch = new THREE.Group();
  pouch.position.y = 0.15;
  pouch.rotation.z = 0.12;
  const bag = new THREE.Mesh(a.bagBodyGeo, a.zipBagMat);
  const strip = new THREE.Mesh(a.zipStripGeo, a.zipStripMat);
  strip.position.y = 0.105;
  const powder = new THREE.Mesh(a.powderGeo, a.powderMat);
  powder.position.y = -0.05;
  pouch.add(bag, strip, powder);
  g.add(pouch);
  return g;
}

/** Memory 6: smartphone lying face up with glowing 1% battery screen + cyan notification dot. */
export function buildPhoneProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const phone = new THREE.Group();
  phone.position.y = 0.12;
  phone.rotation.set(0.42, 0.15, 0.08);
  const body = new THREE.Mesh(a.phoneBodyGeo, a.phoneBodyMat);
  const screen = new THREE.Mesh(a.phoneScreenGeo, a.phoneScreenMat);
  screen.rotation.x = -Math.PI / 2;
  screen.position.y = 0.0125;
  phone.add(body, screen);
  g.add(phone);
  return g;
}

/** Memory 7: human left sneaker with rubber sole, toe cap, collar, and undone trailing laces. */
export function buildShoeProp(): THREE.Group {
  const a = assets();
  const g = new THREE.Group();
  const shoe = new THREE.Group();
  shoe.position.y = 0.06;
  shoe.rotation.set(0.08, 0.35, 0);

  const sole = new THREE.Mesh(a.soleGeo, a.soleMat);
  sole.position.y = 0.028;
  const upper = new THREE.Mesh(a.upperGeo, a.upperMat);
  upper.position.set(0, 0.11, -0.04);
  const toe = new THREE.Mesh(a.toeGeo, a.soleMat);
  toe.scale.set(1.0, 0.72, 1.35);
  toe.position.set(0, 0.085, 0.11);
  const collar = new THREE.Mesh(a.collarGeo, a.upperMat);
  collar.position.set(0, 0.175, -0.085);

  // Undone laces flopping out to the sides.
  for (const sx of [-1, 1]) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.02), a.laceMat);
    lace.position.set(sx * 0.095, 0.08, 0.03);
    lace.rotation.set(0.1, sx * 0.45, sx * -0.55);
    shoe.add(lace);
  }
  shoe.add(sole, upper, toe, collar);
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
