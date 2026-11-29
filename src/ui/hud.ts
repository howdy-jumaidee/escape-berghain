// HUD: the horse-head life bar and the trippy bar (#230). Lives in the top-right button row,
// just left of N and M, in the same frosted glass. Hidden with .eb-map on title, intro and end cards.
// All words come from content/story.json under story:hud.*.
import { bus, state, HEADS, TRIP_MAX } from '../contracts';
import { t } from './text';

/** One horse-head silhouette, inline SVG. Placeholder art: filled when the head is left, hollow when lost. */
export function headIcon(cls: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M5 21 L5 13 L7 8 L8 3.5 L10.5 6.5 L14 6.5 L19 8.5 L21 11.5 L16.5 11.5 L14.5 13.5 L13.5 21 Z');
  svg.appendChild(path);
  return svg;
}

const TRIP_WARN_AT = 85;

export function startHud(root: HTMLElement): void {
  // The map system owns the top-right row (.eb-map-btns with N and M). Prepend into that row so the
  // HUD shares its glass, height and visibility (the whole .eb-map hides on title/intro/end cards).
  const row = root.querySelector('.eb-map-btns');
  const wrap = document.createElement('div');
  wrap.className = 'eb-hud';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', t('story:hud.heads'));

  const headsBox = document.createElement('div');
  headsBox.className = 'eb-hud-heads';
  headsBox.setAttribute('aria-label', t('story:hud.heads'));
  const icons: SVGSVGElement[] = [];
  for (let i = 0; i < HEADS; i++) {
    const ic = headIcon('eb-head on');
    headsBox.appendChild(ic);
    icons.push(ic);
  }

  const tripBox = document.createElement('div');
  tripBox.className = 'eb-hud-trip';
  tripBox.setAttribute('aria-label', t('story:hud.trip'));
  const fill = document.createElement('div');
  fill.className = 'eb-hud-trip-fill';
  tripBox.appendChild(fill);

  wrap.append(headsBox, tripBox);
  if (row) row.prepend(wrap);
  else root.appendChild(wrap);

  const paintHeads = (heads: number, changedIndex: number, delta: number) => {
    icons.forEach((ic, i) => {
      ic.classList.toggle('on', i < heads);
      ic.classList.remove('shake', 'pop');
      if (i === changedIndex) {
        // Force a reflow so the animation restarts on repeat catches.
        void ic.getBoundingClientRect();
        ic.classList.add(delta < 0 ? 'shake' : 'pop');
      }
    });
  };
  paintHeads(state.heads, -1, 0);

  bus.on('heads:changed', ({ heads, delta }) => {
    paintHeads(Math.max(0, Math.min(HEADS, heads)), Math.min(Math.max(0, heads), HEADS - 1), delta);
  });

  // Trippy bar: fill follows the trip. A drop (Mate) flashes cool, a jump (hoof bag) flashes hot.
  let prevTrip = state.trip;
  let warnArmed = state.trip < TRIP_WARN_AT;
  const paintTrip = (trip: number) => {
    const frac = Math.max(0, Math.min(1, trip / TRIP_MAX));
    fill.style.width = `${(frac * 100).toFixed(1)}%`;
    wrap.classList.toggle('high', trip >= TRIP_WARN_AT);
  };
  paintTrip(state.trip);

  bus.on('trip:changed', ({ trip }) => {
    const d = trip - prevTrip;
    prevTrip = trip;
    fill.classList.remove('cool', 'hot');
    if (d <= -3) {
      void fill.getBoundingClientRect();
      fill.classList.add('cool');
    } else if (d >= 3) {
      void fill.getBoundingClientRect();
      fill.classList.add('hot');
    }
    if (trip < TRIP_WARN_AT) warnArmed = true;
    if (trip >= TRIP_WARN_AT && warnArmed && !state.ending) {
      warnArmed = false;
      bus.emit('ui:say', { key: 'story:hud.trip_warn', seconds: 4 });
    }
    paintTrip(trip);
  });
}
