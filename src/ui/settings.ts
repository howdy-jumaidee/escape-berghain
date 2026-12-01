// Settings panel (issue #324): a small frosted-glass panel matching the help box.
// Esc on desktop (pauses the game while open), a "Settings" row in the touch ⋯ menu (#313).
// Persisted to localStorage, emitted on the bus as settings:changed on boot and on every change.
// All words come from content/story.json under `settings`.
import { bus, state, lock, unlock } from '../contracts';
import { t } from './text';
import { isTouchCapable } from './touch';

export type CaptionSize = 'small' | 'normal' | 'large';

export interface Settings {
  music: number;
  sfx: number;
  captions: CaptionSize;
  reduceFlash: boolean;
}

const KEY = 'eb-settings-v1';
const CAPTION_SCALE: Record<CaptionSize, number> = { small: 0.85, normal: 1, large: 1.25 };

// 100/100 is the untouched mix, so players who never open the panel hear exactly what they heard before.
export const DEFAULT_SETTINGS: Settings = { music: 100, sfx: 100, captions: 'normal', reduceFlash: false };

const clamp01 = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(100, Math.max(0, Math.round(x))) : 100);

/** Defensive read: anything unexpected falls back to the defaults, never throws. */
export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const v = JSON.parse(raw) as Record<string, unknown>;
    const captions: CaptionSize = v.captions === 'small' || v.captions === 'large' ? v.captions : 'normal';
    return {
      music: typeof v.music === 'number' ? clamp01(v.music) : DEFAULT_SETTINGS.music,
      sfx: typeof v.sfx === 'number' ? clamp01(v.sfx) : DEFAULT_SETTINGS.sfx,
      captions,
      reduceFlash: v.reduceFlash === true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(s: Settings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: settings just don't persist */
  }
}

let current: Settings = loadSettings();
let rootEl: HTMLElement | null = null;
let panel: HTMLElement | null = null;
let open = false;

/** CSS variable that scales captions and dialogue text, then tell the bus (audio applies volumes). */
function apply(s: Settings): void {
  current = s;
  document.documentElement.style.setProperty('--eb-caption-scale', String(CAPTION_SCALE[s.captions]));
  bus.emit('settings:changed', { music: s.music, sfx: s.sfx, captions: s.captions, reduceFlash: s.reduceFlash });
}

export function getSettings(): Settings {
  return { ...current };
}

function setOpen(v: boolean): void {
  if (!panel) return;
  open = v;
  panel.classList.toggle('on', v);
  // While the panel is open on desktop, the game pauses.
  if (v && state.started && !state.ending && !rootEl?.classList.contains('talking')) lock('settings');
  else unlock('settings');
}

export function isSettingsOpen(): boolean {
  return open;
}

/** Entry point for the touch ⋯ menu row (#313). */
export function toggleSettings(): void {
  setOpen(!open);
}

export function startSettings(root: HTMLElement): void {
  rootEl = root;
  // Apply stored settings and announce them once on boot (audio may attach later, so re-emit on game:start too).
  apply(current);
  bus.on('game:start', () => apply(current));

  panel = el('div', 'eb-settings', root);
  const card = el('div', 'eb-settings-panel', panel);
  const head = el('div', 'eb-settings-head', card);
  el('div', 'eb-settings-title', head).textContent = t('story:settings.title');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'eb-help-hide';
  closeBtn.textContent = t('story:settings.close');
  head.appendChild(closeBtn);

  const s = current;
  const row = (labelKey: string) => {
    const r = el('div', 'eb-settings-row', card);
    el('label', 'eb-settings-label', r).textContent = t(labelKey);
    return r;
  };

  // Music and Sounds sliders, 0..100.
  const mkSlider = (labelKey: string, get: () => number, set: (v: number) => void) => {
    const r = row(labelKey);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.value = String(get());
    input.className = 'eb-settings-slider';
    input.addEventListener('input', () => {
      set(Number(input.value));
      saveSettings(current);
      apply(current);
    });
    r.appendChild(input);
    return input;
  };
  mkSlider('story:settings.music', () => s.music, (v) => (s.music = v));
  mkSlider('story:settings.sounds', () => s.sfx, (v) => (s.sfx = v));

  // Captions: small / normal / large.
  const capRow = row('story:settings.captions');
  const capWrap = el('div', 'eb-settings-choices', capRow);
  const capBtns = (['small', 'normal', 'large'] as const).map((size) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'eb-settings-choice';
    b.textContent = t(`story:settings.captions_${size}`);
    b.classList.toggle('active', s.captions === size);
    b.addEventListener('click', () => {
      s.captions = size;
      capBtns.forEach((x) => x.classList.toggle('active', x === b));
      saveSettings(current);
      apply(current);
    });
    capWrap.appendChild(b);
    return b;
  });
  void capBtns;

  // Reduce flashing toggle (stored + emitted only; fx wiring is Neon's).
  const flashRow = row('story:settings.reduce_flash');
  const flashBtn = document.createElement('button');
  flashBtn.type = 'button';
  flashBtn.className = 'eb-settings-toggle';
  const paintFlash = () => {
    flashBtn.classList.toggle('active', s.reduceFlash);
    flashBtn.setAttribute('aria-pressed', String(s.reduceFlash));
    flashBtn.textContent = t(s.reduceFlash ? 'story:settings.on' : 'story:settings.off');
  };
  paintFlash();
  flashBtn.addEventListener('click', () => {
    s.reduceFlash = !s.reduceFlash;
    paintFlash();
    saveSettings(current);
    apply(current);
  });
  flashRow.appendChild(flashBtn);

  closeBtn.addEventListener('click', () => setOpen(false));
  // Click on the dim backdrop closes it.
  panel.addEventListener('pointerdown', (e) => {
    if (e.target === panel) setOpen(false);
  });
  // Esc toggles on desktop, but never before the game starts, while a conversation holds the
  // input, or while a dialogue/riddle/choice list is up (those all live in .eb-talk.on and use Esc too).
  addEventListener('keydown', (e) => {
    if (e.repeat || e.code !== 'Escape') return;
    if (isTouchCapable()) return;
    if (!state.started || state.ending) return;
    if (root.classList.contains('talking')) return;
    if (root.querySelector('.eb-talk.on')) return;
    setOpen(!open);
  });
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
}
