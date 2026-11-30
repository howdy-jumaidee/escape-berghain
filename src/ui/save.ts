// Title-screen side of save & continue (issue #215). Systems never import each other, so src/ui
// cannot use src/game/save.ts: this reads and clears the same `eb_save_v1` localStorage key
// directly. Keep the shape and the validation in sync with src/game/save.ts. Every storage
// access is wrapped in try/catch and parsed JSON is validated defensively, so a corrupt or
// missing save simply means "no continue", never a crash.
import { MEMORIES, type FragmentId, type RevealLevel, type ZoneId } from '../contracts';

export const SAVE_KEY = 'eb_save_v1';

export interface TitleSave {
  fragments: FragmentId[];
  /** Map reveals (#286), restored into state on Continue. */
  reveals: Partial<Record<FragmentId, RevealLevel>>;
  zone: ZoneId;
  floor: number;
  trip: number;
  passOuts: number;
  checkpoint: ZoneId;
  finale: boolean;
}

const ZONES: readonly string[] = ['main_hall', 'bar_cloakroom', 'toilet_corridor', 'panorama_bar', 'back_exit', 'roof_terrace'];

function isZone(z: unknown): z is ZoneId {
  return typeof z === 'string' && ZONES.includes(z);
}

function isFragment(n: unknown): n is FragmentId {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MEMORIES;
}

/** Defensive parse of the reveals map (#286): only known ids with a valid level survive. */
function parseReveals(x: unknown): Partial<Record<FragmentId, RevealLevel>> {
  const out: Partial<Record<FragmentId, RevealLevel>> = {};
  if (!x || typeof x !== 'object') return out;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    const id = Number(k);
    if (isFragment(id) && (v === 'area' || v === 'exact')) out[id] = v;
  }
  return out;
}

const clampInt = (x: unknown, lo: number, hi: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : lo;

/** Defensive parse: anything unexpected reads as "no save", never as an exception. */
export function readTitleSave(): TitleSave | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const s = v as Record<string, unknown>;
    if (s.v !== 1) return null;
    const fragments = [...new Set(Array.isArray(s.fragments) ? s.fragments.filter(isFragment) : [])];
    const zone = isZone(s.zone) ? s.zone : 'main_hall';
    return {
      fragments,
      reveals: parseReveals(s.reveals),
      zone,
      floor: clampInt(s.floor, 0, 2),
      trip: clampInt(s.trip, 0, 100),
      passOuts: clampInt(s.passOuts, 0, 2),
      checkpoint: isZone(s.checkpoint) ? s.checkpoint : zone,
      finale: s.finale === true,
    };
  } catch {
    return null;
  }
}

/** A save worth continuing: at least one found memory, or zone/floor/pass-out progress. */
export function hasSaveProgress(s: TitleSave): boolean {
  return s.fragments.length > 0 || s.zone !== 'main_hall' || s.floor > 0 || s.passOuts > 0;
}

export function clearTitleSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}
