// Save & continue (issue #215): a lightweight autosave of the run in localStorage, key eb_save_v1.
// The title screen (src/ui) never imports src/game, so it reads and clears the same key directly
// through src/ui/save.ts. The two parsers stay compatible: fields the title doesn't know (heads,
// #229) are ignored by its defensive parse and restored game-side at game:start, so saves written
// before and after heads existed both load.
// Every storage access is wrapped in try/catch (private mode can throw) and parsed JSON is
// validated defensively, so corrupt data never throws.
import { bus, state, HEADS, MEMORIES, type FragmentId, type RevealLevel, type ZoneId } from '../contracts';

export const SAVE_KEY = 'eb_save_v1';

export interface SaveData {
  v: 1;
  fragments: FragmentId[];
  /** Map reveals (#286): which memories someone has told you about, and how precisely. */
  reveals: Partial<Record<FragmentId, RevealLevel>>;
  zone: ZoneId;
  floor: number;
  trip: number;
  passOuts: number;
  /** Horse heads left (#229). Not in the title's save shape; the game restores it at game:start. */
  heads: number;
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

/** Heads read defensively: an integer in [0, HEADS], anything else (including a pre-heads save) is a full bar. */
function parseHeads(x: unknown): number {
  return typeof x === 'number' && Number.isInteger(x) ? Math.min(HEADS, Math.max(0, x)) : HEADS;
}

/** Defensive parse: anything unexpected reads as "no save", never as an exception. */
function parseSave(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const s = v as Record<string, unknown>;
    if (s.v !== 1) return null;
    const fragments = [...new Set(Array.isArray(s.fragments) ? s.fragments.filter(isFragment) : [])];
    const zone = isZone(s.zone) ? s.zone : 'main_hall';
    return {
      v: 1,
      fragments,
      reveals: parseReveals(s.reveals),
      zone,
      floor: clampInt(s.floor, 0, 2),
      trip: clampInt(s.trip, 0, 100),
      passOuts: clampInt(s.passOuts, 0, 2),
      heads: parseHeads(s.heads),
      checkpoint: isZone(s.checkpoint) ? s.checkpoint : zone,
      finale: s.finale === true,
    };
  } catch {
    return null;
  }
}

export function readSave(): SaveData | null {
  try {
    return parseSave(window.localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

function snapshot(): SaveData {
  return {
    v: 1,
    fragments: [...state.fragments],
    reveals: { ...state.reveals },
    zone: state.zone,
    floor: state.floor,
    trip: Math.round(state.trip),
    passOuts: state.passOuts,
    heads: state.heads,
    checkpoint: state.checkpoint,
    finale: state.finale,
  };
}

/** Real run progress: a memory found, or movement beyond the start (zone, floor, a pass-out). */
function hasProgress(s: { fragments: readonly unknown[]; zone: string; floor: number; passOuts: number }): boolean {
  return s.fragments.length > 0 || s.zone !== 'main_hall' || s.floor !== 0 || s.passOuts > 0;
}

/** Autosave, but only once a run has started and actually got somewhere. */
function autosave(): void {
  if (!state.started || state.ending || !hasProgress(state)) return;
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot()));
  } catch {
    /* storage full or blocked: the run just isn't persisted */
  }
}

export function startSave(): void {
  // Progress events. checkpoint:set fires right after fragment:found with the new checkpoint,
  // so saving on both keeps the stored checkpoint current. zone:entered is the zone-change event.
  bus.on('fragment:found', autosave);
  bus.on('checkpoint:set', autosave);
  bus.on('zone:entered', autosave);
  bus.on('player:respawn', autosave);
  bus.on('player:floor', autosave);
  // The life bar is run progress too: a van ride or a claimed head persists right away.
  bus.on('heads:changed', autosave);
  // A map reveal (#286) is progress worth keeping across a Continue.
  bus.on('map:revealed', autosave);
  // An ending ends the run: nothing left to continue.
  bus.on('ending:show', clearSave);
  bus.on('game:start', () => {
    // A fresh run (Play, ?skip) leaves state pristine, so any stored save is stale: drop it.
    // A continue has the title apply the parsed save to state first, so the progress is already
    // there and the stored copy is refreshed from it.
    const save = readSave();
    if (save && hasProgress(save) && hasProgress(state)) {
      // Continue: the title's save shape predates heads, so the game restores the life bar
      // from the same stored copy here. Reveals (#286) are applied the same way.
      state.heads = save.heads;
      state.reveals = { ...save.reveals };
      autosave();
    } else {
      // New run or retry: back to a full bar, and any stored save is stale.
      state.heads = HEADS;
      clearSave();
    }
  });
}
