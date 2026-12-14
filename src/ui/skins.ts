// Title-screen skin selector (issue #220). Systems never import each other, so src/ui
// reads and writes `eb_skins_v1` directly with defensive parsing.
import { t } from './text';

export const SKINS_KEY = 'eb_skins_v1';
export type SkinId = 'classic' | 'unicorn' | 'donkey' | 'dj' | 'chrome';

const ALL_SKINS: readonly SkinId[] = ['classic', 'unicorn', 'donkey', 'dj', 'chrome'];

interface SkinsData {
  v: 1;
  unlocked: SkinId[];
  selected: SkinId;
}

function isSkinId(x: unknown): x is SkinId {
  return typeof x === 'string' && (ALL_SKINS as readonly string[]).includes(x);
}

function defaultSkins(): SkinsData {
  return { v: 1, unlocked: ['classic'], selected: 'classic' };
}

function readTitleSkins(): SkinsData {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SKINS_KEY);
  } catch {
    return defaultSkins();
  }
  if (!raw) return defaultSkins();
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return defaultSkins();
    const s = v as Record<string, unknown>;
    if (s.v !== 1) return defaultSkins();
    const list = Array.isArray(s.unlocked) ? s.unlocked.filter(isSkinId) : [];
    const unlocked: SkinId[] = [...new Set<SkinId>(['classic', ...list.filter((id) => id !== 'classic')])];
    const selected = isSkinId(s.selected) && unlocked.includes(s.selected) ? s.selected : 'classic';
    return { v: 1, unlocked, selected };
  } catch {
    return defaultSkins();
  }
}

function writeTitleSkins(data: SkinsData): void {
  try {
    window.localStorage.setItem(SKINS_KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable: selection just isn't persisted */
  }
}

/** Mounts a minimal, Fragment Mono look selector onto the title screen. */
export function mountSkinPicker(parent: HTMLElement): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'eb-skins';

  const label = document.createElement('span');
  label.className = 'eb-skins-label';
  label.textContent = t('story:skins.label');
  wrap.appendChild(label);

  const row = document.createElement('div');
  row.className = 'eb-skins-row';
  wrap.appendChild(row);

  const hint = document.createElement('div');
  hint.className = 'eb-skins-hint';
  wrap.appendChild(hint);

  let state = readTitleSkins();
  const buttons = new Map<SkinId, HTMLButtonElement>();

  const setHint = (id: SkinId | null) => {
    if (!id) {
      hint.textContent = '';
      return;
    }
    const unlocked = state.unlocked.includes(id);
    if (unlocked) {
      hint.textContent = id === 'classic' ? '' : t(`story:skins.hints.${id}`);
    } else {
      hint.textContent = `${t('story:skins.locked')}: ${t(`story:skins.hints.${id}`)}`;
    }
  };

  const paint = () => {
    for (const id of ALL_SKINS) {
      const btn = buttons.get(id);
      if (!btn) continue;
      const unlocked = state.unlocked.includes(id);
      const active = state.selected === id;
      btn.classList.toggle('active', active);
      btn.classList.toggle('locked', !unlocked);
      btn.setAttribute('aria-pressed', String(active));
      btn.setAttribute('aria-disabled', String(!unlocked));
    }
  };

  for (const id of ALL_SKINS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'eb-skin';
    btn.dataset.skin = id;
    btn.textContent = t(`story:skins.names.${id}`);
    btn.title = t(`story:skins.hints.${id}`);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      state = readTitleSkins();
      if (!state.unlocked.includes(id)) {
        setHint(id);
        return;
      }
      state.selected = id;
      writeTitleSkins(state);
      paint();
      setHint(id);
    });
    btn.addEventListener('mouseenter', () => setHint(id));
    btn.addEventListener('focus', () => setHint(id));
    btn.addEventListener('mouseleave', () => setHint(null));

    buttons.set(id, btn);
    row.appendChild(btn);
  }

  paint();
  parent.appendChild(wrap);
  return wrap;
}
