/**
 * Every sound is made here, nothing is loaded: engines, sirens, a hiss of paint, a pencil on a slip. The radio has four stations that
 * play for ever and never quite the same, and a chase puts drums under whatever is on.
 */
import { buzz, resumeSound } from "@vektor/shell";
import { KINDS } from "../core/tuning";
import type { EventKind } from "../core/world";

export const STATIONS = [
  { name: "Harbour Swing", says: "vibraphone, brushes, no hurry" },
  { name: "Radio Lack", says: "waltzes, by request of Bruno" },
  { name: "The Listening Hour", says: "who is listening? you are" },
  { name: "Palm Beat", says: "organ, handclaps, the hit parade" },
  { name: "Silence", says: "the engine sings alone" },
] as const;
export interface Heard {
  playing: boolean;
  /** Kind of the car that I drive, -1 on foot. */
  kind: number;
  /** m/s, how hard the pedal is pressed, how much the tyres slide. */
  speed: number;
  gas: number;
  slip: number;
  /** Metres to the nearest siren, helicopter, tram and ringing telephone; 999 none. */
  siren: number;
  copter: number;
  phone: number;
  rain: number;
  /** 0..1: how hot the chase is. */
  chase: number;
  /** Under a roof. */
  inside: boolean;
  spraying: boolean;
}
export type Cue = EventKind | "button" | "pencil" | "tune";
export interface Sound {
  volume(sound: number, music: number): void;
  station: number;
  play(what: Cue, n?: number, far?: number): void;
  update(heard: Heard, dt: number): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Chords as bass and three voices, and tunes over them: eighths of a bar, 0 rests. */
type Bar = readonly [number, readonly [number, number, number], readonly number[]];
interface Station {
  /** Seconds of an eighth, and how much the second one of a pair is late. */
  beat: number;
  swing: number;
  parts: readonly (readonly Bar[])[];
}
// prettier-ignore
const MUSIC: readonly Station[] = [
  { beat: 0.232, swing: 0.32, parts: [
    [[38, [60, 65, 69], [0, 0, 77, 0, 74, 0, 72, 69]], [43, [59, 65, 69], [71, 0, 0, 74, 0, 0, 0, 0]], [36, [59, 64, 67], [0, 0, 76, 0, 72, 0, 71, 67]], [45, [61, 67, 70], [69, 0, 0, 0, 70, 0, 73, 0]]],
    [[38, [60, 65, 69], [74, 77, 0, 81, 0, 0, 77, 0]], [43, [59, 65, 69], [79, 0, 77, 0, 74, 0, 71, 0]], [36, [59, 64, 67], [72, 0, 0, 67, 0, 64, 0, 0]], [36, [58, 64, 67], [0, 0, 70, 0, 72, 0, 74, 0]]],
    [[41, [57, 60, 64], [76, 0, 77, 0, 0, 72, 0, 0]], [42, [57, 60, 63], [75, 0, 72, 0, 69, 0, 0, 0]], [36, [55, 60, 64], [67, 0, 72, 0, 76, 0, 79, 0]], [45, [61, 64, 67], [81, 0, 79, 0, 76, 0, 73, 0]]],
  ] },
  { beat: 0.2, swing: 0, parts: [
    [[43, [59, 62, 67], [74, 0, 0, 0, 79, 0]], [43, [59, 62, 67], [78, 0, 76, 0, 74, 0]], [38, [57, 60, 66], [72, 0, 0, 0, 78, 0]], [38, [57, 60, 66], [76, 0, 74, 0, 72, 0]], [38, [57, 60, 66], [71, 0, 72, 0, 74, 0]], [38, [57, 60, 66], [76, 0, 0, 0, 69, 0]], [43, [59, 62, 67], [71, 0, 0, 0, 0, 0]], [43, [59, 62, 67], [0, 0, 74, 0, 71, 0]]],
    [[40, [59, 64, 67], [83, 0, 0, 0, 79, 0]], [40, [59, 64, 67], [76, 0, 0, 0, 0, 0]], [36, [60, 64, 67], [84, 0, 0, 0, 79, 0]], [36, [60, 64, 67], [76, 0, 74, 0, 72, 0]], [43, [59, 62, 67], [71, 0, 74, 0, 79, 0]], [38, [57, 60, 66], [81, 0, 78, 0, 74, 0]], [43, [59, 62, 67], [79, 0, 0, 0, 0, 0]], [43, [59, 62, 67], [0, 0, 0, 0, 0, 0]]],
  ] },
  { beat: 0.245, swing: 0.1, parts: [
    [[40, [59, 62, 66], [0, 0, 64, 0, 0, 67, 66, 0]], [40, [59, 62, 66], [0, 0, 0, 0, 70, 0, 71, 0]], [41, [60, 63, 68], [0, 0, 65, 0, 0, 68, 67, 0]], [40, [59, 62, 66], [64, 0, 0, 0, 0, 0, 0, 0]]],
    [[40, [59, 62, 66], [76, 0, 75, 0, 74, 0, 71, 0]], [38, [57, 61, 66], [73, 0, 0, 69, 0, 0, 0, 0]], [36, [55, 59, 64], [71, 0, 70, 0, 67, 0, 64, 0]], [35, [57, 61, 63], [66, 0, 0, 0, 63, 0, 0, 0]]],
  ] },
  { beat: 0.198, swing: 0, parts: [
    [[45, [57, 61, 64], [76, 0, 76, 73, 0, 76, 0, 78]], [50, [57, 62, 66], [78, 0, 74, 0, 0, 0, 74, 76]], [52, [56, 59, 64], [76, 0, 71, 0, 74, 0, 71, 0]], [45, [57, 61, 64], [73, 0, 0, 0, 69, 0, 71, 0]]],
    [[42, [57, 61, 66], [73, 73, 0, 73, 0, 71, 69, 0]], [50, [57, 62, 66], [74, 0, 0, 0, 78, 0, 76, 0]], [47, [57, 62, 66], [74, 74, 0, 74, 0, 73, 71, 0]], [52, [56, 62, 64], [76, 0, 0, 0, 80, 0, 0, 0]]],
  ] },
];

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let tube: BiquadFilterNode;
  let limit: DynamicsCompressorNode;
  let noise: AudioBuffer;
  let [loud, tune, live] = [0.8, 0.6, 0];
  // What never stops: engine, tyres, rain, siren, rotor.
  let engine: { a: OscillatorNode; b: OscillatorNode; low: BiquadFilterNode; gain: GainNode };
  let siren: { osc: OscillatorNode; gain: GainNode };
  let [tyres, rain, rotor, spray] = [null as GainNode | null, null as GainNode | null, null as GainNode | null, null as GainNode | null]; // prettier-ignore
  let [part, bar, step, next, was] = [0, 0, 0, 0, -1];
  let [gear, ringAt, chop, drum] = [0, 0, 0, 0];
  const last = new Map<string, number>();

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    limit = c.createDynamicsCompressor();
    limit.threshold.value = -14;
    limit.connect(c.destination);
    sfx = c.createGain();
    sfx.gain.value = loud;
    sfx.connect(limit);
    // A small speaker behind a dashboard.
    tube = c.createBiquadFilter();
    tube.type = "bandpass";
    tube.frequency.value = 1150;
    tube.Q.value = 0.35;
    music = c.createGain();
    music.gain.value = 0;
    music.connect(tube).connect(limit);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const loop = (type: BiquadFilterType, f: number, q: number): GainNode => {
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
      return g;
    };
    tyres = loop("bandpass", 980, 3.2);
    rain = loop("highpass", 2600, 0.4);
    rotor = loop("lowpass", 210, 1);
    spray = loop("bandpass", 5200, 0.9);
    const osc = (type: OscillatorType): OscillatorNode => {
      const o = c.createOscillator();
      o.type = type;
      o.start();
      return o;
    };
    const low = c.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 300;
    const gain = c.createGain();
    gain.gain.value = 0;
    engine = { a: osc("sawtooth"), b: osc("triangle"), low, gain };
    engine.a.connect(low);
    engine.b.connect(low);
    low.connect(gain).connect(sfx);
    const g = c.createGain();
    g.gain.value = 0;
    const s = osc("triangle");
    s.connect(g).connect(sfx);
    siren = { osc: s, gain: g };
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
    if (!ctx || live > 70) return;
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
    out: AudioNode = sfx,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 70) return;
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
    s.connect(filter).connect(g).connect(out);
    s.start(at, Math.random());
    s.stop(at + long + 0.03);
    live++;
    s.addEventListener("ended", () => live--);
  };
  const chime = (
    notes: readonly number[],
    gap: number,
    gain: number,
    type: OscillatorType = "triangle",
  ): void => {
    // prettier-ignore
    for (const [i, m] of notes.entries()) tone(hertz(m), gain, 0.5, type, i * gap);
  };
  const horn = (kind: number, v: number): void => {
    const k = KINDS[kind]?.id;
    if (k === "ices") {
      chime([79, 76, 72, 76, 79, 84, 79, 0, 77, 74, 71, 74, 77].filter(Boolean), 0.16, 0.07 * v, "sine"); // prettier-ignore
      return;
    }
    if (k === "scooter") return tone(620, 0.09 * v, 0.28, "square", 0, 600, 0.01);
    if (k === "float") return tone(1250, 0.08 * v, 0.6, "sine");
    const f =
      k === "bus" || k === "flatbed" || k === "engine" ? 196 : k === "limousine" ? 262 : 349;
    for (const n of [1, 1.26]) tone(f * n, 0.08 * v, 0.34, "sawtooth", 0, f * n, 0.015);
  };
  const play = (what: Cue, n = 0, far = 0): void => {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - (last.get(what) ?? -1) < 0.05) return;
    last.set(what, now);
    const v = Math.max(0, 1 - far / 60) ** 1.5;
    if (v <= 0.01) return;
    switch (what) {
      case "button":
        tone(520, 0.05, 0.07, "triangle", 0, 700);
        break;
      case "pencil":
        for (let i = 0; i < 9; i++) hiss("bandpass", 2700 + Math.random() * 900, 0.05, 0.07, i * 0.085, 1900, 2.4); // prettier-ignore
        break;
      case "statement":
        tone(1180, 0.06, 0.08, "square");
        tone(1180, 0.06, 0.08, "square", 0.12);
        break;
      case "found":
        chime([64, 70, 76], 0.06, 0.12, "sawtooth");
        break;
      case "hunted":
        hiss("lowpass", 700, 0.2, 0.4);
        chime([52, 58, 64, 70], 0.045, 0.12, "sawtooth");
        break;
      case "lost":
        chime([76, 74, 71], 0.1, 0.07);
        break;
      case "clear":
        hiss("highpass", 3000, 0.12, 0.35, 0, 5500);
        chime([67, 72, 76, 79], 0.09, 0.09);
        break;
      case "wrong":
        chime([72, 71, 70, 69], 0.13, 0.07, "square");
        break;
      case "stage":
        tone(98, 0.3, 0.6, "sawtooth", 0, 92);
        hiss("lowpass", 500, 0.3, 0.25);
        break;
      case "caught":
        chime([64, 60, 57, 52], 0.17, 0.13);
        buzz(60);
        break;
      case "splash":
        hiss("lowpass", 2600, 0.55, 1.3, 0, 260);
        for (let i = 0; i < 7; i++) tone(260 + Math.random() * 500, 0.06, 0.12, "sine", 0.4 + i * 0.12, 700); // prettier-ignore
        buzz(40);
        break;
      case "bump":
        hiss("bandpass", 1100, Math.min(0.5, n * 0.045) * v, 0.16, 0, 500, 0.8);
        tone(120, Math.min(0.4, n * 0.035) * v, 0.16, "square", 0, 55);
        if (n > 6) buzz(20);
        break;
      case "scatter":
        for (let i = 0; i < 4; i++) tone((n === 2 ? 900 : 300) + Math.random() * 260, 0.07, 0.07, n === 2 ? "square" : "triangle", i * 0.05, 180); // prettier-ignore
        hiss("bandpass", 1500, 0.12, 0.2);
        break;
      case "spray":
      case "miss":
        hiss("bandpass", 4200, 0.25 * v, 0.4, 0, 6800, 0.6);
        tone(300, 0.08 * v, 0.12, "sine", 0, 700);
        break;
      case "sprayed":
        for (const w of [0, 0.35, 0.7]) hiss("bandpass", 4600, 0.2, 0.3, w, 6200, 0.7);
        chime([69, 73, 76, 81], 0.1, 0.07);
        break;
      case "washed":
        hiss("lowpass", 3400, 0.3, 1.2, 0, 900);
        chime([81, 85, 88], 0.09, 0.05, "sine");
        break;
      case "ran":
        chime([74, 70, 65], 0.16, 0.06, "sine");
        break;
      case "coat":
        hiss("lowpass", 1500, 0.2, 0.18, 0, 500);
        hiss("lowpass", 1900, 0.16, 0.16, 0.16, 600);
        break;
      case "enter":
        hiss("lowpass", 900, 0.3, 0.09);
        tone(95, 0.25, 0.1, "square", 0.02, 60);
        break;
      case "leave":
        if (n >= 0) tone(105, 0.25, 0.1, "square", 0, 58);
        break;
      case "leap":
        tone(500, 0.06 * v, 0.16, "sine", 0, 900);
        break;
      case "jump":
        hiss("bandpass", 600, 0.2, 0.7, 0, 1900);
        break;
      case "land":
        tone(80, 0.4, 0.2, "sine", 0, 40);
        hiss("lowpass", 900, 0.3, 0.2);
        chime([72, 76, 79, 84], 0.07, 0.08);
        buzz(30);
        break;
      case "money":
        if (n > 0) for (const [i, f] of [1568, 2093, 2637].entries()) tone(f, 0.04, 0.16, "triangle", i * 0.055); // prettier-ignore
        break;
      case "mural":
      case "wanted":
        chime([60, 64, 67, 71, 74, 79], 0.1, 0.08);
        break;
      case "step":
        chime([72, 79], 0.08, 0.06);
        break;
      case "done":
        chime([60, 67, 72, 76, 79, 84, 88], 0.095, 0.1);
        break;
      case "fail":
        chime([67, 66, 65, 60], 0.18, 0.08);
        break;
      case "vane":
        tone(hertz(45), 0.12, 1.2, "triangle");
        tone(hertz(51), 0.1, 1.2, "triangle", 0.18);
        break;
      case "poor":
        tone(170, 0.12, 0.1, "square", 0, 140);
        break;
      case "answer":
      case "call":
        tone(420, 0.09, 0.4, "sine");
        hiss("bandpass", 1800, 0.09, 0.08);
        break;
      case "horn":
        horn(n, v);
        break;
      case "block":
        hiss("lowpass", 1200, 0.14 * v, 0.3);
        break;
      case "tune":
        hiss("bandpass", 1900, 0.12, 0.3, 0, 700, 3);
        break;
      default:
    }
  };
  /** The bars of a station, a little ahead of time. */
  const perform = (station: number): void => {
    const c = ctx!;
    const s = MUSIC[station]!;
    if (station !== was) {
      was = station;
      [part, bar, step, next] = [0, 0, 0, c.currentTime + 0.15];
    }
    if (next < c.currentTime - 0.4) next = c.currentTime + 0.05;
    while (next < c.currentTime + 0.18) {
      const bars = s.parts[part % s.parts.length]!;
      const [bass, chord, line] = bars[bar]!;
      const n = line.length;
      const wait = Math.max(0, next + (step % 2 ? s.beat * s.swing : 0) - c.currentTime);
      const note = line[step]!;
      const off = step % 2 === 1;
      if (station === 0) {
        // Walks up and down the chord.
        if (!off) tone(hertz(bass + [0, 7, 12, 10][step / 2]!), 0.2, 0.34, "triangle", wait, undefined, 0.01, music); // prettier-ignore
        if (step === 2 || step === 6) hiss("highpass", 5200, 0.05, 0.14, wait, 7000, 0.6, music);
        hiss("highpass", 7600, off ? 0.018 : 0.03, 0.05, wait, 7600, 0.6, music);
        if (step === 3 || step === 6) for (const m of chord) tone(hertz(m), 0.035, 0.18, "triangle", wait, undefined, 0.004, music); // prettier-ignore
        if (note) for (const [k, g] of [[1, 0.12], [4, 0.03]] as const) tone(hertz(note) * k, g, 0.7 / k, "sine", wait, undefined, 0.003, music); // prettier-ignore
      } else if (station === 1) {
        if (step === 0) tone(hertz(bass), 0.22, 0.4, "triangle", wait, undefined, 0.01, music);
        if (step === 2 || step === 4) for (const m of chord) tone(hertz(m), 0.045, 0.15, "sawtooth", wait, undefined, 0.01, music); // prettier-ignore
        // A tenor through a long pipe.
        if (note) for (const d of [0.996, 1.004]) tone(hertz(note - 12) * d, 0.075, 0.55, "sawtooth", wait, undefined, 0.06, music); // prettier-ignore
      } else if (station === 2) {
        if (step === 0 || step === 3) tone(hertz(bass), 0.22, 0.4, "triangle", wait, undefined, 0.01, music); // prettier-ignore
        if ([0, 3, 4, 7].includes(step)) tone(step % 3 ? 210 : 320, 0.12, 0.08, "sine", wait, 150, 0.002, music); // prettier-ignore
        if (off) hiss("highpass", 6800, 0.02, 0.04, wait, 6800, 0.6, music);
        if (note) tone(hertz(note), 0.09, 0.45, "square", wait, hertz(note) * 0.998, 0.004, music);
        if (step === 6 && bar % 2) for (const m of chord) tone(hertz(m), 0.03, 0.6, "sine", wait, undefined, 0.05, music); // prettier-ignore
      } else if (station === 3) {
        if (!off) tone(hertz(bass - 12 + (step % 4 ? 7 : 0)), 0.2, 0.2, "triangle", wait, undefined, 0.006, music); // prettier-ignore
        if (step === 0 || step === 4 || step === 5) tone(110, 0.22, 0.1, "sine", wait, 48, 0.002, music); // prettier-ignore
        if (step === 2 || step === 6) hiss("bandpass", 1700, 0.17, 0.09, wait, 1200, 0.8, music);
        if (off) for (const m of chord) tone(hertz(m), 0.03, 0.09, "square", wait, undefined, 0.004, music); // prettier-ignore
        if (note) for (const k of [1, 2]) tone(hertz(note) * k, 0.05 / k, 0.22, "square", wait, undefined, 0.008, music); // prettier-ignore
      }
      next += s.beat;
      if (++step >= n) {
        step = 0;
        if (++bar >= bars.length) {
          bar = 0;
          // Now and then the second half comes twice.
          part += Math.random() < 0.7 ? 1 : 0;
        }
      }
    }
  };
  /** Snare and tuba of a hurry, over the radio or alone. */
  const hurry = (heat: number, dt: number): void => {
    drum -= dt;
    if (drum > 0) return;
    drum += 0.17;
    const i = (gear = (gear + 1) % 16);
    hiss("highpass", 4200, 0.03 + (i % 4 === 2 ? 0.07 : 0) * heat, 0.05, 0, 5200);
    if (i % 2 === 0) tone(hertz([33, 33, 36, 33, 39, 38, 36, 32][i / 2]!), 0.16, 0.15, "triangle", 0, undefined, 0.006); // prettier-ignore
    if (heat > 0.6 && i % 8 === 3) for (const m of [57, 60, 63]) tone(hertz(m), 0.035, 0.1, "sawtooth", 0, undefined, 0.006); // prettier-ignore
  };
  const sound: Sound = {
    station: 0,
    volume(s, m) {
      [loud, tune] = [s, m];
      if (ctx) sfx.gain.value = s;
    },
    play,
    update(h, dt) {
      if (!ctx) return;
      const now = ctx.currentTime;
      const ease = (p: AudioParam, v: number, t = 0.08): void => void p.setTargetAtTime(v, now, t);
      const k = h.kind >= 0 ? KINDS[h.kind]! : null;
      const on = h.playing && k !== null;
      if (k) {
        // Three gears that one hears.
        const share = Math.min(1, h.speed / k.top);
        const turns =
          k.id === "float" ? 0.4 + share : 0.32 + ((share * 3) % 1) * 0.5 + share * 0.35;
        const f = (k.size === "large" ? 62 : k.id === "scooter" ? 150 : k.id === "sports" ? 98 : 82) * (0.6 + turns); // prettier-ignore
        ease(engine.a.frequency, k.id === "float" ? 380 * turns : f);
        ease(engine.b.frequency, f * 0.5);
        ease(engine.low.frequency, 220 + turns * 620 + Math.max(0, h.gas) * 500);
      }
      ease(engine.gain.gain, on ? (k!.id === "float" ? 0.02 : 0.07 + Math.max(0, h.gas) * 0.05) : 0, 0.12); // prettier-ignore
      ease(tyres!.gain, h.playing ? Math.min(0.3, Math.max(0, h.slip - 2) * 0.045) : 0, 0.05);
      ease(rain!.gain, h.playing ? h.rain * (h.inside ? 0.02 : 0.075) : 0, 0.5);
      ease(spray!.gain, h.playing && h.spraying ? 0.12 : 0, 0.03);
      const near = Math.max(0, 1 - h.siren / 130) ** 2;
      ease(siren.gain.gain, h.playing ? near * 0.085 : 0, 0.15);
      siren.osc.frequency.setTargetAtTime(Math.floor(now / 0.62) % 2 ? 440 : 587, now, 0.012);
      chop = (chop + dt * 11) % 1;
      ease(rotor!.gain, h.playing ? Math.max(0, 1 - h.copter / 160) * (chop < 0.5 ? 0.6 : 0.15) : 0, 0.02); // prettier-ignore
      ringAt -= dt;
      if (h.playing && h.phone < 90 && ringAt <= 0) {
        ringAt = 2.6;
        const v = (1 - h.phone / 90) ** 1.6 * 0.09;
        for (let i = 0; i < 14; i++) if (i !== 7) tone(i % 2 ? 1480 : 1245, v, 0.07, "triangle", i * 0.055); // prettier-ignore
      }
      const radio = sound.station < MUSIC.length;
      const plays = radio && (on || !h.playing);
      music.gain.setTargetAtTime(plays ? tune * (h.playing ? 0.85 : 0.7) : 0, now, 0.25);
      ease(tube.frequency, h.playing ? 1150 : 900, 0.3);
      if (plays && tune > 0) perform(sound.station);
      if (h.playing && h.chase > 0) hurry(h.chase, dt);
      else drum = 0;
    },
  };
  return sound;
}
