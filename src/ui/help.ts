// The glass help box: a small frosted-glass panel, top left. Teaches the basics right after
// the intro lands, then keeps one next-memory hint and the memory checklist in view, quietly.
// All player-facing words come from content/story.json under `help`.
import { bus, state, MEMORIES, MEMORY_ORDER, type FragmentId } from '../contracts';
import { t, list, lookup } from './text';

const TIP_MS = 6000;
const FLASH_MS = 4000;
const PULSE_MS = 3000;
const REMIND_AFTER_MS = 90000;
const STORE_KEY = 'eb-help-open';

// Fragment Mono includes both (U+2713 CHECK MARK, U+25CB WHITE CIRCLE), so the list can use them directly.
const MARK_FOUND = '\u2713';
const MARK_OPEN = '\u25CB';

/** The open/closed choice lives in localStorage. Private mode can throw, so wrap it. */
function readStoredOpen(): boolean {
  try {
    return window.localStorage.getItem(STORE_KEY) !== '0';
  } catch {
    return true;
  }
}

function storeOpen(open: boolean): void {
  try {
    window.localStorage.setItem(STORE_KEY, open ? '1' : '0');
  } catch {
    /* storage unavailable: the box just stays open for this session */
  }
}

export function startHelp(root: HTMLElement): void {
  const wrap = el('div', 'eb-help off', root);
  const panel = el('div', 'eb-help-panel', wrap);
  const head = el('div', 'eb-help-head', panel);
  const label = el('div', 'eb-help-label', head);
  const count = el('div', 'eb-help-count', head);
  const hideBtn = document.createElement('button');
  hideBtn.type = 'button';
  hideBtn.className = 'eb-help-hide';
  hideBtn.textContent = t('story:help.hide');
  head.appendChild(hideBtn);
  const tip = el('p', 'eb-help-tip', panel);
  const kicker = el('div', 'eb-help-kicker', panel);
  kicker.textContent = t('story:help.find_next');
  const mission = el('p', 'eb-help-mission', panel);
  const listEl = el('div', 'eb-help-list', panel);
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.className = 'eb-help-tab';
  const isTouch =
    /iPhone|iPod|Android.*Mobile|Windows Phone|webOS|BlackBerry|Opera Mini|IEMobile/i.test(navigator.userAgent) ||
    window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  tab.textContent = t(isTouch ? 'story:help.tab_touch' : 'story:help.tab');
  wrap.appendChild(tab);

  // #313: touch devices get touch-worded tips.
  const tips = list(isTouch ? 'story:help.tips_touch' : 'story:help.tips');
  // Daily run (?seed=daily, #308): vague hints that name no fixed spot.
  const daily = new URLSearchParams(location.search).get('seed') === 'daily';
  const hints = list(daily ? 'story:help.hints_daily' : 'story:help.hints');
  const foundTag = t('story:help.found');
  const recoveredWord = t('story:help.recovered');
  // #286: "Ask around" line for memories nobody has told you about yet. The copy lands with #288;
  // until then fall back to the mission line so a missing key never breaks the build.
  const helpNode = (lookup('story:help') ?? {}) as Record<string, unknown>;
  const askText = typeof helpNode.ask === 'string' && helpNode.ask ? helpNode.ask : t('story:help.mission');
  // Checklist rows follow the chain order (#286); names index help.memories by fragment id - 1.
  const memoryNames = list('story:help.memories');
  const rows = MEMORY_ORDER.map((id) => {
    const row = el('div', 'eb-help-item', listEl);
    const mark = el('span', 'tick', row);
    const nameEl = el('span', 'name', row);
    const name = memoryNames[id - 1] ?? '';
    nameEl.textContent = name;
    return { row, mark, nameEl, name, id };
  });
  // Quest progress (#244, #326): a small count line under the memories, only after the first progress.
  // Any quest with a `label` in content/story.json under quests.<id> gets the line (socks, glasses, ...).
  // The quest system reports progress on the bus (quest:progress, contracts #268).
  const socksLine = el('div', 'eb-help-socks', panel);
  socksLine.style.display = 'none';
  let lineQuest: string | null = null;
  const paintSocks = (id: string, n: number, of: number) => {
    const label = lookup(`story:quests.${id}.label`);
    if (typeof label !== 'string' || n <= 0) {
      if (lineQuest === id) socksLine.style.display = 'none';
      return;
    }
    lineQuest = id;
    socksLine.style.display = '';
    socksLine.textContent = `${label} ${n}/${of}`;
  };
  bus.on('quest:progress', ({ id, n, of }) => paintSocks(id, n, of));
  bus.on('quest:done', ({ id }) => {
    if (lineQuest === id) {
      socksLine.style.display = 'none';
      lineQuest = null;
    }
  });
  const total = MEMORIES;

  let open = readStoredOpen();
  let tipsActive = false;
  let ended = false;
  let tipTimer = 0;
  let flashTimer = 0;
  let pulseTimer = 0;
  let lastFoundAt = 0;

  const allFound = () => state.finale || (total > 0 && state.fragments.length >= total);

  /** Header count, one line for the first memory still missing, and a mark on every row.
   * #286: the hint for the next memory shows only once it is revealed (state.reveals); until
   * someone tells you, the line says to ask around. */
  const paint = () => {
    const found = new Set(state.fragments);
    let nextId: FragmentId | null = null;
    for (const r of rows) {
      const isFound = found.has(r.id);
      r.row.classList.toggle('done', isFound);
      r.mark.textContent = isFound ? MARK_FOUND : MARK_OPEN;
      r.nameEl.textContent = isFound ? `${r.name} ${foundTag}` : r.name;
      if (!isFound && nextId === null) nextId = r.id;
    }
    count.textContent = `${Math.min(state.fragments.length, total)} / ${total} ${recoveredWord}`;
    if (nextId === null || allFound()) {
      mission.textContent = t('story:help.mission_done');
    } else {
      const hint = hints[nextId - 1];
      mission.textContent = state.reveals[nextId] ? (hint || askText) : askText;
    }
  };

  const setOpen = (v: boolean) => {
    open = v;
    wrap.classList.toggle('closed', !v);
    storeOpen(v);
  };
  setOpen(open);
  paint();

  /** Tips done: switch the box to the standing mission view. On touch, collapse to the tab (#313). */
  const toMission = () => {
    tipsActive = false;
    window.clearTimeout(tipTimer);
    wrap.classList.remove('tips');
    label.textContent = t('story:help.label_mission');
    paint();
    wrap.classList.remove('live');
    if (isTouch) setOpen(false);
  };

  bus.on('intro:land', () => {
    if (ended) return;
    wrap.classList.remove('off');
    // Continue restores state.reveals before landing: repaint so "Find next" is right from frame one.
    paint();
    lastFoundAt = performance.now();
    label.textContent = t('story:help.label');
    wrap.classList.add('tips', 'live');
    tipsActive = true;
    const showTip = (i: number): void => {
      if (ended) return;
      if (i >= tips.length) {
        toMission();
        return;
      }
      tip.textContent = tips[i];
      tipTimer = window.setTimeout(() => showTip(i + 1), TIP_MS);
    };
    showTip(0);
  });

  bus.on('fragment:found', () => {
    lastFoundAt = performance.now();
    paint();
    wrap.classList.add('live');
    window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => {
      if (!tipsActive) wrap.classList.remove('live');
    }, FLASH_MS);
  });

  // A reveal (#286) changes the "Find next" line: hint once revealed, "ask around" until then.
  bus.on('map:revealed', () => {
    if (!ended) paint();
  });

  bus.on('game:finale', () => paint());

  bus.on('ending:show', () => {
    ended = true;
    wrap.classList.add('off');
    window.clearTimeout(tipTimer);
    window.clearTimeout(flashTimer);
    window.clearTimeout(pulseTimer);
  });

  // Reminder: nothing found for a while. Pulse the box so the one FIND NEXT line gets another look.
  window.setInterval(() => {
    if (ended || !open || tipsActive || state.ending || root.classList.contains('talking')) return;
    if (performance.now() - lastFoundAt < REMIND_AFTER_MS) return;
    if (allFound()) return;
    lastFoundAt = performance.now();
    wrap.classList.add('live');
    window.clearTimeout(pulseTimer);
    pulseTimer = window.setTimeout(() => wrap.classList.remove('live'), PULSE_MS);
  }, 1000);

  // H toggles the box at any time; the Hide button and collapsed tab toggle it with a click or tap.
  hideBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(false);
  });
  tab.addEventListener('click', () => setOpen(true));
  addEventListener('keydown', (e) => {
    if (e.repeat || e.code !== 'KeyH') return;
    setOpen(!open);
  });
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
}
