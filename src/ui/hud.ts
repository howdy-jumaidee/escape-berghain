// HUD widget, issue #230: a compact frosted-glass panel in the top-right button row, directly
// left of the N (mute) and M (map) buttons. Life bar of HEADS horse head silhouettes plus a thin
// trippy bar filled to state.trip / TRIP_MAX. It lives inside .eb-map-btns, so the existing
// .eb-map.off / .eb-ui.talking rules already hide it on the title, the intro, face-to-face
// talks and the end cards. All words come from content/story.json under story:hud.*.
import { bus, state, HEADS, TRIP_MAX } from '../contracts';
import { t } from './text';

/** Trip level where the trippy bar starts pulsing and warns once per climb. */
const WARN_ABOVE = 85;
/** Below this the warning can fire again on the next climb. */
const WARN_RESET = 75;

/** Simple horse head silhouette (knight-like profile facing left), 24x24 viewBox. */
const HEAD_PATH =
  'M17.5 21 L17.5 17.3 C17.5 12.6 15.9 9.7 13.8 7.9 L14.8 3.4 L12.9 5.9 L11.9 3.1 L10.6 6.6 ' +
  'C7.4 7.6 5 10.4 5 13.6 C5 15.2 5.7 16.5 6.8 17.4 L5.4 19.6 C5 20.5 5.8 21.3 6.8 21.3 ' +
  'L8.2 21.3 C8.5 20.4 9.2 19.9 10.1 19.9 L10.1 21 Z';

function headSvg(alive: boolean): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.classList.add('eb-head');
  svg.classList.toggle('lost', !alive);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', HEAD_PATH);
  svg.appendChild(path);
  return svg;
}

/** A row of HEADS head icons, the first `heads` filled, the rest hollow. Used on the van card. */
export function headRow(heads: number): HTMLElement {
  const row = document.createElement('div');
  row.className = 'eb-head-row';
  for (let i = 0; i < HEADS; i++) row.appendChild(headSvg(i < heads));
  return row;
}

/**
 * The HUD widget. Returns the element; map.ts puts it first in the .eb-map-btns row so it sits
 * directly left of the N and M buttons, same height and glass.
 */
export function startHud(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'eb-hud';

  const headsRow = document.createElement('div');
  headsRow.className = 'eb-hud-heads';
  headsRow.setAttribute('aria-label', t('story:hud.heads'));
  wrap.appendChild(headsRow);
  const headEls: SVGSVGElement[] = [];
  for (let i = 0; i < HEADS; i++) {
    const svg = headSvg(true);
    // The lost head shakes first, then goes hollow; a regained head pops back in.
    svg.addEventListener('animationend', (e) => {
      if (e.animationName === 'eb-head-shake') {
        svg.classList.remove('shake');
        svg.classList.add('lost');
      } else if (e.animationName === 'eb-head-pop') {
        svg.classList.remove('pop');
      }
    });
    headsRow.appendChild(svg);
    headEls.push(svg);
  }

  const tripTrack = document.createElement('div');
  tripTrack.className = 'eb-hud-trip';
  tripTrack.setAttribute('aria-label', t('story:hud.trip'));
  const fill = document.createElement('div');
  fill.className = 'eb-hud-trip-fill';
  tripTrack.appendChild(fill);
  wrap.appendChild(tripTrack);

  let warned = false;

  const paintTrip = (trip: number, flash?: 'cool' | 'hot'): void => {
    const f = Math.max(0, Math.min(1, trip / TRIP_MAX));
    fill.style.width = `${(f * 100).toFixed(1)}%`;
    // The gradient wobbles more and faster the higher the trip.
    wrap.style.setProperty('--eb-wob', f.toFixed(2));
    fill.style.setProperty('--eb-wdur', `${(1.6 - f * 1.15).toFixed(2)}s`);
    fill.style.setProperty('--eb-hdur', `${(7 - f * 5).toFixed(2)}s`);
    wrap.classList.toggle('high', trip >= WARN_ABOVE);
    if (flash) {
      tripTrack.classList.remove('cool', 'hot');
      void tripTrack.offsetWidth;
      tripTrack.classList.add(flash);
    }
    if (trip >= WARN_ABOVE && !warned && state.started && !state.ending) {
      warned = true;
      bus.emit('ui:say', { key: 'story:hud.trip_warn', seconds: 5 });
    } else if (trip < WARN_RESET) {
      warned = false;
    }
  };

  const paintHeads = (heads: number, delta: number): void => {
    headEls.forEach((svg, i) => {
      if (delta < 0 && i === heads) {
        // The lost head: shake while still filled, hollow on animationend.
        svg.classList.remove('lost', 'pop');
        svg.classList.add('shake');
        return;
      }
      if (delta > 0 && i === heads - 1) {
        svg.classList.remove('lost', 'shake');
        svg.classList.add('pop');
        return;
      }
      svg.classList.remove('shake', 'pop');
      svg.classList.toggle('lost', i >= heads);
    });
  };

  bus.on('heads:changed', ({ heads, delta }) => paintHeads(heads, delta));
  bus.on('trip:changed', ({ trip }) => paintTrip(trip));
  // Mate cools the bar down, a hoof bag kicks it up.
  bus.on('item:consumed', ({ item }) => {
    if (item === 'mate') paintTrip(state.trip, 'cool');
    else if (item === 'bag') paintTrip(state.trip, 'hot');
  });
  // A continued run restores trip without a trip:changed, so repaint when the intro lands.
  bus.on('intro:land', () => {
    paintTrip(state.trip);
    paintHeads(state.heads, 0);
  });

  paintTrip(state.trip);
  paintHeads(state.heads, 0);
  return wrap;
}
