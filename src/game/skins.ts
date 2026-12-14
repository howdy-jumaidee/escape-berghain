// Unlockable horse skins (issue #220): persisted in localStorage under eb_skins_v1,
// separate from eb_save_v1 so unlocks survive Retry and clearSave().
// Systems never import each other, so src/ui and src/player read/write the same key defensively.
import { bus } from '../contracts';

export const SKINS_KEY = 'eb_skins_v1';

export type SkinId = 'classic' | 'unicorn' | 'donkey' | 'dj' | 'chrome';

export interface SkinsData {
  v: 1;
  unlocked: SkinId[];
  selected: SkinId;
}

const VALID_SKINS: readonly SkinId[] = ['classic', 'unicorn', 'donkey', 'dj', 'chrome'];

function isSkinId(x: unknown): x is SkinId {
  return typeof x === 'string' && (VALID_SKINS as readonly string[]).includes(x);
}

function defaultSkins(): SkinsData {
  return { v: 1, unlocked: ['classic'], selected: 'classic' };
}

function parseSkins(raw: string | null): SkinsData {
  if (!raw) return defaultSkins();
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return defaultSkins();
    const s = v as Record<string, unknown>;
    if (s.v !== 1) return defaultSkins();
    const list = Array.isArray(s.unlocked) ? s.unlocked.filter(isSkinId) : [];
    const unlocked: SkinId[] = ['classic', ...list.filter((id) => id !== 'classic')];
    const unique = [...new Set(unlocked)];
    const selected = isSkinId(s.selected) && unique.includes(s.selected) ? s.selected : 'classic';
    return { v: 1, unlocked: unique, selected };
  } catch {
    return defaultSkins();
  }
}

export function readSkins(): SkinsData {
  try {
    return parseSkins(window.localStorage.getItem(SKINS_KEY));
  } catch {
    return defaultSkins();
  }
}

function writeSkins(data: SkinsData): void {
  try {
    window.localStorage.setItem(SKINS_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: unlock just isn't persisted */
  }
}

/** Unlock a skin if not already unlocked, persist it, and announce it via ui:say. */
function unlockSkin(id: Exclude<SkinId, 'classic'>): void {
  const data = readSkins();
  if (data.unlocked.includes(id)) return;
  data.unlocked.push(id);
  writeSkins(data);
  bus.emit('ui:say', { key: `story:skins.unlocked.${id}` });
}

export function startSkins(): void {
  let unicornNear = false;

  bus.on('unicorn:near', ({ near }) => {
    unicornNear = near;
  });

  bus.on('player:grab', () => {
    if (unicornNear) unlockSkin('unicorn');
  });

  bus.on('heads:claim', ({ by }) => {
    if (by === 'unicorn') unlockSkin('unicorn');
  });

  bus.on('ending:show', ({ ending }) => {
    unlockSkin('donkey');
    if (ending === 'secret_dj' || ending === 'guest_list') unlockSkin('dj');
    if (ending === 'full_memory') unlockSkin('chrome');
  });
}
