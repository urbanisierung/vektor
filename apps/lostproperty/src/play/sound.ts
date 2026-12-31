/**
 * Every sound is made here, nothing is loaded. One tune goes through the whole game, a waltz: each place plays it in its own way, at its own
 * pace, on its own instruments, some of them only the half that they remember. Who speaks babbles in a voice of their own.
 */
import { buzz, resumeSound } from "@vektor/shell";
import type { SceneId } from "../core/story";

export interface Sound {
  volume(sound: number, music: number, voices: number): void;
  play(name: string): void;
  babble(who: string, words: number): void;
  hush(): void;
  /** Where one is: what is played and what is heard there. `warm`: something burns. */
  place(scene: SceneId | "title", warm: boolean): void;
  update(): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** The tune, three beats a bar, -1 holds: sixteen bars above middle C. */
const TUNE: readonly number[] = [
  64, 67, 72, 71, -1, 67, 69, 72, 76, 74, -1, -1, 72, 71, 69, 67, -1, 64, 65, 69, 67, 64, -1, -1,
  65, 69, 72, 71, -1, 74, 76, 74, 72, 69, -1, -1, 65, 67, 69, 67, -1, 72, 71, 74, 71, 72, -1, -1,
]; // prettier-ignore
const CHORDS: readonly (readonly [number, number, number])[] = [
  [48, 64, 67], [52, 67, 71], [53, 65, 69], [55, 67, 71], [53, 65, 69], [48, 64, 67], [50, 65, 69], [48, 64, 67],
  [53, 65, 69], [55, 67, 71], [48, 64, 67], [57, 64, 69], [53, 65, 69], [48, 64, 67], [55, 65, 71], [48, 64, 67],
]; // prettier-ignore
/** The same, but as if it were later in the day. */
const minor = (n: number): number => ([4, 9, 11].includes(((n % 12) + 12) % 12) ? n - 1 : n);

interface Way {
  /** Beats a minute. */
  beat: number;
  up: number;
  minor?: boolean;
  lead: "box" | "reed" | "string" | "horn" | "glass" | "none";
  /** oom and pah: how loud. */
  bass: number;
  pah: number;
  /** One bar in so many is played; the others are only accompanied. */
  rest?: number;
  noise?: "wind" | "tick" | "rail" | "sea" | "hum" | "";
}
const WAYS: Readonly<Record<SceneId | "title", Way>> = {
  title: { beat: 104, up: 0, lead: "box", bass: 0.09, pah: 0.03, noise: "wind" },
  office: { beat: 96, up: 0, lead: "reed", bass: 0.08, pah: 0.026, rest: 2, noise: "tick" },
  shelves: { beat: 72, up: 12, lead: "box", bass: 0.04, pah: 0, rest: 2, noise: "hum" },
  platform: { beat: 80, up: -2, lead: "horn", bass: 0.07, pah: 0.018, rest: 3, noise: "wind" },
  waiting: { beat: 88, up: 2, lead: "reed", bass: 0.09, pah: 0.03, rest: 2, noise: "" },
  square: { beat: 112, up: 5, lead: "box", bass: 0.09, pah: 0.035, rest: 2, noise: "wind" },
  bank: { beat: 92, up: -5, minor: true, lead: "string", bass: 0.1, pah: 0.03, rest: 2, noise: "tick" }, // prettier-ignore
  tower: { beat: 120, up: 0, minor: true, lead: "glass", bass: 0.06, pah: 0.02, rest: 3, noise: "tick" }, // prettier-ignore
  opera: { beat: 132, up: 0, lead: "string", bass: 0.12, pah: 0.045, rest: 2, noise: "" },
  lobby: {
    beat: 108,
    up: 3,
    minor: true,
    lead: "reed",
    bass: 0.11,
    pah: 0.036,
    rest: 2,
    noise: "",
  },
  garden: { beat: 100, up: 7, lead: "glass", bass: 0.07, pah: 0.03, rest: 2, noise: "" },
  corridor: { beat: 66, up: 3, minor: true, lead: "glass", bass: 0.05, pah: 0, rest: 3, noise: "hum" }, // prettier-ignore
  room31: { beat: 60, up: 0, lead: "box", bass: 0.04, pah: 0.014, rest: 2, noise: "" },
  sleeper: { beat: 144, up: -4, minor: true, lead: "horn", bass: 0.1, pah: 0.02, rest: 3, noise: "rail" }, // prettier-ignore
  cab: { beat: 168, up: -4, minor: true, lead: "horn", bass: 0.12, pah: 0.03, rest: 2, noise: "rail" }, // prettier-ignore
  forgood: { beat: 54, up: 0, lead: "horn", bass: 0.05, pah: 0, rest: 3, noise: "sea" },
  far: { beat: 58, up: -3, lead: "string", bass: 0.05, pah: 0.012, rest: 2, noise: "sea" },
  tomorrow: { beat: 116, up: 0, lead: "string", bass: 0.12, pah: 0.05, rest: 1, noise: "" },
};
interface Voice {
  /** Midi note, how much it moves, syllables a second. */
  at: number;
  move: number;
  pace: number;
  type: OscillatorType;
}
const V = (at: number, move: number, pace: number, type: OscillatorType): Voice => ({ at, move, pace, type }); // prettier-ignore
const VOICES: Readonly<Record<string, Voice>> = {
  me: V(62, 4, 9, "triangle"),
  halt: V(48, 3, 7, "sawtooth"),
  sharpe: V(60, 2, 11, "square"),
  crumb: V(63, 6, 9, "triangle"),
  tarry: V(66, 5, 5, "sine"),
  linger: V(50, 2, 5, "triangle"),
  dot: V(76, 8, 11, "triangle"),
  strake: V(57, 7, 10, "sawtooth"),
  founder: V(38, 4, 5, "sawtooth"),
  dunn: V(57, 2, 8, "triangle"),
  ida: V(61, 3, 12, "square"),
  serafina: V(70, 11, 7, "sine"),
  pim: V(59, 9, 9, "sawtooth"),
  nil: V(55, 1, 8, "sine"),
  grote: V(43, 3, 6, "square"),
  winifred: V(67, 4, 9, "triangle"),
  edgar: V(49, 4, 9, "triangle"),
  jonty: V(58, 6, 10, "triangle"),
  bassavel: V(45, 6, 6, "triangle"),
  doubt: V(64, 2, 13, "sine"),
  light: V(73, 3, 8, "sine"),
  heavy: V(40, 2, 4, "sine"),
  idea: V(79, 10, 12, "sine"),
  after: V(66, 6, 13, "triangle"),
  driver: V(52, 1, 9, "square"),
  stubb: V(54, 8, 9, "sawtooth"),
  yore: V(47, 5, 6, "triangle"),
  youth: V(65, 7, 10, "square"),
  pell: V(64, 3, 9, "triangle"),
  pane: V(62, 4, 8, "sine"),
  second: V(81, 6, 11, "sine"),
  heph: V(33, 3, 4, "sawtooth"),
};

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let talk: GainNode;
  let muffle: BiquadFilterNode;
  let noise: AudioBuffer;
  let [loud, tune, say] = [0.8, 0.55, 0.7];
  let [live, beat, next, breath] = [0, 0, 0, 0];
  let way = WAYS.title;
  let warm = false;
  const speaking: OscillatorNode[] = [];

  const start = (): void => {
    if (ctx) return;
    const c = (ctx = new AudioContext());
    for (const kind of ["pointerdown", "keydown"]) removeEventListener(kind, start);
    resumeSound(c);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -16;
    limit.connect(c.destination);
    const bus = (gain: number): GainNode => {
      const g = c.createGain();
      g.gain.value = gain;
      return g;
    };
    sfx = bus(loud);
    sfx.connect(limit);
    talk = bus(say);
    muffle = c.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 1700;
    talk.connect(muffle).connect(limit);
    music = bus(tune);
    music.connect(limit);
    const echo = c.createDelay(1);
    echo.delayTime.value = 0.31;
    const less = bus(0.28);
    music.connect(echo).connect(less).connect(limit);
    less.connect(echo);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, start);

  const tone = (f: number, gain: number, long: number, type: OscillatorType = "sine", wait = 0, to = f, out = sfx, rise = 0.005): OscillatorNode | null => {
    if (!ctx || live > 60) return null;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(long, rise + 0.02));
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.05);
    live++;
    o.addEventListener("ended", () => live--);
    return o;
  }; // prettier-ignore
  const hiss = (type: BiquadFilterType, f: number, gain: number, long: number, wait = 0, to = f, out = sfx, rise = 0.004): void => {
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
    g.gain.linearRampToValueAtTime(gain, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b).connect(g).connect(out);
    s.start(at, Math.random() * 0.9);
    s.stop(at + long + 0.05);
    live++;
    s.addEventListener("ended", () => live--);
  }; // prettier-ignore
  const chime = (notes: readonly number[], gap: number, gain: number, long: number): void =>
    notes.forEach((n, i) => {
      tone(hertz(n), gain, long, "sine", i * gap);
      tone(hertz(n) * 2.76, gain * 0.2, long * 0.4, "sine", i * gap);
    });
  const SOUNDS: Readonly<Record<string, () => void>> = {
    step: () => hiss("lowpass", 420 + Math.random() * 200, 0.05, 0.06),
    button: () => tone(880, 0.04, 0.06, "triangle", 0, 1100),
    line: () => tone(620, 0.012, 0.03, "triangle"),
    get: () => chime([76, 81, 88], 0.07, 0.09, 0.7),
    lose: () => chime([81, 76], 0.07, 0.06, 0.5),
    note: () => {
      for (let i = 0; i < 4; i++) hiss("bandpass", 2600 + i * 300, 0.05, 0.1, i * 0.09, 3800);
    },
    page: () => hiss("bandpass", 900, 0.16, 0.42, 0, 4200, sfx, 0.12),
    marble: () => chime([88, 93, 100], 0.05, 0.07, 0.8),
    hint: () => chime([79, 83, 86], 0.06, 0.05, 1.1),
    card: () => chime([60, 67, 72, 76, 79], 0.11, 0.1, 2.2),
    right: () => chime([64, 67, 72, 76, 79, 84], 0.08, 0.1, 1.6),
    wrong: () => chime([64, 60], 0.13, 0.08, 0.5),
    clack: () => {
      tone(190, 0.16, 0.07, "square", 0, 90);
      hiss("highpass", 2500, 0.12, 0.05);
    },
    boom: () => {
      tone(98, 0.4, 1.6, "sine", 0, 40);
      hiss("lowpass", 700, 0.3, 0.9, 0, 90);
      buzz(60);
    },
    bell: () => chime([84, 91], 0.02, 0.16, 1.9),
    warm: () => {
      chime([60, 64, 67, 72, 76], 0.09, 0.09, 2);
      tone(130, 0.12, 2.2, "triangle", 0, 131, sfx, 0.5);
    },
    train: () => {
      for (const n of [62, 65, 69]) tone(hertz(n), 0.05, 1.5, "sawtooth", 0.1, hertz(n) * 0.985, sfx, 0.2); // prettier-ignore
      for (let i = 0; i < 12; i++) hiss("bandpass", 420, 0.16, 0.14, 0.9 + i * (0.16 + i * 0.012));
    },
    pop: () => tone(300, 0.2, 0.09, "sine", 0, 1200),
    wings: () => {
      for (let i = 0; i < 7; i++) hiss("bandpass", 800, 0.12, 0.07, i * 0.085, 1700);
    },
    steam: () => hiss("highpass", 1800, 0.22, 1.3, 0, 5200, sfx, 0.05),
    soprano: () => {
      const o = tone(hertz(84), 0.1, 2.6, "sine", 0, hertz(88), sfx, 0.4);
      if (o && ctx) for (let i = 0; i < 24; i++) o.detune.setValueAtTime(i % 2 ? 40 : -40, ctx.currentTime + i * 0.1);
      chime([96, 100, 103], 0.2, 0.03, 1.4);
    }, // prettier-ignore
    rooster: () => {
      for (const [f, to, long, at] of [[520, 700, 0.14, 0], [720, 760, 0.12, 0.19], [760, 980, 0.2, 0.35], [980, 560, 0.75, 0.58]] as const) {
        tone(f, 0.09, long, "sawtooth", at, to);
        tone(f * 2, 0.03, long, "square", at, to * 2);
      }
    }, // prettier-ignore
    paper: () => hiss("bandpass", 1700, 0.14, 0.26, 0, 3600),
    munch: () => {
      for (let i = 0; i < 5; i++) hiss("bandpass", 1100, 0.2, 0.08, i * 0.2, 500);
    },
    knock: () => {
      for (let i = 0; i < 3; i++) tone(210, 0.24, 0.07, "triangle", i * 0.17, 120);
    },
    clock: () => {
      chime([67, 63, 65, 58], 0.5, 0.12, 2.4);
      tone(116, 0.2, 3, "triangle", 2.2, 114);
    },
    whoosh: () => hiss("bandpass", 380, 0.26, 0.7, 0, 2400, sfx, 0.25),
    whistle: () => {
      for (const f of [1870, 2230, 2370]) tone(f, 0.05, 0.9, "sine", 0, f * 1.01, sfx, 0.03);
      hiss("highpass", 5000, 0.05, 0.8);
    },
    tick: () => {
      for (let i = 0; i < 6; i++) tone(i % 2 ? 1500 : 2000, 0.06, 0.03, "square", i * 0.3);
    },
    magic: () => chime([76, 83, 88, 91, 95, 100], 0.06, 0.06, 1.5),
    lift: () => {
      tone(95, 0.12, 1.7, "sawtooth", 0, 175, sfx, 0.2);
      chime([88], 0, 0.1, 1.2);
    },
    growl: () => tone(70, 0.2, 0.9, "sawtooth", 0, 52, sfx, 0.1),
    glass: () => {
      for (let i = 0; i < 9; i++) tone(2100 + Math.random() * 3600, 0.05, 0.35, "sine", i * 0.035);
      hiss("highpass", 5000, 0.16, 0.22);
    },
    drop: () => {
      for (let i = 0; i < 5; i++) tone(1300 - i * 90, 0.12 / (i + 1), 0.06, "triangle", 0.34 * (1 - 0.7 ** i));
    }, // prettier-ignore
    carousel: () => {
      TUNE.slice(0, 24).forEach((n, i) => n > 0 && tone(hertz(n + 12), 0.05, 0.3, "square", i * 0.2, hertz(n + 12), sfx, 0.02)); // prettier-ignore
    },
    alarm: () => {
      for (let i = 0; i < 16; i++) tone(i % 2 ? 1900 : 2300, 0.07, 0.06, "square", i * 0.06);
    },
  };
  const LEADS: Readonly<Record<Way["lead"], (f: number, long: number, wait: number) => void>> = {
    none() {},
    box(f, long, wait) {
      tone(f * 2, 0.045, long * 1.6, "sine", wait, f * 2, music);
      tone(f * 5.5, 0.01, 0.16, "sine", wait, f * 5.5, music);
    },
    reed(f, long, wait) {
      tone(f, 0.022, long, "sawtooth", wait, f, music, 0.05);
      tone(f * 1.005, 0.022, long, "triangle", wait, f * 1.005, music, 0.05);
    },
    string(f, long, wait) {
      for (const d of [0.996, 1.004]) tone(f * d, 0.018, long * 1.15, "sawtooth", wait, f * d, music, 0.09);
    },
    horn(f, long, wait) {
      tone(f / 2, 0.06, long * 1.2, "triangle", wait, f / 2, music, 0.08);
      tone(f, 0.018, long, "sine", wait, f, music, 0.1);
    },
    glass(f, long, wait) {
      tone(f, 0.05, long * 1.8, "sine", wait, f, music, 0.03);
      tone(f * 3, 0.007, long, "sine", wait, f * 3, music, 0.03);
    },
  }; // prettier-ignore
  return {
    volume(sound, songs, voices) {
      [loud, tune, say] = [sound, songs, voices];
      if (!ctx) return;
      sfx.gain.setTargetAtTime(sound, ctx.currentTime, 0.05);
      music.gain.setTargetAtTime(songs, ctx.currentTime, 0.1);
      talk.gain.setTargetAtTime(voices, ctx.currentTime, 0.05);
    },
    play(name) {
      if (ctx) SOUNDS[name]?.();
    },
    babble(who, words) {
      if (!ctx || say <= 0) return;
      const v = VOICES[who];
      if (!v) return;
      const n = Math.min(26, Math.max(2, Math.round(words * 1.4)));
      let at = 0.02;
      let pitch = v.at + v.move * 0.4;
      for (let i = 0; i < n; i++) {
        // Down towards the end, as sentences go; now and then a breath.
        pitch = v.at + v.move * (Math.random() - 0.35 - (i / n) * 0.4);
        const long = 0.75 / v.pace;
        const f = hertz(pitch);
        const o = tone(f, 0.06, long, v.type, at, f * (0.92 + Math.random() * 0.16), talk, 0.012);
        if (o) speaking.push(o);
        at += (1 / v.pace) * (Math.random() < 0.14 ? 2.1 : 0.85 + Math.random() * 0.3);
      }
      if (speaking.length > 60) speaking.splice(0, speaking.length - 60);
    },
    hush() {
      for (const o of speaking.splice(0)) o.stop();
    },
    place(scene, fire) {
      warm = fire;
      if (way === WAYS[scene]) return;
      way = WAYS[scene];
      beat = 0;
      if (ctx) next = ctx.currentTime + 0.7;
    },
    update() {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      if (next < now - 0.6) next = now + 0.06;
      const long = 60 / way.beat;
      while (next < now + 0.12) {
        const wait = next - now;
        const bar = Math.floor(beat / 3);
        const third = beat % 3;
        if (tune > 0) {
          // It breathes: eight bars played, then as many hummed along.
          const part = Math.floor(bar / 8) % (way.rest ?? 1);
          const turn = (n: number): number => hertz((way.minor ? minor(n) : n) + way.up);
          const chord = CHORDS[bar % 16]!;
          if (third === 0 && way.bass > 0) tone(turn(chord[0] - 12) * 2, way.bass * 0.7, long * 1.7, "triangle", wait, turn(chord[0] - 12) * 2, music, 0.01); // prettier-ignore
          if (third > 0 && way.pah > 0) for (const n of [chord[1], chord[2]]) tone(turn(n), way.pah, long * 0.5, "triangle", wait, turn(n), music, 0.01); // prettier-ignore
          const at = beat % TUNE.length;
          const note = TUNE[at]!;
          if (part === 0 && note > 0) {
            const held = 1 + Number(TUNE[at + 1] === -1) + Number(TUNE[at + 1] === -1 && TUNE[at + 2] === -1); // prettier-ignore
            LEADS[way.lead](turn(note), long * held * 0.95, wait);
          }
        }
        beat++;
        next += long;
      }
      if (now < breath) return;
      breath = now + 0.5;
      if (way.noise === "wind") hiss("bandpass", 300 + 260 * Math.random(), 0.02, 1.6, 0, 340, sfx, 0.7);
      else if (way.noise === "sea") {
        breath = now + 3.4;
        hiss("lowpass", 420, 0.05, 3.6, 0, 900, sfx, 1.5);
      } else if (way.noise === "tick") {
        breath = now + 1;
        tone(1900, 0.012, 0.03, "square");
        tone(1400, 0.012, 0.03, "square", 0.5);
      } else if (way.noise === "rail") {
        breath = now + 0.86;
        for (const t of [0, 0.13, 0.43, 0.56]) hiss("lowpass", 260, 0.11, 0.09, t);
      } else if (way.noise === "hum") tone(98 + Math.random() * 3, 0.018, 1, "sine", 0, 98, sfx, 0.4);
      if (warm && Math.random() < 0.7) hiss("bandpass", 1700 + Math.random() * 1500, 0.03, 0.03, Math.random() * 0.4);
    }, // prettier-ignore
  };
}
