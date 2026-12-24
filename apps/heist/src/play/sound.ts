/**
 * All sound, synthesised with Web Audio. Silent and unbuilt until the first key press or click.
 * Positions are panned and muffled here, so that the pure mappings can be tested.
 */
import type { Engine } from "@vektor/engine";
import {
  CueKind,
  Door,
  Gun,
  GUN_STRIDE,
  GUNS_AT,
  Match,
  NODES,
  Role,
  Room,
  Rover,
  ROVER_STRIDE,
  ROVERS,
  ROVERS_AT,
  Seat,
  SEAT_STRIDE,
  SEATS,
  TURRETS,
} from "@vektor/heist-wasm";
import { Cue, CUE_STRIDE, resumeSound, type Sim, Status } from "@vektor/shell";
import {
  ductImpulse,
  fanLoop,
  filter,
  gain,
  hallImpulse,
  loop,
  motorLoop,
  rotorLoop,
  whiteNoise,
} from "./audio-kit";
import { attenuation, doppler, muffleCutoff, muffleGain, pan, thrust } from "./audio-map";
import { isVent, roomAt, ROOM_COUNT, roomSteps } from "./rooms";
import { DroneState, droneState } from "./state";
import { ui } from "./ui";

const GESTURES = ["keydown", "pointerdown", "pointerup"] as const;
/** Seconds between two blasts of the alarm. */
const ALARM_EVERY = 1.6;
const ignore = (): void => {};

const set = (param: AudioParam, value: number, at: number, tau = 0.05): void => {
  param.setTargetAtTime(value, at, tau);
};

/** A looped source behind a lowpass, a gain and a panner. */
function voice(ctx: AudioContext, buffer: AudioBuffer, to: AudioNode, send: AudioNode) {
  const source = loop(ctx, buffer);
  const tone = filter(ctx, "lowpass", 18_000);
  const level = gain(ctx, 0);
  const side = ctx.createStereoPanner();
  source.connect(tone).connect(level).connect(side).connect(to);
  side.connect(send);
  return { source, tone, level, side, distance: -1 };
}

function build(ctx: AudioContext) {
  const master = gain(ctx, 0, ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.ratio.value = 6;
  limiter.connect(master);
  const reverb = (impulse: AudioBuffer) => {
    const send = gain(ctx, 0);
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    send.connect(convolver).connect(limiter);
    return send;
  };
  const hall = reverb(hallImpulse(ctx));
  const duct = reverb(ductImpulse(ctx));
  /** Everything with a place goes here too. */
  const send = gain(ctx, 0.35);
  send.connect(hall);
  send.connect(duct);

  const noise = whiteNoise(ctx);
  const rotor = rotorLoop(ctx);
  const motor = motorLoop(ctx);
  const drones = Array.from({ length: SEATS }, () => voice(ctx, rotor, limiter, send));
  const rovers = Array.from({ length: ROVERS }, () => voice(ctx, motor, limiter, send));

  const tone = (type: OscillatorType, hz: number) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = hz;
    osc.start();
    const level = gain(ctx, 0, limiter);
    osc.connect(level);
    return { osc, level };
  };
  const servo = tone("triangle", 340);
  const charge = tone("sine", 600);

  const bed = (buffer: AudioBuffer, type: BiquadFilterType, hz: number) => {
    const shape = filter(ctx, type, hz);
    const level = gain(ctx, 0, limiter);
    loop(ctx, buffer).connect(shape).connect(level);
    return level;
  };
  return {
    ctx,
    master,
    limiter,
    hall,
    duct,
    send,
    noise,
    drones,
    rovers,
    servo,
    charge,
    hum: bed(noise, "lowpass", 150),
    fans: bed(fanLoop(ctx), "lowpass", 2600),
    night: bed(noise, "bandpass", 380),
  };
}

type Graph = ReturnType<typeof build>;

export function createSound(engine: Engine, sim: Sim) {
  let graph: Graph | undefined;
  const steps = new Uint8Array(ROOM_COUNT);
  let stepsFrom = -2;
  let stepsDoors = -1;
  let room = 0;
  const rooms = new Int8Array(SEATS + ROVERS);
  let alarmIn = 0;
  let aimX = 0;
  let aimY = 0;
  let aimZ = 0;

  const start = (): void => {
    if (!graph) {
      graph = build(new AudioContext());
      resumeSound(graph.ctx);
    }
    if (graph.ctx.state === "suspended") void graph.ctx.resume().catch(ignore);
  };
  for (const type of GESTURES) addEventListener(type, start);
  document.addEventListener("visibilitychange", () => {
    if (!graph) return;
    void (document.hidden ? graph.ctx.suspend() : graph.ctx.resume()).catch(ignore);
  });

  /** Where a source is for the listener, written by `hear`. */
  const heard = { level: 1, side: 0, cutoff: 18_000, metres: 0 };
  const hear = (x: number, y: number, z: number, from: number): void => {
    const { position: p, target: t } = engine.camera;
    const dx = x - p[0]!;
    const dy = y - p[1]!;
    const dz = z - p[2]!;
    const between = from < 0 ? 0 : Math.min(steps[from]!, 12);
    heard.metres = Math.hypot(dx, dy, dz);
    heard.level = attenuation(heard.metres) * muffleGain(between);
    heard.side = pan(dx, dz, t[0]! - p[0]!, t[2]! - p[2]!);
    heard.cutoff = muffleCutoff(between);
  };

  // One-shot sounds. Each builds its own short chain and drops it when done.

  /** The end of a one-shot's chain at a place; `null` is in the head. */
  function output(g: Graph, at: ArrayLike<number> | null, loud: number): AudioNode {
    const { ctx } = g;
    const level = gain(ctx, loud);
    if (!at) {
      level.connect(g.limiter);
      level.connect(g.send);
      return level;
    }
    hear(at[0]!, at[1]!, at[2]!, roomAt(at[0]!, at[1]!, at[2]!, room));
    level.gain.value = loud * heard.level;
    const tone = filter(ctx, "lowpass", heard.cutoff);
    const side = ctx.createStereoPanner();
    side.pan.value = heard.side;
    level.connect(tone).connect(side).connect(g.limiter);
    side.connect(g.send);
    return level;
  }

  function play(
    g: Graph,
    source: AudioScheduledSourceNode,
    through: AudioNode | null,
    to: AudioNode,
    peak: number,
    seconds: number,
    delay: number,
    attack = 0.004,
  ): void {
    const at = g.ctx.currentTime + delay;
    const env = gain(g.ctx, 0, to);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + attack);
    env.gain.exponentialRampToValueAtTime(0.001, at + Math.max(attack + 0.01, seconds));
    (through ? source.connect(through) : source).connect(env);
    source.addEventListener("ended", () => env.disconnect());
    source.start(at);
    source.stop(at + seconds + 0.02);
  }

  /** Filtered noise; `to_` sweeps the filter. */
  function burst(
    g: Graph,
    out: AudioNode,
    type: BiquadFilterType,
    hz: number,
    q: number,
    peak: number,
    seconds: number,
    delay = 0,
    to_ = hz,
  ): void {
    const source = g.ctx.createBufferSource();
    source.buffer = g.noise;
    source.loop = true;
    source.playbackRate.value = 0.8 + Math.random() * 0.4;
    const shape = filter(g.ctx, type, hz, q);
    if (to_ !== hz)
      shape.frequency.exponentialRampToValueAtTime(to_, g.ctx.currentTime + delay + seconds);
    play(g, source, shape, out, peak, seconds, delay);
  }

  /** A tone that may slide to `end` hertz. */
  function note(
    g: Graph,
    out: AudioNode,
    type: OscillatorType,
    hz: number,
    peak: number,
    seconds: number,
    delay = 0,
    end = hz,
    attack = 0.004,
  ): void {
    const source = g.ctx.createOscillator();
    source.type = type;
    const at = g.ctx.currentTime + delay;
    source.frequency.setValueAtTime(hz, at);
    if (end !== hz) source.frequency.exponentialRampToValueAtTime(end, at + seconds);
    play(g, source, null, out, peak, seconds, delay, attack);
  }

  function cue(g: Graph, at: number): void {
    const data = sim.cues;
    const kind = data[at + Cue.kind]!;
    const seat = data[at + Cue.seat]!;
    const s = data[at + Cue.strength]!;
    const pos = data.subarray(at + Cue.pos, at + Cue.pos + 3);
    const own = seat === sim.seat;
    switch (kind) {
      case CueKind.shot: {
        const out = output(g, pos, 1.4);
        burst(g, out, "highpass", 3200, 0.8, 0.9, 0.07);
        note(g, out, "sawtooth", 2600, 0.35, 0.16, 0, 180);
        burst(g, out, "bandpass", 1400, 1.2, 0.35, 0.6, 0.02, 300);
        // and where it struck
        const dir = data.subarray(at + Cue.dir, at + Cue.dir + 3);
        const end = [pos[0]! + dir[0]! * s, pos[1]! + dir[1]! * s, pos[2]! + dir[2]! * s];
        burst(g, output(g, end, 0.8), "bandpass", 3800, 3, 0.4, 0.14, 0.02);
        break;
      }
      case CueKind.hit: {
        const out = output(
          g,
          own && sim.floats[seat * SEAT_STRIDE + Seat.role] === Role.drone ? null : pos,
          1,
        );
        note(g, out, "square", 420, 0.3, 0.12, 0, 90);
        burst(g, out, "bandpass", 2200, 2, 0.6, 0.18);
        break;
      }
      case CueKind.glass: {
        const out = output(g, pos, 1.3);
        burst(g, out, "highpass", 4500, 0.7, 0.8, 0.35);
        for (let i = 0; i < 9; i++)
          note(
            g,
            out,
            "sine",
            2200 + Math.random() * 5200,
            0.12,
            0.12 + Math.random() * 0.25,
            Math.random() * 0.45,
          );
        break;
      }
      case CueKind.hackStart: {
        const out = output(g, pos, 0.9);
        note(g, out, "square", 660, 0.1, 0.06);
        note(g, out, "square", 990, 0.1, 0.08, 0.09);
        break;
      }
      case CueKind.ping: {
        const out = output(g, pos, 0.9);
        const base = 700 + 900 * s;
        for (let i = 0; i < 4; i++)
          note(
            g,
            out,
            "sine",
            base * (1 + 0.5 * Math.floor(Math.random() * 3)),
            0.11,
            0.05,
            i * 0.11 + 0.02,
          );
        break;
      }
      case CueKind.hacked: {
        const out = output(g, pos, 1);
        for (let i = 0; i < 3; i++)
          note(g, out, "triangle", [523, 659, 784][i]!, 0.22, 0.9, i * 0.09);
        break;
      }
      case CueKind.door: {
        const out = output(g, pos, 0.9);
        burst(g, out, "bandpass", 500, 1.5, 0.3, 0.6, 0, 950);
        note(g, out, "sine", 110, 0.4, 0.14, s === Door.locked ? 0.55 : 0.5, 60);
        if (s === Door.locked) {
          burst(g, out, "bandpass", 1900, 8, 0.6, 0.08, 0.66);
          note(g, out, "square", 140, 0.18, 0.1, 0.66, 80);
        }
        break;
      }
      case CueKind.hatch: {
        const out = output(g, pos, 1.6);
        note(g, out, "sawtooth", 70, 0.16, 1.4, 0, 130, 0.2);
        burst(g, out, "bandpass", 300, 2, 0.5, 1.4, 0, 1200);
        note(g, out, "sine", 90, 0.6, 0.3, 1.3, 40);
        break;
      }
      case CueKind.alarm:
        alarmIn = 0;
        break;
      case CueKind.emp: {
        const out = output(g, pos, 1.1);
        note(g, out, "sine", 180, 0.8, 0.3, 0, 45);
        burst(g, out, "lowpass", 600, 1, 0.5, 0.2);
        break;
      }
      case CueKind.empBurst: {
        const out = output(g, pos, 1.2);
        note(g, out, "sine", 90, 0.9, 0.5, 0, 30);
        for (let i = 0; i < 12; i++)
          burst(
            g,
            out,
            "bandpass",
            1500 + Math.random() * 4000,
            6,
            0.5,
            0.03,
            Math.random() * 0.35,
          );
        break;
      }
      case CueKind.stun:
        if (own) note(g, output(g, null, 0.6), "square", 1200, 0.15, 0.5, 0, 200);
        break;
      case CueKind.bump: {
        const out = output(g, pos, Math.min(1, s / 8));
        note(g, out, "sine", 150, 0.6, 0.12, 0, 60);
        burst(g, out, "bandpass", 900, 1, 0.5, 0.09);
        break;
      }
      case CueKind.crash: {
        const out = output(g, pos, 1.5);
        note(g, out, "sine", 120, 0.9, 0.4, 0, 35);
        burst(g, out, "lowpass", 2600, 0.8, 0.9, 0.45);
        burst(g, out, "bandpass", 700, 14, 0.8, 0.6, 0.06);
        note(g, out, "sawtooth", 800, 0.15, 0.7, 0, 60);
        break;
      }
      case CueKind.cloak:
        note(
          g,
          output(g, own ? null : pos, own ? 0.5 : 0.2),
          "sine",
          1500,
          0.25,
          0.6,
          0,
          250,
          0.08,
        );
        break;
      case CueKind.escape: {
        const out = output(g, own ? null : pos, 0.9);
        burst(g, out, "bandpass", 300, 2, 0.6, 1.1, 0, 3500);
        note(g, out, "sine", 300, 0.2, 0.9, 0, 1200, 0.1);
        break;
      }
      case CueKind.countdown: {
        const out = output(g, null, 0.5);
        if (s > 0) note(g, out, "sine", 660, 0.3, 0.14);
        else note(g, out, "sine", 1320, 0.35, 0.5);
        break;
      }
      case CueKind.roundOver: {
        const out = output(g, null, 0.6);
        const won = sim.floats[sim.seat * SEAT_STRIDE + Seat.role] === sim.words[Match.winner];
        for (let i = 0; i < 3; i++)
          note(
            g,
            out,
            "triangle",
            (won ? [392, 494, 587] : [392, 370, 294])[i]!,
            0.3,
            1.4,
            i * 0.16,
          );
        break;
      }
    }
  }

  function drones(g: Graph, dt: number, on: boolean): void {
    const { floats, words } = sim;
    const at = g.ctx.currentTime;
    for (let seat = 0; seat < SEATS; seat++) {
      const v = g.drones[seat]!;
      const o = seat * SEAT_STRIDE;
      if (!on || droneState(floats, words, seat) !== DroneState.alive) {
        set(v.level.gain, 0, at, 0.08);
        v.distance = -1;
        continue;
      }
      const x = floats[o + Seat.pos]!;
      const y = floats[o + Seat.pos + 1]!;
      const z = floats[o + Seat.pos + 2]!;
      rooms[seat] = roomAt(x, y, z, rooms[seat]!);
      hear(x, y, z, rooms[seat]!);
      const power = thrust(
        floats[o + Seat.vel]!,
        floats[o + Seat.vel + 1]!,
        floats[o + Seat.vel + 2]!,
      );
      const own = seat === sim.seat;
      const away = v.distance < 0 || dt <= 0 ? 0 : (heard.metres - v.distance) / dt;
      v.distance = heard.metres;
      const hidden = floats[o + Seat.cloaked]! > 0 ? 0.05 : 1;
      const loud = (own ? 0.11 : 0.3 * heard.level) * (0.5 + power * 0.7) * hidden;
      set(v.source.playbackRate, (0.72 + 0.5 * power) * (own ? 1 : doppler(away)), at, 0.08);
      set(v.level.gain, loud, at);
      set(v.side.pan, own ? 0 : heard.side, at);
      set(v.tone.frequency, own ? 2500 + 5000 * power : heard.cutoff, at, 0.1);
    }
    for (let i = 0; i < ROVERS; i++) {
      const v = g.rovers[i]!;
      const o = ROVERS_AT + i * ROVER_STRIDE;
      const x = floats[o + Rover.pos]!;
      const y = floats[o + Rover.pos + 1]!;
      const z = floats[o + Rover.pos + 2]!;
      const speed = Math.hypot(
        floats[o + Rover.vel]!,
        floats[o + Rover.vel + 1]!,
        floats[o + Rover.vel + 2]!,
      );
      rooms[SEATS + i] = roomAt(x, y, z, rooms[SEATS + i]!);
      hear(x, y, z, rooms[SEATS + i]!);
      set(v.level.gain, on ? Math.min(1, speed / 4) * 0.5 * heard.level : 0, at, 0.08);
      set(v.source.playbackRate, 0.6 + speed * 0.18, at, 0.1);
      set(v.side.pan, heard.side, at);
      set(v.tone.frequency, heard.cutoff, at, 0.1);
    }
  }

  /** The own turret's motor and charging laser. */
  function weapon(g: Graph, dt: number, on: boolean): void {
    const { floats } = sim;
    const at = g.ctx.currentTime;
    const own = sim.seat * SEAT_STRIDE;
    const guard = on && floats[own + Seat.role] === Role.security;
    const node = Math.max(0, Math.min(NODES - 1, floats[own + Seat.node]!));
    const o = GUNS_AT + node * GUN_STRIDE;
    const x = floats[o + Gun.yaw]!;
    const y = floats[o + Gun.pitch]!;
    const turned =
      Math.abs(Math.atan2(Math.sin(x - aimX), Math.cos(x - aimX))) + Math.abs(y - aimY);
    const rate = dt > 0 && aimZ === node && node < TURRETS ? turned / dt : 0;
    aimX = x;
    aimY = y;
    aimZ = node;
    set(g.servo.level.gain, guard ? Math.min(0.045, rate * 0.03) : 0, at, 0.04);
    set(g.servo.osc.frequency, 240 + Math.min(4, rate) * 90, at);
    const charge = guard ? floats[o + Gun.charge]! : 0;
    set(g.charge.level.gain, charge * 0.09, at, 0.02);
    set(g.charge.osc.frequency, 500 + 2600 * charge, at, 0.03);
  }

  function ambience(g: Graph, on: boolean): void {
    const at = g.ctx.currentTime;
    const vent = isVent(room);
    set(g.hum.gain, vent ? 0.24 : 0.035, at, 0.3);
    // The server fans, muffled by their distance in rooms.
    const server = steps[Room.server]!;
    set(g.fans.gain, server === 0 ? 0.2 : server === 1 ? 0.035 : 0, at, 0.4);
    set(g.night.gain, room === Room.atrium ? 0.035 : 0.006, at, 0.6);
    set(
      g.hall.gain,
      vent ? 0 : room === Room.atrium || room === Room.mezzanine ? 0.7 : 0.25,
      at,
      0.2,
    );
    set(g.duct.gain, vent ? 0.9 : 0, at, 0.1);
    set(g.master.gain, on ? ui.volume : 0, at, 0.05);
  }

  return {
    /** Once per frame, after the camera is in place. */
    update(frame: { dt: number; cues: number }): void {
      const g = graph;
      if (!g || g.ctx.state !== "running") return;
      const { position: p } = engine.camera;
      const now = roomAt(p[0]!, p[1]!, p[2]!, room);
      const shut = sim.words[Match.doors]!;
      if (now !== stepsFrom || shut !== stepsDoors) {
        room = stepsFrom = now;
        stepsDoors = shut;
        roomSteps(now, shut, steps);
      }
      const online = (sim.status & Status.online) !== 0;
      // Offline the pause menu stops the world, and its sound; the title has only the building.
      const paused = ui.menuOpen && !ui.title && !online;
      const playing = !paused && !(ui.menuOpen && ui.title);
      ambience(g, !paused);
      drones(g, frame.dt, playing);
      weapon(g, frame.dt, playing);
      if (!playing) return;
      for (let i = 0; i < frame.cues; i++) cue(g, i * CUE_STRIDE);
      if (sim.words[Match.alert] && (alarmIn -= frame.dt) <= 0) {
        alarmIn = ALARM_EVERY;
        const out = output(g, null, 0.16);
        const far = filter(g.ctx, "lowpass", 1400);
        far.connect(out);
        note(g, far, "square", 622, 0.35, 0.45, 0, 622, 0.05);
        note(g, far, "square", 466, 0.35, 0.55, 0.5, 466, 0.05);
      }
    },
  };
}
