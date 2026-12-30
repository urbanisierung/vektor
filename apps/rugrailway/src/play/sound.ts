/** Every sound is made here: wood on wood, a whistle, and a music box that the train plays as it goes from piece to piece. */
import { resumeSound } from "@vektor/shell";

/** Steps of a scale in which nothing sounds wrong. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const tone = (step: number, base = 392): number =>
  base * 2 ** ((SCALE[((step % 10) + 10) % 10]! + 0) / 12);

export type Effect =
  | "tap"
  | "short"
  | "switch"
  | "pick"
  | "lift"
  | "taken"
  | "whistle"
  | "second whistle"
  | "hop"
  | "aboard"
  | "wish"
  | "arrive"
  | "giggle"
  | "button"
  | "night"
  | "day"
  | "rain"
  | "asleep";

export interface Sound {
  volume(v: number): void;
  play(what: Effect, at?: number): void;
  /** A piece comes to lie, the `i`th of its line. `far` in units from the ear. */
  click(i: number, far: number): void;
  /** Block `i` has met something, `speed` units a second fast. */
  knock(speed: number, i: number, far: number): void;
  /** Once per frame: how fast the first train is, how far away, and how far it has gone. */
  roll(speed: number, far: number, gone: number, heading: number, night: number): void;
}

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let master: GainNode;
  let echo: ConvolverNode;
  let noise: AudioBuffer;
  let rumble: GainNode;
  let loud = 0.7;
  const start = (): void => {
    if (ctx) return;
    ctx = new AudioContext();
    resumeSound(ctx);
    master = ctx.createGain();
    master.gain.value = loud;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14;
    master.connect(limit).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // A small room with a rug in it.
    const room = ctx.createBuffer(2, ctx.sampleRate * 0.7, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = room.getChannelData(c);
      for (let i = 0; i < d.length; i++)
        d[i] = (Math.random() * 2 - 1) * Math.exp((-i / ctx.sampleRate) * 9);
    }
    echo = ctx.createConvolver();
    echo.buffer = room;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    echo.connect(wet).connect(master);
    // Wheels on wood.
    const wheels = ctx.createBufferSource();
    wheels.buffer = noise;
    wheels.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = "bandpass";
    low.frequency.value = 210;
    low.Q.value = 0.8;
    rumble = ctx.createGain();
    rumble.gain.value = 0;
    wheels.connect(low).connect(rumble).connect(master);
    wheels.start();
  };
  // Browsers want a touch first.
  for (const name of ["pointerdown", "keydown"] as const)
    addEventListener(name, start, { once: true, capture: true });

  /** A tone that dies away. */
  const ring = (
    f: number,
    gain: number,
    long: number,
    type: OscillatorType = "sine",
    wait = 0,
    to = f,
  ): void => {
    if (!ctx) return;
    const t = ctx.currentTime + wait;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + long * 0.7);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g);
    g.connect(master);
    g.connect(echo);
    o.start(t);
    o.stop(t + long + 0.02);
  };
  const burst = (f: number, q: number, gain: number, long: number, wait = 0): void => {
    if (!ctx) return;
    const t = ctx.currentTime + wait;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const b = ctx.createBiquadFilter();
    b.type = "bandpass";
    b.frequency.value = f;
    b.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    s.connect(b).connect(g);
    g.connect(master);
    g.connect(echo);
    s.start(t, Math.random() * 0.8, long + 0.02);
  };
  const wood = (f: number, gain: number, wait = 0): void => {
    ring(f, gain * 0.7, 0.07, "sine", wait, f * 0.82);
    ring(f * 2.71, gain * 0.25, 0.035, "sine", wait);
    burst(f * 2.4, 2.2, gain * 0.9, 0.03, wait);
  };
  /** One tooth of the comb. */
  const pluck = (f: number, gain: number, wait = 0): void => {
    ring(f, gain, 1.5, "sine", wait);
    ring(f * 3.01, gain * 0.22, 0.5, "sine", wait);
    ring(f * 6.2, gain * 0.05, 0.15, "sine", wait);
  };
  const whistle = (f: number): void => {
    if (!ctx) return;
    for (const [k, wait, long] of [
      [1, 0, 0.22],
      [1, 0.3, 0.55],
    ] as const)
      for (const h of [1, 1.26]) {
        const t = ctx.currentTime + wait;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f * h * k * 0.96, t);
        o.frequency.linearRampToValueAtTime(f * h * k, t + 0.06);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.07, t + 0.04);
        g.gain.setValueAtTime(0.07, t + long - 0.08);
        g.gain.linearRampToValueAtTime(0, t + long);
        o.connect(g);
        g.connect(master);
        g.connect(echo);
        o.start(t);
        o.stop(t + long + 0.02);
      }
    burst(f * 2, 1.5, 0.025, 0.5, 0.3);
  };

  const play = (what: Effect, at = 0): void => {
    if (!ctx) return;
    switch (what) {
      case "tap":
        return wood(520, 0.16);
      case "short":
        return ring(300, 0.08, 0.18, "sine", 0, 240);
      case "switch":
        wood(760, 0.3);
        return wood(980, 0.26, 0.07);
      case "pick":
        return wood(840, 0.14);
      case "lift":
        ring(300, 0.1, 0.4, "sine", 0, 620);
        return wood(420, 0.4, 0.42);
      case "taken":
        wood(640, 0.26);
        return wood(520, 0.2, 0.05);
      case "whistle":
        return whistle(698);
      case "second whistle":
        return whistle(880);
      case "hop":
        return ring(330 + at * 40, 0.12, 0.24, "sine", 0, 760 + at * 60);
      case "aboard":
        wood(460, 0.3);
        pluck(tone(4 + at), 0.09, 0.08);
        return pluck(tone(6 + at), 0.09, 0.2);
      case "wish":
        pluck(tone(5 + at), 0.06);
        return pluck(tone(7 + at), 0.06, 0.16);
      case "arrive":
        for (let i = 0; i < 6; i++) pluck(tone([0, 2, 4, 5, 7, 9][i]!), 0.1, i * 0.13);
        return;
      case "giggle":
        for (let i = 0; i < 4; i++)
          ring(640 + at * 55 + 90 * (i % 2), 0.09, 0.1, "triangle", i * 0.09, 820 + at * 55);
        return;
      case "button":
        return wood(660, 0.2);
      case "night":
        wood(900, 0.2);
        for (let i = 0; i < 3; i++) pluck(tone(4 - i * 2, 262), 0.09, 0.15 + i * 0.28);
        return;
      case "day":
        wood(1100, 0.2);
        for (let i = 0; i < 3; i++) pluck(tone(2 + i * 2), 0.08, 0.1 + i * 0.16);
        return;
      case "rain":
        for (let i = 0; i < 60; i++)
          burst(2600 + Math.random() * 3200, 5, 0.05, 0.04, 0.2 + Math.random() * 4.6);
        return burst(900, 0.7, 0.3, 0.5);
      case "asleep":
        for (let i = 0; i < 8; i++)
          pluck(tone([7, 5, 4, 2, 4, 2, 1, 0][i]!, 262), 0.09 - i * 0.008, i * 0.62);
    }
  };
  let quiet = 0;
  let joint = 0;
  let step = 0;
  return {
    volume(v) {
      loud = v;
      if (ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
    },
    play,
    click(i, far) {
      const g = 0.4 / (1 + far * 0.06);
      wood(430 + 34 * (i % 7), g);
    },
    knock(speed, i, far) {
      if (!ctx) return;
      // When a tower falls not every single one is heard.
      if (ctx.currentTime < quiet) return;
      quiet = ctx.currentTime + 0.022;
      const g = Math.min(1, speed / 14) * (0.55 / (1 + far * 0.05));
      wood(360 + 47 * ((i * 5) % 9), g);
    },
    roll(speed, far, gone, heading, night) {
      if (!ctx) return;
      const near = 1 / (1 + far * 0.12);
      rumble.gain.setTargetAtTime(Math.min(1, speed / 3.6) * near * 0.16, ctx.currentTime, 0.08);
      const now = Math.floor(gone / 2);
      if (now === joint) return;
      joint = now;
      // Two axles over the gap, and a tooth of the music box. Where the train heads makes the tune.
      wood(300, 0.2 * near);
      wood(280, 0.16 * near, 0.13);
      step++;
      const compass = Math.round(((heading / Math.PI) * 5 + 10) % 10);
      if (step % 4 !== 3)
        pluck(tone(compass + (step % 2 ? 2 : 0), night > 0.5 ? 262 : 392), 0.035 + 0.05 * near);
    },
  };
}
