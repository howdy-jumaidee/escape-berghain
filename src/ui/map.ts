// Discreet GTA-style radar minimap toggled by a single "M" button in the top-right corner (or keyboard M).
// Shows walls/galleries, live player directional arrow, revealed memory marks, exit door, stairs, and named NPCs.
// Memories only appear once someone tells you where they are (#286): state.reveals, fed by map:revealed.
import { bus, state, CELL, ROOF_FLOOR, cellCenter, type FragmentId, type ZoneId } from '../contracts';
import { level } from '../data';
import floor2Json from '../../levels/level1_floor2.json';
import eastWingJson from '../../levels/east_wing.json';
import groundFloorJson from '../../levels/ground_floor.json';
import { t } from './text';
import { startHud } from './hud';

const floor2 = floor2Json as {
  terrace: { minX: number; maxX: number; minZ: number; maxZ: number };
  stair: { minX: number; maxX: number; minZ: number; maxZ: number };
  roofSmoker: { x: number; z: number };
};
const eastWing = eastWingJson as {
  pool: { minX: number; maxX: number; minZ: number; maxZ: number; innerMinX: number; innerMaxX: number; innerMinZ: number; innerMaxZ: number };
  solids: { id: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
};
const groundFloor = groundFloorJson as {
  decks: { minX: number; maxX: number; minZ: number; maxZ: number }[];
  solids: { id: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
};

const VIEW_RADIUS_M = 34;
const SOLID_WALLS = new Set(['#', 'W', 'F']);
const SOLID_PROPS = new Set(['P', 'S', 'D', 'B', 'C', 'T', 'I']);

// Floor-1 walkable rectangles in world metres (#301, real layout). Matches levels/level1.json
// danceFloor [[3,2],[10,8]], src/world/galleries.ts decks/catwalk and src/world/pano-layout.ts
// Panorama rooms (smoke room, pano WC, lounge, alcoves, garden-stair wings).
const F1_RECTS = [
  { x0: 18, x1: 66, z0: 12, z1: 54 }, // Berghain dance floor (turbine hall)
  { x0: 6.5, x1: 12.5, z0: 12.0, z1: 53.5 }, // west deck
  { x0: 59.5, x1: 65.5, z0: 12.0, z1: 53.5 }, // east deck
  { x0: 6.5, x1: 65.5, z0: 47.5, z1: 53.5 }, // south deck
  { x0: 6.5, x1: 65.5, z0: 26.0, z1: 30.5 }, // catwalk
  { x0: 26.4, x1: 66, z0: 47.8, z1: 53.6 }, // Panorama Bar zone
  { x0: 35.15, x1: 47.45, z0: 48.38, z1: 53.22 }, // smoking room
  { x0: 26.55, x1: 35.15, z0: 50.22, z1: 53.28 }, // Panorama WC
  { x0: 47.55, x1: 54.55, z0: 48.38, z1: 53.28 }, // lounge
  { x0: 54.85, x1: 56.9, z0: 50.32, z1: 53.22 }, // locker alcoves
  { x0: 57.15, x1: 59.2, z0: 50.32, z1: 53.22 },
  { x0: 36.0, x1: 36.72, z0: 54.1, z1: 60.0 }, // garden stair wings
  { x0: 40.88, x1: 42.0, z0: 54.1, z1: 60.0 },
];

// Floor-1 weirdo positions (matches src/npc/specials.ts).
const F1_WEIRDOS = [
  { x: 9.5, z: 26.0 },
  { x: 9.5, z: 43.0 },
  { x: 39.0, z: 28.5 },
  { x: 52.0, z: 50.5 },
];

// Run seed for the 'area' reveal rings (#286): fixed for the whole run, re-rolled on every game:start.
let runSeed = (Math.random() * 2 ** 32) >>> 0;
const reseed = (): void => {
  runSeed = (Math.random() * 2 ** 32) >>> 0;
};
reseed();

/** Offset in metres for an 'area' ring: direction and distance are fixed per (memory, run) and the
 * ring centre lands 2.25-4.5 m from the real spot, so the memory is never in the middle of it. */
function areaOffset(id: FragmentId): { x: number; z: number } {
  const h1 = (Math.imul(id + 1, 2654435761) ^ Math.imul(runSeed + 1, 2246822519)) >>> 0;
  const h2 = (Math.imul(h1 ^ (h1 >>> 13), 2654435761) ^ runSeed) >>> 0;
  const angle = (h1 / 4294967296) * Math.PI * 2;
  const dist = 2.25 + (h2 / 4294967296) * 2.25;
  return { x: Math.cos(angle) * dist, z: Math.sin(angle) * dist };
}

export function startMap(root: HTMLElement): void {
  const wrap = document.createElement('div');
  wrap.className = 'eb-map off';
  root.appendChild(wrap);

  // Corner buttons in a row: the HUD widget (heads + trippy bar, #230) directly left of
  // N (mute), which sits left of M (map). Clicking N dispatches a KeyN
  // keydown, so the existing audio handler stays the single owner of the muted state
  // (it mirrors the state onto html.eb-muted, which styles this button).
  const btns = document.createElement('div');
  btns.className = 'eb-map-btns';
  btns.appendChild(startHud());
  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'eb-mute-btn';
  muteBtn.textContent = t('story:map.mute');
  muteBtn.setAttribute('aria-label', t('story:map.mute_label'));
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyN', bubbles: true, cancelable: true }));
  });
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'eb-map-btn';
  btn.textContent = t('story:map.button');
  btn.setAttribute('aria-label', t('story:map.button'));
  btns.append(muteBtn, btn);
  wrap.appendChild(btns);

  const panel = document.createElement('div');
  panel.className = 'eb-map-panel';
  const view = document.createElement('div');
  view.className = 'eb-map-view';
  const canvas = document.createElement('canvas');
  canvas.className = 'eb-map-canvas';
  const badge = document.createElement('div');
  badge.className = 'eb-map-badge';
  view.append(canvas, badge);
  // Compact legend strip under the canvas: what the dot colours on the map mean.
  const legend = document.createElement('div');
  legend.className = 'eb-map-legend';
  for (const d of [
    { key: 'story:map.legend.memory', cls: 'mem' },
    { key: 'story:map.legend.npc', cls: 'npc' },
    { key: 'story:map.legend.exit', cls: 'exit' },
  ] as const) {
    const item = document.createElement('span');
    item.className = 'eb-map-key';
    const dot = document.createElement('i');
    dot.className = `eb-map-dot ${d.cls}`;
    item.append(dot, t(d.key));
    legend.appendChild(item);
  }
  panel.append(view, legend);
  wrap.appendChild(panel);

  const ctx = canvas.getContext('2d');
  const startCell = level.spawns.main_hall ?? [5, 6];
  const startPos = cellCenter(startCell[0], startCell[1]);
  let px = startPos.x;
  let pz = startPos.z;
  let heading = Math.PI; // Start facing north (-Z) toward DJ booth.
  let open = false;
  let raf = 0;

  const fragmentSpots = new Map<FragmentId, { x: number; z: number; floor: number }>();
  // NPC dots carry their floor the same way src/npc spawn does: dance-floor cells (and the
  // mezzanine ice cream horse) are floor 1, everything else floor 0.
  const npcDots = level.npcs.map((n) => {
    const c = cellCenter(n.cell[0], n.cell[1]);
    const onDanceFloor = c.x >= 18 && c.x <= 66 && c.z >= 12 && c.z <= 54;
    return { x: c.x, z: c.z, floor: onDanceFloor || n.id === 'ice_cream_horse' ? 1 : 0 };
  });

  let exitPos: { x: number; z: number } | null = null;
  let darkDoor: { x: number; z: number } | null = null;
  const stairs: { x: number; z: number }[] = [];
  level.grid.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (ch === 'E') exitPos = cellCenter(col, row);
      else if (ch === 'R') darkDoor = cellCenter(col, row);
      else if (ch === 'U') stairs.push(cellCenter(col, row));
    });
  });

  const draw = (now: number) => {
    if (!open || !ctx) {
      raf = 0;
      return;
    }
    const cssSize = canvas.clientWidth || 156;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPx = Math.round(cssSize * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = (w / 2) / VIEW_RADIUS_M;

    ctx.clearRect(0, 0, w, h);

    // Subtle radar rings.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = Math.max(1, dpr);
    for (const frac of [0.45, 0.88]) {
      ctx.beginPath();
      ctx.arc(cx, cy, (w / 2) * frac, 0, Math.PI * 2);
      ctx.stroke();
    }

    const toX = (wx: number) => cx + (wx - px) * scale;
    const toY = (wz: number) => cy + (wz - pz) * scale;

    // Stairs (subtle amber squares) & darkroom door (subtle violet blip), on floor 0 and floor 1.
    if (state.floor < ROOF_FLOOR) {
      ctx.fillStyle = 'rgba(255, 178, 86, 0.55)';
      for (const s of stairs) {
        ctx.fillRect(toX(s.x) - 2.5 * dpr, toY(s.z) - 2.5 * dpr, 5 * dpr, 5 * dpr);
      }
      if (darkDoor) {
        ctx.fillStyle = 'rgba(210, 80, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(toX(darkDoor.x), toY(darkDoor.z), 3 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (state.floor === 0) {
      // Floor 0 grid rooms & walls. Cells under the dance floor are the darkroom maze: draw them plain,
      // because their glyphs (pillars, speakers, booth) stand upstairs.
      const df = (level as { danceFloor?: [[number, number], [number, number]] }).danceFloor;
      const underDeck = (c: number, r: number) => !!df && c >= df[0][0] && c <= df[1][0] && r >= df[0][1] && r <= df[1][1];
      const cellPx = CELL * scale;
      for (let row = 0; row < level.grid.length; row++) {
        const line = level.grid[row];
        for (let col = 0; col < line.length; col++) {
          const ch = line[col];
          const x = toX(col * CELL);
          const y = toY(row * CELL);
          if (x + cellPx < 0 || x > w || y + cellPx < 0 || y > h) continue;
          if (SOLID_WALLS.has(ch)) {
            ctx.fillStyle = 'rgba(236, 236, 236, 0.16)';
            ctx.fillRect(x, y, cellPx + 0.5, cellPx + 0.5);
          } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
            ctx.fillRect(x, y, cellPx + 0.5, cellPx + 0.5);
            if (underDeck(col, row)) {
              // plain floor
            } else if (SOLID_PROPS.has(ch)) {
              const pad = cellPx * 0.24;
              ctx.fillStyle = 'rgba(200, 210, 224, 0.22)';
              ctx.fillRect(x + pad, y + pad, cellPx - pad * 2, cellPx - pad * 2);
            } else if (ch === 'G') {
              ctx.fillStyle = 'rgba(255, 190, 90, 0.55)';
              ctx.fillRect(x, y + cellPx * 0.35, cellPx, cellPx * 0.3);
            }
          }
        }
      }

      // East-wing bathhouse: drained plunge pool & solid architectural fixtures.
      const ewPool = eastWing.pool;
      ctx.fillStyle = 'rgba(72, 204, 198, 0.14)';
      ctx.strokeStyle = 'rgba(72, 204, 198, 0.45)';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.fillRect(toX(ewPool.minX), toY(ewPool.minZ), (ewPool.maxX - ewPool.minX) * scale, (ewPool.maxZ - ewPool.minZ) * scale);
      ctx.strokeRect(toX(ewPool.minX), toY(ewPool.minZ), (ewPool.maxX - ewPool.minX) * scale, (ewPool.maxZ - ewPool.minZ) * scale);

      ctx.fillStyle = 'rgba(200, 210, 224, 0.22)';
      for (const s of eastWing.solids) {
        if (s.id.startsWith('pool_rim_')) continue;
        ctx.fillRect(toX(s.minX), toY(s.minZ), (s.maxX - s.minX) * scale, (s.maxZ - s.minZ) * scale);
      }

      // Ground-floor Garten lounge wood decks & fixtures.
      ctx.fillStyle = 'rgba(214, 176, 132, 0.09)';
      for (const dk of groundFloor.decks) {
        ctx.fillRect(toX(dk.minX), toY(dk.minZ), (dk.maxX - dk.minX) * scale, (dk.maxZ - dk.minZ) * scale);
      }
      ctx.fillStyle = 'rgba(200, 210, 224, 0.22)';
      for (const s of groundFloor.solids) {
        ctx.fillRect(toX(s.minX), toY(s.minZ), (s.maxX - s.minX) * scale, (s.maxZ - s.minZ) * scale);
      }

      // Named NPCs: subtle warm amber dots so players can spot where interactions live.
      ctx.fillStyle = 'rgba(255, 206, 128, 0.65)';
      for (const n of npcDots) {
        if (n.floor !== state.floor) continue;
        const nx = toX(n.x);
        const ny = toY(n.z);
        if (nx < 0 || nx > w || ny < 0 || ny > h) continue;
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Back exit: unmistakable emerald green square blip.
      if (exitPos) {
        const ex = toX(exitPos.x);
        const ey = toY(exitPos.z);
        ctx.fillStyle = '#3ef580';
        ctx.fillRect(ex - 3.5 * dpr, ey - 3.5 * dpr, 7 * dpr, 7 * dpr);
      }
    } else if (state.floor === 1) {
      // Floor 1 (9 m galleries, catwalk, upstairs Panorama Bar).
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = Math.max(1, dpr);
      for (const r of F1_RECTS) {
        const x = toX(r.x0);
        const y = toY(r.z0);
        const rw = (r.x1 - r.x0) * scale;
        const rh = (r.z1 - r.z0) * scale;
        ctx.fillRect(x, y, rw, rh);
        ctx.strokeRect(x, y, rw, rh);
      }
      // Roof stair entry marker on floor 1.
      const st = floor2.stair;
      ctx.fillStyle = 'rgba(255, 178, 86, 0.32)';
      ctx.strokeStyle = 'rgba(255, 178, 86, 0.72)';
      ctx.fillRect(toX(st.minX), toY(st.minZ), (st.maxX - st.minX) * scale, (st.maxZ - st.minZ) * scale);
      ctx.strokeRect(toX(st.minX), toY(st.minZ), (st.maxX - st.minX) * scale, (st.maxZ - st.minZ) * scale);
      // Floor-1 weirdos + floor-1 NPC dots.
      ctx.fillStyle = 'rgba(255, 206, 128, 0.72)';
      for (const n of F1_WEIRDOS) {
        ctx.beginPath();
        ctx.arc(toX(n.x), toY(n.z), 2.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const n of npcDots) {
        if (n.floor !== 1) continue;
        const nx = toX(n.x);
        const ny = toY(n.z);
        if (nx < 0 || nx > w || ny < 0 || ny > h) continue;
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Floor 2 (18 m open-air sunrise roof terrace).
      const t2 = floor2.terrace;
      const st = floor2.stair;
      ctx.fillStyle = 'rgba(255, 198, 138, 0.12)';
      ctx.strokeStyle = 'rgba(255, 208, 152, 0.42)';
      ctx.lineWidth = Math.max(1.2, dpr);
      const tx = toX(t2.minX);
      const ty = toY(t2.minZ);
      const tw = (t2.maxX - t2.minX) * scale;
      const th = (t2.maxZ - t2.minZ) * scale;
      ctx.fillRect(tx, ty, tw, th);
      ctx.strokeRect(tx, ty, tw, th);

      // Staircase down to floor 1 + bridge landing.
      ctx.fillStyle = 'rgba(255, 178, 86, 0.38)';
      ctx.strokeStyle = 'rgba(255, 178, 86, 0.8)';
      const sx = toX(st.minX);
      const sy = toY(st.minZ);
      const sw = (st.maxX - st.minX) * scale;
      const sh = (t2.minZ - st.minZ) * scale;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeRect(sx, sy, sw, sh);
      ctx.fillStyle = 'rgba(255, 178, 86, 0.9)';
      ctx.fillRect(toX((st.minX + st.maxX) / 2) - 2.5 * dpr, toY(t2.minZ) - 2.5 * dpr, 5 * dpr, 5 * dpr);

      // roof_smoker NPC dot.
      ctx.fillStyle = 'rgba(255, 206, 128, 0.85)';
      ctx.beginPath();
      ctx.arc(toX(floor2.roofSmoker.x), toY(floor2.roofSmoker.z), 2.5 * dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Memories (#286): hidden until revealed in state.reveals. 'exact' is the pulsing blip on the
    // real spot; 'area' is a soft dashed ring, radius 9 m, centred up to 4.5 m off the real spot.
    // Found memories are gone, and everything stays floor-aware.
    const pulse = 0.65 + 0.35 * Math.sin(now * 0.006);
    for (const [id, spot] of fragmentSpots) {
      if (state.fragments.includes(id) || spot.floor !== state.floor) continue;
      const reveal = state.reveals[id];
      if (!reveal) continue;
      if (reveal === 'exact') {
        const fx = toX(spot.x);
        const fy = toY(spot.z);
        ctx.fillStyle = `rgba(126, 232, 255, ${0.4 + pulse * 0.5})`;
        ctx.beginPath();
        ctx.arc(fx, fy, (3.2 + pulse * 1.4) * dpr, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const off = areaOffset(id);
        const rx = toX(spot.x + off.x);
        const ry = toY(spot.z + off.z);
        ctx.strokeStyle = `rgba(126, 232, 255, ${0.35 + pulse * 0.4})`;
        ctx.lineWidth = Math.max(1, dpr);
        ctx.setLineDash([4 * dpr, 4 * dpr]);
        ctx.beginPath();
        ctx.arc(rx, ry, 9 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Player directional wedge arrow in the exact centre.
    ctx.save();
    ctx.translate(cx, cy);
    // In canvas, +Y is south (+Z in world), so heading=0 (+Z) points down; rotate by (-heading).
    ctx.rotate(-heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 5.2 * dpr);
    ctx.lineTo(-3.6 * dpr, -3.8 * dpr);
    ctx.lineTo(0, -1.8 * dpr);
    ctx.lineTo(3.6 * dpr, -3.8 * dpr);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const floorTag = t(state.floor >= 2 ? 'story:map.floor_2' : state.floor === 1 ? 'story:map.floor_1' : 'story:map.floor_0');
    // #301: real room names. Zones are 2D rects shared by floors, so pick the name by floor too:
    // main_hall is the Kassa passage / Garderobe hall downstairs and the Berghain dance floor up.
    const z = state.zone as ZoneId;
    let zoneTag: string;
    if (z === 'main_hall') {
      if (state.floor === 0) zoneTag = t(Math.floor(pz / CELL) <= 3 ? 'story:map.zones.kassa' : 'story:map.zones.garderobe');
      else zoneTag = t('story:map.zones.berghain');
    } else if (z === 'panorama_bar' && state.floor >= 1 && px >= 35.15 && px <= 47.45 && pz >= 48.38 && pz <= 53.22) {
      zoneTag = t('story:map.zones.smoking');
    } else if (z === 'bar_cloakroom' && state.floor === 0 && px >= 75.5 && pz >= 16.5 && pz <= 29.5) {
      zoneTag = t('story:map.zones.pool');
    } else if (z === 'toilet_corridor' && state.floor === 0 && pz >= 36.2) {
      zoneTag = t('story:map.zones.bath');
    } else {
      zoneTag = t(`story:map.zones.${z}`);
    }
    badge.textContent = floorTag === zoneTag ? floorTag : `${floorTag} ${zoneTag}`;

    raf = requestAnimationFrame(draw);
  };

  const setOpen = (v: boolean) => {
    open = v;
    wrap.classList.toggle('open', open);
    btn.classList.toggle('active', open);
    if (open && !raf) raf = requestAnimationFrame(draw);
    if (!open && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!open);
  });
  addEventListener('keydown', (e) => {
    if (e.repeat || e.code !== 'KeyM' || !state.started || state.ending) return;
    setOpen(!open);
  });

  bus.on('intro:land', () => {
    // state.reveals is already restored for a Continue by then, and draw() reads it live every
    // frame, so revealed memories show from the first frame with no extra wiring.
    if (!state.ending) wrap.classList.remove('off');
  });
  bus.on('ending:show', () => {
    setOpen(false);
    wrap.classList.add('off');
  });
  bus.on('game:start', reseed);
  bus.on('fragment:spot', (s) => fragmentSpots.set(s.id, { x: s.x, z: s.z, floor: s.floor }));
  bus.on('fragment:found', ({ id }) => fragmentSpots.delete(id));
  bus.on('map:revealed', () => {
    // draw() reads state.reveals live; this just kicks a frame in case the loop is idle.
    if (open && !raf) raf = requestAnimationFrame(draw);
  });
  bus.on('player:moved', ({ x, z }) => {
    const dx = x - px;
    const dz = z - pz;
    if (dx * dx + dz * dz > 0.0004) heading = Math.atan2(dx, dz);
    px = x;
    pz = z;
  });
}
