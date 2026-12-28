/** Everything one hears is made here: steps in rooms that echo, water, a hum in the north, bells in the endless room. */
import { resumeSound } from "@vektor/shell";
import type { FloorId } from "../places/floors";
import type { RoomId } from "../plan";

type Ground = "stone" | "wood" | "soft" | "water" | "metal";
export interface Air {
  ground: Ground;
  /** How much and how long the room answers. */
  echo: number;
  long: boolean;
}
export const AIRS: Readonly<Record<RoomId, Air>> = {
  foyer: { ground: "stone", echo: 0.5, long: true },
  hall: { ground: "stone", echo: 0.85, long: true },
  long: { ground: "wood", echo: 0.4, long: false },
  cabinet: { ground: "wood", echo: 0.35, long: false },
  gold: { ground: "stone", echo: 0.25, long: false },
  aurora: { ground: "stone", echo: 0.7, long: true },
  journey: { ground: "soft", echo: 0.1, long: false },
  endless: { ground: "stone", echo: 0.9, long: true },
  lift: { ground: "soft", echo: 0.1, long: false },
};
/** Metres between two steps. */
const STRIDE = 0.78;

export interface Heard {
  place: FloorId;
  air: Air;
  metres: number;
  speed: number;
  /** 0 to 1: the northern lights, the valley behind the frame, the room without end. */
  aurora: number;
  valley: number;
  endless: number;
  /** 0 to 1: the lift runs. */
  ride: number;
}

export interface Sound {
  update(dt: number, heard: Readonly<Heard>): void;
  play(what: "found" | "curtain" | "switch" | "closer" | "door" | "bell"): void;
  volume(v: number): void;
  /** While the guide speaks, the rest steps back. */
  duck(on: boolean): void;
}

function build(ctx: AudioContext) {
  const { sampleRate: rate } = ctx;
  const gain = (value: number, to: AudioNode): GainNode => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const master = gain(1, ctx.destination);
  const bed = gain(1, master);
  const noise = ctx.createBuffer(1, rate * 4, rate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const room = (seconds: number, bright: number): ConvolverNode => {
    const n = Math.round(rate * seconds);
    const ir = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        // The tail gets darker as it dies.
        low += (Math.random() * 2 - 1 - low) * (bright * (1 - t) + 0.04);
        d[i] = low * (1 - t) ** 3.2 * (i < rate * 0.012 ? i / (rate * 0.012) : 1);
      }
    }
    const node = ctx.createConvolver();
    node.buffer = ir;
    return node;
  };
  const [small, large] = [room(0.9, 0.5), room(3.4, 0.36)];
  small.connect(master);
  large.connect(master);
  const toSmall = gain(0.3, small);
  const toLarge = gain(0.3, large);
  const dry = gain(1, master);
  const send = (node: AudioNode): void => {
    for (const to of [dry, toSmall, toLarge]) node.connect(to);
  };

  const hiss = (
    type: BiquadFilterType,
    frequency: number,
    q: number,
    level: number,
    to: AudioNode,
  ): GainNode => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    const g = gain(level, to);
    s.connect(f).connect(g);
    s.start(0, Math.random() * 3);
    return g;
  };
  // The breath of a large building at night.
  hiss("lowpass", 130, 0.4, 0.085, bed);
  hiss("bandpass", 420, 0.6, 0.006, bed);

  const valley = gain(0, bed);
  hiss("bandpass", 900, 0.35, 0.09, valley);
  hiss("lowpass", 300, 0.3, 0.16, valley);
  hiss("highpass", 3800, 0.2, 0.012, valley);

  // Slow chords for the north: pairs of sines that drift against each other.
  const aurora = gain(0, toLarge);
  const auroraDry = gain(0.25, bed);
  aurora.connect(auroraDry);
  for (const [f, level] of [
    [55, 0.16],
    [82.4, 0.1],
    [110, 0.06],
    [164.8, 0.045],
    [246.9, 0.028],
    [369.9, 0.014],
  ] as const)
    for (const side of [-1, 1]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * (1 + side * 0.0021);
      const g = gain(level, aurora);
      const slow = ctx.createOscillator();
      slow.frequency.value = 0.04 + Math.random() * 0.09;
      const depth = ctx.createGain();
      depth.gain.value = level * 0.7;
      slow.connect(depth).connect(g.gain);
      o.connect(g);
      o.start();
      slow.start();
    }

  // The lift: a motor, and the rails.
  const ride = gain(0, bed);
  hiss("bandpass", 170, 2.5, 0.22, ride);
  hiss("lowpass", 90, 0.7, 0.3, ride);
  const motor = (f: number, level: number, to: AudioNode, type: OscillatorType = "sine"): void => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(gain(level, to));
    o.start();
  };
  motor(58, 0.09, ride, "triangle");
  motor(117.3, 0.03, ride);

  // What each place sounds like while nothing happens.
  const beds = {
    reef: gain(0, bed),
    ring: gain(0, bed),
    lake: gain(0, bed),
    quarry: gain(0, bed),
    desk: gain(0, bed),
  };
  hiss("lowpass", 170, 0.8, 0.42, beds.reef);
  hiss("bandpass", 330, 1.5, 0.05, beds.reef);
  hiss("lowpass", 120, 1.2, 0.2, beds.ring);
  hiss("bandpass", 510, 3, 0.02, beds.ring);
  motor(62, 0.05, beds.ring);
  motor(93.4, 0.022, beds.ring);
  motor(124.6, 0.012, beds.ring);
  hiss("bandpass", 480, 0.5, 0.012, beds.lake);
  hiss("highpass", 5200, 0.4, 0.004, beds.lake);
  hiss("lowpass", 95, 0.6, 0.16, beds.quarry);
  hiss("bandpass", 260, 1.6, 0.02, beds.quarry);
  hiss("bandpass", 210, 0.8, 0.03, beds.desk);

  const burst = (
    type: BiquadFilterType,
    frequency: number,
    q: number,
    level: number,
    seconds: number,
    attack = 0.002,
  ): void => {
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + seconds);
    s.connect(f).connect(g);
    send(g);
    s.start(t, Math.random() * 3, attack + seconds + 0.05);
  };
  const tone = (frequency: number, level: number, seconds: number, delay = 0, bend = 1): void => {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(frequency, t);
    if (bend !== 1) o.frequency.exponentialRampToValueAtTime(frequency * bend, t + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    o.connect(g);
    send(g);
    o.start(t);
    o.stop(t + seconds + 0.05);
  };
  const step = (ground: Ground, loud: number): void => {
    const vary = 0.85 + Math.random() * 0.3;
    if (ground === "stone") {
      burst("bandpass", 1900 * vary, 1.1, 0.16 * loud, 0.035);
      burst("lowpass", 210 * vary, 0.8, 0.3 * loud, 0.07);
      burst("highpass", 4200, 0.4, 0.02 * loud, 0.06, 0.02);
    } else if (ground === "wood") {
      burst("bandpass", 620 * vary, 1.4, 0.2 * loud, 0.05);
      tone(96 * vary, 0.2 * loud, 0.09, 0, 0.7);
      if (Math.random() < 0.05) tone(310 * vary, 0.018, 0.35, 0.05, 1.25);
    } else if (ground === "water") {
      burst("bandpass", 900 * vary, 0.8, 0.12 * loud, 0.16, 0.02);
      burst("bandpass", 2600 * vary, 1.2, 0.05 * loud, 0.1, 0.03);
      if (Math.random() < 0.5) tone(700 * vary, 0.02 * loud, 0.09, 0.06, 1.7);
    } else if (ground === "metal") {
      burst("bandpass", 1300 * vary, 2.2, 0.12 * loud, 0.05);
      tone(148 * vary, 0.12 * loud, 0.16, 0, 0.9);
      tone(431 * vary, 0.03 * loud, 0.22);
    } else burst("lowpass", 260 * vary, 0.5, 0.2 * loud, 0.09, 0.012);
  };
  return { ctx, master, bed, ride, beds, toSmall, toLarge, valley, aurora, burst, tone, step };
}

const BELLS = [523.25, 587.33, 698.46, 783.99, 880, 1046.5, 1174.66] as const;

/** Small things that happen now and then in a place. */
function chance(place: FloorId, dt: number, { tone, burst }: ReturnType<typeof build>): void {
  const now = (perSecond: number): boolean => Math.random() < dt * perSecond;
  if (place === "reef" && now(0.5)) {
    // Bubbles, and far away something that sings.
    if (Math.random() < 0.12) tone(190 + Math.random() * 90, 0.03, 3.2, 0, 1.7);
    else
      for (let i = 0; i < 4; i++)
        tone(420 + Math.random() * 500, 0.014, 0.12, i * 0.07 + Math.random() * 0.05, 1.9);
  } else if (place === "ring" && now(0.12)) tone(1480, 0.008, 0.3);
  else if (place === "lake") {
    if (now(0.35)) {
      const f = PLUCKED[Math.floor(Math.random() * PLUCKED.length)]!;
      tone(f, 0.05, 3.4);
      tone(f * 2.004, 0.018, 2.2);
      tone(f * 3.01, 0.006, 1.2);
    }
    if (now(0.2)) tone(620 + Math.random() * 300, 0.02, 0.1, 0, 1.8);
  } else if (place === "quarry" && now(0.3)) {
    tone(1100 + Math.random() * 900, 0.03, 0.12, 0, 1.6);
    if (Math.random() < 0.1) burst("bandpass", 700, 0.8, 0.04, 0.5);
  } else if (place === "desk") {
    // The clock, from down here.
    const { currentTime: t } = clock;
    clock.currentTime = t + dt;
    if (Math.floor(clock.currentTime) !== Math.floor(t)) {
      burst("bandpass", clock.currentTime % 2 < 1 ? 900 : 760, 3, 0.09, 0.05);
      tone(clock.currentTime % 2 < 1 ? 142 : 121, 0.05, 0.22);
    }
  }
}
const clock = { currentTime: 0 };
/** The scale of a koto. */
const PLUCKED = [146.83, 155.56, 196, 220, 233.08, 293.66, 311.13, 392] as const;

export function createSound(): Sound {
  let out: ReturnType<typeof build> | null = null;
  let loud = 0.8;
  let steps = 0;
  let bell = 0;
  let ducked = 1;
  const start = (): void => {
    if (!out) {
      out = build(new AudioContext());
      resumeSound(out.ctx);
      out.master.gain.value = loud;
    }
    void out.ctx.resume();
  };
  // A finger counts only once it lifts.
  for (const event of ["pointerdown", "pointerup", "keydown"]) addEventListener(event, start);
  return {
    update(dt, { place, air, metres, speed, aurora, valley, endless, ride }) {
      if (!out) return;
      const { currentTime: t } = out.ctx;
      out.toLarge.gain.setTargetAtTime(air.long ? air.echo : 0, t, 0.25);
      out.toSmall.gain.setTargetAtTime(air.long ? 0.05 : air.echo, t, 0.25);
      out.bed.gain.setTargetAtTime(ducked, t, 0.3);
      out.valley.gain.setTargetAtTime(valley * ducked, t, 0.4);
      out.aurora.gain.setTargetAtTime(aurora * 0.9 * ducked, t, 0.8);
      out.ride.gain.setTargetAtTime(ride, t, 0.15);
      for (const id in out.beds) {
        const level = id === place ? (1 - ride) * ducked : 0;
        out.beds[id as keyof typeof out.beds].gain.setTargetAtTime(level, t, 0.6);
      }
      const now = Math.floor(metres / STRIDE);
      if (now !== steps) {
        steps = now;
        if (speed > 0.4) out.step(air.ground, 0.35 + Math.min(0.5, speed * 0.1));
      }
      bell -= dt;
      if (endless > 0.5 && bell < 0) {
        bell = 0.35 + Math.random() * 1.5;
        const f = BELLS[Math.floor(Math.random() * BELLS.length)]!;
        out.tone(f, 0.035, 2.6);
        out.tone(f * 2.76, 0.007, 1.1);
      }
      if (ride < 0.1) chance(place, dt, out);
      // A bird, now and then, somewhere in the painted trees.
      if (valley > 0.6 && Math.random() < dt * 0.22) {
        const f = 2300 + Math.random() * 1500;
        for (let i = 0; i < 3 + Math.random() * 3; i++)
          out.tone(f * (1 + (i % 2) * 0.12), 0.012, 0.11, i * 0.13, 1.18);
      }
    },
    play(what) {
      if (!out) return;
      if (what === "found")
        [659.25, 830.6, 987.8, 1318.5].forEach((f, i) => out!.tone(f, 0.07, 1.6, i * 0.09));
      else if (what === "curtain") out.burst("bandpass", 1500, 0.5, 0.05, 5, 1.2);
      else if (what === "switch") out.burst("bandpass", 2600, 2, 0.14, 0.03);
      else if (what === "bell")
        [1318.5, 1046.5].forEach((f, i) => out!.tone(f, 0.08, 1.4, i * 0.28));
      else if (what === "door") out.burst("lowpass", 420, 0.7, 0.09, 0.9, 0.12);
      else out.burst("lowpass", 700, 0.4, 0.05, 0.6, 0.15);
    },
    volume(v) {
      loud = v;
      out?.master.gain.setTargetAtTime(v, out.ctx.currentTime, 0.05);
    },
    duck(on) {
      ducked = on ? 0.4 : 1;
    },
  };
}
