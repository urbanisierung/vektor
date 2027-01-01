/**
 * Every sound is made here, nothing is loaded. The engine tells what grass one is in: it growls and rips in the long, hums on the short
 * and whispers with the blades up. The music is a small night piece per garden that gets a heartbeat when somebody comes near.
 */
import { buzz, resumeSound } from "@vektor/shell";
import type { GardenName } from "../core/levels";
import type { What } from "../core/world";

export interface Heard {
  playing: boolean;
  /** 0..1, how fast, whether it cuts, and whether the blades are up. */
  speed: number;
  mows: boolean;
  up: boolean;
  sharp: boolean;
  /** 0 nobody near .. 1 right behind. */
  danger: number;
  water: boolean;
  garden: GardenName;
}
export interface Sound {
  volume(sound: number, music: number): void;
  play(what: What | "button" | "fit" | "rosette", n?: number): void;
  update(heard: Heard): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
interface Tune {
  bpm: number;
  /** Sixteenths, or triplets of three beats: steps a bar. */
  steps: number;
  /** Bass and three notes, a bar each. */
  chords: readonly (readonly number[])[];
  /** Steps through the chord and its octave, -1 rests. */
  pluck: readonly number[];
  /** Melody over all bars, in steps of a bar's half: midi or 0. */
  air: readonly number[];
  voice: OscillatorType;
  low: OscillatorType;
}
const TUNES: Readonly<Record<GardenName, Tune>> = {
  // A slow waltz by moonlight.
  parterre: {
    bpm: 104, steps: 6, voice: "triangle", low: "sine",
    chords: [[45, 60, 64, 71], [41, 60, 65, 69], [38, 62, 65, 72], [40, 59, 64, 68], [45, 60, 64, 69], [43, 59, 62, 67], [41, 57, 60, 67], [40, 56, 62, 71]],
    pluck: [-1, -1, 1, 2, 3, 2], air: [76, 0, 72, 74, 77, 0, 76, 71, 72, 0, 74, 71, 69, 72, 71, 0],
  }, // prettier-ignore
  // Pizzicato among the beans.
  kitchen: {
    bpm: 112, steps: 8, voice: "square", low: "triangle",
    chords: [[43, 59, 62, 67], [48, 60, 64, 67], [43, 59, 62, 69], [38, 57, 60, 66], [40, 59, 64, 67], [48, 60, 64, 69], [45, 57, 60, 67], [38, 57, 62, 66]],
    pluck: [1, -1, 2, 3, -1, 2, 1, -1], air: [74, 71, 72, 76, 74, 0, 69, 66, 67, 71, 76, 72, 72, 0, 69, 0],
  }, // prettier-ignore
  // Long tones over the water.
  terraces: {
    bpm: 88, steps: 6, voice: "sine", low: "sine",
    chords: [[38, 57, 64, 66], [43, 59, 62, 66], [40, 59, 62, 67], [45, 57, 61, 64], [47, 57, 62, 66], [43, 59, 62, 69], [40, 55, 59, 66], [45, 57, 62, 64]],
    pluck: [1, 2, 3, 2, 3, 2], air: [78, 0, 74, 0, 76, 79, 0, 73, 74, 0, 69, 71, 0, 67, 69, 0],
  }, // prettier-ignore
  // Marimba in warm rain.
  glasshouse: {
    bpm: 100, steps: 8, voice: "sine", low: "triangle",
    chords: [[41, 60, 63, 68], [41, 60, 65, 68], [39, 58, 63, 67], [44, 60, 63, 68], [46, 58, 61, 65], [41, 56, 60, 65], [48, 58, 64, 67], [36, 58, 64, 67]],
    pluck: [1, 3, 2, 1, 3, 2, 3, 2], air: [0, 80, 77, 0, 75, 0, 79, 80, 0, 77, 75, 72, 0, 76, 79, 0],
  }, // prettier-ignore
  // The band on the lawn.
  lawn: {
    bpm: 126, steps: 8, voice: "sawtooth", low: "triangle",
    chords: [[46, 58, 62, 65], [43, 58, 62, 65], [48, 58, 63, 67], [41, 57, 63, 67], [46, 58, 62, 69], [50, 60, 65, 69], [51, 58, 63, 67], [41, 57, 63, 65]],
    pluck: [-1, 1, -1, 2, -1, 3, -1, 2], air: [77, 74, 70, 74, 75, 79, 77, 0, 81, 77, 74, 72, 70, 72, 74, 0],
  }, // prettier-ignore
};

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let noise: AudioBuffer;
  /** The engine: two saws through a filter, and the rip of the grass. */
  let motor: { a: OscillatorNode; b: OscillatorNode; filter: BiquadFilterNode; gain: GainNode; rip: GainNode; ripper: BiquadFilterNode; beat: OscillatorNode; water: GainNode; ring: GainNode } | null = null; // prettier-ignore
  let [loud, tune, want, live, step, next, run] = [0.8, 0.6, -1, 0, 0, 0, 0];
  let garden: GardenName = "parterre";
  let danger = 0;
  let lastCut = 0;
  const last = new Map<string, number>();

  const loop = (
    c: AudioContext,
    type: BiquadFilterType,
    f: number,
    q: number,
  ): [BiquadFilterNode, GainNode] => {
    // prettier-ignore
    const s = c.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const b = c.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(b).connect(g).connect(sfx);
    s.start();
    return [b, g];
  };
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
    const echo = c.createDelay(1);
    echo.delayTime.value = 0.34;
    const less = c.createGain();
    less.gain.value = 0.3;
    const dull = c.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 2400;
    music.connect(echo).connect(dull).connect(less).connect(limit);
    less.connect(echo);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const osc = (type: OscillatorType, f: number): OscillatorNode => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.start();
      return o;
    };
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 300;
    filter.Q.value = 2.5;
    const [a, b, beat] = [osc("sawtooth", 48), osc("square", 24), osc("sine", 24)];
    // It putters: the loudness goes up and down with every stroke.
    const putter = c.createGain();
    putter.gain.value = 0.6;
    const deep = c.createGain();
    deep.gain.value = 0.4;
    beat.connect(deep).connect(putter.gain);
    const gain = c.createGain();
    gain.gain.value = 0;
    a.connect(filter);
    b.connect(filter);
    filter.connect(putter).connect(gain).connect(sfx);
    const [ripper, rip] = loop(c, "bandpass", 2400, 0.8);
    const [, water] = loop(c, "highpass", 3600, 0.4);
    const ring = c.createGain();
    ring.gain.value = 0;
    for (const f of [1318, 1976]) osc("sine", f).connect(ring);
    ring.connect(sfx);
    motor = { a, b, filter, gain, rip, ripper, beat, water, ring };
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, start);

  const tone = (
    f: number,
    gain: number,
    long: number,
    type: OscillatorType = "sine",
    wait = 0,
    to = f,
    out = sfx,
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
    g.gain.linearRampToValueAtTime(gain, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out);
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
    out = sfx,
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
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b).connect(g).connect(out);
    s.start(at, Math.random());
    s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  };
  const bell = (midi: number, gain: number, wait = 0): void => {
    tone(hertz(midi), gain, 0.9, "sine", wait);
    tone(hertz(midi) * 2.76, gain * 0.3, 0.35, "sine", wait);
  };
  /** The notes that a chain climbs. */
  const LADDER = [67, 69, 72, 74, 76, 79, 81, 84, 86, 88];

  const bar = (at: number): void => {
    if (!ctx) return;
    const t = TUNES[garden];
    const n = Math.floor(step / t.steps);
    const k = step % t.steps;
    const chord = t.chords[n % t.chords.length]!;
    const wait = at - ctx.currentTime;
    const long = 60 / t.bpm / 2;
    if (k === 0) tone(hertz(chord[0]!), 0.15, long * 3.4, t.low, wait, undefined, music);
    if (t.steps === 8 && k === 4) tone(hertz(chord[0]! + 7), 0.09, long * 2, t.low, wait, undefined, music); // prettier-ignore
    const p = t.pluck[k]!;
    if (p > 0) {
      const f = hertz(chord[p]!);
      tone(f, garden === "kitchen" ? 0.018 : 0.05, garden === "terraces" ? 1.2 : 0.32, garden === "kitchen" ? "square" : "triangle", wait, undefined, music); // prettier-ignore
      if (garden === "glasshouse") tone(f * 4, 0.012, 0.07, "sine", wait, undefined, music);
    }
    // The melody rests every other time round.
    const round = Math.floor(n / t.chords.length);
    if (k % (t.steps / 2) === 0 && round % 3 !== 2) {
      const note = t.air[((n % t.chords.length) * 2 + (k ? 1 : 0)) % t.air.length]!;
      if (note) {
        const g = t.voice === "sawtooth" ? 0.022 : t.voice === "square" ? 0.018 : 0.055;
        tone(hertz(note), g, long * (t.steps / 2) * 1.25, t.voice, wait, undefined, music);
        tone(hertz(note) * 1.004, g * 0.6, long * (t.steps / 2) * 1.1, t.voice, wait, undefined, music); // prettier-ignore
      }
    }
    if (garden === "lawn" && k % 2 === 1) hiss("highpass", 7000, 0.018, 0.05, wait, undefined, music); // prettier-ignore
    // Somebody is near.
    if (danger > 0.35 && (k % 2 === 0 || danger > 0.7))
      tone(hertz(chord[0]! - 12) * 2, 0.1 * danger, 0.12, "triangle", wait, hertz(chord[0]! - 12), music); // prettier-ignore
  };
  const ease = (p: AudioParam, v: number, t = 0.06): void => {
    if (ctx) p.setTargetAtTime(v, ctx.currentTime, t);
  };

  return {
    volume(sound, songs) {
      [loud, tune] = [sound, songs];
      if (ctx) ease(sfx.gain, loud);
      want = -1;
    },
    play(what, n = 0) {
      if (!ctx) return;
      const now = ctx.currentTime;
      if (now - (last.get(what) ?? -1) < 0.045) return;
      last.set(what, now);
      switch (what) {
        case "cut":
          // Every cell in a row a step up a quiet ladder.
          run = now - lastCut < 1.2 ? run + 1 : 0;
          lastCut = now;
          tone(hertz(LADDER[Math.min(4, Math.floor(run / 5))]! - 12 + [0, 4, 7, 12, 7][run % 5]!), 0.022, 0.11, "triangle"); // prettier-ignore
          break;
        case "chain":
          bell(LADDER[Math.min(9, n)]!, 0.075);
          break;
        case "lost-chain":
          tone(330, 0.04, 0.22, "triangle", 0, 220);
          break;
        case "turn":
          hiss("bandpass", 1500, 0.05, 0.09, 0, 700);
          break;
        case "stop":
          tone(90, 0.1, 0.1, "triangle", 0, 55);
          break;
        case "sharp":
          hiss("highpass", 5200, 0.16, 0.5, 0, 9000);
          for (const [i, m] of [76, 80, 83, 88].entries()) bell(m, 0.06, i * 0.07);
          buzz(30);
          break;
        case "blunt":
          tone(700, 0.06, 0.35, "triangle", 0, 260);
          break;
        case "clip":
          for (let i = 0; i < 6; i++) hiss("highpass", 4200, 0.16, 0.06, i * 0.045, 2600);
          bell(79 + n * 2, 0.09, 0.18);
          bell(86 + n * 2, 0.08, 0.27);
          buzz([20, 30, 40]);
          break;
        case "grown":
          for (let i = 0; i < 4; i++) hiss("bandpass", 900 + i * 300, 0.07, 0.12, i * 0.06);
          break;
        case "caught":
          tone(196, 0.16, 0.5, "sawtooth", 0, 65);
          hiss("lowpass", 900, 0.3, 0.4);
          for (const [i, m] of [64, 60, 57].entries()) tone(hertz(m), 0.08, 0.35, "triangle", 0.25 + i * 0.16); // prettier-ignore
          buzz([90, 60, 120]);
          break;
        case "bump":
          tone(130, 0.2, 0.25, "square", 0, 60);
          bell(72, 0.08, 0.05);
          break;
        case "near":
        case "dodge":
          hiss("bandpass", 700, 0.2, 0.24, 0, 3200);
          bell(83, 0.05, 0.05);
          buzz(15);
          break;
        case "vanish":
          hiss("lowpass", 1400, 0.16, 0.45, 0, 260);
          tone(330, 0.05, 0.4, "sine", 0.02, 165);
          break;
        case "lose":
          tone(520, 0.06, 0.16, "triangle", 0, 470);
          tone(390, 0.06, 0.3, "triangle", 0.18, 330);
          break;
        case "pass":
          for (const i of [0, 1, 2]) hiss("bandpass", 1100, 0.09, 0.14, i * 0.1, 700);
          bell(81, 0.04, 0.3);
          break;
        case "smell":
          for (const i of [0, 1, 2]) hiss("bandpass", 1900, 0.06, 0.06, i * 0.11, 2600);
          break;
        case "see":
          tone(980, 0.09, 0.16, "sawtooth", 0, 1300);
          tone(1300, 0.08, 0.3, "sawtooth", 0.13, 760);
          break;
        case "paw":
          for (const i of [0, 1, 2]) hiss("lowpass", 420, 0.25, 0.11, i * 0.2);
          tone(74, 0.13, 0.6, "sawtooth", 0, 60);
          break;
        case "charge":
          tone(95, 0.18, 0.7, "sawtooth", 0, 150);
          break;
        case "break":
          hiss("bandpass", 1500, 0.4, 0.4, 0, 500);
          for (let i = 0; i < 4; i++) hiss("highpass", 2500, 0.13, 0.04, 0.03 + i * 0.05);
          buzz(60);
          break;
        case "daze":
          tone(110, 0.18, 0.3, "triangle", 0, 50);
          bell(90, 0.03, 0.2);
          break;
        case "honk":
          for (const i of [0, 0.2, 0.36]) {
            tone(360, 0.075, 0.16, "sawtooth", i, 290);
            tone(545, 0.05, 0.15, "square", i, 430);
          }
          break;
        case "tremble":
          tone(48, 0.13, 0.4, "triangle", 0, 40);
          break;
        case "up":
          hiss("lowpass", 1200, 0.24, 0.3);
          tone(120, 0.12, 0.2, "triangle", 0, 260);
          break;
        case "down":
          hiss("lowpass", 700, 0.12, 0.3);
          break;
        case "ball":
          tone(1500, 0.13, 0.05, "square", 0, 900);
          for (const [i, m] of [72, 79, 84].entries()) bell(m, 0.07, 0.04 + i * 0.08);
          break;
        case "flower":
          tone(520, 0.08, 0.4, "triangle", 0, 210);
          break;
        case "cough":
          for (const i of [0, 0.12, 0.3]) hiss("lowpass", 500, 0.3, 0.09, i);
          break;
        case "stone":
          bell(88, 0.03);
          break;
        case "wake":
          tone(700, 0.06, 0.09, "sine", 0, 1200);
          tone(900, 0.06, 0.12, "sine", 0.12, 1500);
          break;
        case "curl":
          tone(900, 0.06, 0.15, "sine", 0, 400);
          break;
        case "gate":
        case "home":
          for (const [i, m] of [67, 72, 76, 79].entries()) bell(m, 0.08, i * 0.1);
          break;
        case "whistle":
          tone(600, 0.05, 1, "sine", 0, 2600);
          break;
        case "rocket":
          tone(80, 0.24, 0.6, "sine", 0, 38);
          for (let i = 0; i < 10; i++)
            hiss("highpass", 3000 + i * 300, 0.06, 0.05, 0.12 + i * 0.07);
          break;
        case "segment":
          hiss("bandpass", 1200, 0.35, 0.5, 0, 400);
          tone(150, 0.15, 0.5, "sawtooth", 0, 70);
          break;
        case "roar":
          tone(70, 0.22, 1, "sawtooth", 0, 46);
          tone(104, 0.14, 0.9, "square", 0, 60);
          hiss("lowpass", 600, 0.35, 0.9, 0, 200);
          buzz(120);
          break;
        case "won":
          for (const [i, m] of [67, 71, 74, 79, 83, 86].entries()) bell(m, 0.085, i * 0.11);
          break;
        case "lost":
          for (const [i, m] of [67, 63, 60, 55].entries()) tone(hertz(m), 0.09, 0.7, "triangle", i * 0.22); // prettier-ignore
          break;
        case "rosette":
          bell(76 + n * 4, 0.09);
          break;
        case "fit":
          hiss("highpass", 3000, 0.1, 0.05);
          bell(74, 0.05, 0.05);
          break;
        case "button":
          tone(640, 0.045, 0.05, "triangle", 0, 480);
          break;
        default:
      }
    },
    update(heard) {
      if (!ctx || !motor) return;
      const { speed, mows, up, playing } = heard;
      danger = playing ? heard.danger : 0;
      if (heard.garden !== garden) [garden, step] = [heard.garden, 0];
      const full = tune * (playing ? 0.75 : 0.9);
      if (full !== want) ease(music.gain, (want = full), 0.4);
      // Long grass brakes it: lower and rougher. On the short it sings.
      const f = up ? 34 : mows ? 41 + speed * 9 : 46 + speed * 26;
      ease(motor.a.frequency, f, 0.08);
      ease(motor.b.frequency, f * 0.502, 0.08);
      ease(motor.beat.frequency, f * 0.5, 0.08);
      ease(motor.filter.frequency, up ? 170 : mows ? 620 : 300 + speed * 260, 0.08);
      ease(motor.gain.gain, playing ? (up ? 0.045 : mows ? 0.17 : 0.075 + speed * 0.06) : 0, 0.08);
      ease(motor.rip.gain, playing && mows ? 0.1 : 0, 0.05);
      ease(motor.ripper.frequency, 2000 + speed * 900, 0.1);
      ease(motor.water.gain, playing && heard.water ? 0.028 : 0, 0.3);
      ease(motor.ring.gain, playing && heard.sharp ? 0.006 : 0, 0.1);
      const now = ctx.currentTime;
      const beat = 60 / TUNES[garden].bpm / 2;
      if (next < now - 0.3) next = now + 0.06;
      if (tune === 0) return;
      while (next < now + 0.12) {
        bar(next);
        step++;
        next += beat;
      }
    },
  };
}
