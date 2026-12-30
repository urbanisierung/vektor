/**
 * Every sound is made here, nothing is loaded. The music is a clockwork: it ticks, and each self that one has adds a voice to it, in
 * the colour of its weapon. At the eighth loop nine of them play.
 */
import { buzz, resumeSound } from "@vektor/shell";
import { KINDS, type Weapon, WEAPONS } from "../core/tuning";
import type { What } from "../core/world";

export interface Heard {
  /** The selves' weapons, the living one last. */
  voices: readonly Weapon[];
  /** 0..1. */
  flame: number;
  playing: boolean;
  /** Time runs back. */
  back: boolean;
  /** A queen or Midnight is there. */
  great: boolean;
}
export interface Sound {
  volume(sound: number, music: number): void;
  play(what: What | "button" | "card" | "won" | "lost" | "open", n?: number, own?: boolean): void;
  update(heard: Heard): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Four bars: the bass, and the notes that all voices take theirs from. */
const CHORDS: readonly (readonly number[])[] = [
  [38, 62, 65, 69, 72],
  [34, 62, 65, 70, 74],
  [41, 60, 65, 69, 76],
  [33, 61, 64, 69, 73],
  [38, 62, 65, 69, 77],
  [43, 62, 67, 70, 74],
  [34, 62, 65, 70, 77],
  [45, 61, 64, 67, 73],
];
/** Per weapon which sixteenths, as steps through the chord; -1 rests. */
const PATTERNS: Readonly<
  Record<
    Weapon,
    { steps: readonly number[]; up: number; type: OscillatorType; long: number; loud: number }
  >
> = {
  // prettier-ignore
  needle: { steps: [0, -1, 2, -1, 1, -1, 3, -1, 0, -1, 2, -1, 3, -1, 1, -1], up: 12, type: "triangle", long: 0.16, loud: 0.05 }, // prettier-ignore
  pendulum: { steps: [0, -1, -1, -1, -1, -1, 1, -1, 0, -1, -1, -1, -1, -1, 2, -1], up: -12, type: "sine", long: 0.6, loud: 0.12 }, // prettier-ignore
  bell: { steps: [3, -1, -1, -1, -1, -1, -1, -1, 2, -1, -1, -1, -1, -1, -1, -1], up: 12, type: "sine", long: 1.7, loud: 0.07 }, // prettier-ignore
  spark: { steps: [-1, 3, 2, -1, -1, 3, 1, -1, -1, 3, 2, -1, 0, -1, 1, 2], up: 12, type: "square", long: 0.07, loud: 0.018 }, // prettier-ignore
  mortar: { steps: [0, -1, -1, 0, -1, -1, -1, -1, 0, -1, -1, 0, -1, -1, 0, -1], up: -24, type: "triangle", long: 0.24, loud: 0.15 }, // prettier-ignore
  winter: { steps: [-1, -1, -1, -1, 3, -1, -1, -1, -1, -1, -1, -1, 2, -1, 3, -1], up: 24, type: "sine", long: 0.9, loud: 0.028 }, // prettier-ignore
  trap: { steps: [-1, -1, 1, -1, -1, -1, 1, 1, -1, -1, 1, -1, -1, 1, -1, -1], up: 0, type: "square", long: 0.045, loud: 0.022 }, // prettier-ignore
  thread: { steps: [1, -1, -1, -1, 2, -1, -1, -1, 3, -1, -1, -1, 2, -1, -1, -1], up: 0, type: "sawtooth", long: 0.42, loud: 0.02 }, // prettier-ignore
  lantern: { steps: [0, -1, -1, -1, -1, -1, -1, -1, 1, -1, -1, -1, -1, -1, -1, -1], up: 0, type: "triangle", long: 1.3, loud: 0.05 }, // prettier-ignore
  music: { steps: [2, -1, 3, 1, -1, 2, -1, 0, 3, -1, 2, 3, -1, 1, 2, -1], up: 24, type: "sine", long: 0.45, loud: 0.035 }, // prettier-ignore
};
const STEP = 60 / 118 / 4;

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let filter: BiquadFilterNode;
  let noise: AudioBuffer;
  let [loud, tune, want, live, step, next] = [0.8, 0.6, -1, 0, 0, 0];
  /** When a kind of sound was last made: many at once are one. */
  const last = new Map<string, number>();

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -15;
    limit.connect(c.destination);
    sfx = c.createGain();
    sfx.gain.value = loud;
    sfx.connect(limit);
    music = c.createGain();
    music.gain.value = 0;
    filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 9000;
    music.connect(filter).connect(limit);
    const echo = c.createDelay(1);
    echo.delayTime.value = STEP * 3;
    const less = c.createGain();
    less.gain.value = 0.32;
    filter.connect(echo).connect(less).connect(limit);
    less.connect(echo);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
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
    if (!ctx || live > 56) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.005);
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
    if (!ctx || live > 56) return;
    const at = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.setValueAtTime(f, at);
    if (to !== f) b.frequency.exponentialRampToValueAtTime(to, at + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b).connect(g).connect(out);
    s.start(at, Math.random() * 0.9);
    s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  };
  const chime = (notes: readonly number[], gap: number, gain: number, long: number): void =>
    notes.forEach((n, i) => {
      tone(hertz(n), gain, long, "sine", i * gap);
      tone(hertz(n) * 2.76, gain * 0.2, long * 0.4, "sine", i * gap);
    });
  /** At most one of these in so many seconds. */
  const often = (what: string, gap: number): boolean => {
    const now = ctx!.currentTime;
    if (now - (last.get(what) ?? -9) < gap) return false;
    last.set(what, now);
    return true;
  };
  return {
    volume(sound, songs) {
      [loud, tune, want] = [sound, songs, -1];
      if (ctx) sfx.gain.setTargetAtTime(sound, ctx.currentTime, 0.05);
    },
    play(what, n = 0, own = true) {
      if (!ctx) return;
      // Earlier selves are heard from further away.
      const k = own ? 1 : 0.35;
      switch (what) {
        case "button":
          tone(1500, 0.04, 0.05, "square");
          break;
        case "card":
          chime([69, 76], 0.06, 0.09, 0.5);
          hiss("highpass", 3000, 0.05, 0.12);
          break;
        case "shot":
          if (often(`shot${own}`, 0.07)) tone(1900, 0.03 * k, 0.06, "triangle", 0, 700);
          break;
        case "swing":
          hiss("bandpass", 320, 0.22 * k, 0.24, 0, 900);
          tone(150, 0.12 * k, 0.2, "sine", 0, 70);
          break;
        case "ring":
          chime([81], 0, 0.09 * k, 1.5);
          break;
        case "spark":
          if (n === 0) hiss("highpass", 4200, 0.09 * k, 0.09, 0, 1500);
          break;
        case "throw":
          tone(240, 0.08 * k, 0.16, "triangle", 0, 480);
          break;
        case "blast":
          if (!often("blast", 0.06)) break;
          tone(120, 0.24 * (0.5 + k / 2), 0.32, "sine", 0, 36);
          hiss("lowpass", 1500, 0.2 * (0.5 + k / 2), 0.28, 0, 160);
          break;
        case "breath":
          if (often("breath", 0.4)) hiss("bandpass", 2600, 0.03 * k, 0.45, 0, 1500);
          break;
        case "trap":
          tone(900, 0.03 * k, 0.05, "square", 0, 500);
          break;
        case "ray":
          if (often(`ray${own}`, 0.09)) tone(520 + 420 * n, 0.018 * k, 0.12, "sawtooth");
          break;
        case "cut":
          if (often(`cut${own}`, 0.22)) tone(1250, 0.016 * k, 0.24, "sawtooth", 0, 1180);
          break;
        case "note":
          tone(hertz([74, 77, 81, 84][n % 4]!), 0.05 * k, 0.3);
          break;
        case "fall": {
          if (!often(`fall${n}`, 0.045)) break;
          const heavy = n > 0;
          tone(heavy ? 300 : 620, 0.06, heavy ? 0.2 : 0.09, "triangle", 0, heavy ? 80 : 210);
          hiss("bandpass", heavy ? 900 : 2300, 0.06, 0.08);
          if (KINDS[n] === "queen" || KINDS[n] === "midnight") {
            chime([62, 69, 74, 77, 81, 86], 0.09, 0.14, 1.8);
            tone(90, 0.3, 1.4, "sine", 0, 30);
          }
          break;
        }
        case "burst":
          hiss("bandpass", 700, 0.14, 0.22, 0, 2400);
          break;
        case "bite":
          tone(210, 0.2, 0.34, "sawtooth", 0, 90);
          hiss("lowpass", 900, 0.22, 0.3);
          break;
        case "hurt":
          tone(330, 0.2, 0.26, "square", 0, 110);
          hiss("highpass", 1800, 0.12, 0.12);
          buzz(40);
          break;
        case "dash":
          hiss("bandpass", 700, 0.13, 0.2, 0, 2600);
          break;
        case "wound":
          if (own)
            for (let i = 0; i < 5; i++) tone(1100 + i * 170, 0.03, 0.035, "square", i * 0.035);
          break;
        case "down":
        case "out":
          tone(220, 0.24, 1.2, "triangle", 0, 40);
          buzz([60, 40, 90]);
          break;
        case "rescue":
          chime([69, 74, 78, 81], 0.07, 0.1, 0.8);
          break;
        case "gate":
          tone(73, 0.2, 0.9, "triangle", 0, 58);
          tone(110, 0.09, 0.8, "sawtooth", 0, 104);
          break;
        case "held":
          chime([74, 81, 86], 0.12, 0.16, 2);
          break;
        case "stomp":
          tone(80, 0.42, 0.7, "sine", 0, 26);
          hiss("lowpass", 700, 0.34, 0.5, 0, 90);
          buzz(60);
          break;
        case "charge":
          tone(196, 0.09, 0.5, "sawtooth", 0, 280);
          break;
        case "spit":
          tone(500, 0.05, 0.14, "sawtooth", 0, 900);
          break;
        case "open":
          chime([74, 78, 81, 86, 90], 0.08, 0.1, 1.2);
          break;
        case "won":
          chime([62, 69, 74, 78, 81, 86, 90, 93], 0.13, 0.15, 2.8);
          break;
        case "lost":
          chime([69, 65, 62, 57], 0.24, 0.12, 1.8);
      }
    },
    update({ voices, flame, playing, back, great }) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const target = tune * (playing || back ? 1 : 0.55);
      if (target !== want) {
        want = target;
        music.gain.setTargetAtTime(target, now, 0.25);
      }
      // The weaker the flame, the duller it sounds; as time runs back it sinks into the water.
      filter.frequency.setTargetAtTime(back ? 420 : playing ? 1400 + 8500 * flame : 2200, now, back ? 0.08 : 0.3); // prettier-ignore
      if (tune <= 0) return;
      if (next < now - 0.5) next = now + 0.06;
      while (next < now + 0.12) {
        const wait = next - now;
        const at = back ? 127 - (step % 128) : step;
        const chord = CHORDS[Math.floor(at / 16) % CHORDS.length]!;
        const beat = at % 16;
        // Tick, tock.
        if (beat % 4 === 0) {
          tone(beat % 8 ? 1500 : 2100, 0.035, 0.03, "square", wait, beat % 8 ? 1200 : 1700, music);
          hiss("highpass", 5000, 0.03, 0.025, wait, 5000, music);
        }
        if (beat === 0 || beat === 10) tone(hertz(chord[0]!), 0.15, 0.7, "triangle", wait, hertz(chord[0]!), music); // prettier-ignore
        if (great && playing && beat % 4 === 0) tone(62, 0.34, 0.2, "sine", wait, 38, music);
        if (voices.length === 0 && beat % 4 === 2)
          tone(hertz(chord[1 + ((beat >> 2) % 4)]! + 12), 0.04, 1.1, "sine", wait, hertz(chord[1 + ((beat >> 2) % 4)]! + 12), music); // prettier-ignore
        // Each weapon once; more of the same play it an octave higher.
        for (let w = 0; w < WEAPONS.length; w++) {
          let count = 0;
          for (const v of voices) if (v === WEAPONS[w]) count++;
          if (count === 0) continue;
          const p = PATTERNS[WEAPONS[w]!];
          const s = p.steps[beat]!;
          if (s < 0) continue;
          const f = hertz(chord[1 + s]! + p.up);
          tone(f, p.loud, p.long, p.type, wait, f, music);
          if (count > 1) tone(f * 2, p.loud * 0.4, p.long * 0.7, "sine", wait, f * 2, music);
        }
        step++;
        next += STEP;
      }
    },
  };
}
