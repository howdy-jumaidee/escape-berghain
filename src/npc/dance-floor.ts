// Which grid cells are the turbine hall at y = 9. The rect lives on level1.json as `danceFloor`
// so world and npc can agree without a new ZoneId (Opus owns contracts.ts).
import { FLOOR_HEIGHT } from '../contracts';
import { level } from '../data';

type Corner = [number, number];

function rect(): { c0: number; r0: number; c1: number; r1: number } | null {
  const d = (level as { danceFloor?: [Corner, Corner] }).danceFloor;
  if (!d) return null;
  return { c0: d[0][0], r0: d[0][1], c1: d[1][0], r1: d[1][1] };
}

/** Inclusive cell rect. Cols and rows match levels/level1.json. */
export function cellOnDanceFloor(col: number, row: number): boolean {
  const r = rect();
  return !!r && col >= r.c0 && col <= r.c1 && row >= r.r0 && row <= r.r1;
}

/** 0 on the ground, FLOOR_HEIGHT on the turbine hall. */
export function danceFloorY(col: number, row: number): number {
  return cellOnDanceFloor(col, row) ? FLOOR_HEIGHT : 0;
}
