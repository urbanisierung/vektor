/**
 * Every sound is made here: a tin kettle's feet, lid and whistle, what it meets, what one hears in the garden, the
 * cellar and on the roofs, and the tunes of `tunes.ts`. Nothing is loaded.
 */
import { resumeSound } from "@vektor/shell";

import type { Level } from "../core/level";
import type { EventKind } from "../core/world";
import { KETTLE_TUNE, Sequencer, TUNES } from "./tunes";

/** What can be heard of the kettle and around it, once a frame. */
export interface Heard {
  speed: number;
  grounded: boolean;
  sliding: boolean;
  /** 0..8 */
  water: number;
  /** Seconds left, 0 none. */
  boil: number;
  /** 0..1 */
  danger: number;
  paused: boolean;
}

export interface Sound {
  volume(sound: number, music: number): void;
  /** `n` as in the event; for `land` the speed, for `cool` 1 means there was no water left. */
  play(kind: EventKind | "button" | "warn", n?: number): void;
  update(dt: number, heard: Heard): void;
}

/** How many one-shot voices may sound at once. */
interface Voices {
  live: number;
  readonly most: number;
}
/** The gain of something that sounds all the time, and what it was last told. */
interface Loop {
  readonly param: AudioParam;
  last: number;
}

const PENTATONIC = [0, 2, 4, 7, 9];
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
const between = (a: number, b: number): number => a + Math.random() * (b - a);

/** One context for the page, however many levels are played in it. */
let shared: AudioContext | null = null;
/** Silences the sound made before. */
let stopLast: (() => void) | null = null;

export function createSound(level: Level["id"]): Sound {
  stopLast?.();
  const sequencer = new Sequencer(TUNES[level]);
  const effects: Voices = { live: 0, most: 32 };
  const tunes: Voices = { live: 0, most: 28 };
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let bright: BiquadFilterNode;
  let reed: BiquadFilterNode;
  let noise: AudioBuffer;
  let slide: Loop;
  let ambience: Loop;
  let steam: Loop;
  let whistle: Loop;
  let drone: Loop;
  let whistleLow: OscillatorNode;
  let whistleHigh: OscillatorNode;
  let soundLoud = 0.8;
  let musicLoud = 0.6;

  let time = 0;
  let paces = 0;
  let foot = 0;
  let next = 2;
  let boiled = 0;
  let pitched = 0;
  /** `cool` has ended the whistle. */
  let cooled = false;
  let streak = 0;
  let lastDrop = -9;
  let ducked = 0;
  let musicTarget = -1;
  let brightTarget = -1;

  const listening = new AbortController();

  const start = (): void => {
    if (ctx) return;
    shared ??= new AudioContext();
    const c = (ctx = shared);
    listening.abort();
    const stopResume = resumeSound(c);

    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -16;
    const out = c.createGain();
    out.connect(limit).connect(c.destination);
    sfx = c.createGain();
    sfx.gain.value = soundLoud;
    sfx.connect(out);
    music = c.createGain();
    music.gain.value = 0;
    bright = c.createBiquadFilter();
    bright.type = "lowpass";
    bright.frequency.value = 3200;
    music.connect(bright).connect(out);
    reed = c.createBiquadFilter();
    reed.type = "lowpass";
    reed.frequency.value = 1900;
    reed.connect(music);

    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const running: AudioScheduledSourceNode[] = [];
    const loop = (): [Loop, GainNode] => {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(sfx);
      return [{ param: g.gain, last: 0 }, g];
    };
    const hiss = (type: BiquadFilterType, f: number, q: number): Loop => {
      const source = c.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = f;
      filter.Q.value = q;
      const [made, g] = loop();
      source.connect(filter).connect(g);
      source.start(0, Math.random());
      running.push(source);
      return made;
    };
    const osc = (f: number, to: AudioNode | AudioParam, gain = 1): OscillatorNode => {
      const o = c.createOscillator();
      o.frequency.value = f;
      const g = c.createGain();
      g.gain.value = gain;
      o.connect(g);
      // The two ways to connect have different types.
      if (to instanceof AudioNode) g.connect(to);
      else g.connect(to);
      o.start();
      running.push(o);
      return o;
    };

    slide = hiss("bandpass", 2600, 1.6);
    steam = hiss("highpass", 3800, 0.5);
    if (level === "garden") ambience = hiss("bandpass", 1500, 0.7);
    else if (level === "roof") ambience = hiss("lowpass", 460, 1.2);
    else {
      const [hum, g] = loop();
      osc(58, g);
      osc(87.3, g, 0.4);
      ambience = hum;
    }
    const [sings, mouth] = loop();
    whistle = sings;
    whistleLow = osc(560, mouth);
    whistleHigh = osc(840, mouth, 0.18);
    // Vibrato.
    osc(5.5, whistleLow.frequency, 6);
    const [dread, deep] = loop();
    drone = dread;
    osc(73.4, deep);
    osc(77.8, deep, 0.7);

    stopLast = () => {
      stopResume();
      for (const source of running) source.stop();
      out.disconnect();
      ctx = null;
    };
  };

  stopLast = () => listening.abort();
  // Browsers want a touch first. In Node there is nothing to listen to.
  if (typeof window !== "undefined" && typeof AudioContext !== "undefined") {
    if (navigator.userActivation?.hasBeenActive) start();
    else
      for (const name of ["pointerdown", "pointerup", "touchend", "keydown"])
        addEventListener(name, start, { capture: true, signal: listening.signal });
  }

  /** A gain that rises, holds and dies away, for a source that starts at `at`. */
  const shaped = (
    voices: Voices,
    source: AudioScheduledSourceNode,
    into: AudioNode,
    at: number,
    gain: number,
    attack: number,
    hold: number,
    release: number,
  ): GainNode => {
    const g = ctx!.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.setValueAtTime(gain, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    g.connect(into);
    voices.live++;
    source.addEventListener("ended", () => {
      voices.live--;
      g.disconnect();
    });
    return g;
  };
  const note = (
    voices: Voices,
    into: AudioNode,
    type: OscillatorType,
    f: number,
    at: number,
    gain: number,
    attack: number,
    hold: number,
    release: number,
    to = f,
  ): void => {
    if (!ctx || voices.live >= voices.most) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + attack + hold + release * 0.7);
    o.connect(shaped(voices, o, into, at, gain, attack, hold, release));
    o.start(at);
    o.stop(at + attack + hold + release + 0.02);
  };

  /** An effect's tone, `wait` seconds from now. */
  const ring = (
    f: number,
    gain: number,
    long: number,
    type: OscillatorType = "sine",
    wait = 0,
    to = f,
    attack = 0.004,
  ): void => {
    if (ctx) note(effects, sfx, type, f, ctx.currentTime + wait, gain, attack, 0, long, to);
  };
  /** Filtered noise. */
  const burst = (
    type: BiquadFilterType,
    f: number,
    q: number,
    gain: number,
    long: number,
    wait = 0,
    to = f,
    attack = 0.003,
  ): void => {
    if (!ctx || effects.live >= effects.most) return;
    const at = ctx.currentTime + wait;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, at);
    if (to !== f) filter.frequency.exponentialRampToValueAtTime(to, at + long);
    source.connect(filter).connect(shaped(effects, source, sfx, at, gain, attack, 0, long));
    source.start(at, Math.random() * 0.8);
    source.stop(at + attack + long + 0.02);
  };
  /** Struck tin: partials that do not fit each other. */
  const tin = (f: number, gain: number, long: number, wait = 0): void => {
    ring(f, gain, long, "triangle", wait);
    ring(f * 2.32, gain * 0.45, long * 0.6, "sine", wait);
    ring(f * 3.87, gain * 0.2, long * 0.35, "sine", wait);
  };

  const emit = (track: number, midi: number, at: number, long: number): void => {
    const { voice, gain } = sequencer.tune.tracks[track]!;
    const f = hertz(midi);
    switch (voice) {
      case "whistle":
        note(tunes, music, "sine", f, at, gain, 0.025, long * 0.6, long * 0.5);
        return note(tunes, music, "triangle", f * 2, at, gain * 0.08, 0.02, 0, 0.12);
      case "pizz":
        return note(tunes, music, "triangle", f, at, gain, 0.004, 0, 0.16);
      case "bass":
        return note(tunes, music, "triangle", f, at, gain, 0.01, long * 0.3, long * 0.6);
      case "marimba":
        note(tunes, music, "sine", f, at, gain, 0.003, 0, 0.45);
        return note(tunes, music, "sine", f * 3.93, at, gain * 0.25, 0.002, 0, 0.07);
      case "reed":
        note(tunes, reed, "sawtooth", f * 0.997, at, gain * 0.6, 0.05, long * 0.75, 0.14);
        return note(tunes, reed, "sawtooth", f * 1.004, at, gain * 0.6, 0.06, long * 0.75, 0.14);
      case "pad":
        return note(tunes, reed, "square", f, at, gain, 0.03, long * 0.5, long * 0.5);
    }
  };

  const set = (loop: Loop, value: number, lag = 0.06): void => {
    if (Math.abs(value - loop.last) < 0.001 && (value !== 0 || loop.last === 0)) return;
    loop.last = value;
    loop.param.setTargetAtTime(value, ctx!.currentTime, lag);
  };

  const play = (kind: EventKind | "button" | "warn", n = 0): void => {
    if (!ctx || ctx.state !== "running") return;
    switch (kind) {
      case "jump":
        tin(1450, 0.07, 0.07);
        return ring(330, 0.1, 0.16, "triangle", 0.01, 660);
      case "walljump":
        tin(980, 0.09, 0.08);
        return ring(392, 0.1, 0.15, "triangle", 0.01, 740);
      case "puff":
        return burst("bandpass", 1500, 0.8, 0.22, 0.24, 0, 3600);
      case "dash":
        ring(220, 0.07, 0.22, "triangle", 0, 520);
        return burst("bandpass", 2800, 0.7, 0.3, 0.34, 0, 900, 0.02);
      case "slam":
        return ring(900, 0.08, 0.22, "triangle", 0, 240, 0.03);
      case "thud":
        tin(160, 0.22, 0.5);
        tin(227, 0.1, 0.4, 0.01);
        return burst("lowpass", 700, 0.6, 0.3, 0.14);
      case "land": {
        const hard = Math.min(1, n / 25);
        tin(520, 0.02 + 0.09 * hard, 0.08);
        return burst("lowpass", 900, 0.7, 0.16 * hard, 0.07);
      }
      case "drop": {
        const now = ctx.currentTime;
        streak = now - lastDrop < 0.7 ? Math.min(streak + 1, 12) : 0;
        lastDrop = now;
        const f = hertz(72 + PENTATONIC[streak % 5]! + 12 * Math.floor(streak / 5));
        ring(f * 0.8, 0.13, 0.16, "sine", 0, f * 1.06);
        return ring(f * 2, 0.025, 0.07, "sine", 0.03);
      }
      case "sugar":
        for (let i = 0; i < 4; i++) tin(hertz(79 + [0, 4, 7, 12][i]!), 0.06, 0.4, i * 0.08);
        return;
      case "candle":
        burst("highpass", 2600, 0.7, 0.14, 0.16, 0, 5200, 0.04);
        ring(hertz(76), 0.09, 1.4, "sine", 0.2);
        return ring(hertz(76) * 2.76, 0.025, 0.5, "sine", 0.2);
      case "boil":
        cooled = false;
        boiled = 0;
        return burst("bandpass", 2400, 1.5, 0.12, 0.6, 0, 4200, 0.2);
      case "cool":
        if (n === 1) {
          // A dry cough.
          burst("bandpass", 700, 1.4, 0.2, 0.08);
          return burst("bandpass", 520, 1.4, 0.16, 0.13, 0.13);
        }
        cooled = true;
        ring(700, 0.04, 0.5, "sine", 0, 320, 0.03);
        return burst("lowpass", 3000, 0.5, 0.08, 0.6, 0, 500, 0.05);
      case "hurt":
        for (let i = 0; i < 4; i++) tin(between(300, 700), 0.09, 0.12, i * 0.055);
        return burst("bandpass", 1100, 0.8, 0.24, 0.35, 0.08, 400, 0.02);
      case "gone":
        ring(880, 0.09, 0.9, "sine", 0.05, 220, 0.05);
        return n === 1 ? tin(260, 0.1, 0.3) : undefined;
      case "back":
        ring(260, 0.14, 0.11, "sine", 0, 900);
        return tin(1200, 0.04, 0.1, 0.06);
      case "stomp":
        ring(200, 0.18, 0.13, "triangle", 0, 90);
        return tin(640, 0.06, 0.09);
      case "bounce":
        ring(150, 0.14, 0.12, "triangle", 0, 420);
        return ring(420, 0.1, 0.3, "sine", 0.1, 240);
      case "blown":
        burst("bandpass", 1900, 0.8, 0.2, 0.3, 0, 500);
        return ring(500, 0.08, 0.3, "triangle", 0.02, 1500);
      case "crash":
        for (let i = 0; i < 6; i++) burst("bandpass", between(600, 2600), 4, 0.24, 0.07, i * 0.028);
        return burst("lowpass", 500, 0.7, 0.26, 0.2);
      case "wheel":
        // A ratchet, fast at first.
        for (let i = 0; i < 14; i++)
          burst("bandpass", 1700 + (i % 2) * 350, 7, 0.22, 0.025, 0.05 * i + 0.0025 * i * i);
        return ring(180, 0.04, 0.9, "triangle", 0, 110, 0.05);
      case "swoop":
        // Two hard calls of a jackdaw.
        for (let i = 0; i < 2; i++) {
          ring(1150, 0.06, 0.07, "sawtooth", i * 0.13, 720);
          burst("bandpass", 1900, 3, 0.12, 0.05, i * 0.13);
        }
        return;
      case "goal": {
        ducked = 3;
        for (const [midi, at, long] of KETTLE_TUNE) {
          ring(hertz(midi), 0.11, long + 0.1, "sine", at, hertz(midi), 0.02);
          tin(hertz(midi - 12), 0.035, long, at);
        }
        return burst("bandpass", 3000, 1, 0.07, 0.8, 1.4, 4500, 0.1);
      }
      case "button":
        return tin(880, 0.07, 0.07);
      case "warn":
        tin(740, 0.08, 0.12);
        return tin(587, 0.08, 0.16, 0.14);
    }
  };

  /** Birds, drips or bells, now and then. */
  const around = (): void => {
    if (level === "garden") {
      const f = between(2200, 3600);
      for (let i = Math.floor(between(2, 5)); i > 0; i--)
        ring(f * between(0.9, 1.1), 0.02, 0.07, "sine", i * 0.11, f * between(1.15, 1.5), 0.012);
      next = between(1.2, 4);
    } else if (level === "cellar") {
      const f = between(700, 1500);
      ring(f, 0.04, 0.09, "sine", 0, f * 1.9);
      ring(f * 1.9, 0.012, 0.12, "sine", 0.19);
      next = between(0.8, 3.5);
    } else {
      const f = hertz(62 + PENTATONIC[Math.floor(between(0, 5))]!);
      for (let i = 0; i < 2; i++) {
        ring(f, 0.022, 2.6, "sine", i * 1.3);
        ring(f * 2.4, 0.008, 1.2, "sine", i * 1.3);
      }
      next = between(8, 16);
    }
  };

  return {
    volume(sound, tune) {
      soundLoud = sound;
      musicLoud = tune;
      musicTarget = -1;
      if (ctx) sfx.gain.setTargetAtTime(sound, ctx.currentTime, 0.05);
    },
    play,
    update(dt, heard) {
      if (!ctx || ctx.state !== "running") return;
      const boiling = heard.boil > 0;
      if (!boiling) {
        boiled = 0;
        cooled = false;
      }
      ducked = Math.max(0, ducked - dt);
      const loud = musicLoud * (heard.paused ? 0.25 : ducked > 0 ? 0.2 : 1);
      if (loud !== musicTarget) {
        musicTarget = loud;
        music.gain.setTargetAtTime(loud, ctx.currentTime, 0.15);
      }
      const open = boiling && !heard.paused ? 9000 : 3200;
      if (open !== brightTarget) {
        brightTarget = open;
        bright.frequency.setTargetAtTime(open, ctx.currentTime, 0.2);
      }
      if (musicLoud > 0) sequencer.run(ctx.currentTime, boiling ? 1.22 : 1, emit);

      if (heard.paused) {
        set(slide, 0);
        set(steam, 0);
        set(ambience, 0);
        set(whistle, 0);
        set(drone, 0);
        return;
      }
      time += dt;

      // Small feet of tin; a full kettle sounds duller.
      const speed = Math.abs(heard.speed);
      if (heard.grounded && !heard.sliding && speed > 0.6) {
        paces += dt * speed * 0.75;
        if (paces >= 1) {
          paces %= 1;
          foot ^= 1;
          const f = 2100 - heard.water * 80 + foot * 260;
          ring(f, 0.028, 0.035, "triangle");
          burst("bandpass", f * 1.7, 5, 0.06, 0.02);
        }
      } else paces = 0.7;

      set(slide, heard.sliding ? 0.04 + Math.min(speed, 12) * 0.004 : 0);
      set(drone, Math.max(0, Math.min(1, heard.danger)) * 0.045, 0.2);
      if (level === "garden") set(ambience, 0.012);
      else if (level === "cellar") set(ambience, 0.03);
      else set(ambience, 0.05 + 0.025 * Math.sin(time * 0.37) * Math.sin(time * 0.13), 0.3);
      next -= dt;
      if (next <= 0) around();

      // The whistle rises, is held softly and falls away at the end.
      if (boiling && !cooled) {
        boiled += dt;
        const rise = Math.min(1, boiled / 1.8);
        const left = Math.min(1, heard.boil / 1.5);
        const f = 560 + 300 * rise - 260 * (1 - left);
        if (Math.abs(f - pitched) > 2) {
          pitched = f;
          whistleLow.frequency.setTargetAtTime(f, ctx.currentTime, 0.05);
          whistleHigh.frequency.setTargetAtTime(f * 1.5, ctx.currentTime, 0.05);
        }
        set(whistle, 0.035 * Math.min(1, boiled / 0.9) * left);
        set(steam, 0.014 * left);
      } else {
        set(whistle, 0, 0.12);
        set(steam, 0);
      }
    },
  };
}
