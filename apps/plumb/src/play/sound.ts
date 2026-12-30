/** Every sound is made here, nothing is loaded: wind in the threads, brass that creaks, small feet, and a music box. */
import { resumeSound } from "@vektor/shell";
import type { Event } from "../core/world";

export interface Sound {
  volume(sound: number, music: number): void;
  play(kind: Event["kind"] | "button", n?: number): void;
  /** `speed` of Pim's feet, `sway`: how fast the ground turns, 0..1; `done`: the lamp burns. */
  update(dt: number, heard: { speed: number; sway: number; done: boolean; paused: boolean }): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
const between = (a: number, b: number): number => a + Math.random() * (b - a);
/** A slow waltz in D: per bar a low note and three above, -1 rests. */
const BARS: readonly (readonly number[])[] = [
  [50, 66, 69, 74],
  [50, 66, 71, 69],
  [55, 67, 71, 74],
  [55, 71, 74, -1],
  [47, 66, 69, 73],
  [47, 69, 66, -1],
  [52, 67, 71, 76],
  [57, 73, 69, -1],
  [50, 74, 78, 81],
  [54, 78, 74, -1],
  [55, 74, 79, 78],
  [55, 74, 71, -1],
  [52, 71, 74, 76],
  [57, 73, 76, 73],
  [50, 74, 69, 66],
  [50, 74, -1, -1],
];
const BEAT = 0.46;

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let noise: AudioBuffer;
  let wind: GainNode;
  let windTone: BiquadFilterNode;
  let [loud, tune] = [0.8, 0.6];
  let [paces, time, beat, nextBeat, creak, target] = [0, 0, 0, 0, 1, -1];
  let foot = 0;
  let live = 0;

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -16;
    limit.connect(c.destination);
    sfx = c.createGain();
    sfx.gain.value = loud;
    sfx.connect(limit);
    music = c.createGain();
    music.gain.value = 0;
    music.connect(limit);
    // A little room for the music box.
    const echo = c.createDelay(1);
    echo.delayTime.value = 0.31;
    const less = c.createGain();
    less.gain.value = 0.3;
    music.connect(echo).connect(less).connect(limit);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = c.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    windTone = c.createBiquadFilter();
    windTone.type = "bandpass";
    windTone.frequency.value = 420;
    windTone.Q.value = 1.3;
    wind = c.createGain();
    wind.gain.value = 0;
    source.connect(windTone).connect(wind).connect(sfx);
    source.start();
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, start);

  const ring = (
    f: number,
    gain: number,
    long: number,
    type: OscillatorType = "sine",
    wait = 0,
    to = f,
    out = sfx,
  ): void => {
    if (!ctx || live > 40) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.02);
    live++;
    o.addEventListener("ended", () => live--);
  };
  const burst = (type: BiquadFilterType, f: number, gain: number, long: number, wait = 0): void => {
    if (!ctx || live > 40) return;
    const at = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(filter).connect(g).connect(sfx);
    s.start(at, Math.random());
    s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  };
  /** A tooth of the music box: the tone and what rings above it. */
  const pluck = (midi: number, gain: number, wait = 0): void => {
    const f = hertz(midi);
    ring(f, gain, 1.9, "sine", wait, f, music);
    ring(f * 3.01, gain * 0.22, 0.7, "sine", wait, f * 3.01, music);
    ring(f * 6.2, gain * 0.07, 0.16, "sine", wait, f * 6.2, music);
  };
  const squeak = (from: number, to: number, gain = 0.05, wait = 0): void => {
    ring(from, gain, 0.11, "triangle", wait, to);
    ring(from * 2, gain * 0.3, 0.09, "sine", wait, to * 2);
  };

  return {
    volume(sound, songs) {
      [loud, tune, target] = [sound, songs, -1];
      if (ctx) sfx.gain.setTargetAtTime(sound, ctx.currentTime, 0.05);
    },
    play(kind, n = 0) {
      if (!ctx) return;
      switch (kind) {
        case "button":
          ring(1240, 0.05, 0.09);
          break;
        case "hop":
          squeak(880, 1500);
          burst("bandpass", 900, 0.05, 0.09);
          break;
        case "land":
          ring(120, 0.18, 0.13, "sine", 0, 62);
          burst("lowpass", 700, 0.13, 0.1);
          break;
        case "lift":
          squeak(620, 1040, 0.06);
          burst("lowpass", 420, 0.12, 0.16);
          break;
        case "drop":
          ring(95, 0.16, 0.13, "sine", 0, 55);
          break;
        case "throw":
          squeak(740, 1700, 0.06);
          burst("bandpass", 620, 0.16, 0.24);
          break;
        case "bump":
          ring(110, Math.min(0.26, n * 0.035), 0.2, "sine", 0, 48);
          burst("lowpass", 460, Math.min(0.22, n * 0.03), 0.14);
          break;
        case "lost":
          // Far below, a soft fall into the clouds.
          ring(640, 0.05, 1.1, "sine", 0, 130);
          burst("lowpass", 300, 0.13, 0.9, 1);
          break;
        case "cut":
          for (let i = 0; i < 4; i++) burst("bandpass", 1500 + i * 260, 0.12, 0.05, i * 0.05);
          burst("lowpass", 520, 0.3, 0.8, 0.35);
          ring(150, 0.12, 0.9, "triangle", 0.2, 310);
          squeak(900, 1700, 0.06, 0.5);
          squeak(1100, 2000, 0.06, 0.65);
          break;
        case "light":
          burst("bandpass", 2400, 0.12, 0.35);
          [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => pluck(m, 0.13, 0.25 + i * 0.1));
          break;
        case "no":
          squeak(520, 360, 0.05);
          break;
        case "back":
          [81, 78, 74, 69].forEach((m, i) => ring(hertz(m), 0.05, 0.3, "sine", i * 0.055));
      }
    },
    update(dt, { speed, sway, done, paused }) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const want = tune * (paused ? 0.35 : 1);
      if (want !== target) {
        target = want;
        music.gain.setTargetAtTime(want, now, 0.2);
      }
      if (tune > 0) {
        if (nextBeat < now - 1) nextBeat = now + 0.1;
        while (nextBeat < now + 0.15) {
          const bar = BARS[Math.floor(beat / 6) % BARS.length]!;
          const [k, wait] = [beat % 6, nextBeat - now];
          if (k === 0) {
            pluck(bar[0]!, 0.1, wait);
            pluck(bar[0]! + 12, 0.045, wait);
          }
          const note = k % 2 === 0 ? bar[1 + k / 2]! : -1;
          if (note > 0) pluck(note, 0.085, wait);
          // Once the lamp burns a second voice comes in.
          const second = done && k % 2 ? (bar[1 + ((k + 1) >> 1)] ?? -1) : -1;
          if (second > 0) pluck(second + 12, 0.035, wait); // prettier-ignore
          beat++;
          nextBeat += BEAT / 2;
        }
      }
      time += dt;
      const gust = 0.5 + 0.5 * Math.sin(time * 0.37) * Math.sin(time * 0.13 + 1);
      wind.gain.setTargetAtTime(paused ? 0.02 : 0.035 + 0.05 * gust + 0.06 * sway, now, 0.2);
      windTone.frequency.setTargetAtTime(330 + 260 * gust + 200 * sway, now, 0.2);
      if (paused) return;
      if (speed > 0.4) {
        paces += dt * speed * 0.95;
        if (paces >= 1) {
          paces %= 1;
          foot ^= 1;
          ring(210 + foot * 40, 0.035, 0.05, "triangle", 0, 120);
          burst("highpass", 2600 + foot * 500, 0.022, 0.05);
        }
      } else paces = 0.7;
      // Brass on brass, the more it turns.
      creak -= dt * (0.15 + 3.4 * sway);
      if (creak <= 0) {
        creak = between(0.7, 1.4);
        const f = between(330, 520);
        ring(f, 0.012 + 0.02 * sway, 0.4, "sawtooth", 0, f * between(0.86, 1.16));
        ring(f * 2.76, 0.012, 0.7);
      }
    },
  };
}
