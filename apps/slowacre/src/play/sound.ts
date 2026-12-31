/**
 * Every sound is made here, nothing is loaded. The music is a slow round for plucked strings: each country has its own chords, tempo and
 * leading voice, and it makes long pauses, in which one hears the wind, birds or crickets, and her feet.
 */
import { buzz, resumeSound } from "@vektor/shell";
import type { Place, Weather } from "../core/goods";
import type { PersonId } from "../core/people";
import type { What } from "../core/world";

export interface Heard {
  place: Place;
  weather: Weather;
  hour: number;
  playing: boolean;
  /** Close to the fire, 0..1; how far out the camera is, 0..1. */
  fire: number;
  far: number;
}
export type Noise = What | PersonId | "button" | "page" | "camera" | "step" | "foot";
export interface Sound {
  volume(sound: number, music: number): void;
  play(what: Noise, n?: number): void;
  update(heard: Heard): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
interface Song {
  /** Seconds for an eighth. */
  beat: number;
  /** Bass, then what the pattern takes its notes from. */
  chords: readonly (readonly number[])[];
  /** Eighths of a bar, as steps through the chord; -1 rests. */
  pattern: readonly number[];
  /** Steps of the tune's scale. */
  scale: readonly number[];
  lead: "flute" | "bell" | "string";
}
const SONGS: Readonly<Record<Place, Song>> = {
  marsh: { beat: 0.31, chords: [[43, 59, 62, 67], [40, 59, 64, 67], [36, 60, 64, 67], [38, 57, 62, 66]], pattern: [0, 2, 1, 3, 2, 1], scale: [67, 69, 71, 74, 76, 79], lead: "flute" }, // prettier-ignore
  birch: { beat: 0.27, chords: [[38, 57, 62, 66], [47, 59, 62, 66], [43, 59, 62, 67], [45, 57, 61, 64]], pattern: [0, 1, 2, 3, 2, 1, 2, 1], scale: [66, 69, 71, 74, 76, 78], lead: "string" }, // prettier-ignore
  canyon: { beat: 0.29, chords: [[40, 59, 64, 67], [41, 60, 65, 69], [40, 59, 64, 68], [45, 60, 64, 69]], pattern: [0, -1, 2, 1, -1, 3, 2, -1], scale: [64, 65, 68, 69, 71, 74], lead: "flute" }, // prettier-ignore
  snow: { beat: 0.36, chords: [[41, 60, 65, 69], [38, 60, 65, 69], [34, 58, 62, 65], [36, 60, 64, 67]], pattern: [0, 3, 2, 3, 1, 3], scale: [77, 79, 81, 84, 86, 89], lead: "bell" }, // prettier-ignore
  lake: { beat: 0.38, chords: [[45, 60, 64, 71], [41, 60, 64, 69], [36, 60, 64, 71], [43, 59, 62, 69]], pattern: [0, 1, 2, 3, 2, 3], scale: [69, 71, 72, 76, 79, 83], lead: "bell" }, // prettier-ignore
  coast: { beat: 0.25, chords: [[36, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 60, 65, 69]], pattern: [0, 2, 3, 2, 1, 2, 3, 2], scale: [67, 69, 72, 74, 76, 79], lead: "string" }, // prettier-ignore
};
/** How high each of them speaks, how fast, and with what. */
const VOICES: Readonly<
  Record<PersonId, readonly [hertz: number, gap: number, type: OscillatorType]>
> = {
  ottoline: [196, 0.085, "triangle"],
  nettie: [440, 0.06, "triangle"],
  casimir: [262, 0.095, "square"],
  thistle: [160, 0.13, "sawtooth"],
  ismene: [220, 0.1, "sine"],
  dorrit: [330, 0.055, "square"],
  halloran: [294, 0.07, "sine"],
  marguerite: [247, 0.09, "triangle"],
  lucjan: [147, 0.12, "triangle"],
  rusk: [131, 0.09, "sawtooth"],
};
/** The song that is sung at the bell: her own. */
const SONG = [67, 69, 71, 74, 71, 69, 67, 62, 64, 67, 69, 67];

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let wind: GainNode;
  let air: BiquadFilterNode;
  let noise: AudioBuffer;
  let [loud, tune, want, live, step, next, tuneAt, bird] = [0.8, 0.6, -1, 0, 0, 0, 2, 3];
  let song: Song = SONGS.marsh;
  let place: Place = "marsh";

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
    const soft = c.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 3600;
    music.connect(soft).connect(limit);
    const echo = c.createDelay(1);
    echo.delayTime.value = 0.41;
    const less = c.createGain();
    less.gain.value = 0.26;
    soft.connect(echo).connect(less).connect(limit);
    less.connect(echo);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = c.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    air = c.createBiquadFilter();
    air.type = "bandpass";
    air.frequency.value = 380;
    air.Q.value = 0.5;
    wind = c.createGain();
    wind.gain.value = 0;
    source.connect(air).connect(wind).connect(sfx);
    source.start();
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
    rise = 0.006,
  ): void => {
    // prettier-ignore
    if (!ctx || live > 48) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + rise);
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
  ): void => {
    // prettier-ignore
    if (!ctx || live > 48) return;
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
    g.gain.linearRampToValueAtTime(gain, at + Math.min(0.02, long / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    s.connect(b).connect(g).connect(sfx);
    s.start(at, Math.random() * 1.9);
    s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  };
  /** A plucked string: a bright start that dulls. */
  const pluck = (midi: number, gain: number, long: number, wait = 0, out = music): void => {
    const f = hertz(midi);
    tone(f, gain, long, "triangle", wait, f, out);
    tone(f * 2.003, gain * 0.32, long * 0.45, "sine", wait, f * 2.003, out);
    tone(f * 3.01, gain * 0.13, long * 0.2, "sine", wait, f * 3.01, out);
  };
  const chime = (notes: readonly number[], gap: number, gain: number, long: number): void =>
    notes.forEach((n, i) => pluck(n, gain, long, i * gap, sfx));
  const leading = (midi: number, wait: number, long: number): void => {
    const f = hertz(midi);
    if (song.lead === "flute") {
      tone(f, 0.05, long * 1.3, "sine", wait, f, music, 0.07);
      tone(f * 2, 0.008, long, "sine", wait, f * 2, music, 0.09);
    } else if (song.lead === "bell") {
      tone(f, 0.04, 2.4, "sine", wait, f, music);
      tone(f * 2.76, 0.009, 0.9, "sine", wait, f * 2.76, music);
    } else pluck(midi + 12, 0.055, 1.2, wait);
  };
  return {
    volume(sound, songs) {
      [loud, tune, want] = [sound, songs, -1];
      if (ctx) sfx.gain.setTargetAtTime(sound, ctx.currentTime, 0.05);
    },
    play(what, n = 0) {
      if (!ctx) return;
      if (what in VOICES) {
        // Everybody has a murmur of their own.
        const [f, gap, type] = VOICES[what as PersonId];
        for (let i = 0; i < 5 + Math.floor(Math.random() * 3); i++) tone(f * (0.86 + Math.random() * 0.34), type === "sine" ? 0.07 : 0.026, gap * 1.25, type, i * gap, f * (0.8 + Math.random() * 0.3), sfx, 0.015); // prettier-ignore
        return;
      }
      switch (what as Exclude<Noise, PersonId>) {
        case "button":
          tone(420, 0.06, 0.07, "triangle", 0, 300);
          break;
        case "page":
          hiss("highpass", 2400, 0.09, 0.22, 0, 5200);
          break;
        case "step":
          hiss("lowpass", 700 + Math.random() * 300, 0.05, 0.08);
          break;
        case "foot":
          // Nearer or further away: she is under everything.
          tone(52, 0.34 * n, 1.1, "sine", 0, 27);
          hiss("lowpass", 260, 0.22 * n, 0.8, 0.02, 80);
          break;
        case "sow":
          hiss("bandpass", 1500, 0.09, 0.1, 0, 800);
          tone(260, 0.05, 0.09, "sine", 0.03, 180);
          break;
        case "water":
          for (let i = 0; i < 6; i++)
            tone(900 + Math.random() * 900, 0.02, 0.07, "sine", i * 0.035, 500);
          hiss("bandpass", 2600, 0.07, 0.3, 0, 1500);
          break;
        case "harvest":
          tone(180, 0.1, 0.12, "sine", 0, 420);
          chime([72 + (n > 2 ? 4 : 0), 76 + (n > 2 ? 3 : 0)], 0.06, 0.07, 0.5);
          break;
        case "fill":
        case "pour":
          hiss("bandpass", 700, 0.16, 0.8, 0, 1700);
          for (let i = 0; i < 8; i++)
            tone(300 + i * 45, 0.03, 0.12, "sine", i * 0.08, 500 + i * 45);
          break;
        case "dry":
        case "noseed":
          tone(210, 0.07, 0.12, "triangle", 0, 150);
          tone(180, 0.06, 0.16, "triangle", 0.13, 120);
          break;
        case "pick":
        case "gather":
          chime([76, 81, 83], 0.07, 0.07, 0.7);
          break;
        case "scratch":
          for (let i = 0; i < 3; i++) hiss("bandpass", 1100, 0.13, 0.11, i * 0.12, 1900);
          break;
        case "sigh":
          // The cups move.
          hiss("lowpass", 500, 0.34, 2.6, 0, 130);
          tone(74, 0.3, 2.6, "sine", 0, 46, sfx, 0.5);
          for (let i = 0; i < 5; i++) tone(2100 + i * 130, 0.012, 0.09, "sine", 0.5 + i * 0.16);
          buzz(60);
          break;
        case "sing":
          SONG.forEach((m, i) => {
            tone(hertz(m), 0.08, 0.62, "sine", i * 0.42, hertz(m), sfx, 0.08);
            tone(hertz(m - 12), 0.05, 0.62, "triangle", i * 0.42, hertz(m - 12), sfx, 0.08);
          });
          tone(49, 0.24, 4.8, "sine", 1.2, 49, sfx, 1.2);
          break;
        case "cast":
          hiss("bandpass", 900, 0.12, 0.35, 0, 3000);
          break;
        case "bite":
          tone(660, 0.1, 0.1, "triangle", 0, 500);
          tone(660, 0.1, 0.14, "triangle", 0.12, 420);
          buzz(40);
          break;
        case "slip":
          tone(420, 0.07, 0.4, "sine", 0, 130);
          break;
        case "catch":
          hiss("bandpass", 1200, 0.16, 0.35, 0, 2600);
          chime([67, 72, 76, 79], 0.08, 0.09, 0.9);
          break;
        case "sell":
          for (let i = 0; i < Math.min(5, n + 1); i++)
            tone(1500 + Math.random() * 500, 0.03, 0.06, "square", i * 0.055, 1100);
          break;
        case "buy":
          hiss("highpass", 3000, 0.05, 0.12);
          tone(330, 0.07, 0.12, "triangle", 0, 260);
          break;
        case "cook":
          hiss("highpass", 3600, 0.09, 1.3, 0, 2400);
          chime([64, 67, 71, 76], 0.1, 0.07, 1);
          break;
        case "eat":
          for (let i = 0; i < 4; i++) {
            hiss("lowpass", 600, 0.26, 0.16, i * 0.38);
            tone(70, 0.2, 0.2, "sine", i * 0.38, 44);
          }
          break;
        case "build":
          for (let i = 0; i < 5; i++) {
            tone(190, 0.14, 0.09, "square", i * 0.17, 90);
            hiss("bandpass", 1700, 0.13, 0.06, i * 0.17);
          }
          chime([60, 64, 67, 72], 0.09, 0.08, 1.2);
          break;
        case "plate":
          tone(41, 0.4, 2.2, "sine", 0, 34, sfx, 0.3);
          chime([55, 62, 67, 71, 74, 79], 0.13, 0.08, 1.8);
          break;
        case "village":
          chime([67, 71, 74, 71, 79], 0.16, 0.08, 1.1);
          break;
        case "leave":
        case "fork":
        case "rest":
          chime([67, 62], 0.24, 0.07, 1.2);
          break;
        case "give":
        case "gift":
          chime([72, 76, 79, 84], 0.09, 0.08, 1.2);
          break;
        case "arrive":
          chime([55, 59, 62, 67, 71, 74, 79, 83], 0.22, 0.1, 3);
          break;
        case "late":
        case "night":
          chime([62, 59, 55], 0.4, 0.07, 2);
          break;
        case "morning":
          chime([67, 71, 74, 79], 0.14, 0.05, 1.4);
          break;
        case "camera":
          hiss("highpass", 4000, 0.14, 0.05);
          hiss("highpass", 3000, 0.12, 0.07, 0.11);
          break;
        case "open":
          tone(520, 0.03, 0.05, "triangle");
      }
    },
    update({ place: here, weather, hour, playing, fire, far }) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const night = hour < 6.4 || hour > 20;
      const gust = 0.7 + 0.3 * Math.sin(now * 0.43) * Math.sin(now * 0.17 + 1);
      const strong = here === "snow" ? 0.12 : here === "coast" ? 0.1 : here === "canyon" ? 0.075 : 0.05; // prettier-ignore
      wind.gain.setTargetAtTime((strong * gust + (weather === "rain" ? 0.1 : 0)) * (0.6 + 0.9 * far), now, 0.6); // prettier-ignore
      air.frequency.setTargetAtTime(weather === "rain" ? 2600 : here === "coast" ? 480 * gust : 260 + 260 * gust, now, 0.8); // prettier-ignore
      if (fire > 0.05 && Math.random() < 0.1 * fire) hiss("bandpass", 1500 + Math.random() * 2500, 0.07 * fire, 0.03); // prettier-ignore
      if (now > bird) {
        bird = now + 0.8 + Math.random() * (night ? 1.6 : 5);
        if (night && here !== "snow") {
          for (let i = 0; i < 3; i++) tone(4300, 0.008, 0.045, "sine", i * 0.07);
        } else if (weather !== "rain") {
          const f = here === "marsh" || here === "coast" ? 900 : here === "canyon" ? 1500 : 2700;
          const notes = 2 + Math.floor(Math.random() * 4);
          for (let i = 0; i < notes; i++) tone(f * (0.9 + Math.random() * 0.35), 0.012, 0.13, "sine", i * 0.15, f * (0.8 + Math.random() * 0.5), sfx, 0.02); // prettier-ignore
        }
      }
      const target = tune * (playing ? 0.8 : 0.6);
      if (target !== want) {
        want = target;
        music.gain.setTargetAtTime(target, now, 0.6);
      }
      if (tune <= 0) return;
      if (next < now - 0.5) next = now + 0.1;
      while (next < now + 0.15) {
        const { chords, pattern, scale, beat } = song;
        const bar = pattern.length;
        const at = step % bar;
        const bars = Math.floor(step / bar);
        // Sixteen bars, then as many of hers.
        const part = bars % 26;
        const wait = next - now;
        if (part < 16) {
          const chord = chords[Math.floor(part / 2) % chords.length]!;
          const long = night ? 1.8 : 1.3;
          if (at === 0) pluck(chord[0]!, 0.13, 2.2, wait);
          const s = pattern[at]!;
          if (s > 0) pluck(chord[s]! - (night ? 12 : 0), 0.05 + 0.012 * Math.random(), long, wait);
          if (part > 3 && at % 2 === 0 && Math.random() < (night ? 0.22 : 0.42)) {
            // The tune walks, and does not jump.
            tuneAt = Math.min(scale.length - 1, Math.max(0, tuneAt + Math.floor(Math.random() * 3) - 1)); // prettier-ignore
            leading(scale[tuneAt]!, wait, beat * 2.4);
          }
        } else if (place !== here) {
          place = here;
          song = SONGS[place];
          step = -1;
        }
        step++;
        next += beat * (night ? 1.25 : 1);
      }
    },
  };
}
