// Daily seed helper for speedrun mode (issue #246, Neon's src/world/ half).
// Deterministic UTC-date hash so every player running ?seed=daily on the same day gets identical pickup spots.

export const FRAGMENT_1_CANDIDATES: readonly [number, number][] = [
  [2, 1], // default: under left speaker by DJ booth
  [8, 1], // right speaker side by DJ booth
  [5, 3], // centre main hall dance floor
];

export const FRAGMENT_3_CANDIDATES: readonly [number, number][] = [
  [14, 3], // default: pillar by the bar
  [13, 2], // bar/cloakroom open floor
  [13, 4], // bar-to-stairs passage
];

export function isDailySeed(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('seed') === 'daily';
  } catch {
    return false;
  }
}

/** Deterministic FNV-1a 32-bit hash of the UTC YYYY-MM-DD date string. */
export function dailyHash(date = new Date()): number {
  const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function dailyPick<T>(candidates: readonly T[], salt: number, date = new Date()): T {
  const mixed = (dailyHash(date) ^ Math.imul(salt + 1, 2654435761)) >>> 0;
  return candidates[mixed % candidates.length];
}
