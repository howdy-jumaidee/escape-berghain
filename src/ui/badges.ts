// End card badges (#328): small achievements for the run, shown under the speedrun timer.
// Run stats are collected from bus events; earned badges are appended to a lifetime list in
// localStorage (try/catch) and tagged "new" the first time they are earned.
// Text keys: story:badges.* (name per badge id, plus `new`).
import { bus, state, MEMORIES } from '../contracts';
import { t } from './text';

type BadgeId = 'all_seven' | 'ghost' | 'stomper' | 'sober' | 'quest_horse' | 'daily';
const MAX_SHOWN = 3;
const STOMP_GOAL = 10;
const QUEST_GOAL = 3;
const KEY = 'eb-badges-v1';

function readLifetime(): BadgeId[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is BadgeId => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeLifetime(ids: BadgeId[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* private mode: badges just don't persist */
  }
}

function isDailyRun(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('seed') === 'daily';
  } catch {
    return false;
  }
}

export function startBadges(root: HTMLElement): void {
  let caught = false;
  let tripMax = false;
  let stomps = 0;
  let quests = 0;

  bus.on('game:start', () => {
    caught = false;
    tripMax = false;
    stomps = 0;
    quests = 0;
  });
  bus.on('player:caught', () => {
    caught = true;
  });
  bus.on('trip:max', () => {
    tripMax = true;
  });
  bus.on('player:stomp', () => {
    stomps++;
  });
  bus.on('quest:done', () => {
    quests++;
  });

  bus.on('ending:show', () => {
    const earned: BadgeId[] = [];
    if (state.fragments.length >= MEMORIES) earned.push('all_seven');
    if (!caught) earned.push('ghost');
    if (stomps >= STOMP_GOAL) earned.push('stomper');
    if (!tripMax) earned.push('sober');
    if (quests >= QUEST_GOAL) earned.push('quest_horse');
    if (isDailyRun()) earned.push('daily');
    if (earned.length === 0) return;

    const before = readLifetime();
    const fresh = new Set(earned.filter((id) => !before.includes(id)));
    writeLifetime([...before, ...earned.filter((id) => !before.includes(id))]);

    // showEnd rebuilds the card on the same event, and startSpeedrun appends after it: run last.
    window.setTimeout(() => {
      const end = root.querySelector('.eb-end.on');
      if (!end || end.querySelector('.eb-badges')) return;
      const box = end.firstElementChild;
      if (!box) return;
      const wrap = document.createElement('div');
      wrap.className = 'eb-badges';
      for (const id of earned.slice(0, MAX_SHOWN)) {
        const b = document.createElement('span');
        b.className = 'eb-badge';
        b.textContent = t(`story:badges.${id}`);
        if (fresh.has(id)) {
          const n = document.createElement('i');
          n.className = 'eb-badge-new';
          n.textContent = t('story:badges.new');
          b.appendChild(n);
        }
        wrap.appendChild(b);
      }
      const timer = box.querySelector('.eb-speedrun');
      if (timer) timer.after(wrap);
      else box.appendChild(wrap);
    }, 20);
  });
}
