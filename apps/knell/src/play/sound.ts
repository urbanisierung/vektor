/**
 * Every sound is made here, nothing is loaded. Bells are computed once from their partials and played at any pitch. Whoever strikes is
 * heard from where it stands; the last stroke of its count sounds fuller than those before it, a cracked bell sour.
 */
import { buzz, resumeSound } from "@vektor/shell";
import type { District } from "../core/map";
import { FOES, type Kind, type Tone } from "../core/tuning";
import type { Happening, World } from "../core/world";

export interface Heard {
  world: World;
  playing: boolean;
  /** Behind the title, or at the end. */
  home: boolean;
  /** Where the camera looks: its right, x and z. */
  rightX: number;
  rightZ: number;
  district: District;
  high: boolean;
}
export interface Sound {
  volume(sound: number, music: number): void;
  button(what: "button" | "cast" | "no"): void;
  play(e: Happening, heard: Heard): void;
  update(heard: Heard, dt: number): void;
  /** One of the three endings. */
  ending(which: "still" | "ring" | "peal"): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Partials of a bell: times the strike note, how loud, seconds. */
type Partial3 = readonly [ratio: number, loud: number, long: number];
const TRUE_BELL: readonly Partial3[] = [[0.5, 0.5, 3.4], [1, 0.75, 2.4], [1.004, 0.3, 2.2], [1.19, 0.55, 1.7], [1.5, 0.3, 1.2], [2, 0.65, 1.3], [2.52, 0.24, 0.7], [3.01, 0.2, 0.5], [4.07, 0.15, 0.3], [5.3, 0.09, 0.16]]; // prettier-ignore
const CRACKED: readonly Partial3[] = [[0.53, 0.5, 0.9], [1, 0.6, 0.8], [1.06, 0.55, 0.7], [1.41, 0.5, 0.6], [1.48, 0.4, 0.5], [2.13, 0.45, 0.4], [2.9, 0.4, 0.3], [3.37, 0.3, 0.24], [4.71, 0.24, 0.16]]; // prettier-ignore
const SMALL_BELL: readonly Partial3[] = [
  [1, 0.7, 1.5],
  [2.01, 0.5, 0.9],
  [2.76, 0.35, 0.5],
  [5.4, 0.2, 0.2],
];
const BASE = 220;
/** Notes of each district, from low to high: what drifts through the air there. */
const MODES: Readonly<Record<District, readonly number[]>> = {
  quays: [50, 57, 60, 62, 65, 69, 74],
  sluice: [45, 52, 53, 57, 60, 64, 65],
  garth: [53, 60, 64, 67, 69, 72, 76],
  nave: [48, 55, 56, 60, 63, 67, 68],
  crown: [50, 57, 62, 66, 69, 73, 78],
};
interface Theme {
  /** Seconds of a sixteenth. */
  step: number;
  /** Bars: bass note and the notes above it. */
  bars: readonly (readonly number[])[];
  /** Sixteenths of the drum, and of the figure: steps through the bar's notes, -1 rests. */
  drum: string;
  figure: readonly number[];
  bells: string;
}
const THEMES: Readonly<Record<string, Theme>> = {
  osmund: { step: 60 / 76 / 4, bars: [[38, 50, 53, 57], [36, 48, 53, 55], [34, 46, 50, 53], [33, 45, 49, 52]], drum: "x.....x.x.......", figure: [0, -1, -1, 1, -1, -1, 2, -1, 1, -1, -1, 0, -1, -1, 1, -1], bells: "x.......x......." }, // prettier-ignore
  merrow: { step: 60 / 104 / 4, bars: [[33, 45, 52, 53], [33, 45, 51, 53], [29, 45, 48, 53], [31, 46, 50, 53]], drum: "x..x..x.x..x..x.", figure: [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 2, 1, 2], bells: "..........x....." }, // prettier-ignore
  prime: { step: 60 / 96 / 4, bars: [[41, 53, 57, 60], [36, 52, 55, 60], [38, 50, 57, 62], [34, 50, 53, 58]], drum: "x...x.x.x...x.x.", figure: [2, -1, 1, -1, 0, -1, 1, -1, 2, -1, 0, -1, 1, 2, 1, 0], bells: "x..x..x...x..x.." }, // prettier-ignore
  cantor: { step: 60 / 88 / 4, bars: [[36, 48, 51, 55], [32, 48, 51, 56], [34, 46, 53, 58], [31, 47, 50, 55]], drum: "x.......x.x.....", figure: [0, 1, 2, -1, 0, 1, 2, -1, 0, 1, 2, -1, 2, 1, 0, -1], bells: "x..............." }, // prettier-ignore
  ashlar: { step: 60 / 112 / 4, bars: [[38, 50, 54, 57], [35, 50, 54, 59], [31, 47, 50, 55], [33, 49, 52, 57], [38, 50, 53, 57], [34, 50, 53, 58], [31, 46, 50, 55], [33, 45, 49, 52]], drum: "x..x..x.x..x.x..", figure: [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 1, 2, 1], bells: "x.....x.....x..." }, // prettier-ignore
};
const TONE_NOTES: Readonly<Record<Tone, readonly number[]>> = { peal: [74, 69, 66, 62], lull: [57, 60, 64], drone: [38, 45, 50], echo: [69, 81], warmth: [60, 64, 67, 72], call: [50, 62] }; // prettier-ignore
const { max, min, hypot, random, floor, abs } = Math;

const render = (c: AudioContext, partials: readonly Partial3[], long: number): AudioBuffer => {
  const rate = 22_050;
  const buffer = c.createBuffer(1, floor(rate * long), rate);
  const data = buffer.getChannelData(0);
  for (const [ratio, much, lasts] of partials) {
    // A turning pointer instead of a sine for every sample.
    const w = (2 * Math.PI * BASE * ratio) / rate;
    const [cw, sw, fade] = [Math.cos(w), Math.sin(w), Math.exp(-4.6 / (lasts * rate))];
    let [re, im] = [0, much * 0.22];
    for (let i = 0; i < data.length; i++) {
      data[i] = data[i]! + re;
      const a = (re * cw + im * sw) * fade;
      im = (im * cw - re * sw) * fade;
      re = a;
    }
  }
  // The blow itself, and no click at the end.
  for (let i = 0; i < rate * 0.012; i++)
    data[i] = data[i]! + (random() - 0.5) * 0.5 * (1 - i / (rate * 0.012));
  for (let i = 0; i < 400; i++) data[data.length - 1 - i] = data[data.length - 1 - i]! * (i / 400);
  return buffer;
};
export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let hall: GainNode;
  let noise: AudioBuffer;
  const bells: Record<"true" | "cracked" | "small", AudioBuffer | null> = {
    true: null,
    cracked: null,
    small: null,
  };
  let drone: { gain: GainNode; filter: BiquadFilterNode; voices: OscillatorNode[] } | null = null;
  let wash: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  let [loud, tune, live] = [0.8, 0.6, 0];
  let [step, next, drift, walked, lastX, lastZ] = [0, 0, 2, 0, 0, 0];
  const last = new Map<string, number>();

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.ratio.value = 8;
    limit.connect(c.destination);
    sfx = c.createGain();
    sfx.gain.value = loud;
    sfx.connect(limit);
    music = c.createGain();
    music.gain.value = tune;
    music.connect(limit);
    // A hall of stone: noise that dies away.
    const length = floor(c.sampleRate * 2.6);
    const room = c.createBuffer(2, length, c.sampleRate);
    for (const side of [0, 1]) {
      const data = room.getChannelData(side);
      let low = 0;
      for (let i = 0; i < length; i++) {
        low += (random() * 2 - 1 - low) * (0.5 - 0.38 * (i / length));
        data[i] = low * (1 - i / length) ** 3.2;
      }
    }
    const convolver = c.createConvolver();
    convolver.buffer = room;
    hall = c.createGain();
    hall.gain.value = 0.55;
    hall.connect(convolver).connect(limit);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    bells.true = render(c, TRUE_BELL, 3.4);
    bells.small = render(c, SMALL_BELL, 1.4);
    bells.cracked = render(c, CRACKED, 1);
    // A low hum that is always there, and water far above.
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 240;
    const gain = c.createGain();
    gain.gain.value = 0;
    filter.connect(gain).connect(music);
    gain.connect(hall);
    const voices = [0, 7, 12.06].map((up, i) => {
      const o = c.createOscillator();
      o.type = i === 2 ? "triangle" : "sawtooth";
      o.frequency.value = hertz(38 + up);
      const g = c.createGain();
      g.gain.value = [0.16, 0.07, 0.09][i]!;
      o.connect(g).connect(filter);
      o.start();
      return o;
    });
    drone = { gain, filter, voices };
    const s = c.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 300;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g).connect(sfx);
    s.start();
    wash = { gain: g, filter: f };
    next = c.currentTime + 0.1;
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, start);

  /** Where it comes from, and how far: what everything after this goes through. */
  let [pan, near] = [0, 1];
  const out = (gain: number, wet: number, to: AudioNode): GainNode => {
    const g = ctx!.createGain();
    g.gain.value = gain * near;
    if (abs(pan) > 0.05) {
      const p = ctx!.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(to);
    } else g.connect(to);
    if (wet > 0) {
      const w = ctx!.createGain();
      w.gain.value = wet;
      g.connect(w).connect(hall);
    }
    return g;
  };
  const ring = (
    kind: keyof typeof bells,
    f: number,
    gain: number,
    wait = 0,
    wet = 0.5,
    long = 9,
    to: AudioNode = sfx,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 60) return;
    const at = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = bells[kind];
    s.playbackRate.value = f / BASE;
    const g = out(gain, wet, to);
    const e = ctx.createGain();
    e.gain.setValueAtTime(1, at);
    if (long < 9) e.gain.exponentialRampToValueAtTime(0.001, at + long);
    s.connect(e).connect(g);
    s.start(at);
    if (long < 9) s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  };
  const tone = (
    f: number,
    gain: number,
    long: number,
    type: OscillatorType = "sine",
    wait = 0,
    to = f,
    wet = 0.1,
    into: AudioNode = sfx,
    soft = 0.005,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 60) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const e = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    e.gain.setValueAtTime(0, at);
    e.gain.linearRampToValueAtTime(1, at + soft);
    e.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(e).connect(out(gain, wet, into));
    o.start(at);
    o.stop(at + long + 0.02);
    live++;
    o.addEventListener("ended", () => live--);
  };
  const hiss = (
    type: BiquadFilterType,
    f: number,
    gain: number,
    long: number,
    wait = 0,
    to = f,
    wet = 0.15,
    soft = 0.004,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 60) return;
    const at = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.setValueAtTime(f, at);
    if (to !== f) b.frequency.exponentialRampToValueAtTime(to, at + long);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, at);
    e.gain.linearRampToValueAtTime(1, at + soft);
    e.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b)
      .connect(e)
      .connect(out(gain, wet, sfx));
    s.start(at, random() * 0.9);
    s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  };
  const place = (h: Heard, x: number, z: number): number => {
    const [dx, dz] = [x - h.world.x, z - h.world.z];
    const far = hypot(dx, dz);
    pan = far < 0.8 ? 0 : max(-0.85, min(0.85, (dx * h.rightX + dz * h.rightZ) / max(2, far)));
    near = min(1, 5 / (far + 1.5));
    return far;
  };
  const here = (): void => {
    pan = 0;
    near = 1;
  };
  const thud = (much: number): void => {
    tone(92, 0.55 * much, 0.24, "sine", 0, 38);
    hiss("lowpass", 900, 0.34 * much, 0.16, 0, 220);
  };
  const clank = (much: number): void => {
    ring("small", 520 + random() * 90, 0.3 * much, 0, 0.3, 0.35);
    hiss("highpass", 3200, 0.1 * much, 0.06);
  };
  return {
    volume(a, b) {
      loud = a;
      tune = b;
      if (!ctx) return;
      sfx.gain.value = a;
      music.gain.value = b;
    },
    button(what) {
      here();
      if (what === "button") ring("small", 660, 0.07, 0, 0.2, 0.3);
      else if (what === "no") tone(130, 0.16, 0.16, "triangle", 0, 98);
      else {
        hiss("lowpass", 1400, 0.12, 0.5, 0, 300, 0.4);
        ring("true", 330, 0.22, 0.08, 0.7);
        ring("small", 990, 0.09, 0.2, 0.6);
      }
    },
    ending(which) {
      here();
      if (which === "still") {
        ring("true", hertz(38), 0.8, 0, 0.9);
        hiss("lowpass", 90, 0.5, 7, 1.5, 500, 0.6, 3);
      } else {
        const notes = which === "peal" ? [86, 85, 83, 81, 79, 78, 76, 74] : [38, 38, 38, 38];
        const gap = which === "peal" ? 0.27 : 1.9;
        for (let round = 0; round < (which === "peal" ? 4 : 1); round++)
          notes.forEach((_, i) => {
            // The method changes: every round two of them have swapped.
            const n =
              which === "peal"
                ? notes[round % 2 ? (i % 2 ? i - 1 : min(notes.length - 1, i + 1)) : i]!
                : notes[i]!;
            ring(
              "true",
              hertz(n),
              which === "peal" ? 0.2 : 0.6,
              0.6 + (round * notes.length + i) * gap,
              0.8,
            );
          });
      }
    },
    play(e, h) {
      if (!ctx) return;
      const { what, n, foe } = e;
      const kind: Kind | null = foe?.kind ?? null;
      const far = place(h, e.x, e.z);
      // Too many of the same at once are one.
      const now = ctx.currentTime;
      if (now - (last.get(what) ?? -1) < 0.025 && what !== "beat" && what !== "still") return;
      last.set(what, now);
      switch (what) {
        case "beat": {
          if (far > 26 || !kind) return;
          const { note, boss } = FOES[kind];
          const cracked = foe!.now?.cracked ?? false;
          const toll = n >= 1;
          near = min(1, 7 / (far + 1.5));
          const much = (boss ? 0.62 : 0.42) * (toll ? 1 : 0.42 + 0.22 * n);
          ring(
            cracked ? "cracked" : note > 700 ? "small" : "true",
            note,
            much,
            0,
            toll ? 0.7 : 0.3,
            toll ? 9 : 0.55,
          );
          if (toll) ring(cracked ? "cracked" : "small", note * 2, much * 0.4, 0, 0.5, 0.7);
          return;
        }
        case "swing":
          here();
          hiss("bandpass", 420 + n * 60, 0.13 + n * 0.07, 0.2 + n * 0.04, 0, 1500, 0.1, 0.07);
          return;
        case "hit":
          thud(0.55 + n * 0.22);
          clank(0.6 + n * 0.25);
          buzz(12 + n * 8);
          return;
        case "clang":
          clank(1.6);
          ring("cracked", 330, 0.3, 0, 0.4, 0.5);
          return;
        case "still": {
          here();
          const f = kind ? FOES[kind].note : 330;
          // The toll that did not come, as what it could have been.
          ring("true", f, 0.55, 0, 0.9);
          ring("true", f * 1.5, 0.26, 0.05, 0.9);
          ring("small", f * 4 > 2400 ? 2400 : f * 4, 0.16, 0.02, 0.8);
          hiss("highpass", 5200, 0.09, 0.4, 0, 9000, 0.6);
          tone(60, 0.5, 0.22, "sine", 0, 40);
          buzz(35);
          return;
        }
        case "back":
          here();
          ring("true", 660, 0.4, 0, 0.8);
          ring("small", 1320, 0.2, 0.03, 0.6);
          buzz(25);
          return;
        case "hush":
          for (const [i, k] of [1, 1.25, 1.5, 2].entries()) ring("small", (kind ? FOES[kind].note : 330) * k * (kind === "choirling" ? 1 : 2), 0.13, 0.08 + i * 0.07, 0.9); // prettier-ignore
          return;
        case "knell":
          thud(1.3);
          ring("true", 98, 0.85, 0, 1);
          ring("true", 196, 0.35, 0.01, 0.9);
          buzz(60);
          return;
        case "hurt":
          here();
          thud(0.9);
          hiss("bandpass", 700, 0.2, 0.18, 0.01, 320);
          tone(190, 0.12, 0.3, "sawtooth", 0.02, 90);
          buzz(45);
          return;
        case "ward":
          here();
          ring("true", 147, 0.5, 0, 0.9);
          return;
        case "dodge":
          here();
          hiss("lowpass", 700, 0.2, 0.26, 0, 240, 0.1, 0.05);
          hiss("bandpass", 2400, 0.05, 0.16, 0.12, 1300);
          return;
        case "slip":
          here();
          hiss("highpass", 2600, 0.07, 0.35, 0, 7000, 0.5, 0.1);
          return;
        case "empty":
          here();
          tone(110, 0.14, 0.14, "triangle", 0, 82);
          return;
        case "charged":
          here();
          ring("small", 880, 0.16, 0, 0.6);
          return;
        case "drink":
          here();
          for (let i = 0; i < 4; i++)
            tone(240 + i * 70, 0.12, 0.09, "sine", i * 0.09, 330 + i * 80);
          ring("small", 784, 0.14, 0.4, 0.7);
          return;
        case "tone": {
          here();
          const notes = TONE_NOTES[e.id as Tone] ?? [62];
          notes.forEach((m, i) =>
            ring("true", hertz(m), 0.34, i * (e.id === "drone" ? 0 : 0.07), 0.9),
          );
          return;
        }
        case "bell":
          for (const [i, m] of [50, 57, 62, 66].entries()) ring("true", hertz(m), 0.4, i * 0.12, 1);
          buzz(40);
          return;
        case "boom":
          tone(70, 0.6 * min(1, 0.4 + abs(n) * 0.3), 0.4, "sine", 0, 30, 0.3);
          hiss("lowpass", 600, 0.4 * min(1, 0.4 + abs(n) * 0.3), 0.4, 0, 90, 0.4);
          return;
        case "wave":
          hiss("lowpass", 300, 0.35, 1.1, 0, 1200, 0.4, 0.1);
          return;
        case "shot":
          hiss("bandpass", 900, 0.16, 0.4, 0, 2200, 0.3, 0.05);
          return;
        case "call":
          for (const [i, m] of [72, 76, 79].entries()) ring("small", hertz(m), 0.22, i * 0.09, 0.8);
          return;
        case "alert":
          if (kind && !foe!.row.boss) ring("small", FOES[kind].note * 2, 0.1, 0, 0.6, 0.4);
          return;
        case "foedown":
          ring("cracked", (kind ? FOES[kind].note : 220) * 0.75, 0.32, 0.06, 0.7);
          for (let i = 0; i < 4; i++)
            ring("small", 500 + random() * 900, 0.08, 0.15 + i * 0.09 + random() * 0.05, 0.4, 0.3);
          return;
        case "fall":
          here();
          for (const [i, m] of [50, 45, 41, 38].entries()) ring("true", hertz(m), 0.4, i * 0.55, 1);
          return;
        case "wake":
          here();
          ring("true", hertz(62), 0.2, 0, 1);
          return;
        case "bossup":
          here();
          ring("true", hertz(33), 0.8, 0, 1);
          hiss("lowpass", 200, 0.3, 1.6, 0, 900, 0.5, 0.5);
          return;
        case "bossdown":
          here();
          for (const [i, m] of [38, 50, 57, 62, 66, 69, 74].entries())
            ring("true", hertz(m), 0.42 - i * 0.03, 0.25 + i * 0.32, 1);
          buzz(120);
          return;
        case "phase":
          ring("true", hertz(36), 0.7, 0, 1);
          ring("cracked", hertz(48), 0.4, 0.1, 0.8);
          return;
        case "splash":
          hiss("bandpass", n ? 700 : 1100, n ? 0.4 : 0.07, n ? 0.8 : 0.25, 0, 400, 0.35);
          return;
        case "surface":
          hiss("lowpass", 500, 0.5, 1, 0, 2600, 0.4, 0.05);
          tone(58, 0.4, 0.7, "sawtooth", 0, 44, 0.5);
          return;
        case "door":
          if (n === 2) {
            thud(1.4);
            for (let i = 0; i < 6; i++)
              hiss("lowpass", 500 + random() * 700, 0.2, 0.14, 0.05 + i * 0.07);
          } else {
            tone(74, 0.2, 1.1, "sawtooth", 0, 58, 0.5, sfx, 0.1);
            if (n === 1)
              for (const [i, m] of [50, 57, 62].entries())
                ring("true", hertz(m), 0.35, i * 0.25, 1);
            else clank(1);
          }
          return;
        case "shut":
          thud(0.5);
          if (h.world.near?.no?.startsWith("Hums")) ring("true", hertz(46), 0.3, 0.05, 1);
          return;
        case "lift":
          clank(1.2);
          tone(62, 0.16, 1, "sawtooth", 0, 70, 0.4, sfx, 0.1);
          return;
        case "lit":
          here();
          hiss("lowpass", 260, 0.5, 1.4, 0, 1800, 0.5, 0.15);
          for (const [i, m] of [50, 57, 62, 69].entries())
            ring("true", hertz(m), 0.3, 0.2 + i * 0.16, 1);
          return;
        case "rest":
          here();
          hiss("bandpass", 500, 0.1, 0.8, 0, 900, 0.4, 0.2);
          ring("true", hertz(57), 0.2, 0.1, 1);
          return;
        case "take":
        case "name":
          here();
          for (const [i, m] of (what === "name" ? [74, 78, 81, 86] : [62, 69, 74]).entries())
            ring("small", hertz(m), 0.2, i * 0.09, 0.8);
          return;
        case "read":
        case "talk":
          here();
          tone(330, 0.05, 0.1, "triangle", 0, 392);
          return;
        case "step":
          return;
        default:
      }
    },
    update(h, dt) {
      if (!ctx || !drone || !wash) return;
      const at = ctx.currentTime;
      const { world: w } = h;
      here();
      // Steps, one for each stretch of ground.
      if (h.playing) {
        const by = hypot(w.x - lastX, w.z - lastZ);
        if (by < 1 && w.act === "free") walked += by;
        if (walked > (w.running ? 1.65 : 1.05)) {
          walked = 0;
          const stony = h.district === "garth" || h.high ? 0.7 : 1;
          hiss("lowpass", 520 + random() * 180, 0.11 * (w.running ? 1.5 : 1), 0.09, 0, 180);
          hiss("bandpass", 2600, 0.022 * stony, 0.1, 0.02, 1500);
        }
      }
      lastX = w.x;
      lastZ = w.z;
      const boss = h.playing ? w.boss : null;
      const glide = (p: AudioParam, v: number, k = 0.8): void => void p.setTargetAtTime(v, at, k);
      const mode = MODES[h.district];
      glide(drone.gain.gain, boss ? 0.12 : h.playing ? 0.3 : 0.34);
      glide(drone.filter.frequency, (h.high ? 420 : 210) + (w.life < 30 && h.playing ? -80 : 0));
      drone.voices.forEach((o, i) =>
        glide(o.frequency, hertz(mode[0]! - 12 + [0, 7, 12.06][i]!), 1.5),
      );
      glide(wash.gain.gain, h.high ? 0.05 : 0.09);
      glide(wash.filter.frequency, h.high ? 900 : 260);
      // Bells that drift, far off.
      if (!boss && (drift -= dt) <= 0) {
        drift = 1.6 + random() * 4.5;
        const m = mode[1 + floor(random() * (mode.length - 1))]!;
        pan = random() * 1.4 - 0.7;
        ring("true", hertz(m), 0.075 + random() * 0.05, 0, 1.6, 9, music);
        if (random() < 0.45) ring("true", hertz(mode[1 + floor(random() * (mode.length - 1))]!), 0.06, 0.45 + random() * 0.5, 1.6, 9, music); // prettier-ignore
        here();
      }
      const theme = boss ? THEMES[boss] : null;
      if (!theme) {
        step = 0;
        next = max(next, at + 0.35);
        return;
      }
      const phase = max(0, w.foes.find((f) => f.boss)?.phase ?? 0);
      if (next < at - 0.2) next = at + 0.05;
      while (next < at + 0.12) {
        const wait = next - at;
        const beat = step % 16;
        const bar = theme.bars[floor(step / 16) % theme.bars.length]!;
        if (theme.drum[beat] === "x") {
          tone(beat === 0 ? 78 : 66, 0.34, 0.26, "sine", wait, 34, 0.15, music);
        }
        if (beat % 8 === 0)
          tone(
            hertz(bar[0]!),
            0.13,
            theme.step * 7.5,
            "sawtooth",
            wait,
            hertz(bar[0]!),
            0.2,
            drone.filter,
            0.03,
          );
        const f = theme.figure[beat]!;
        if (f >= 0)
          tone(
            hertz(bar[1 + f]!),
            0.055,
            theme.step * 1.7,
            "triangle",
            wait,
            hertz(bar[1 + f]!),
            0.35,
            music,
          );
        if (f >= 0 && phase > 0)
          tone(
            hertz(bar[1 + f]! + 12),
            0.028,
            theme.step * 1.3,
            "square",
            wait,
            hertz(bar[1 + f]! + 12),
            0.4,
            music,
          );
        if (theme.bells[beat] === "x")
          ring(
            "true",
            hertz(bar[1 + ((floor(step / 16) + beat) % 3)]! + 12),
            0.1,
            wait,
            0.9,
            1.6,
            music,
          );
        if (phase > 1 && beat % 4 === 2)
          tone(
            hertz(bar[3]! + 12),
            0.03,
            theme.step * 3,
            "sawtooth",
            wait,
            hertz(bar[3]! + 12),
            0.5,
            music,
            0.02,
          );
        step++;
        next += theme.step;
      }
    },
  };
}
