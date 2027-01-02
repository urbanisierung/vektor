/**
 * Every sound is made here, nothing is loaded. The sea never stops: two slow swells of noise, louder the nearer it is. The music comes and
 * goes in phrases with long rests between them, as somebody would play who also has something else to do.
 */
import { buzz, resumeSound } from "@vektor/shell";
import { B } from "../core/blocks";
import type { What } from "../core/world";

export interface Heard {
  playing: boolean;
  /** 0..1 */
  night: number;
  storm: number;
  /** 0 far from the sea, 1 beside it. */
  sea: number;
  below: boolean;
  /** Under a roof. */
  inside: number;
  /** Something with claws is near. */
  danger: boolean;
  /** The night of the great tide. */
  great: boolean;
}
export type Cue = What | "button" | "open" | "thunder" | "slot";
export interface Sound {
  volume(sound: number, music: number): void;
  /** `far`: metres from the ear. */
  play(what: Cue, n?: number, far?: number): void;
  update(heard: Heard, dt: number): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Phrases in three-four time: chord (bass and three above), then six notes of the tune, 0 rests. */
type Bar = readonly [number, readonly [number, number, number], readonly number[]];
const DAY: readonly (readonly Bar[])[] = [
  [
    [38, [57, 62, 66], [74, 0, 78, 0, 76, 0]],
    [43, [59, 62, 67], [74, 0, 71, 0, 0, 0]],
    [38, [57, 62, 66], [69, 0, 74, 0, 76, 78]],
    [45, [57, 61, 64], [76, 0, 0, 0, 0, 0]],
    [43, [59, 62, 67], [79, 0, 78, 0, 74, 0]],
    [38, [57, 62, 66], [78, 0, 74, 0, 69, 0]],
    [40, [55, 59, 64], [71, 0, 74, 0, 73, 0]],
    [38, [57, 62, 66], [74, 0, 0, 0, 0, 0]],
  ],
  [
    [35, [59, 62, 66], [66, 0, 71, 0, 74, 0]],
    [43, [59, 62, 67], [74, 0, 73, 71, 0, 0]],
    [38, [57, 62, 66], [69, 0, 74, 0, 78, 0]],
    [45, [57, 61, 64], [76, 0, 73, 0, 0, 0]],
    [35, [59, 62, 66], [74, 0, 78, 0, 81, 0]],
    [43, [59, 62, 67], [79, 0, 78, 0, 74, 0]],
    [45, [57, 61, 64], [76, 0, 74, 0, 73, 0]],
    [38, [57, 62, 66], [74, 0, 0, 0, 69, 0]],
  ],
  [
    [43, [55, 59, 62], [0, 0, 74, 76, 78, 0]],
    [38, [57, 62, 66], [81, 0, 78, 0, 0, 0]],
    [43, [59, 62, 67], [79, 78, 76, 0, 74, 0]],
    [45, [57, 61, 64], [76, 0, 0, 0, 0, 0]],
    [35, [54, 59, 62], [74, 0, 73, 0, 71, 0]],
    [43, [55, 59, 62], [71, 0, 69, 0, 67, 0]],
    [45, [57, 61, 64], [69, 0, 73, 0, 76, 0]],
    [38, [57, 62, 66], [74, 0, 0, 0, 0, 0]],
  ],
];
const NIGHT: readonly (readonly Bar[])[] = [
  [
    [35, [54, 59, 62], [66, 0, 0, 0, 0, 71]],
    [33, [57, 61, 64], [69, 0, 0, 0, 0, 0]],
    [31, [55, 59, 62], [66, 0, 0, 0, 62, 0]],
    [33, [57, 61, 64], [64, 0, 0, 0, 0, 0]],
    [35, [54, 59, 62], [71, 0, 0, 0, 74, 0]],
    [30, [54, 57, 61], [73, 0, 0, 0, 69, 0]],
    [31, [55, 59, 62], [71, 0, 0, 0, 0, 0]],
    [35, [54, 59, 62], [66, 0, 0, 0, 0, 0]],
  ],
  [
    [28, [55, 59, 64], [71, 0, 0, 67, 0, 0]],
    [35, [54, 59, 62], [66, 0, 0, 0, 0, 0]],
    [31, [55, 59, 62], [62, 0, 0, 67, 0, 0]],
    [30, [54, 58, 61], [66, 0, 0, 0, 0, 0]],
  ],
];
const EIGHTH = 0.31;

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let muffle: BiquadFilterNode;
  let noise: AudioBuffer;
  let swells: { gain: GainNode; filter: BiquadFilterNode; slow: number; phase: number }[] = [];
  let wind: GainNode;
  let windPitch: BiquadFilterNode;
  let echo: GainNode;
  let [loud, tune, live, clock] = [0.8, 0.6, 0, 0];
  let [phrase, bar, next, quiet, chirp, gull, plink, beat] = [null as readonly Bar[] | null, 0, 0, 14, 3, 8, 5, 0]; // prettier-ignore
  let turn = 0;
  const last = new Map<string, number>();

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.connect(c.destination);
    muffle = c.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 16000;
    muffle.connect(limit);
    sfx = c.createGain();
    sfx.gain.value = loud;
    sfx.connect(muffle);
    music = c.createGain();
    music.gain.value = tune;
    music.connect(limit);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // A small room for the music: four late, dull copies.
    echo = c.createGain();
    echo.gain.value = 0.5;
    for (const [time, back] of [
      [0.137, 0.42],
      [0.211, 0.4],
      [0.307, 0.36],
      [0.463, 0.3],
    ] as const) {
      // prettier-ignore
      const delay = c.createDelay(1);
      delay.delayTime.value = time;
      const dull = c.createBiquadFilter();
      dull.type = "lowpass";
      dull.frequency.value = 2300;
      const less = c.createGain();
      less.gain.value = back;
      echo.connect(delay).connect(dull).connect(less);
      less.connect(delay);
      less.connect(music);
    }
    const loop = (type: BiquadFilterType, f: number, q: number): [GainNode, BiquadFilterNode] => {
      const s = c.createBufferSource();
      s.buffer = noise;
      s.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = f;
      filter.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(filter).connect(g).connect(sfx);
      s.start(0, Math.random() * 2);
      return [g, filter];
    };
    swells = [
      [430, 0.61, 0],
      [780, 0.43, 2],
    ].map(([f, slow, phase]) => {
      const [gain, filter] = loop("lowpass", f!, 0.4);
      return { gain, filter, slow: slow!, phase: phase! };
    });
    [wind, windPitch] = loop("bandpass", 420, 1.6);
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, start);

  const tone = (
    f: number,
    gain: number,
    long: number,
    type: OscillatorType = "sine",
    wait = 0,
    to = f,
    soft = 0.005,
    out: AudioNode = sfx,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 60) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + soft);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(long, soft + 0.02));
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.05);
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
    q = 0.8,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 60) return;
    const at = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, at);
    if (to !== f) filter.frequency.exponentialRampToValueAtTime(to, at + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(filter).connect(g).connect(sfx);
    s.start(at, Math.random());
    s.stop(at + long + 0.03);
    live++;
    s.addEventListener("ended", () => live--);
  };
  /** A bell: its overtones are not whole numbers. */
  const strike = (f: number, gain: number, long: number, wait = 0, out?: AudioNode): void => {
    for (const [k, g, l] of [[0.5, 0.5, 1], [1, 1, 0.8], [1.19, 0.5, 0.6], [1.5, 0.35, 0.5], [2, 0.5, 0.45], [2.74, 0.2, 0.25], [3.8, 0.12, 0.15]] as const) tone(f * k, gain * g, long * l, "sine", wait, f * k, 0.004, out ?? sfx); // prettier-ignore
  };
  /** A plucked string, for the tune. */
  const pluck = (midi: number, gain: number, long: number, wait: number): void => {
    for (const out of [music, echo]) {
      const g = out === echo ? gain * 0.5 : gain;
      tone(hertz(midi), g, long, "triangle", wait, hertz(midi), 0.004, out);
      if (out === music) tone(hertz(midi) * 2.003, g * 0.3, long * 0.4, "sine", wait, hertz(midi) * 2.003, 0.003, out); // prettier-ignore
    }
  };
  /** Steps, blows and thuds by what the ground is made of. */
  const ground = (block: number, gain: number, heavy: number): void => {
    const r = 0.9 + Math.random() * 0.2;
    if (block === B.sand || block === B.shingle) {
      hiss("bandpass", (block === B.sand ? 1500 : 2600) * r, gain, 0.09 + heavy * 0.1, 0, 700, 0.7);
      if (block === B.shingle) hiss("highpass", 4200, gain * 0.5, 0.05, 0.03);
    } else if (
      block === B.turf ||
      block === B.soil ||
      block === B.clay ||
      block === B.polder ||
      block === B.thatch
    ) {
      // prettier-ignore
      hiss("lowpass", 820 * r, gain * 1.5, 0.08 + heavy * 0.09, 0, 260);
      if (heavy) tone(110 * r, gain * 0.9, 0.11, "sine", 0, 62);
    } else if (block === B.plank || block === B.dike || block >= B.lamp) {
      tone(215 * r, gain * 0.9, 0.07 + heavy * 0.06, "triangle", 0, 130);
      hiss("bandpass", 900 * r, gain * 0.6, 0.04);
    } else {
      tone(560 * r, gain * 0.35, 0.04 + heavy * 0.03, "square", 0, 300);
      hiss("bandpass", 2300 * r, gain * 0.9, 0.045 + heavy * 0.05, 0, 1200, 1.4);
      if (heavy) tone(150 * r, gain * 0.7, 0.09, "sine", 0, 80);
    }
  };
  const gulls = (gain: number): void => {
    const f = 1150 + Math.random() * 300;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
      tone(f, gain, 0.24, "sawtooth", i * 0.3, f * 0.62, 0.05);
      tone(f * 1.5, gain * 0.4, 0.2, "sine", i * 0.3, f, 0.05);
    }
  };
  const play = (what: Cue, n = 0, far = 0): void => {
    if (!ctx) return;
    // Many at once are one.
    const now = ctx.currentTime;
    if (now - (last.get(what) ?? -1) < (what === "broke" ? 0.16 : 0.035)) return;
    last.set(what, now);
    const v = Math.max(0, 1 - far / 22) ** 1.4;
    if (v <= 0.01) return;
    switch (what) {
      case "dig":
        if (n >= 100) hiss("highpass", 2600, 0.05 * v, 0.08);
        else ground(n, 0.12 * v, 0.2);
        break;
      case "dug":
        ground(n, 0.25 * v, 1);
        tone(330, 0.05 * v, 0.1, "sine", 0.05, 520);
        break;
      case "place":
        ground(n, 0.2 * v, 0.7);
        tone(170, 0.14 * v, 0.09, "sine", 0, 95);
        buzz(6);
        break;
      case "gather":
        hiss("highpass", 2400, 0.09, 0.1);
        tone(620, 0.07, 0.11, "triangle", 0.03, 930);
        break;
      case "fell":
        for (let i = 0; i < 5; i++) tone(180 - i * 17, 0.12 * v, 0.07, "sawtooth", i * 0.07, 90);
        hiss("lowpass", 1500, 0.3 * v, 0.8, 0.3, 300);
        tone(70, 0.4 * v, 0.35, "sine", 0.72, 38);
        break;
      case "splash":
        hiss("lowpass", 2600, Math.min(0.5, 0.1 + n * 0.03) * v, 0.55, 0, 380);
        for (let i = 0; i < 4; i++) tone(420 + Math.random() * 500, 0.04 * v, 0.09, "sine", 0.12 + i * 0.07, 900); // prettier-ignore
        break;
      case "step":
        if (n === -1) hiss("lowpass", 900, 0.09, 0.4, 0, 260);
        else if (n === -2) hiss("lowpass", 1700, 0.1, 0.17, 0, 500);
        else ground(n, 0.05, 0);
        break;
      case "jump":
        hiss("lowpass", 900, 0.05, 0.09);
        break;
      case "land":
        tone(120, Math.min(0.35, n * 0.025), 0.12, "sine", 0, 60);
        hiss("lowpass", 700, 0.1, 0.1);
        break;
      case "hurt":
        tone(240, 0.2, 0.2, "sawtooth", 0, 110);
        hiss("lowpass", 1200, 0.2, 0.15);
        buzz(40);
        break;
      case "faint":
        for (let i = 0; i < 5; i++) tone(hertz(62 - i * 3), 0.13, 0.6, "triangle", i * 0.16);
        break;
      case "made":
        for (const [i, m] of [62, 66, 69, 74].entries()) tone(hertz(m), 0.09, 0.2, "triangle", i * 0.055); // prettier-ignore
        ground(B.plank, 0.18, 1);
        break;
      case "broke":
        hiss("lowpass", 1300, 0.1 * v, 0.5, 0, 420);
        break;
      case "washed":
        hiss("lowpass", 900, 0.24 * v, 0.7, 0, 250);
        break;
      case "out":
        hiss("highpass", 3000, 0.2 * v, 0.6, 0, 6500);
        break;
      case "lit":
        hiss("bandpass", 700, 0.16 * v, 0.4, 0, 2400);
        tone(330, 0.07 * v, 0.4, "sine", 0.05, 440);
        break;
      case "ring":
        strike(523, 0.17 * Math.max(0.3, v), 4);
        break;
      case "pump":
        hiss("bandpass", 480, 0.24 * v, 0.28, 0, 900, 2);
        tone(140, 0.1 * v, 0.18, "square", 0.05, 100);
        hiss("lowpass", 1800, 0.12 * v, 0.3, 0.24, 500);
        break;
      case "swing":
        hiss("bandpass", 900, 0.08, 0.14, 0, 2100, 1.2);
        break;
      case "hit":
        tone(190, 0.25 * v, 0.1, "square", 0, 90);
        hiss("bandpass", 1700, 0.2 * v, 0.07);
        buzz(12);
        break;
      case "gone":
        hiss("lowpass", 2200, 0.25 * v, 0.5, 0, 300);
        tone(700, 0.08 * v, 0.35, "sine", 0, 210);
        break;
      case "sting":
        tone(980, 0.12 * v, 0.16, "sawtooth", 0, 300);
        break;
      case "relic":
        strike(hertz(62), 0.13, 5);
        strike(hertz(69), 0.09, 4, 0.28);
        strike(hertz(74), 0.09, 4, 0.56);
        break;
      case "letter":
        hiss("highpass", 3300, 0.08, 0.3, 0, 5000);
        for (const [i, m] of [74, 78, 81].entries()) tone(hertz(m), 0.06, 0.5, "sine", 0.1 + i * 0.13); // prettier-ignore
        break;
      case "gave":
        for (const [i, m] of [57, 62, 69].entries()) tone(hertz(m), 0.1, 0.5, "triangle", i * 0.08);
        break;
      case "chapter":
      case "won":
        for (const [i, m] of [62, 66, 69, 74, 78, 81, 86].entries()) pluckAt(m, i * 0.13);
        strike(hertz(50), 0.2, 7, 0.2);
        if (what === "won") for (let i = 1; i < 5; i++) strike(hertz(50), 0.16, 7, 0.2 + i * 1.7);
        break;
      case "lostnight":
        strike(hertz(43), 0.16, 6);
        break;
      case "dusk":
        strike(hertz(n ? 38 : 50), n ? 0.22 : 0.07, 6);
        break;
      case "peak":
        if (n) strike(hertz(50), 0.12, 6);
        break;
      case "ebb":
        for (const [i, m] of [69, 66, 62].entries()) tone(hertz(m), 0.06, 0.7, "sine", i * 0.2);
        break;
      case "dawn":
        for (const [i, m] of [62, 69, 74, 78].entries()) pluckAt(m, i * 0.18);
        break;
      case "mark":
        for (const [i, m] of [74, 78, 81, 86].entries()) tone(hertz(m), 0.08, 0.5, "triangle", 0.8 + i * 0.09); // prettier-ignore
        break;
      case "eat":
        for (let i = 0; i < 3; i++) hiss("bandpass", 1200, 0.13, 0.06, i * 0.14, 600);
        break;
      case "no":
        tone(150, 0.12 * v, 0.1, "triangle", 0, 120);
        break;
      case "button":
        tone(520, 0.05, 0.07, "triangle", 0, 700);
        break;
      case "slot":
        tone(760, 0.025, 0.04, "triangle");
        break;
      case "open":
        hiss("highpass", 2800, 0.05, 0.16, 0, 4200);
        break;
      case "thunder":
        hiss("lowpass", 190, 0.9, 2.8, 0.5 + Math.random(), 55);
        hiss("lowpass", 900, 0.2, 0.5, 0.45, 200);
        break;
      default:
    }
  };
  const pluckAt = (midi: number, wait: number): void => {
    tone(hertz(midi), 0.1, 0.9, "triangle", wait);
    tone(hertz(midi) * 2, 0.03, 0.4, "sine", wait);
  };
  return {
    volume(a, b) {
      [loud, tune] = [a, b];
      if (!ctx) return;
      sfx.gain.setTargetAtTime(loud, ctx.currentTime, 0.05);
      music.gain.setTargetAtTime(tune, ctx.currentTime, 0.2);
    },
    play,
    update(h, dt) {
      if (!ctx || ctx.state !== "running") return;
      clock += dt;
      const now = ctx.currentTime;
      const less = h.playing ? 1 : 0.35;
      for (const s of swells) {
        const swell = 0.5 + 0.5 * Math.sin(clock * s.slow + s.phase + Math.sin(clock * 0.13) * 2);
        s.gain.gain.setTargetAtTime((0.03 + 0.15 * h.sea) * (0.35 + swell * swell) * (1 + h.storm) * (1 - 0.55 * h.inside) * less, now, 0.25); // prettier-ignore
        s.filter.frequency.setTargetAtTime((300 + 900 * swell) * (1 - 0.5 * h.inside), now, 0.3);
      }
      const gust = 0.5 + 0.5 * Math.sin(clock * 0.37 + Math.sin(clock * 0.21) * 3);
      wind.gain.setTargetAtTime((0.02 + 0.16 * h.storm) * (0.3 + gust) * (1 - 0.6 * h.inside) * less, now, 0.3); // prettier-ignore
      windPitch.frequency.setTargetAtTime(280 + 420 * gust, now, 0.4);
      muffle.frequency.setTargetAtTime(h.below ? 480 : 16000, now, 0.08);
      if (h.playing) {
        if (h.night > 0.6 && h.storm < 0.3 && (chirp -= dt) < 0) {
          chirp = 0.7 + Math.random() * 2.2;
          for (let i = 0; i < 3; i++)
            tone(4300 + Math.random() * 80, 0.011, 0.045, "sine", i * 0.07);
        }
        if (h.night < 0.2 && h.storm < 0.4 && (gull -= dt) < 0) {
          gull = 9 + Math.random() * 18;
          gulls(0.012 + 0.012 * h.sea);
        }
        if (h.below && (plink -= dt) < 0) {
          plink = 0.6 + Math.random() * 2;
          tone(260 + Math.random() * 300, 0.09, 0.16, "sine", 0, 700);
        }
        // Something is near: a heart beats.
        if (h.danger && (beat -= dt) < 0) {
          beat = 0.95;
          tone(58, 0.22, 0.16, "sine", 0, 42);
          tone(54, 0.16, 0.16, "sine", 0.2, 40);
        }
      }
      if (!phrase) {
        if ((quiet -= dt * (h.great ? 6 : 1)) > 0) return;
        const from = h.night > 0.5 ? NIGHT : DAY;
        phrase = from[turn++ % from.length]!;
        bar = 0;
        next = now + 0.2;
      }
      while (phrase && next < now + 0.35) {
        const [bass, chord, notes] = phrase[bar]!;
        const dark = h.night > 0.5;
        const wait = next - now;
        const eighth = dark ? EIGHTH * 1.35 : EIGHTH;
        tone(hertz(bass), 0.12, eighth * 6, "sine", wait, hertz(bass), 0.02, music);
        tone(hertz(bass + 12), 0.035, eighth * 5, "triangle", wait, hertz(bass + 12), 0.02, music);
        for (const [i, m] of chord.entries()) {
          if (dark)
            tone(hertz(m), 0.022, eighth * 7, "triangle", wait, hertz(m), eighth * 2, music);
          else pluck(m, 0.028, 0.9, wait + (i + 1) * eighth * 1.5);
        }
        for (const [i, m] of notes.entries()) if (m) pluck(m, dark ? 0.05 : 0.075, dark ? 2 : 1.3, wait + i * eighth + Math.random() * 0.012); // prettier-ignore
        if (h.great) for (const i of [0, 3, 4]) tone(62, 0.2, 0.2, "sine", wait + i * eighth, 40, 0.004, music); // prettier-ignore
        next += eighth * 6;
        if (++bar >= phrase.length) {
          phrase = null;
          quiet = 22 + Math.random() * 40;
        }
      }
    },
  };
}
