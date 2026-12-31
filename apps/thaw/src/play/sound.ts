/**
 * Every sound is made here, nothing is loaded. The music is a glass harmonica that plays by the hour: few cold notes by night, more and
 * nearer ones in the rose dawn, water and warm chords by day. A duel gives it a pulse.
 */
import { buzz, resumeSound } from "@vektor/shell";
import type { What } from "../core/world";

export interface Heard {
  minute: number;
  playing: boolean;
  duel: boolean;
  /** Something is being melted. */
  melting: boolean;
  /** 0..1, how cold she is. */
  cold: number;
  /** Fires near by, 0..1. */
  fire: number;
  /** Under the open sky. */
  wind: number;
}
export interface Sound {
  volume(sound: number, music: number): void;
  /** `far`: metres from her. */
  play(what: What | "button" | "scratch" | "won" | "flood", n?: number, far?: number): void;
  update(heard: Heard): void;
}
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Four bars each: bass, then a chord from below. D minor by night, F by dawn, D major by day. */
const NIGHT = [[38, 57, 62, 65, 69], [34, 58, 62, 65, 70], [43, 55, 58, 62, 67], [33, 57, 61, 64, 69]] as const; // prettier-ignore
const DAWN = [[41, 57, 60, 65, 72], [38, 57, 62, 65, 74], [34, 58, 62, 65, 72], [36, 55, 60, 64, 70]] as const; // prettier-ignore
const GOLD = [[38, 57, 62, 66, 74], [43, 59, 62, 67, 74], [47, 59, 62, 66, 73], [45, 57, 61, 64, 73]] as const; // prettier-ignore
/** The heroine's tune, as steps in the chord; -1 rests. Eighths. */
const TUNE = [4, -1, 3, -1, 2, -1, -1, 3, 4, -1, -1, -1, 1, -1, -1, -1, 3, -1, 4, -1, 2, -1, 3, -1, 1, -1, -1, -1, -1, -1, -1, -1]; // prettier-ignore

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let sfx: GainNode;
  let music: GainNode;
  let noise: AudioBuffer;
  let hum: {
    hiss: GainNode;
    drip: GainNode;
    wind: GainNode;
    fire: GainNode;
    tone: BiquadFilterNode;
  };
  let [loud, tune, want, live, step, next] = [0.8, 0.6, -1, 0, 0, 0];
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
    music.connect(limit);
    // A hall of ice: long echoes, each duller than the one before.
    const echo = c.createDelay(1.5);
    echo.delayTime.value = 0.37;
    const dull = c.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 2600;
    const less = c.createGain();
    less.gain.value = 0.42;
    music.connect(echo);
    const wet = c.createGain();
    wet.gain.value = 0.3;
    sfx.connect(wet).connect(echo);
    echo.connect(dull).connect(less).connect(limit);
    less.connect(echo);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    /** Something that always sounds, more or less loud. */
    const bed = (type: BiquadFilterType, f: number, q: number): [GainNode, BiquadFilterNode] => {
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
      return [g, b];
    };
    const [wind, tone] = bed("bandpass", 420, 2.4);
    hum = { hiss: bed("bandpass", 3200, 0.8)[0], drip: bed("lowpass", 240, 0.5)[0], wind, tone, fire: bed("lowpass", 520, 0.6)[0] }; // prettier-ignore
  };
  for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, start);

  const tone = (f: number, gain: number, long: number, type: OscillatorType = "sine", wait = 0, to = f, soft = 0.005, out = sfx): void => {
    if (!ctx || live > 60 || gain < 0.0005) return;
    const at = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + soft);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + long + 0.02);
    live++;
    o.addEventListener("ended", () => live--);
  }; // prettier-ignore
  const hiss = (type: BiquadFilterType, f: number, gain: number, long: number, wait = 0, to = f): void => {
    if (!ctx || live > 60 || gain < 0.0005) return;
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
    s.connect(b).connect(g).connect(sfx);
    s.start(at, Math.random() * 1.9);
    s.stop(at + long + 0.02);
    live++;
    s.addEventListener("ended", () => live--);
  }; // prettier-ignore
  /** A wet finger on the rim of a glass: comes slowly, trembles, stays. */
  const glass = (midi: number, gain: number, long: number, wait: number): void => {
    const f = hertz(midi);
    tone(f, gain, long, "sine", wait, f, long * 0.3, music);
    tone(f * 1.003, gain * 0.6, long, "sine", wait, f * 1.003, long * 0.36, music);
    tone(f * 3.01, gain * 0.07, long * 0.6, "sine", wait, f * 3.01, long * 0.2, music);
  };
  /** Struck glass. */
  const ping = (midi: number, gain: number, long: number, wait = 0, out = sfx): void => {
    tone(hertz(midi), gain, long, "sine", wait, hertz(midi), 0.003, out);
    tone(
      hertz(midi) * 2.76,
      gain * 0.24,
      long * 0.35,
      "sine",
      wait,
      hertz(midi) * 2.76,
      0.002,
      out,
    );
  };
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
    play(what, n = 0, far = 0) {
      if (!ctx) return;
      const k = 1 / (1 + (far / 5) ** 2);
      if (k < 0.06) return;
      switch (what) {
        case "button":
          ping(86, 0.05, 0.25);
          break;
        case "scratch":
          hiss("bandpass", 2600 + Math.random() * 1500, 0.045, 0.09);
          break;
        case "foot":
          hiss("lowpass", n ? 900 : 620, n ? 0.13 : 0.07, 0.07);
          hiss("highpass", 4200, n ? 0.025 : 0.014, 0.05);
          break;
        case "leap":
          hiss("bandpass", 520, 0.07, 0.16, 0, 1300);
          break;
        case "land":
          hiss("lowpass", 700, 0.1 + 0.16 * n, 0.12);
          tone(110, 0.1 * n, 0.12, "sine", 0, 55);
          break;
        case "hard":
          tone(95, 0.34, 0.28, "sine", 0, 38);
          hiss("lowpass", 900, 0.3, 0.2);
          buzz(50);
          break;
        case "catch":
          hiss("bandpass", 1300, 0.14, 0.07);
          tone(170, 0.09, 0.1, "triangle", 0, 90);
          break;
        case "pull":
        case "vault":
          hiss("bandpass", 480, 0.07, 0.3, 0, 800);
          break;
        case "skid":
          hiss("bandpass", 1900, 0.1, 0.26, 0, 900);
          break;
        case "splash":
          hiss("bandpass", 900, 0.2 + 0.2 * n, 0.5, 0, 350);
          for (let i = 0; i < 4; i++) tone(500 + i * 130, 0.03, 0.08, "sine", 0.1 + i * 0.07, 900 + i * 160); // prettier-ignore
          break;
        case "stroke":
          hiss("bandpass", 600, 0.07, 0.4, 0, 300);
          break;
        case "crack":
          if (!often("crack", 0.05)) break;
          for (let i = 0; i < 3; i++) hiss("highpass", 2600, 0.12 * k, 0.03, i * 0.045 + Math.random() * 0.02); // prettier-ignore
          tone(1900, 0.03 * k, 0.12, "triangle", 0, 700);
          break;
        case "break":
        case "shatter":
          if (!often(what, 0.05)) break;
          hiss("highpass", 2400, 0.2 * k, 0.22);
          for (let i = 0; i < 5; i++) ping(92 + ((i * 5) % 13), 0.035 * k, 0.3, i * 0.035);
          break;
        case "mend":
          if (often("mend", 0.2)) ping(98, 0.012 * k, 0.4);
          break;
        case "drop":
          hiss("bandpass", 3000, 0.06 * k, 0.3, 0, 900);
          break;
        case "gate":
          tone(74, 0.16 * k, 0.8, "sawtooth", 0, 92);
          hiss("bandpass", 700, 0.1 * k, 0.8);
          break;
        case "shut":
        case "slam":
          if (!often(what, 0.08)) break;
          tone(84, 0.3 * k, 0.3, "sine", 0, 34);
          hiss("lowpass", 1100, 0.2 * k, 0.16);
          break;
        case "plate":
          tone(220, 0.09 * k, 0.09, "square", 0, 150);
          break;
        case "breath":
          if (often("breath", 0.4)) hiss("bandpass", 900, 0.11 * k, 1.2, 0, 1900);
          break;
        case "melting":
          hiss("bandpass", 2800, 0.09, 0.5, 0, 4200);
          break;
        case "melted":
          for (let i = 0; i < 6; i++)
            tone(700 - i * 60, 0.05, 0.1, "sine", i * 0.05, 1200 - i * 90);
          hiss("bandpass", 1200, 0.14, 0.5, 0, 500);
          break;
        case "brazier":
          hiss("bandpass", 420, 0.22, 0.7, 0, 1400);
          for (const [i, m] of [62, 69, 74].entries()) ping(m, 0.05, 1.4, i * 0.09);
          break;
        case "spark":
          tone(620, 0.08, 0.9, "triangle", 0, 180);
          break;
        case "rest":
          for (const [i, m] of [69, 65, 62].entries()) ping(m, 0.05, 1.6, i * 0.16);
          break;
        case "bird":
          for (let i = 0; i < 7; i++) tone(2100 + ((i * 7) % 5) * 260, 0.06, 0.09, "sine", i * 0.085, 2900 + ((i * 3) % 4) * 200); // prettier-ignore
          for (const [i, m] of [74, 81, 86].entries()) ping(m, 0.07, 1.8, 0.5 + i * 0.1);
          break;
        case "guest":
        case "spare":
          for (const [i, m] of [62, 66, 69, 74, 78].entries()) ping(m, 0.08, 2, i * 0.13);
          break;
        case "eskil":
          for (const [i, m] of [50, 57, 62, 66, 69, 74, 78, 81].entries())
            ping(m, 0.1, 3, i * 0.17);
          break;
        case "draw":
          tone(2600, 0.04, 0.5, "triangle", 0, 3400);
          hiss("highpass", 5000, 0.05, 0.3);
          break;
        case "swing":
          if (n === 9) {
            if (often("skate", 0.3)) hiss("bandpass", 650, 0.13 * k, 0.4, 0, 1500);
          } else hiss("bandpass", 900, 0.12 * k, 0.15, 0, 2300);
          break;
        case "clash":
          for (const f of [2093, 3170, 4400]) tone(f, 0.085, 0.45, "triangle", 0, f * 0.99);
          hiss("highpass", 3600, 0.16, 0.06);
          buzz(25);
          break;
        case "ward":
          for (const f of [1400, 2300]) tone(f, 0.06, 0.2, "triangle", 0, f * 0.98);
          break;
        case "wound":
          hiss("highpass", 2900, 0.16, 0.12);
          for (let i = 0; i < 3; i++) ping(90 + i * 4, 0.05, 0.2, i * 0.03);
          break;
        case "open":
          ping(81, 0.05, 0.5);
          break;
        case "felled":
        case "disarm":
          hiss("highpass", 1900, 0.26, 0.5);
          for (let i = 0; i < 11; i++) ping(84 + ((i * 7) % 17), 0.045, 0.5, i * 0.045);
          tone(130, 0.2, 0.5, "sine", 0, 45);
          break;
        case "roar":
          tone(92, 0.3, 1.1, "sawtooth", 0, 58);
          hiss("lowpass", 420, 0.36, 1.1, 0, 190);
          buzz(80);
          break;
        case "hurt":
          tone(300, 0.16, 0.24, "triangle", 0, 130);
          hiss("lowpass", 1500, 0.2, 0.14);
          buzz(40);
          break;
        case "lost":
          for (const [i, m] of [69, 65, 62, 57].entries()) ping(m, 0.09, 1.7, i * 0.15);
          buzz([50, 40, 80]);
          break;
        case "back":
          for (const [i, m] of [57, 62, 65].entries()) ping(m, 0.06, 1.3, i * 0.1);
          break;
        case "leave":
          for (const [i, m] of [62, 69, 74, 77].entries()) ping(m, 0.06, 1.8, i * 0.11);
          break;
        case "dawn":
        case "flood":
          tone(60, 0.4, 2.6, "sine", 0, 28);
          hiss("lowpass", 700, 0.5, 2.8, 0, 200);
          break;
        case "won":
          for (const [i, m] of [50, 57, 62, 66, 69, 74, 78, 81, 86].entries())
            ping(m, 0.11, 3.4, i * 0.15);
      }
    },
    update({ minute, playing, duel, melting, cold, fire, wind }) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const target = tune * (playing ? 1 : 0.6);
      if (target !== want) music.gain.setTargetAtTime((want = target), now, 0.4);
      const on = playing ? 1 : 0;
      hum.hiss.gain.setTargetAtTime(melting ? 0.07 * on : 0, now, 0.08);
      hum.drip.gain.setTargetAtTime(on * 0.12 * Math.max(0, (minute - 18) / 42), now, 0.5);
      hum.fire.gain.setTargetAtTime(on * 0.16 * fire, now, 0.25);
      hum.wind.gain.setTargetAtTime(on * (0.012 + 0.07 * wind + 0.03 * cold), now, 0.4);
      hum.tone.frequency.setTargetAtTime(380 + 160 * Math.sin(now * 0.7) + 90 * Math.sin(now * 1.9), now, 0.3); // prettier-ignore
      // Water falls from everything as it gets warm.
      if (playing && Math.random() < 0.0009 * Math.max(0, minute - 12)) tone(900 + Math.random() * 900, 0.02, 0.07, "sine", 0, 1500 + Math.random() * 900); // prettier-ignore
      if (tune <= 0) return;
      const pace = duel ? 0.215 : 0.36 - 0.0012 * minute;
      if (next < now - 0.5) next = now + 0.06;
      while (next < now + 0.12) {
        const wait = next - now;
        const beat = step % 8;
        const bar = Math.floor(step / 8);
        const book = minute < 20 ? NIGHT : minute < 40 ? DAWN : GOLD;
        const chord = book[Math.floor(bar / 2) % 4]!;
        const bright = minute / 60;
        if (step % 16 === 0) {
          glass(chord[0] + 12, 0.075, pace * 15, wait);
          glass(chord[2], 0.05, pace * 14, wait);
          glass(chord[3], 0.036, pace * 13, wait + pace);
        }
        // Her tune: every other eight bars by night, always by day.
        const line = TUNE[step % 32]!;
        if (line >= 0 && (bar % 16 < 8 || bright > 0.6)) glass(chord[line as 1] + 12, 0.045, pace * 4.5, wait); // prettier-ignore
        if (bright > 0.3 && (beat % 2 === 0 || bright > 0.62)) ping(chord[(1 + ((step * 3) % 4)) as 1] + 12, 0.014 + 0.014 * bright, 0.9, wait, music); // prettier-ignore
        if (duel && playing) {
          if (beat % 4 === 0) tone(58, 0.3, 0.2, "sine", wait, 38, 0.004, music);
          if (beat % 2 === 0) tone(hertz(chord[0]), 0.09, 0.16, "triangle", wait, hertz(chord[0]), 0.004, music); // prettier-ignore
          if (beat === 3 || beat === 6) ping(chord[2] + 24, 0.03, 0.2, wait, music);
        }
        step++;
        next += pace;
      }
    },
  };
}
