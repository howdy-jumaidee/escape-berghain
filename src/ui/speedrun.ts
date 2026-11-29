// Speedrun timer (#246, UI half): starts on intro:land, stops on ending:show, hidden during play.
// Every end card shows the run time (mm:ss.cc) and the best time from localStorage, plus a
// new-best line when beaten. Also the title screen "Daily run" button (?seed=daily, the seed
// itself is Neon's half in src/world). Text keys: story:speedrun.*.
import { bus, state } from '../contracts';
import { t } from './text';

const BEST_KEY = 'eb_best_ms';

function readBest(): number | null {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function writeBest(ms: number): void {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.round(ms)));
  } catch {
    /* private mode: best just isn't stored */
  }
}

/** mm:ss.cc */
export function formatMs(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cc = Math.floor((total % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cc).padStart(2, '0')}`;
}

export function startSpeedrun(root: HTMLElement): void {
  let startAt = 0;
  let done = false;

  bus.on('intro:land', () => {
    if (state.ending) return;
    startAt = performance.now();
    done = false;
  });

  bus.on('ending:show', () => {
    if (!startAt || done) return;
    done = true;
    const ms = performance.now() - startAt;
    const best = readBest();
    const newBest = best === null || ms < best;
    if (newBest) writeBest(ms);
    // showEnd rebuilds the card on the same event; append after it.
    window.setTimeout(() => {
      const end = root.querySelector('.eb-end.on');
      if (!end) return;
      const box = end.firstElementChild;
      if (!box || box.querySelector('.eb-speedrun')) return;
      const div = document.createElement('div');
      div.className = 'eb-speedrun';
      const lines = [`${t('story:speedrun.time')} ${formatMs(ms)}`];
      lines.push(`${t('story:speedrun.best')} ${formatMs(newBest ? ms : best ?? ms)}`);
      if (newBest) lines.push(t('story:speedrun.new_best'));
      div.textContent = lines.join(' · ');
      const credits = box.querySelector('.eb-credits');
      if (credits) box.insertBefore(div, credits);
      else box.appendChild(div);
    }, 0);
  });
}

/** Title screen "Daily run" button: reloads with ?seed=daily so the world's daily seed applies. */
export function addDailyButton(actions: HTMLElement): void {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'eb-toggle eb-daily';
  btn.textContent = t('story:speedrun.daily');
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const url = new URL(location.href);
    url.search = '?seed=daily';
    location.href = url.toString();
  });
  actions.appendChild(btn);
}
