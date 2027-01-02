/**
 * Every sound is made here, nothing is loaded. The music is a small band on the rim of the tub: a tuba, a ukulele and somebody who hits
 * jars filled with water. It plays another tune in every tub, and all of it when time runs out.
 */
import { buzz, resumeSound } from "@vektor/shell";
import type { TubName } from "../core/tuning";
import type { What } from "../core/world";

export interface Heard {
  tub: TubName;
  playing: boolean;
  /** 0..1: how much is at stake. */
  heat: number;
  /** Of the own boat: speed, on the water, foam burning. */
  speed: number;
  held: boolean;
  burning: boolean;
  /** Shown again: everything is under water. */
  replay: boolean;
}
export interface Sound {
  volume(sound: number, music: number): void;
  /** `near` 0..1: how close it is. */
  play(what: What | "button" | "won" | "lost" | "open" | "medal", n?: number, near?: number): void;
  update(heard: Heard): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

interface Tune {
  /** Eighths a minute. */
  pace: number;
  /** One a bar: the bass, then three or four notes. */
  chords: readonly (readonly number[])[];
  /** Eighths, eight a bar; 0 rests. */
  lead: readonly number[];
  jar: OscillatorType;
  /** Which eighths the ukulele strums. */
  strum: readonly number[];
}
const [C, F, G, Am, Dm, Em, E7, G7] = [[36, 60, 64, 67], [41, 60, 65, 69], [43, 59, 62, 67], [45, 60, 64, 69], [38, 62, 65, 69], [40, 59, 64, 67], [40, 59, 62, 68], [43, 59, 65, 67]]; // prettier-ignore
const [Bb, Gm] = [
  [34, 58, 62, 65],
  [43, 58, 62, 67],
];
const TUNES: Readonly<Record<TubName, Tune>> = {
  // A stroll in the sun.
  rolltop: {
    pace: 252,
    chords: [C!, C!, F!, G!, C!, Am!, Dm!, G7!],
    // prettier-ignore
    lead: [79, 0, 76, 0, 79, 84, 0, 0, 83, 0, 79, 0, 76, 0, 0, 0, 77, 0, 81, 0, 84, 81, 0, 77, 74, 0, 79, 0, 0, 0, 0, 0,
      79, 0, 76, 79, 0, 84, 0, 88, 0, 84, 81, 0, 76, 0, 0, 0, 77, 0, 74, 77, 0, 81, 0, 79, 77, 74, 71, 74, 72, 0, 0, 0],
    jar: "sine",
    strum: [2, 3, 6],
  },
  // A slow tango beside the fire.
  boiler: {
    pace: 216,
    chords: [Am!, Am!, Dm!, E7!, Am!, Dm!, E7!, Am!],
    // prettier-ignore
    lead: [69, 0, 0, 72, 71, 69, 68, 0, 69, 0, 76, 0, 0, 0, 0, 0, 77, 0, 0, 76, 74, 77, 0, 74, 71, 0, 68, 0, 0, 0, 0, 0,
      81, 0, 0, 80, 81, 0, 76, 0, 77, 76, 74, 0, 69, 0, 0, 0, 71, 0, 74, 0, 77, 76, 74, 71, 69, 0, 0, 0, 0, 0, 0, 0],
    jar: "triangle",
    strum: [3, 4, 6],
  },
  // Late, on the top floor.
  hotel: {
    pace: 208,
    chords: [Dm!, Bb!, Gm!, [45, 61, 64, 67, 70], Dm!, F!, Gm!, [45, 61, 64, 67]],
    // prettier-ignore
    lead: [0, 0, 74, 77, 0, 81, 0, 79, 0, 0, 77, 0, 74, 0, 0, 0, 0, 0, 70, 74, 0, 79, 0, 77, 0, 76, 0, 73, 0, 0, 0, 0,
      0, 86, 0, 84, 0, 81, 0, 0, 0, 81, 0, 79, 77, 0, 0, 0, 0, 74, 77, 79, 0, 82, 0, 81, 0, 79, 0, 76, 73, 0, 0, 0],
    jar: "sine",
    strum: [1, 4, 7],
  },
  // Washing up to a polka.
  sink: {
    pace: 288,
    chords: [G!, G!, C!, G!, Em!, C!, [38, 62, 66, 69], G!],
    // prettier-ignore
    lead: [79, 79, 83, 0, 86, 0, 83, 0, 79, 81, 83, 81, 79, 0, 74, 0, 76, 76, 79, 0, 84, 0, 79, 0, 83, 81, 79, 81, 83, 0, 0, 0,
      88, 0, 86, 0, 83, 0, 79, 0, 84, 83, 81, 79, 76, 0, 0, 0, 78, 81, 84, 81, 78, 0, 74, 0, 79, 0, 83, 0, 79, 0, 0, 0],
    jar: "triangle",
    strum: [2, 6],
  },
  // Rain, and no hurry.
  pond: {
    pace: 192,
    chords: [F!, Am!, Bb!, F!, Dm!, Am!, Gm!, [36, 58, 64, 67]],
    // prettier-ignore
    lead: [72, 0, 77, 0, 81, 0, 0, 84, 0, 0, 81, 0, 0, 0, 0, 0, 82, 0, 77, 0, 74, 0, 0, 77, 0, 0, 72, 0, 0, 0, 0, 0,
      74, 0, 77, 0, 81, 0, 0, 86, 0, 84, 0, 81, 0, 0, 0, 0, 79, 0, 82, 0, 81, 79, 0, 74, 76, 0, 79, 0, 0, 0, 0, 0],
    jar: "sine",
    strum: [2, 4, 7],
  },
};

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let filter: BiquadFilterNode;
  let noise: AudioBuffer;
  /** Water along the hull, and foam that burns. */
  let hull: { gain: GainNode; band: BiquadFilterNode };
  let fizz: GainNode;
  let [loud, tune, want, live, step, next] = [0.8, 0.6, -1, 0, 0, 0];
  let tuneOf: TubName = "rolltop";
  const last = new Map<string, number>();

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -14;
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
    // Everything rings a little, as it does in a bathroom.
    const echo = c.createDelay(0.5);
    echo.delayTime.value = 0.13;
    const less = c.createGain();
    less.gain.value = 0.26;
    sfx.connect(echo);
    filter.connect(echo);
    echo.connect(less).connect(limit);
    less.connect(echo);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const flow = (
      type: BiquadFilterType,
      f: number,
      q: number,
    ): { gain: GainNode; band: BiquadFilterNode } => {
      // prettier-ignore
      const s = c.createBufferSource();
      s.buffer = noise;
      s.loop = true;
      const band = c.createBiquadFilter();
      band.type = type;
      band.frequency.value = f;
      band.Q.value = q;
      const gain = c.createGain();
      gain.gain.value = 0;
      s.connect(band).connect(gain).connect(sfx);
      s.start();
      return { gain, band };
    };
    hull = flow("bandpass", 500, 0.7);
    fizz = flow("highpass", 3600, 0.5).gain;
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
    if (!ctx || live > 56 || gain <= 0) return;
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
    if (!ctx || live > 56 || gain <= 0) return;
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
  const jars = (notes: readonly number[], gap: number, gain: number, long: number): void =>
    notes.forEach((n, i) => {
      tone(hertz(n), gain, long, "sine", i * gap);
      tone(hertz(n) * 3.9, gain * 0.25, long * 0.25, "sine", i * gap);
    });
  /** A drop, a bubble: a tone that rises. */
  const blip = (f: number, gain: number, wait = 0): void => tone(f, gain, 0.09, "sine", wait, f * 1.9); // prettier-ignore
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
    play(what, n = 0, near = 1) {
      if (!ctx) return;
      const k = near;
      switch (what) {
        case "button":
          blip(700, 0.08);
          break;
        case "count":
          jars([67], 0, 0.16, 0.5);
          break;
        case "go":
          jars([79, 84], 0.05, 0.18, 0.9);
          hiss("lowpass", 1800, 0.12, 0.4, 0, 400);
          break;
        case "touch":
          // Rubber: a hollow thud, brighter the harder.
          if (!often("touch", 0.05)) break;
          tone(150 + n * 5, Math.min(0.42, 0.09 + n * 0.014) * k, 0.18, "sine", 0, 70);
          tone(420 + n * 14, Math.min(0.14, n * 0.007) * k, 0.07, "triangle", 0, 240);
          if (n > 14) hiss("bandpass", 1500, 0.1 * k, 0.09);
          break;
        case "shot":
          hiss("bandpass", 600, 0.13 * k, 0.3, 0, 2400);
          break;
        case "save":
          jars([72, 79], 0.07, 0.12, 0.6);
          break;
        case "goal":
          // Down the pipe: gulps that get deeper, and then the band.
          for (let i = 0; i < 6; i++) blip(520 - i * 62, 0.2, i * 0.09);
          tone(130, 0.34, 0.9, "sine", 0, 44);
          jars([72, 76, 79, 84, 88], 0.09, 0.15, 1.3);
          buzz([40, 40, 90]);
          break;
        case "hop":
          blip(300, 0.1 * k);
          hiss("bandpass", 900, 0.07 * k, 0.14, 0, 2200);
          break;
        case "crest":
          blip(300, 0.12 * k);
          jars([76, 81], 0.06, 0.1 * k, 0.6);
          hiss("bandpass", 700, 0.12 * k, 0.26, 0, 2800);
          break;
        case "whirl":
          hiss("bandpass", 500, 0.17 * k, 0.24, 0, 2000);
          break;
        case "thump":
          tone(105, 0.34 * k, 0.32, "sine", 0, 42);
          hiss("lowpass", 900, 0.16 * k, 0.4, 0, 240);
          break;
        case "slam":
          tone(88, 0.46 * k, 0.5, "sine", 0, 32);
          hiss("lowpass", 2400, 0.3 * k, 0.55, 0, 260);
          if (k > 0.8) buzz(45);
          break;
        case "kick":
          tone(240, 0.16 * k, 0.16, "triangle", 0, 480);
          break;
        case "dive":
          tone(520, 0.07 * k, 0.22, "sine", 0, 190);
          break;
        case "land":
        case "splash":
          if (often("splash", 0.08)) hiss("lowpass", 1700, Math.min(0.24, 0.03 + n * 0.014) * k, 0.32, 0, 350); // prettier-ignore
          break;
        case "dunk":
          for (let i = 0; i < 5; i++) blip(260 + ((i * 97) % 180), 0.13 * k, i * 0.06);
          tone(180, 0.24 * k, 0.4, "sine", 0, 60);
          if (k > 0.8) buzz(70);
          break;
        case "bump":
          if (often("bump", 0.1)) tone(330, 0.1 * k, 0.1, "triangle", 0, 190);
          break;
        case "scoop":
          for (let i = 0; i < (n > 1 ? 5 : 2); i++) blip(900 + i * 210, 0.055 * k, i * 0.035);
          break;
        case "bounce":
          if (often("bounce", 0.06)) tone(210, Math.min(0.2, n * 0.018) * k, 0.12, "sine", 0, 120);
          break;
        case "film":
          tone(980, 0.06 * k, 0.3, "sine", 0, 1300);
          break;
        case "weather":
          if (n === 0) jars([64, 64], 0.16, 0.08, 0.4);
          else hiss("lowpass", 1200, 0.16, 1.2, 0, 500);
          break;
        case "geyser":
          tone(60, 0.3 * k, 0.6, "sine", 0, 150);
          for (let i = 0; i < 6; i++) blip(200 + i * 60, 0.09 * k, i * 0.05);
          break;
        case "drop":
          tone(1100, 0.16 * k, 0.2, "sine", 0, 420);
          tone(120, 0.24 * k, 0.4, "sine", 0.04, 48);
          break;
        case "plug":
          tone(n ? 90 : 160, 0.24, 1.1, "sawtooth", 0, n ? 62 : 90);
          break;
        case "gulp":
          for (let i = 0; i < 4; i++) blip(320 - i * 50, 0.18, i * 0.11);
          break;
        case "golden":
          jars([67, 72, 76, 79, 84], 0.11, 0.16, 1.6);
          break;
        case "over":
          tone(230, 0.24, 1.3, "sawtooth", 0, 224);
          tone(290, 0.16, 1.3, "sawtooth", 0, 283);
          break;
        case "open":
        case "medal":
          jars([72, 76, 79, 84, 88], 0.08, 0.13, 1.2);
          break;
        case "won":
          jars([60, 64, 67, 72, 76, 79, 84, 88], 0.12, 0.16, 2.2);
          break;
        case "lost":
          jars([67, 65, 62, 59, 60], 0.22, 0.12, 1.4);
      }
    },
    update({ tub, playing, heat, speed, held, burning, replay }) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      hull.gain.gain.setTargetAtTime(playing && held ? Math.min(0.09, speed * 0.0042) : 0, now, 0.06); // prettier-ignore
      hull.band.frequency.setTargetAtTime(300 + speed * 48, now, 0.08);
      fizz.gain.setTargetAtTime(playing && burning ? 0.06 : 0, now, 0.05);
      const target = tune * (playing ? 0.8 : 1);
      if (target !== want) {
        want = target;
        music.gain.setTargetAtTime(target, now, 0.3);
      }
      filter.frequency.setTargetAtTime(replay ? 480 : playing ? 3200 + 5800 * heat : 6500, now, replay ? 0.08 : 0.3); // prettier-ignore
      if (tune <= 0) return;
      if (next < now - 0.5) next = now + 0.06;
      while (next < now + 0.14) {
        const wait = next - now;
        const beat = step % 8;
        if (beat === 0) tuneOf = tub;
        const song = TUNES[tuneOf];
        const bar = Math.floor(step / 8) % song.chords.length;
        const chord = song.chords[bar]!;
        const round = Math.floor(step / 64) % 4;
        if (beat === 0 || beat === 4) {
          const f = hertz(beat === 0 ? chord[0]! : chord[0]! + 7);
          tone(f, 0.17, 0.3, "triangle", wait, f, music);
          tone(f * 2, 0.045, 0.16, "sawtooth", wait, f * 2, music);
        }
        if (song.strum.includes(beat))
          for (let i = 1; i < chord.length; i++) tone(hertz(chord[i]!), 0.034, 0.16, "triangle", wait + i * 0.012, hertz(chord[i]!), music); // prettier-ignore
        // The tune rests in every fourth round while one plays.
        const note = song.lead[step % 64]!;
        if (note && (!playing || round !== 3 || heat > 0.5)) {
          tone(hertz(note), 0.075, 0.34, song.jar, wait, hertz(note), music);
          tone(hertz(note) * 3.9, 0.018, 0.07, "sine", wait, hertz(note) * 3.9, music);
          if (heat > 0.6) tone(hertz(note + 12), 0.022, 0.2, "triangle", wait, hertz(note + 12), music); // prettier-ignore
        }
        hiss("highpass", 6500, beat % 2 ? 0.028 : 0.012, 0.035, wait, 6500, music);
        if (heat > 0.4 && beat % 2 === 0) tone(86, 0.16 * heat, 0.13, "sine", wait, 48, music);
        step++;
        next += 60 / (song.pace * (1 + 0.08 * heat));
      }
    },
  };
}
