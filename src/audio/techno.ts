// Generated Berghain techno. Everything is synthesised live with the Web Audio API: no samples, no tracks to license.
// Dark, hard, driving, 132 BPM. Kick with a long rumble tail, rolling off beat bass, off beat hats,
// clap on 2 and 4, a dark dub stab, a drone, and an acid line that creeps in as the trip rises.
import { BPM } from '../contracts';

const STEP = 60 / BPM / 4; // one 16th note, seconds
const LOOKAHEAD = 0.12;
const BARS = 32;

/** Notes in Hz. The track sits in F minor. */
const F1 = 43.65;
const F2 = 87.31;
const AB2 = 103.83;
const C3 = 130.81;
const EB3 = 155.56;
const BASS_NOTES = [F1, F1, F1, F1, F1, F1, F1 * 1.189, F1]; // mostly root, one Ab drop per 2 bars
const ACID = [F2, F2, F2 * 2, F2, AB2, F2, F2 * 2, EB3, F2, F2, C3, F2, F2 * 2, F2, AB2, F2 * 1.5];
const ACID_ACCENT = [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];

/** Each dancefloor has its own groove: the kick/hats/bass pattern changes per zone, not just the filter. */
export type Groove = 'four' | 'warm' | 'half' | 'broken' | 'sparse';

export interface Mix {
  /** Lowpass cutoff on the music, Hz. Low = through a wall. */
  cutoff: number;
  volume: number;
  /** Panorama Bar: warmer, brighter, a pad. */
  warm: number;
  /** Reverb send, 0 dry (back exit) to 1 (tiled toilet corridor). Default 0.35, the hall. */
  verb?: number;
  /** Beat pattern for this floor. Default 'four'. */
  groove?: Groove;
}

export class Techno {
  readonly ctx: AudioContext;
  private music: GainNode;
  private sfx: GainNode;
  private master: GainNode;
  readonly meter: AnalyserNode;
  private wall: BiquadFilterNode;
  private stingDuck: GainNode;
  /** #324: user volume from the settings panel, on its own node so setMix/fadeOut never fight the slider. */
  private musicUser: GainNode;
  private sfxUser: GainNode;
  private tripFilter: BiquadFilterNode;
  private tripLfoGain: GainNode;
  private reverb: GainNode;
  private verbOut: GainNode;
  private rumble: GainNode;
  private duck: GainNode;
  private delay: GainNode;
  private padGain: GainNode;
  private noise: AudioBuffer;
  private step = 0;
  private nextTime = 0;
  private timer = 0;
  private warm = 0;
  private trip = 0;
  private sharp = false;
  private finale = false;
  private groove: Groove = 'four';
  private choirGain: GainNode;
  private crowdGain: GainNode;
  /** #325: the roof wind bed while the player is on the roof terrace, null when silent. */
  private windBed: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private bathBed: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private gartenBed: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  /** Called for each quarter note with the audio time it lands on. */
  onBeat: (n: number, audioTime: number) => void = () => {};

  constructor() {
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;
    // Hard limiter after the comp: kick transients can outrun a 3 ms attack and clip the DAC.
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.0005;
    lim.release.value = 0.08;
    this.master = gain(ctx, 0.85);
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 512;
    this.master.connect(comp).connect(lim);
    // Meter sits after the limiter, so ?debug ebAudio() reads what actually hits the output.
    lim.connect(this.meter).connect(ctx.destination);

    // Music goes through the trip filter, then the wall (zone) filter.
    this.music = gain(ctx, 1);
    this.tripFilter = ctx.createBiquadFilter();
    this.tripFilter.type = 'lowpass';
    this.tripFilter.frequency.value = 16000;
    this.tripFilter.Q.value = 2;
    this.wall = ctx.createBiquadFilter();
    this.wall.type = 'lowpass';
    this.wall.frequency.value = 18000;
    // Stings (a lost horse head, #231) duck the whole music bus through here, past the wall filter,
    // so they never fight setMix's volume automation.
    this.stingDuck = gain(ctx, 1);
    // The settings Music slider drives musicUser only; setMix/fadeOut keep automating this.music.
    // Reverb return, duck and delay all feed into this.music, so they follow the slider too.
    this.musicUser = gain(ctx, 1);
    this.music.connect(this.tripFilter).connect(this.wall).connect(this.stingDuck).connect(this.musicUser).connect(this.master);

    // Trip LFO swings the filter. Depth grows with the trip.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    this.tripLfoGain = gain(ctx, 0);
    lfo.connect(this.tripLfoGain).connect(this.tripFilter.detune);
    lfo.start();

    this.sfx = gain(ctx, 0.8);
    // The settings Sounds slider drives sfxUser only, on top of the fixed 0.8 sfx bus level.
    this.sfxUser = gain(ctx, 1);
    this.sfx.connect(this.sfxUser).connect(this.master);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Big concrete room reverb.
    const verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 3.2, 2.4);
    this.reverb = gain(ctx, 1);
    this.verbOut = gain(ctx, 0.35);
    this.reverb.connect(verb).connect(this.verbOut).connect(this.music);

    // Sidechain duck for everything that isn't the kick.
    this.duck = gain(ctx, 1);
    this.duck.connect(this.music);

    // The rumble: kick into a dark reverb, lowpassed hard. The Berghain floor shaking.
    const rumbleVerb = ctx.createConvolver();
    rumbleVerb.buffer = impulse(ctx, 1.8, 3);
    const rumbleLp = ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.value = 150;
    rumbleLp.Q.value = 0.8;
    const rumbleHp = ctx.createBiquadFilter();
    rumbleHp.type = 'highpass';
    rumbleHp.frequency.value = 32;
    const rumbleDrive = ctx.createWaveShaper();
    rumbleDrive.curve = driveCurve(3);
    this.rumble = gain(ctx, 1);
    this.rumble.connect(rumbleVerb).connect(rumbleLp).connect(rumbleHp).connect(rumbleDrive).connect(gain(ctx, 0.9)).connect(this.duck);

    // Dub delay for the stab: dotted eighth.
    const dl = ctx.createDelay(2);
    dl.delayTime.value = STEP * 3;
    const fb = gain(ctx, 0.42);
    const dlLp = ctx.createBiquadFilter();
    dlLp.type = 'lowpass';
    dlLp.frequency.value = 1800;
    this.delay = gain(ctx, 1);
    this.delay.connect(dl).connect(dlLp).connect(fb).connect(dl);
    dlLp.connect(gain(ctx, 0.6)).connect(this.duck);
    dlLp.connect(this.reverb);

    // Drone: low saw through a slow moving filter. Always there.
    const drone = ctx.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.value = F1;
    const drone2 = ctx.createOscillator();
    drone2.type = 'sawtooth';
    drone2.frequency.value = F1 * 1.004;
    const droneLp = ctx.createBiquadFilter();
    droneLp.type = 'lowpass';
    droneLp.frequency.value = 180;
    droneLp.Q.value = 6;
    const droneLfo = ctx.createOscillator();
    droneLfo.frequency.value = 0.05;
    const droneLfoGain = gain(ctx, 120);
    droneLfo.connect(droneLfoGain).connect(droneLp.frequency);
    const droneOut = gain(ctx, 0.06);
    drone.connect(droneLp);
    drone2.connect(droneLp);
    droneLp.connect(droneOut).connect(this.duck);
    droneOut.connect(this.reverb);
    [drone, drone2, droneLfo].forEach((o) => o.start());

    // Panorama Bar pad: a minor chord, warm, only upstairs.
    this.padGain = gain(ctx, 0);
    const padLp = ctx.createBiquadFilter();
    padLp.type = 'lowpass';
    padLp.frequency.value = 1400;
    for (const f of [F2 * 2, AB2 * 2, C3 * 2, EB3 * 2]) {
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det;
        o.connect(padLp);
        o.start();
      }
    }
    padLp.connect(this.padGain).connect(this.duck);
    this.padGain.connect(this.reverb);

    // The crowd: a low murmur bed under everything, breathing slowly. Muffled with the music through walls.
    const crowd = ctx.createBufferSource();
    crowd.buffer = this.noise;
    crowd.loop = true;
    const crowdBp = ctx.createBiquadFilter();
    crowdBp.type = 'bandpass';
    crowdBp.frequency.value = 520;
    crowdBp.Q.value = 0.6;
    // Dark top end: the murmur stays a bed under the kick and bass, never competes in the mids.
    const crowdLp = ctx.createBiquadFilter();
    crowdLp.type = 'lowpass';
    crowdLp.frequency.value = 850;
    this.crowdGain = gain(ctx, 0.028);
    const crowdLfo = ctx.createOscillator();
    crowdLfo.frequency.value = 0.07;
    const crowdLfoGain = gain(ctx, 0.009);
    crowdLfo.connect(crowdLfoGain).connect(this.crowdGain.gain);
    // Through the duck: the kick pushes the murmur down, it sits under the music.
    crowd.connect(crowdBp).connect(crowdLp).connect(this.crowdGain).connect(this.duck);
    crowd.start();
    crowdLfo.start();

    // The leather choir's hum: low voices on the root and fifth, with a slow vibrato. Silent until you stand with them.
    this.choirGain = gain(ctx, 0);
    const vib = ctx.createOscillator();
    vib.frequency.value = 4.5;
    const vibGain = gain(ctx, 6);
    vib.connect(vibGain);
    for (const f of [F2, F2 * 1.5, F2 * 2]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      vibGain.connect(o.detune);
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.value = 500;
      formant.Q.value = 2;
      o.connect(formant).connect(this.choirGain);
      o.start();
    }
    vib.start();
    this.choirGain.connect(this.duck);
    this.choirGain.connect(this.reverb);
  }

  /** Standing with the leather choir. Sits under the music, not on top of it. */
  setChoir(on: boolean): void {
    this.choirGain.gain.setTargetAtTime(on ? 0.05 : 0, this.ctx.currentTime, 0.6);
  }

  /** Closing time: acid all the way up, a siren riser every four bars, the crowd roars. */
  setFinale(): void {
    this.finale = true;
    this.crowdGain.gain.setTargetAtTime(0.075, this.ctx.currentTime, 1);
  }

  /** A cheer from the crowd: a noise swell and a few whistles. */
  cheer(): void {
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    src.connect(bp).connect(g).connect(this.music);
    g.connect(gain(this.ctx, 0.4)).connect(this.reverb);
    src.start(t, Math.random());
    src.stop(t + 2.5);
    for (let i = 0; i < 3; i++) this.whistle(t + 0.2 + Math.random() * 1.2);
  }

  private whistle(t: number): void {
    const f = 2200 + Math.random() * 900;
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(f * 0.9, t + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(this.music);
    g.connect(gain(this.ctx, 0.5)).connect(this.reverb);
    o.start(t);
    o.stop(t + 0.55);
  }

  private riser(t: number): void {
    const len = STEP * 16 * 2;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(1400, t + len);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 900;
    lp.Q.value = 3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + len * 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(this.duck);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  start(): void {
    void this.ctx.resume();
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  set muted(m: boolean) {
    this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
  }

  setMix(mix: Mix): void {
    const t = this.ctx.currentTime;
    this.wall.frequency.setTargetAtTime(mix.cutoff, t, 0.25);
    this.music.gain.setTargetAtTime(mix.volume, t, 0.25);
    this.padGain.gain.setTargetAtTime(mix.warm * 0.025, t, 0.8);
    this.verbOut.gain.setTargetAtTime(mix.verb ?? 0.35, t, 0.4);
    this.warm = mix.warm;
    // Only zone mixes carry a groove; one-off mixes (focus muffle, endings) keep the floor's beat.
    if (mix.groove) this.groove = mix.groove;
  }

  /** #324: music and sfx volume from the settings panel, 0..1 each. */
  setVolumes(musicVol: number, sfxVol: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicUser.gain.setTargetAtTime(Math.min(1, Math.max(0, musicVol)), t, 0.05);
    this.sfxUser.gain.setTargetAtTime(Math.min(1, Math.max(0, sfxVol)), t, 0.05);
  }

  /** The sound effect bus (dry, past the wall filter) and the reverb send. For the ear cues in cues.ts. */
  get sfxIn(): AudioNode {
    return this.sfx;
  }
  get verbIn(): AudioNode {
    return this.reverb;
  }

  /** Peak level at the master right now, 0..1. For the ?debug meter: window.ebAudio(). */
  level(): number {
    const buf = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(buf);
    let peak = 0;
    for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
    return peak;
  }

  /** 0 to 1. Drives the filter swing, detune and the acid line. */
  setTrip(k: number, sharp: boolean): void {
    this.trip = k;
    this.sharp = sharp;
    const depth = sharp ? 0 : Math.max(0, k - 0.3) * 3600;
    this.tripLfoGain.gain.setTargetAtTime(depth, this.ctx.currentTime, 0.5);
  }

  /** Dip everything, for passing out or the end. */
  dive(seconds: number, to = 200): void {
    const t = this.ctx.currentTime;
    const f = this.tripFilter.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.exponentialRampToValueAtTime(to, t + 0.4);
    f.setTargetAtTime(16000, t + seconds, 0.6);
  }

  fadeOut(seconds: number): void {
    const t = this.ctx.currentTime;
    this.music.gain.cancelScheduledValues(t);
    this.music.gain.setTargetAtTime(0.0001, t, seconds / 3);
  }

  // ---------- sequencer ----------

  private schedule(): void {
    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += STEP;
      this.step++;
    }
  }

  /** Kick steps per 16th bar for each floor's groove. */
  private static readonly KICKS: Record<Groove, readonly number[]> = {
    four: [0, 4, 8, 12],
    warm: [0, 4, 8, 12],
    half: [0, 8],
    broken: [0, 10],
    sparse: [0],
  };

  private playStep(step: number, t: number): void {
    const s = step % 16;
    const bar = Math.floor(step / 16) % BARS;
    const breakdown = bar >= 28 && bar < 30;
    const firstLoop = step < 16 * BARS;
    const g = this.groove;

    // The beat clock never changes: the herd, the DJ booth and the cues all sync to four on the floor.
    if (s % 4 === 0) this.onBeat(step / 4, t);

    // The kick comes back after the breakdown: the crowd goes off.
    if (bar === 30 && s === 0) this.cheer();
    // Now and then somebody whistles.
    if (s === 0 && Math.random() < 0.08) this.whistle(t + Math.random() * 0.4);
    // Closing time: a siren riser every four bars.
    if (this.finale && s === 0 && bar % 4 === 2) this.riser(t);

    // Kick pattern per dancefloor.
    if (!breakdown && Techno.KICKS[g].includes(s)) this.kick(t);

    // Hats per dancefloor.
    if (g === 'four' || g === 'warm') {
      if (s % 4 === 2) this.hat(t, true);
      if ((!firstLoop || bar >= 2) && s % 4 !== 2 && Math.random() < 0.8) this.hat(t, false, s % 2 === 1 ? 0.35 : 0.2);
      // Panorama Bar: a constant quiet 16th shaker and a ride on the off beats.
      if (g === 'warm') {
        if (Math.random() < 0.9) this.hat(t, false, 0.1, 6500);
        if (s % 4 === 2) this.hat(t, true, 0.5, 5500);
      }
    } else if (g === 'half') {
      if (s % 4 === 2) this.hat(t, true, 0.8);
    } else if (g === 'broken') {
      if (s % 4 === 2) this.hat(t, true);
      else if (s === 7) this.hat(t, false, 0.5);
    } else if (g === 'sparse') {
      if (s % 8 === 4) this.hat(t, true, 0.5);
    }

    // Bass pattern per dancefloor: rolling in the hall, on the "and"s at the bar, off-kilter in the toilets, none at the exit.
    if (!breakdown && (!firstLoop || bar >= 4)) {
      if (g === 'four' || g === 'warm') {
        if (s % 4 !== 0) this.bass(t, BASS_NOTES[Math.floor(step / 4) % BASS_NOTES.length] ?? F1, s % 4 === 2 ? 1 : 0.7);
      } else if (g === 'half') {
        if (s % 4 === 2) this.bass(t, BASS_NOTES[Math.floor(step / 4) % BASS_NOTES.length] ?? F1, 0.8);
      } else if (g === 'broken') {
        if (s === 3 || s === 11) this.bass(t, F1, 0.7);
      }
    }

    // Clap per dancefloor.
    if (!breakdown && (!firstLoop || bar >= 8)) {
      if (g === 'four' || g === 'warm') {
        if (s === 4 || s === 12) this.clap(t);
      } else if (g === 'broken' && s === 12) this.clap(t);
    }

    // Dub stab per dancefloor.
    const s32 = step % 32;
    if (!firstLoop || bar >= 12 || breakdown) {
      if (g === 'four' || g === 'warm') {
        if (s32 === 3 || s32 === 22) this.stab(t);
      } else if (g === 'half' && bar % 2 === 0 && s32 === 3) this.stab(t);
      else if (g === 'broken' && s32 === 22) this.stab(t);
    }

    // Acid creeps in as the trip rises. Every floor but the back exit (unless it's closing time).
    const acid = this.finale ? 1 : Math.max(0, (this.trip - 0.45) / 0.55);
    if (acid > 0 && !this.sharp && (g !== 'sparse' || this.finale)) this.acid(t, ACID[s] ?? F2, ACID_ACCENT[s] ?? 0, acid);
  }

  private wobble(): number {
    // Pitch drifts with the trip, up to about a quarter tone.
    return this.sharp ? 0 : Math.sin(this.ctx.currentTime * 0.31) * this.trip * 45;
  }

  private kick(t: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.07);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.3);
    o.detune.value = this.wobble();
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    const sh = ctx.createWaveShaper();
    sh.curve = driveCurve(2.2);
    const out = gain(ctx, 0.85);
    o.connect(g).connect(sh).connect(out).connect(this.music);
    sh.connect(gain(ctx, 0.55)).connect(this.rumble);
    o.start(t);
    o.stop(t + 0.5);

    // Click on top.
    this.noiseHit(t, 0.004, 'highpass', 2500, 0.25, this.music);

    // Duck the rest under the kick.
    const d = this.duck.gain;
    d.cancelScheduledValues(t);
    d.setValueAtTime(0.25, t);
    d.linearRampToValueAtTime(1, t + STEP * 3);
  }

  private hat(t: number, open: boolean, vol = 1, freq = 8000): void {
    const len = open ? 0.11 : 0.025;
    this.noiseHit(t, len, 'highpass', freq, (open ? 0.16 : 0.09) * vol, this.music, 0.15);
  }

  private clap(t: number): void {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1300;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    for (const off of [0, 0.011, 0.022]) {
      g.gain.setValueAtTime(0.5, t + off);
      g.gain.exponentialRampToValueAtTime(0.08, t + off + 0.009);
    }
    g.gain.setValueAtTime(0.4, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    src.connect(bp).connect(g);
    g.connect(gain(ctx, 0.5)).connect(this.duck);
    g.connect(gain(ctx, 0.5)).connect(this.reverb);
    src.start(t, Math.random());
    src.stop(t + 0.25);
  }

  private bass(t: number, f: number, vel: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = this.wobble();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 5;
    lp.frequency.setValueAtTime(700 + this.warm * 300, t);
    lp.frequency.exponentialRampToValueAtTime(130, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + STEP * 0.95);
    o.connect(lp).connect(g).connect(this.duck);
    o.start(t);
    o.stop(t + STEP);
  }

  private stab(t: number): void {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 7;
    const top = 1100 + this.warm * 1800;
    lp.frequency.setValueAtTime(top, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    for (const f of [F2, AB2, C3, EB3]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = this.wobble() + (Math.random() - 0.5) * 10;
      o.connect(lp);
      o.start(t);
      o.stop(t + 0.32);
    }
    lp.connect(g);
    g.connect(this.duck);
    g.connect(this.delay);
    g.connect(gain(ctx, 0.8)).connect(this.reverb);
  }

  private acid(t: number, f: number, accent: number, amount: number): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = this.wobble() * 1.5;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 14;
    const peak = 500 + amount * 2200 + accent * 900;
    lp.frequency.setValueAtTime(peak, t);
    lp.frequency.exponentialRampToValueAtTime(160, t + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((0.05 + accent * 0.03) * amount, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + STEP * 0.9);
    const sh = ctx.createWaveShaper();
    sh.curve = driveCurve(1.6);
    o.connect(lp).connect(sh).connect(g);
    g.connect(this.duck);
    g.connect(this.delay);
    o.start(t);
    o.stop(t + STEP);
  }

  private noiseHit(t: number, len: number, type: BiquadFilterType, freq: number, vol: number, to: AudioNode, verb = 0): void {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(to);
    if (verb) g.connect(gain(ctx, verb)).connect(this.reverb);
    src.start(t, Math.random());
    src.stop(t + len + 0.01);
  }

  // ---------- sound effects (not muffled by walls) ----------

  sfxStep(): void {
    const t = this.ctx.currentTime;
    const pitch = 0.85 + Math.random() * 0.3;
    this.noiseHit(t, 0.035, 'bandpass', 1900 * pitch, 0.35, this.sfx);
    this.tone(t, 380 * pitch, 220 * pitch, 0.06, 0.18, 'triangle');
  }

  /** A memory comes back. `count` is how many you have now: each one climbs a whole tone higher,
   * from three on a bright top note joins, and the fifth lands on a held chord. */
  sfxPickup(count = 1): void {
    const t = this.ctx.currentTime;
    const n = Math.max(1, Math.min(5, count));
    const lift = Math.pow(2, ((n - 1) * 2) / 12);
    const notes = [698.5, 880, 1046.5, 1396.9].map((f) => f * lift);
    if (n >= 3) notes.push(1760 * lift);
    const len = n === 5 ? 1.4 : 0.5;
    notes.forEach((f, i) => this.tone(t + i * 0.07, f, f, len, 0.12, 'sine', 0.5));
    // A soft low root under it, so it reads as a sting and not a ringtone.
    this.tone(t, 174.6 * lift, 174.6 * lift, len * 0.8, 0.1, 'triangle', 0.3);
  }

  sfxSlip(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 700, 180, 0.22, 0.12, 'square');
  }

  sfxMate(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 900, 300, 0.05, 0.2, 'sine');
    this.noiseHit(t + 0.05, 0.6, 'highpass', 6000, 0.12, this.sfx);
  }

  sfxIce(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 2093, 2093, 1.2, 0.08, 'sine', 0.6);
    this.tone(t + 0.04, 3136, 3136, 1, 0.05, 'sine', 0.6);
  }

  sfxGood(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 523.3, 523.3, 0.25, 0.12, 'triangle', 0.3);
    this.tone(t + 0.12, 784, 784, 0.4, 0.12, 'triangle', 0.3);
  }

  sfxBad(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 392, 392, 0.25, 0.12, 'triangle', 0.3);
    this.tone(t + 0.14, 277.2, 277.2, 0.4, 0.12, 'triangle', 0.3);
  }

  sfxGate(): void {
    const t = this.ctx.currentTime;
    this.noiseHit(t, 1.2, 'bandpass', 420, 0.3, this.sfx, 0.6);
    this.tone(t, 70, 50, 1.2, 0.3, 'sine');
  }



  /** Pulled into a conversation: a low swoop. */
  sfxFocus(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 320, 70, 0.5, 0.18, 'sine', 0.5);
  }

  /** Bumping into a dancer. */
  sfxBump(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 140, 80, 0.12, 0.15, 'sine');
  }

  /** The horse lands on the dance floor. */
  sfxThud(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 90, 32, 0.9, 0.6, 'sine', 0.4);
    this.noiseHit(t, 0.25, 'lowpass', 500, 0.5, this.sfx, 0.5);
  }

  /** Animal control. */
  sfxSiren(): void {
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) this.tone(t + i * 0.5, i % 2 ? 660 : 880, i % 2 ? 880 : 660, 0.48, 0.07, 'square');
  }

  /** Tourist camera: shutter click and flash whine. */
  sfxCamera(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 3000, 6000, 0.25, 0.03, 'sine');
    this.noiseHit(t + 0.25, 0.03, 'highpass', 3000, 0.4, this.sfx);
    this.noiseHit(t + 0.3, 0.04, 'bandpass', 1500, 0.3, this.sfx);
  }

  /** Keys falling out of a jacket. */
  sfxKeys(): void {
    const t = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const f = 2400 + Math.random() * 2400;
      this.tone(t + i * 0.06 + Math.random() * 0.03, f, f * 0.98, 0.25, 0.06, 'triangle', 0.3);
    }
  }

  /** The crowd turns to the new resident. */
  sfxCrowd(): void {
    const t = this.ctx.currentTime;
    this.noiseHit(t, 2.5, 'bandpass', 700, 0.25, this.sfx, 0.8);
    this.tone(t, 55, 40, 2, 0.4, 'sine', 0.5);
  }

  /** The horse's neigh on stomp: a nasal descending blare with vibrato and a snort. */
  sfxNeigh(): void {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(640, t);
    o.frequency.exponentialRampToValueAtTime(280, t + 0.32);
    const vib = this.ctx.createOscillator();
    vib.frequency.value = 22;
    const vibG = gain(this.ctx, 18);
    vib.connect(vibG).connect(o.detune);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(bp).connect(g).connect(this.sfx);
    g.connect(gain(this.ctx, 0.3)).connect(this.reverb);
    o.start(t);
    o.stop(t + 0.4);
    vib.start(t);
    vib.stop(t + 0.4);
    this.noiseHit(t + 0.05, 0.12, 'bandpass', 700, 0.1, this.sfx);
  }

  /** Short airy riser when you walk into a new zone, so the move is felt. */
  sfxZone(): void {
    const t = this.ctx.currentTime;
    this.noiseHit(t, 0.45, 'bandpass', 1400, 0.1, this.sfx, 0.4);
    this.tone(t, 220, 660, 0.4, 0.07, 'sine', 0.4);
  }

  /** UI: the minimap opens (a touch higher) or closes (a touch lower). Deliberately tiny and dry. */
  sfxMap(open: boolean): void {
    const t = this.ctx.currentTime;
    this.noiseHit(t, 0.018, 'highpass', 3200, 0.05, this.sfx);
    this.tone(t, open ? 1318.5 : 880, open ? 1318.5 : 880, 0.06, 0.045, 'sine', 0.12);
  }

  // ---------- stings (#231): head lost, K-hole, guide nudge ----------

  /** Pull the music down for a sting, then let it back in. Only stings touch this node. */
  private duckMusic(seconds: number, depth: number): void {
    const t = this.ctx.currentTime;
    const g = this.stingDuck.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(1, t);
    g.linearRampToValueAtTime(depth, t + 0.04);
    g.setTargetAtTime(1, t + seconds, 0.3);
  }

  /** One horn note: two detuned saws over a sub sine, through a soft lowpass. */
  private horn(t: number, f: number, len: number, vol: number): void {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.025);
    g.gain.setValueAtTime(vol, t + len * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    for (const det of [-7, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + len + 0.05);
    }
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = f / 2;
    sub.connect(g);
    lp.connect(g);
    g.connect(this.sfx);
    g.connect(gain(ctx, 0.45)).connect(this.reverb);
    sub.start(t);
    sub.stop(t + len + 0.05);
  }

  /** A horse head went with the van: a short sad two-note descending horn (Bb3 to G3), ducked under the music. */
  sfxHeadLost(): void {
    const t = this.ctx.currentTime;
    this.duckMusic(1.3, 0.3);
    this.horn(t, 233.08, 0.5, 0.16);
    this.horn(t + 0.3, 196.0, 0.7, 0.16);
  }

  /** Falling into the K-hole: a pitch sweep down with a long reverb and delay tail, plus the tunnel rush. */
  sfxKholeIn(): void {
    const t = this.ctx.currentTime;
    const len = 2.4;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(1600, t);
    o.frequency.exponentialRampToValueAtTime(48, t + len);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 5;
    lp.frequency.setValueAtTime(7000, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + len);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.06);
    g.gain.setValueAtTime(0.22, t + len * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g);
    g.connect(this.sfx);
    g.connect(gain(this.ctx, 1)).connect(this.reverb);
    g.connect(gain(this.ctx, 0.6)).connect(this.delay);
    o.start(t);
    o.stop(t + len + 0.1);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2;
    bp.frequency.setValueAtTime(5200, t);
    bp.frequency.exponentialRampToValueAtTime(300, t + len);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(bp).connect(ng);
    ng.connect(this.sfx);
    ng.connect(gain(this.ctx, 0.7)).connect(this.reverb);
    src.start(t, Math.random());
    src.stop(t + len + 0.1);
  }

  /** Back out of the K-hole: a reverse-cymbal noise swell, opening into the full mix. */
  sfxKholeOut(): void {
    const t = this.ctx.currentTime;
    const len = 1.9;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(300, t);
    hp.frequency.exponentialRampToValueAtTime(9000, t + len);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + len * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.25);
    src.connect(hp).connect(g);
    g.connect(this.sfx);
    g.connect(gain(this.ctx, 0.8)).connect(this.reverb);
    src.start(t, Math.random());
    src.stop(t + len + 0.3);
    // A rising sine underneath, so the return has a floor.
    this.tone(t, 160, 640, len * 0.75, 0.07, 'sine', 0.5);
  }

  /** A regular nudges you over: a tiny friendly two-tone "hey" (E5 to A5). */
  sfxNudge(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 659.3, 659.3, 0.09, 0.07, 'triangle', 0.25);
    this.tone(t + 0.12, 880, 880, 0.14, 0.07, 'triangle', 0.25);
  }

  /** A hoof bag: low heavy thud with a wobbling detune, like the floor gives way. */
  sfxHoof(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 110, 55, 0.5, 0.4, 'sine', 0.5);
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.6);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(lp).connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.75);
  }

  // ---------- #325: event sounds. Everything routes through this.sfx, so the Sounds slider scales it (#324). ----------

  /** map:revealed: a soft two-note sting; an 'exact' reveal rises a third note higher. */
  sfxReveal(exact: boolean): void {
    const t = this.ctx.currentTime;
    const a = 698.5;
    const b = exact ? 1174.7 : 880;
    this.tone(t, a, a, 0.35, 0.1, 'sine', 0.5);
    this.tone(t + 0.09, b, b, 0.55, 0.1, 'sine', 0.5);
    if (exact) this.tone(t + 0.2, b * 1.335, b * 1.335, 0.7, 0.07, 'sine', 0.5);
  }

  /** player:buck: a thump plus a whoosh, and the torch lands in a metallic clatter shortly after. */
  sfxBuck(): void {
    const t = this.ctx.currentTime;
    this.tone(t, 120, 45, 0.35, 0.4, 'sine');
    this.noiseHit(t, 0.3, 'bandpass', 900, 0.22, this.sfx, 0.3);
    this.noiseHit(t + 0.5, 0.16, 'highpass', 5200, 0.14, this.sfx, 0.3);
    this.tone(t + 0.45, 2300 + Math.random() * 500, 1700, 0.06, 0.1, 'square', 0.4);
    this.tone(t + 0.53, 3200, 2400, 0.05, 0.08, 'square', 0.4);
  }

  /** shutters:open: a warm, slow chime that sits under the music. */
  sfxChime(): void {
    const t = this.ctx.currentTime;
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(t + i * 0.22, f, f, 1.6, 0.07, 'sine', 0.8));
  }

  /** quest:done: a short happy arpeggio. */
  sfxQuest(): void {
    const t = this.ctx.currentTime;
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(t + i * 0.08, f, f, 0.35, 0.1, 'triangle', 0.4));
  }

  /** Roof terrace wind (#325): a filtered-noise bed that swells in on entry and fades out on leaving. */
  wind(on: boolean): void {
    this.setNoiseBed('windBed', on, 400, 0.6, 0.15, 1.8);
  }

  /** East-wing bathhouse & drained pool: damp tiled air hum on entry. */
  bathAmbience(on: boolean): void {
    this.setNoiseBed('bathBed', on, 900, 0.9, 0.026, 1.6);
  }

  /** South Garten courtyard: soft outdoor air/murmur bed on entry. */
  gartenAmbience(on: boolean): void {
    this.setNoiseBed('gartenBed', on, 320, 0.7, 0.042, 1.6);
  }

  /** Subtle resonant tiled water drop for the east-wing bathhouse and drained pool. */
  sfxDrip(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = 920 + Math.random() * 260;
    this.tone(t, base, base * 1.55, 0.055, 0.028, 'sine', 0.8);
  }

  private setNoiseBed(
    slot: 'windBed' | 'bathBed' | 'gartenBed',
    on: boolean,
    freq: number,
    q: number,
    level: number,
    fadeIn: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const cur = this[slot];
    if (on && !cur) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + fadeIn);
      src.connect(f).connect(g).connect(this.sfx);
      src.start(t, Math.random());
      this[slot] = { src, g };
    } else if (!on && cur) {
      this[slot] = null;
      cur.g.gain.cancelScheduledValues(t);
      cur.g.gain.setValueAtTime(Math.max(0.0001, cur.g.gain.value), t);
      cur.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      cur.src.stop(t + 0.9);
    }
  }

  private tone(t: number, f0: number, f1: number, len: number, vol: number, type: OscillatorType, verb = 0): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.sfx);
    if (verb) g.connect(gain(ctx, verb)).connect(this.reverb);
    o.start(t);
    o.stop(t + len + 0.02);
  }
}

function gain(ctx: AudioContext, v: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = v;
  return g;
}

function impulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

const curves = new Map<number, Float32Array<ArrayBuffer>>();
function driveCurve(amount: number): Float32Array<ArrayBuffer> {
  const cached = curves.get(amount);
  if (cached) return cached;
  const n = 1024;
  const c = new Float32Array(n);
  const norm = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * amount) / norm;
  }
  curves.set(amount, c);
  return c;
}
