// Phase C (#300) room rectangles, metres. Panorama stays on floor 1 (y = 9).
// Gallery guard sight and the crowd copy the alcove and ramp numbers from here.
// No new ZoneId: these rooms sit inside the existing panorama_bar override.

export interface Aabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Upstairs rooms that count as panorama_bar. The glyph strip alone stops at x = 36. */
export const PANO_ZONE: Aabb = { minX: 26.4, maxX: 66, minZ: 47.8, maxZ: 53.6 };

/** Walk past the rooms, south of the window line (the window wall sits at z ≈ 48.15). */
export const PANO_GALLERY: Aabb = { minX: 18, maxX: 60.4, minZ: 48.38, maxZ: 50.12 };

/**
 * Washroom off the gallery. The horse is about 2.1 m nose to rump and this deck
 * is only 3 m deep, so the north wall stops at doorX1 and the rest opens onto
 * the hall. Stalls stay east of the door lane. Mirrors live on this one only.
 */
export const PANO_WC: Aabb & { doorX0: number; doorX1: number } = {
  minX: 26.55,
  maxX: 35.15,
  minZ: 50.22,
  maxZ: 53.28,
  doorX0: 27.05,
  doorX1: 33.15,
};

/** Bright link between the dance floor (windows, north) and the garden stair (south). */
export const SMOKE_ROOM: Aabb = { minX: 35.15, maxX: 47.45, minZ: 48.38, maxZ: 53.22 };

/**
 * Second stair, same run as the phase A ramp (z 53.5 → 67.5) so the pitch matches.
 * x sits in the opened row-9 cell (col 6, x 36–42), clear of the darkroom's west edge
 * and of the phase A ramp at x 13.2–17.2. Lands in the ground panorama, short of the shutters.
 */
export const SMOKE_RAMP = { minX: 36.9, maxX: 40.7, topZ: 53.5, botZ: 67.5 };

/** Side gutters of that opened cell, so a ground body cannot wedge against the maze wall. */
export const SMOKE_WINGS: Aabb[] = [
  { minX: 36.0, maxX: 36.72, minZ: 54.1, maxZ: 60.0 },
  { minX: 40.88, maxX: 42.0, minZ: 54.1, maxZ: 60.0 },
];

/** White-couch lounge. Memory 6 stays at (51.5, 51.2). The diva at (52, 50.5) stays too. */
export const LOUNGE: Aabb = { minX: 47.55, maxX: 54.55, minZ: 48.38, maxZ: 53.28 };

export const LOUNGE_COUCHES: { x: number; z: number; sx: number; sz: number }[] = [
  { x: 49.15, z: 51.55, sx: 1.7, sz: 0.62 },
  { x: 53.85, z: 51.55, sx: 1.7, sz: 0.62 },
];

/** Low treads along the south windows. North edge stays clear of the phone at z = 51.2. */
export const LOUNGE_STEPS: Aabb = { minX: 48.35, maxX: 54.25, minZ: 52.38, maxZ: 53.18 };

/** Two alcoves off the gallery, open on the north edge. Deep enough to stand behind the jamb. */
export const ALCOVES: Aabb[] = [
  { minX: 54.85, maxX: 56.9, minZ: 50.32, maxZ: 53.22 },
  { minX: 57.15, maxX: 59.2, minZ: 50.32, maxZ: 53.22 },
];

const PIER = 0.14;
const DOOR = 1.28;

/** Solid alcove shells. The north gap is the doorway, so it is not in this list. */
export function alcoveSightWalls(): Aabb[] {
  const walls: Aabb[] = [];
  for (const a of ALCOVES) {
    const cx = (a.minX + a.maxX) / 2;
    walls.push(
      { minX: a.minX, maxX: a.maxX, minZ: a.maxZ - PIER, maxZ: a.maxZ },
      { minX: a.minX, maxX: a.minX + PIER, minZ: a.minZ, maxZ: a.maxZ },
      { minX: a.maxX - PIER, maxX: a.maxX, minZ: a.minZ, maxZ: a.maxZ },
      { minX: a.minX, maxX: cx - DOOR / 2, minZ: a.minZ, maxZ: a.minZ + PIER },
      { minX: cx + DOOR / 2, maxX: a.maxX, minZ: a.minZ, maxZ: a.minZ + PIER },
    );
  }
  return walls;
}
