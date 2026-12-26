/** Engines, tyres, wind, knocks, and the tones of the wave: every green in a row sounds a step higher. Deck 9's car voices. */
import {
  filter,
  gain,
  garageImpulse,
  loop,
  osc,
  softClip,
  whiteNoise,
} from "@vektor/client/audio-kit";
import {
  engineCutoff,
  firingHz,
  impactLevel,
  remoteLoad,
  squealLevel,
} from "@vektor/client/audio-map";
import { createVoice, type Shared, type Voice } from "@vektor/client/audio-voice";
import {
  Car,
  CAR_STRIDE,
  CueKind,
  gearOf,
  Own,
  VEHICLE_STRIDE,
  Word,
} from "@vektor/greenwave-wasm";
import { Cue, CUE_STRIDE, type GameFrame, isPhone, resumeSound } from "@vektor/shell";
import type { Stage } from "../part";

/** Cars that are heard: the player and the nearest others. */
const HEARD = isPhone() ? 2 : 4;
/** Semitones over the root for the first, second, ... green in a row: a rising pentatonic. */
const STEPS = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24] as const;
export const stepOf = (chain: number): number =>
  STEPS[Math.max(0, Math.min(STEPS.length - 1, chain - 1))]!;

export interface Sound {
  /** 0..1. */
  volume: number;
  /** On a tap or a key: browsers allow it only then. */
  unlock(): void;
  update(frame: GameFrame, quiet: boolean): void;
}

function build(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  limiter.connect(gain(ctx, 0.75, ctx.destination));
  const master = gain(ctx, 0, limiter);
  const dry = gain(ctx, 1, master);
  // Between tall fronts everything rings a little.
  const echo = ctx.createConvolver();
  echo.buffer = garageImpulse(ctx);
  echo.connect(gain(ctx, 0.12, master));
  const send = gain(ctx, 0.4, echo);
  const shared: Shared = {
    ctx,
    noise: whiteNoise(ctx),
    wave: ctx.createPeriodicWave(
      new Float32Array(10),
      new Float32Array([0, 1, 0.8, 0.45, 0.6, 0.2, 0.3, 0.1, 0.18, 0.08]),
    ),
    clip: softClip(),
    dry,
    send,
  };
  const windTone = filter(ctx, "bandpass", 500, 0.5);
  loop(ctx, shared.noise).connect(windTone);
  const wind = gain(ctx, 0, dry);
  windTone.connect(wind);
  const horn = gain(ctx, 0, dry);
  const reed = filter(ctx, "lowpass", 1700);
  reed.connect(horn);
  for (const hz of [349, 440]) osc(ctx, "square", hz).connect(reed);
  return {
    shared,
    master,
    windTone,
    wind,
    horn,
    voices: Array.from({ length: HEARD }, () => createVoice(shared)),
  };
}

function tone(
  { ctx, dry, send }: Shared,
  type: OscillatorType,
  hz: number,
  level: number,
  seconds: number,
  after = 0,
  to = hz,
): void {
  const at = ctx.currentTime + after;
  const env = gain(ctx, 0, dry);
  env.connect(send);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(level, at + 0.006);
  env.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  const source = ctx.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(hz, at);
  source.frequency.exponentialRampToValueAtTime(to, at + seconds);
  source.connect(env);
  source.addEventListener("ended", () => env.disconnect());
  source.start(at);
  source.stop(at + seconds + 0.02);
}
function burst(
  { ctx, noise, dry, send }: Shared,
  type: BiquadFilterType,
  hz: number,
  q: number,
  level: number,
  seconds: number,
): void {
  const at = ctx.currentTime;
  const env = gain(ctx, 0, dry);
  env.connect(send);
  env.gain.setValueAtTime(level, at);
  env.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.connect(filter(ctx, type, hz, q)).connect(env);
  source.addEventListener("ended", () => env.disconnect());
  source.start(at, Math.random());
  source.stop(at + seconds + 0.02);
}

export function createSound({ sim, engine }: Stage): Sound {
  let graph: ReturnType<typeof build> | undefined;
  const { camera } = engine;
  const order = Array.from({ length: 6 }, (_, i) => i);
  const far = new Float64Array(6);
  let hornUntil = 0;
  let gear = 0;

  const drive = (v: Voice, car: number, dt: number, now: number): void => {
    const { floats, words } = sim;
    const o = car * CAR_STRIDE;
    const speed = Math.hypot(floats[o + Car.vel]!, floats[o + Car.vel + 2]!);
    if (dt > 0) v.accel += ((speed - v.speed) / dt - v.accel) * Math.min(1, 6 * dt);
    v.speed = speed;
    v.out.positionX.setTargetAtTime(floats[o]!, now, 0.02);
    v.out.positionY.setTargetAtTime(floats[o + 1]!, now, 0.02);
    v.out.positionZ.setTargetAtTime(floats[o + 2]!, now, 0.02);
    const rpm = floats[o + Car.rpm]!;
    const load = remoteLoad(v.accel);
    // What comes nearer sounds higher.
    const [dx, dz] = [floats[o]! - camera.position[0]!, floats[o + 2]! - camera.position[2]!];
    const away = Math.hypot(dx, dz) || 1;
    const closing =
      ((floats[Car.vel]! - floats[o + Car.vel]!) * dx +
        (floats[Car.vel + 2]! - floats[o + Car.vel + 2]!) * dz) /
      away;
    const hz = firingHz(rpm) * (340 / Math.max(200, 340 - closing));
    const revs = Math.min(1, rpm / 7400);
    const boosts = floats[o + Car.flow]! > 0.02;
    v.main.frequency.setTargetAtTime(hz, now, 0.025);
    v.sub.frequency.setTargetAtTime(hz * 0.5, now, 0.025);
    v.high.frequency.setTargetAtTime(hz * 2.015, now, 0.025);
    v.lfo.frequency.setTargetAtTime(hz * 0.25, now, 0.05);
    v.lump.gain.setTargetAtTime(0.45 * (1 - revs) * (1 - 0.6 * load), now, 0.05);
    v.bite.gain.setTargetAtTime(0.05 + 0.3 * load * revs, now, 0.05);
    v.tone.frequency.setTargetAtTime(engineCutoff(rpm, load), now, 0.05);
    v.level.gain.setTargetAtTime((0.11 + 0.17 * load + 0.07 * revs) * (car ? 0.9 : 0.8), now, 0.04);
    v.turbo.shape.frequency.setTargetAtTime(boosts ? 5200 : 1800 + 2600 * revs, now, 0.15);
    v.turbo.amount.gain.setTargetAtTime(boosts ? 0.24 : 0.05 * load * revs * revs, now, 0.1);
    let slip = 0;
    if (((words[Word.carsAt + car]! >> 8) & 15) !== 0)
      for (let w = 0; w < 4; w++) slip = Math.max(slip, floats[o + Car.slip + w]! - 1);
    const squeal = squealLevel(slip, speed);
    v.screech.shape.frequency.setTargetAtTime(850 + 600 * Math.min(1, slip) + 6 * speed, now, 0.05);
    v.screech.amount.gain.setTargetAtTime(0.55 * squeal, now, 0.05);
    v.whine.frequency.setTargetAtTime(720 + 260 * Math.min(1, slip) + 4 * speed, now, 0.05);
    v.whineLevel.gain.setTargetAtTime(0.05 * squeal * squeal, now, 0.05);
    v.spray.amount.gain.setTargetAtTime(Math.min(0.14, speed * 0.0026), now, 0.1);
  };

  const sound: Sound = {
    volume: 0.8,
    unlock() {
      if (graph) return;
      graph = build(new AudioContext());
      resumeSound(graph.shared.ctx);
    },
    update({ dt, cues }, quiet) {
      if (!graph) return;
      const { shared, master, voices, wind, windTone, horn } = graph;
      const now = shared.ctx.currentTime;
      master.gain.setTargetAtTime(quiet ? 0 : sound.volume, now, 0.08);
      if (quiet) return;
      const { floats, words } = sim;
      const { listener } = shared.ctx;
      const [p, t] = [camera.position, camera.target];
      if (listener.positionX) {
        listener.positionX.value = p[0]!;
        listener.positionY.value = p[1]!;
        listener.positionZ.value = p[2]!;
        const size = Math.hypot(t[0]! - p[0]!, t[1]! - p[1]!, t[2]! - p[2]!) || 1;
        listener.forwardX.value = (t[0]! - p[0]!) / size;
        listener.forwardY.value = (t[1]! - p[1]!) / size;
        listener.forwardZ.value = (t[2]! - p[2]!) / size;
      }
      const count = words[Word.count]!;
      for (let car = 0; car < 6; car++) {
        const o = car * CAR_STRIDE;
        far[car] =
          car === 0
            ? -1
            : car < count
              ? (floats[o]! - p[0]!) ** 2 + (floats[o + 2]! - p[2]!) ** 2
              : 1e9;
      }
      // Hardly ever out of order: a swap or none.
      for (let i = 1; i < 6; i++)
        for (let j = i; j > 0 && far[order[j]!]! < far[order[j - 1]!]!; j--) {
          const k = order[j]!;
          order[j] = order[j - 1]!;
          order[j - 1] = k;
        }
      for (let i = 0; i < HEARD; i++) {
        if (order[i]! < count) drive(voices[i]!, order[i]!, dt, now);
        else voices[i]!.level.gain.setTargetAtTime(0, now, 0.05);
      }
      const speed = voices[0]!.speed;
      wind.gain.setTargetAtTime(Math.min(0.5, (speed / 75) ** 2 * 0.4), now, 0.1);
      windTone.frequency.setTargetAtTime(300 + 11 * speed, now, 0.1);
      const at = gearOf(words[Word.carsAt]!);
      if (at !== gear) {
        gear = at;
        burst(shared, "bandpass", 1500, 3, 0.1, 0.05);
        tone(shared, "sine", 85, 0.22, 0.1, 0, 35);
      }
      // Someone who crosses right in front of the bumper honks.
      if (now > hornUntil + 3)
        for (let o = Own.vehicles; o < Own.time; o += VEHICLE_STRIDE)
          if (
            floats[o + 5]! > 0 &&
            (floats[o]! - floats[0]!) ** 2 + (floats[o + 2]! - floats[2]!) ** 2 < 22 ** 2 &&
            speed > 15
          )
            hornUntil = now + 0.7;
      horn.gain.setTargetAtTime(now < hornUntil ? 0.05 : 0, now, 0.02);

      for (let i = 0; i < cues; i++) {
        const kind = sim.cues[i * CUE_STRIDE + Cue.kind]!;
        const seat = sim.cues[i * CUE_STRIDE + Cue.seat]!;
        const strength = sim.cues[i * CUE_STRIDE + Cue.strength]!;
        if (kind === CueKind.count) tone(shared, "square", 440, 0.12, 0.18);
        else if (kind === CueKind.go) tone(shared, "square", 880, 0.16, 0.6);
        else if (kind === CueKind.green) {
          const hz = 392 * 2 ** (stepOf(strength) / 12);
          tone(shared, "triangle", hz, 0.3, 0.5);
          tone(shared, "sine", hz * 2, 0.14, 0.7, 0.07);
        } else if (kind === CueKind.missed) tone(shared, "sawtooth", 150, 0.13, 0.35, 0, 90);
        else if (kind === CueKind.finish)
          for (const [k, n] of [0, 7, 12, 16, 19].entries())
            tone(shared, "triangle", 392 * 2 ** (n / 12), 0.25, 1.4, k * 0.11);
        else if (kind === CueKind.hit && seat < 1) {
          const s = impactLevel(strength);
          tone(shared, "sine", 130, 1.1 * s, 0.35, 0, 45);
          burst(shared, "lowpass", 900 + 3000 * s, 0.8, 1.1 * s, 0.4);
          burst(shared, "bandpass", 620, 14, 1.2 * s, 0.5);
        } else if (kind === CueKind.landed) {
          const s = Math.min(1, strength / 8);
          tone(shared, "sine", 90, 0.9 * s, 0.3, 0, 32);
          burst(shared, "lowpass", 500, 1, 0.6 * s, 0.2);
        }
      }
    },
  };
  return sound;
}
