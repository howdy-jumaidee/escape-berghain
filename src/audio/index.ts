// Audio manager: owns the beat clock, the music and the sound effects. Issue #19.
// Starts on game:start (browsers only allow sound after a click). M mutes.
import { bus, state, TRIP_MAX, BEAT_SECONDS, type ZoneId } from '../contracts';
import { debug } from '../data';
import { Techno, type Mix } from './techno';
import { Cues } from './cues';

/** How the music sounds from each zone. Issue #70: hall loud and physical, toilets muffled with tile echo,
 * Panorama warm, back exit quiet and dry. `verb` is the reverb send: tiled corridor rings, the back exit is dry.
 * `groove` is the beat pattern: four on the floor in the hall, half-time at the bar, a broken beat in the
 * toilets, a warm shaker upstairs in Panorama, sparse at the back exit. */
const ZONE_MIX: Record<ZoneId, Mix> = {
  main_hall: { cutoff: 18000, volume: 1, warm: 0, verb: 0.45, groove: 'four' },
  bar_cloakroom: { cutoff: 2000, volume: 0.75, warm: 0, verb: 0.3, groove: 'half' },
  toilet_corridor: { cutoff: 420, volume: 0.7, warm: 0, verb: 0.8, groove: 'broken' },
  // #301: house music upstairs in Panorama (smoking area included, same zone).
  panorama_bar: { cutoff: 12000, volume: 0.9, warm: 1, verb: 0.45, groove: 'warm' },
  back_exit: { cutoff: 600, volume: 0.45, warm: 0, verb: 0.06, groove: 'sparse' },
  // Roof terrace (#237): the club is a muffled thump through the floor, open air, almost no echo.
  roof_terrace: { cutoff: 320, volume: 0.5, warm: 1, verb: 0.04, groove: 'sparse' },
};

/** #301: the Garderobe hall (main_hall on floor 0) is a muffled-bass pocket behind the wall;
 * the same 2D zone upstairs is the Berghain dance floor and gets the full mix via ZONE_MIX. */
const GARDEROBE_MIX: Mix = { cutoff: 750, volume: 0.8, warm: 0, verb: 0.5, groove: 'half' };
/** Floor-0 architectural sub-zone mixes matching map.ts boundaries. */
const POOL_MIX: Mix = { cutoff: 1550, volume: 0.78, warm: 0, verb: 0.88, groove: 'half' };
const BATH_MIX: Mix = { cutoff: 680, volume: 0.72, warm: 0, verb: 0.92, groove: 'broken' };
const GARTEN_MIX: Mix = { cutoff: 3200, volume: 0.76, warm: 1, verb: 0.24, groove: 'warm' };

const MUFFLED: Mix = { cutoff: 220, volume: 0.9, warm: 0 };

/** Inside the K-hole (#231): the tunnel. Hard lowpass on the music, heavy echo, broken beat, until khоle:out. */
const KHOLE_MIX: Mix = { cutoff: 240, volume: 0.8, warm: 0, verb: 0.9, groove: 'broken' };

function startFallbackBeat(): number {
  let n = 0;
  return window.setInterval(() => bus.emit('beat', { n: n++, time: performance.now() }), BEAT_SECONDS * 1000);
}

export function startAudio(): void {
  let music: Techno | null = null;
  let muted = false;
  let fallback = 0;
  // True while the K-hole holds you (#231): zone mixes stay the tunnel muffle until khоle:out.
  let inKhole = false;
  let px = 0;
  let pz = 0;
  let npcFocused = false;
  let choirNear = false;
  let lastSubZone: 'default' | 'pool' | 'bath' | 'garten' = 'default';
  let nextDripBeat = 0;

  const subZoneNow = (): 'default' | 'pool' | 'bath' | 'garten' => {
    if (state.floor !== 0) return 'default';
    if (state.zone === 'bar_cloakroom' && px >= 75.5 && pz >= 16.5 && pz <= 29.5) return 'pool';
    if (state.zone === 'toilet_corridor' && pz >= 36.2) return 'bath';
    if (state.zone === 'panorama_bar') return 'garten';
    return 'default';
  };

  const mixNow = (): Mix => {
    if (inKhole) return KHOLE_MIX;
    if (state.zone === 'main_hall' && state.floor === 0) return GARDEROBE_MIX;
    const sub = subZoneNow();
    if (sub === 'pool') return POOL_MIX;
    if (sub === 'bath') return BATH_MIX;
    if (sub === 'garten') return GARTEN_MIX;
    return ZONE_MIX[state.zone];
  };

  const syncAmbience = (applyMix = false): void => {
    const sub = subZoneNow();
    lastSubZone = sub;
    const active = state.started && !state.ending && !inKhole;
    music?.wind(active && state.zone === 'roof_terrace');
    music?.bathAmbience(active && (sub === 'pool' || sub === 'bath'));
    music?.gartenAmbience(active && sub === 'garten');
    if (applyMix && !state.ending && !npcFocused) {
      music?.setMix(choirNear ? { ...mixNow(), cutoff: 18000, volume: 1.1 } : mixNow());
    }
  };

  // Ear cues: track fragment spots from the start, so the world's game:start positions aren't missed.
  const cues = new Cues();
  bus.on('fragment:spot', ({ id, x, z, floor }) => cues.spot(id, x, z, floor));
  bus.on('fragment:found', ({ id }) => cues.found(id));
  bus.on('player:moved', ({ x, z }) => {
    px = x;
    pz = z;
    cues.player(x, z);
    if (subZoneNow() !== lastSubZone) syncAmbience(true);
  });
  bus.on('unicorn:near', ({ near }) => {
    if (near) cues.unicorn();
  });

  // ?debug: peak meter on the master, so clipping is measurable in the console: ebAudio()
  if (debug.on) (window as unknown as { ebAudio: () => number }).ebAudio = () => music?.level() ?? 0;

  bus.on('game:start', () => {
    if (music) return;
    try {
      music = new Techno();
      music.muted = muted; // a mute pressed before the first sound carries over (#256)
      const m = music;
      m.onBeat = (n, audioTime) => {
        cues.beat(audioTime);
        if (state.started && !state.ending && !inKhole && (lastSubZone === 'pool' || lastSubZone === 'bath') && n >= nextDripBeat) {
          m.sfxDrip();
          nextDripBeat = n + 7 + Math.floor(Math.random() * 9);
        }
        // Turn audio time into page time so the herd can compare it with key presses.
        const delayMs = (audioTime - m.ctx.currentTime) * 1000;
        const time = performance.now() + delayMs;
        setTimeout(() => bus.emit('beat', { n, time }), Math.max(0, delayMs));
      };
      // Intro: the kick through a concrete wall until the horse lands.
      m.setMix(state.started ? mixNow() : MUFFLED);
      m.start();
      // Saved slider positions apply from the first note (#324).
      m.setVolumes(musicVol, sfxVol);
      cues.attach(m.ctx, m.sfxIn, m.verbIn);
      // If the browser keeps audio suspended, keep a silent beat going and retry on the next real input.
      const retry = () => void m.ctx.resume();
      const watch = () => {
        if (m.ctx.state === 'running') {
          clearInterval(fallback);
          fallback = 0;
          removeEventListener('keydown', retry);
          removeEventListener('pointerdown', retry);
        } else if (!fallback && !document.hidden) {
          fallback = startFallbackBeat();
          addEventListener('keydown', retry);
          addEventListener('pointerdown', retry);
        }
      };
      m.ctx.addEventListener('statechange', watch);
      setTimeout(watch, 1000);
    } catch {
      // No Web Audio: keep the beat clock alive so the strobes, herd and DJ booth still work.
      fallback = startFallbackBeat();
    }
  });

  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyN' || e.repeat) return;
    // Toggle even before the engine exists (#256): the strike style shows now, and the state
    // applies to the Techno when it is created on game:start.
    muted = !muted;
    if (music) music.muted = muted;
    // The desktop N pill (and its strike style) reads this class, so the button and the sound never disagree.
    document.documentElement.classList.toggle('eb-muted', muted);
  });
  // Subtle blip when the minimap opens or closes, via the M key or a click on the corner button.
  // Capture phase, so the map's own handlers haven't run yet: the .active class still holds the old state.
  const mapBlip = (willOpen: boolean) => music?.sfxMap(willOpen);
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || !state.started || state.ending) return;
    const b = document.querySelector('.eb-map-btn');
    mapBlip(b ? !b.classList.contains('active') : true);
  }, true);
  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const b = target.closest('.eb-map-btn');
    if (b) mapBlip(!b.classList.contains('active'));
  }, true);
  // Pause the scheduler's sound when the tab is hidden, so it doesn't pile up.
  document.addEventListener('visibilitychange', () => {
    if (!music) return;
    if (document.hidden) void music.ctx.suspend();
    else void music.ctx.resume();
  });

  bus.on('zone:entered', () => {
    syncAmbience(true);
    if (state.started && !state.ending) music?.sfxZone();
  });
  // #324: music and sfx volume sliders from the settings panel. The panel emits before the Techno
  // exists (startUi runs first), so keep the last values and apply them right after `new Techno()`.
  let musicVol = 1;
  let sfxVol = 1;
  bus.on('settings:changed', ({ music: mv, sfx: sv }) => {
    musicVol = mv / 100;
    sfxVol = sv / 100;
    music?.setVolumes(musicVol, sfxVol);
  });
  bus.on('trip:changed', ({ trip }) => music?.setTrip(trip / TRIP_MAX, state.brainFreezeActive));

  bus.on('player:step', () => music?.sfxStep());
  bus.on('player:stomp', () => music?.sfxNeigh());
  bus.on('fragment:found', () => music?.sfxPickup(state.fragments.length));
  bus.on('item:slipped', () => music?.sfxSlip());
  bus.on('item:consumed', ({ item }) => {
    if (!music) return;
    if (item === 'mate') music.sfxMate();
    else if (item === 'bag') music.sfxHoof();
    else {
      music.sfxIce();
      music.setTrip(state.trip / TRIP_MAX, true);
    }
  });
  bus.on('riddle:answered', ({ correct }) => {
    if (!music) return;
    if (correct) {
      music.sfxGood();
      setTimeout(() => music?.sfxGate(), 600);
    } else music.sfxBad();
  });
  bus.on('herd:synced', () => music?.sfxGood());
  bus.on('intro:land', () => {
    music?.sfxThud();
    syncAmbience(true);
  });
  // #301: the mix also follows the floor (Garderobe downstairs vs the dance floor up).
  bus.on('player:floor', () => {
    syncAmbience(true);
  });
  bus.on('player:caught', () => {
    music?.sfxSiren();
    music?.dive(3, 300);
  });
  bus.on('selfie:flash', () => music?.sfxCamera());
  bus.on('fragment:found', ({ id }) => {
    if (id === 4) music?.sfxKeys();
  });
  bus.on('door:refused', () => music?.sfxBad());
  // #325: the shutter gate plus a warm slow chime under the music (the event fires once per run).
  bus.on('shutters:open', () => {
    music?.sfxGate();
    music?.sfxChime();
  });
  // #325: event sounds.
  bus.on('map:revealed', ({ level }) => music?.sfxReveal(level === 'exact'));
  bus.on('player:buck', () => music?.sfxBuck());
  bus.on('quest:done', () => music?.sfxQuest());
  bus.on('secret:dj', () => music?.sfxCrowd());
  bus.on('crowd:cheer', () => music?.cheer());
  bus.on('crowd:bump', () => music?.sfxBump());
  // Face to face: the club drops away to a muffled thump while you talk.
  bus.on('npc:focus', () => {
    npcFocused = true;
    music?.setMix({ cutoff: 600, volume: 0.7, warm: 0 });
    music?.sfxFocus();
  });
  bus.on('npc:unfocus', () => {
    npcFocused = false;
    syncAmbience(true);
  });
  bus.on('game:finale', () => {
    music?.setFinale();
    music?.cheer();
    music?.sfxSiren();
  });
  // The leather choir opens the music up, wherever you are.
  bus.on('music:choir', ({ near }) => {
    choirNear = near;
    music?.setChoir(near);
    syncAmbience(true);
  });
  bus.on('trip:max', () => music?.dive(2.5));
  // Stings (#231): a horse head lost to the van, the K-hole tunnel, and the guide's "hey".
  bus.on('heads:changed', ({ delta }) => {
    if (delta < 0) music?.sfxHeadLost();
  });
  bus.on('khole:in', () => {
    inKhole = true;
    syncAmbience(false);
    music?.sfxKholeIn();
    // The world drops away just after the fall starts; the muffle lasts until khоle:out.
    setTimeout(() => {
      if (inKhole) music?.setMix(KHOLE_MIX);
    }, 1000);
  });
  bus.on('khole:out', () => {
    inKhole = false;
    music?.sfxKholeOut();
    syncAmbience(true);
  });
  bus.on('guide:nudge', () => music?.sfxNudge());
  bus.on('ending:show', ({ ending }) => {
    if (!music) return;
    music.wind(false);
    music.bathAmbience(false);
    music.gartenAmbience(false);
    if (ending === 'partial_memory') music.setMix({ cutoff: 300, volume: 0.6, warm: 0 });
    // The resident horse DJ keeps the music going.
    else if (ending === 'full_memory') music.fadeOut(6);
  });
}
