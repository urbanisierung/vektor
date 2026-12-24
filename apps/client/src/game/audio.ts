/** All sound, synthesised with Web Audio. Silent and unbuilt until the first user gesture. */
import { resumeSound } from "@vektor/shell";
import type { Camera } from "@vektor/engine";
import {
  Ev,
  EVENT_STRIDE,
  EventKind,
  MAX_CARS,
  PARTS,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import {
  droplets,
  filter,
  gain,
  garageImpulse,
  loop,
  osc,
  softClip,
  whiteNoise,
} from "./audio-kit";
import {
  engineCutoff,
  firingHz,
  impactLevel,
  remoteLoad,
  squealLevel,
  underCover,
} from "./audio-map";
import { createVoice, panner, type Shared, type Voice } from "./audio-voice";

// A finger counts as a gesture only when it lifts.
const GESTURES = ["keydown", "pointerdown", "pointerup"] as const;
/** Minimum seconds between impacts of one kind, indexed by `EventKind`. */
const GAP = [0.09, 0.18, 0.25] as const;

/** A rejected resume, suspend or close needs nothing: the next gesture or visibility change retries. */
const ignore = (): void => {};

function set(param: AudioParam, value: number, at: number, tau = 0.04): void {
  param.setTargetAtTime(value, at, tau);
}

function place(node: PannerNode, data: Float32Array, i: number, at: number): void {
  set(node.positionX, data[i] ?? 0, at, 0.03);
  set(node.positionY, data[i + 1] ?? 0, at, 0.03);
  set(node.positionZ, data[i + 2] ?? 0, at, 0.03);
}

function build(ctx: AudioContext, volume: number) {
  const master = gain(ctx, volume, ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 6;
  limiter.connect(master);
  const dry = gain(ctx, 0.8, limiter);
  const wet = gain(ctx, 0.5, dry);
  const convolver = ctx.createConvolver();
  convolver.buffer = garageImpulse(ctx);
  convolver.connect(wet);
  const send = gain(ctx, 0.5, convolver);

  const real = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const imag = new Float32Array([0, 1, 0.8, 0.45, 0.6, 0.2, 0.3, 0.1, 0.18, 0.08]);
  const shared: Shared = {
    ctx,
    noise: whiteNoise(ctx),
    wave: ctx.createPeriodicWave(real, imag),
    clip: softClip(),
    dry,
    send,
  };

  // Rain: a broad wash and droplets, both closed down under cover, plus a low drumming.
  const noise = loop(ctx, shared.noise);
  const rainTone = filter(ctx, "lowpass", 900);
  const wash = gain(ctx, 0, dry);
  noise.connect(filter(ctx, "highpass", 350)).connect(rainTone);
  rainTone.connect(wash);
  const drops = gain(ctx, 0, dry);
  drops.connect(send);
  loop(ctx, droplets(ctx)).connect(drops);
  const drum = gain(ctx, 0, dry);
  noise.connect(filter(ctx, "lowpass", 140)).connect(drum);

  const horn = gain(ctx, 0, dry);
  horn.connect(send);
  const reed = filter(ctx, "lowpass", 2200);
  reed.connect(horn);
  for (const hz of [405, 511]) osc(ctx, "square", hz).connect(reed);

  return {
    shared,
    master,
    wet,
    rainTone,
    wash,
    drops,
    drum,
    horn,
    voices: Array.from<Voice | undefined>({ length: MAX_CARS }),
    next: new Float64Array(GAP.length),
  };
}

type Graph = ReturnType<typeof build>;

/** A decaying one-shot from `source`, which must not have been started. */
function hit(
  ctx: AudioContext,
  source: AudioScheduledSourceNode,
  through: BiquadFilterNode | null,
  to: AudioNode,
  level: number,
  seconds: number,
): void {
  const at = ctx.currentTime;
  const env = gain(ctx, 0, to);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(level, at + 0.004);
  env.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  if (through) source.connect(through).connect(env);
  else source.connect(env);
  source.addEventListener("ended", () => env.disconnect());
  source.start(at);
  source.stop(at + seconds + 0.02);
}

function burst(
  { ctx, noise }: Shared,
  to: AudioNode,
  type: BiquadFilterType,
  hz: number,
  q: number,
  level: number,
  seconds: number,
): void {
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  source.playbackRate.value = 0.8 + Math.random() * 0.4;
  hit(ctx, source, filter(ctx, type, hz, q), to, level, seconds);
}

/** A sine that falls in pitch: the weight of an impact or a gearbox. */
function thump({ ctx }: Shared, to: AudioNode, hz: number, level: number, seconds: number): void {
  const source = ctx.createOscillator();
  source.frequency.setValueAtTime(hz, ctx.currentTime);
  source.frequency.exponentialRampToValueAtTime(hz * 0.35, ctx.currentTime + seconds);
  hit(ctx, source, null, to, level, seconds);
}

function impact(shared: Shared, events: Float32Array, at: number, kind: number, s: number): void {
  const out = panner(shared);
  const x = events[at + Ev.pos] ?? 0;
  const y = events[at + Ev.pos + 1] ?? 0;
  const z = events[at + Ev.pos + 2] ?? 0;
  out.positionX.value = x;
  out.positionY.value = y;
  out.positionZ.value = z;
  if (kind === EventKind.scrape) {
    burst(shared, out, "bandpass", 2400 + Math.random() * 1800, 5, 0.6 * s + 0.1, 0.16);
  } else if (kind === EventKind.crash) {
    thump(shared, out, 130, 1.4 * s, 0.35);
    burst(shared, out, "lowpass", 900 + 3000 * s, 0.8, 1.3 * s, 0.4);
    burst(shared, out, "bandpass", 620, 18, 1.6 * s, 0.55);
    burst(shared, out, "highpass", 4200, 1, 0.5 * s, 0.7);
  } else {
    thump(shared, out, 90, 1.1 * s, 0.25);
    burst(shared, out, "lowpass", 500, 1, 0.8 * s, 0.18);
  }
  // The longest layer has ended by then.
  const tail = shared.ctx.createOscillator();
  const mute = gain(shared.ctx, 0, out);
  tail.connect(mute);
  tail.addEventListener("ended", () => out.disconnect());
  tail.start();
  tail.stop(shared.ctx.currentTime + 1);
}

function drive(graph: Graph, v: Voice, sim: Sim, slot: number, dt: number): void {
  const { shared } = graph;
  const now = shared.ctx.currentTime;
  const t = sim.telemetry;
  const o = slot * TELEMETRY_STRIDE;
  const local = slot === sim.localSlot;
  const rpm = t[o + Tel.rpm] ?? 0;
  const gear = t[o + Tel.gear] ?? 0;
  const speed = Math.abs(t[o + Tel.speed] ?? 0);
  const boost = t[o + Tel.boost] ?? 0;
  place(v.out, sim.transforms, slot * PARTS * 16 + 12, now);

  if (!v.live) {
    v.live = true;
    v.gear = gear;
    v.boost = boost;
    v.speed = speed;
    v.accel = 0;
  }
  if (dt > 0) v.accel += ((speed - v.speed) / dt - v.accel) * Math.min(1, 6 * dt);
  v.speed = speed;
  const load = local ? (t[o + Tel.throttle] ?? 0) : remoteLoad(v.accel);

  if (gear !== v.gear) {
    if (gear !== 0 && v.gear !== 0 && now >= v.shiftUntil) {
      v.shiftUntil = now + 0.13;
      thump(shared, v.out, 85, 0.35, 0.1);
      burst(shared, v.out, "bandpass", 1500, 3, 0.12, 0.05);
    }
    v.gear = gear;
  }
  // Lifting off at high revs dumps the turbo.
  if (v.throttle > 0.7 && load < 0.2 && rpm > 4200) {
    burst(shared, v.out, "bandpass", 2600, 1.5, 0.25, 0.3);
  }
  v.throttle = load;
  // The meter only falls while boost burns.
  if (boost < v.boost - 0.0005) v.boostUntil = now + 0.12;
  v.boost = boost;
  const boosting = now < v.boostUntil;
  const shifting = now < v.shiftUntil;

  const hz = firingHz(rpm) * (shifting ? 0.86 : 1);
  set(v.main.frequency, hz, now, 0.025);
  set(v.sub.frequency, hz * 0.5, now, 0.025);
  set(v.high.frequency, hz * 2.015, now, 0.025);
  set(v.lfo.frequency, hz * 0.25, now);
  const revs = Math.min(1, rpm / 7000);
  set(v.lump.gain, 0.45 * (1 - revs) * (1 - 0.6 * load), now);
  set(v.bite.gain, 0.05 + 0.3 * load * revs, now);
  set(v.tone.frequency, engineCutoff(rpm, load), now);
  const loud = (0.11 + 0.17 * load + 0.07 * revs) * (local ? 1 : 0.8);
  set(v.level.gain, shifting ? loud * 0.3 : loud, now, shifting ? 0.012 : 0.04);

  set(v.turbo.shape.frequency, boosting ? 5200 : 1800 + 2600 * revs, now, 0.15);
  set(v.turbo.amount.gain, boosting ? 0.22 : 0.05 * load * revs * revs, now, 0.1);

  let slip = 0;
  for (let w = 0; w < 4; w++) slip = Math.max(slip, t[o + Tel.slip + w] ?? 0);
  const squeal = squealLevel(slip, speed);
  set(v.screech.shape.frequency, 850 + 600 * slip + 6 * speed, now);
  set(v.screech.amount.gain, 0.9 * squeal, now);
  set(v.whine.frequency, 720 + 260 * slip + 4 * speed, now);
  set(v.whineLevel.gain, 0.07 * squeal * squeal, now);
  set(v.spray.amount.gain, Math.min(0.12, speed * 0.003), now, 0.1);
}

function silence(v: Voice, now: number): void {
  v.live = false;
  set(v.level.gain, 0, now);
  set(v.turbo.amount.gain, 0, now);
  set(v.screech.amount.gain, 0, now);
  set(v.whineLevel.gain, 0, now);
  set(v.spray.amount.gain, 0, now);
}

function listen(ctx: AudioContext, camera: Camera): void {
  const { position: p, target: t } = camera;
  const x = p[0] ?? 0;
  const y = p[1] ?? 0;
  const z = p[2] ?? 0;
  const fx = (t[0] ?? 0) - x;
  const fy = (t[1] ?? 0) - y;
  const fz = (t[2] ?? 0) - z;
  const length = Math.hypot(fx, fy, fz) || 1;
  const l = ctx.listener;
  // Firefox has only the deprecated setters.
  if (!l.positionX) {
    l.setPosition(x, y, z);
    l.setOrientation(fx / length, fy / length, fz / length, 0, 1, 0);
    return;
  }
  const now = ctx.currentTime;
  set(l.positionX, x, now, 0.03);
  set(l.positionY, y, now, 0.03);
  set(l.positionZ, z, now, 0.03);
  set(l.forwardX, fx / length, now, 0.03);
  set(l.forwardY, fy / length, now, 0.03);
  set(l.forwardZ, fz / length, now, 0.03);
  l.upX.value = 0;
  l.upY.value = 1;
  l.upZ.value = 0;
}

export function createAudio(volume: number, target: Window = window) {
  let graph: Graph | null = null;
  let quiet: (() => void) | undefined;
  let level = volume;
  let honking = false;
  const page = target.document;

  const sync = (): void => {
    const ctx = graph?.shared.ctx;
    if (ctx) void (page.hidden ? ctx.suspend() : ctx.resume()).catch(ignore);
  };
  const gesture = (event: Event): void => {
    // Escape does not count as activation.
    if ((event as KeyboardEvent).key === "Escape") return;
    if (!graph) {
      const { AudioContext } = target as Window & typeof globalThis;
      graph = build(new AudioContext(), level);
      // iOS "interrupts" the sound for calls and the like.
      quiet = resumeSound(graph.shared.ctx, target);
      sync();
    } else if (graph.shared.ctx.state !== "running") sync();
  };
  for (const type of GESTURES) target.addEventListener(type, gesture, { capture: true });
  page.addEventListener("visibilitychange", sync);

  return {
    update(
      sim: Sim,
      camera: Camera,
      dt: number,
      events: number,
      rain: number,
      paused = false,
    ): void {
      if (!graph || page.hidden) return;
      const { shared, voices, next } = graph;
      const { ctx } = shared;
      const now = ctx.currentTime;
      listen(ctx, camera);

      for (let slot = 0; slot < MAX_CARS; slot++) {
        let v = voices[slot];
        if (!paused && sim.telemetry[slot * TELEMETRY_STRIDE + Tel.active]) {
          v ??= voices[slot] = createVoice(shared);
          drive(graph, v, sim, slot, dt);
        } else if (v?.live) silence(v, now);
      }

      for (let i = 0; i < (paused ? 0 : events); i++) {
        const at = i * EVENT_STRIDE;
        const kind = sim.events[at + Ev.kind] ?? 0;
        const strength = impactLevel(sim.events[at + Ev.strength] ?? 0);
        if (strength <= 0 || now < (next[kind] ?? 0)) continue;
        next[kind] = now + (GAP[kind] ?? 0.1);
        impact(shared, sim.events, at, kind, strength);
      }

      const own = sim.localSlot;
      const height = sim.telemetry[own * TELEMETRY_STRIDE + Tel.active]
        ? sim.transforms[own * PARTS * 16 + 13]
        : camera.position[1];
      const covered = underCover(height ?? 0);
      set(graph.rainTone.frequency, covered ? 800 : 7500, now, 0.3);
      set(graph.wash.gain, rain * (covered ? 0.1 : 0.22), now, 0.3);
      set(graph.drops.gain, rain * (covered ? 0.05 : 0.3), now, 0.3);
      set(graph.drum.gain, rain * (covered ? 0.3 : 0.08), now, 0.3);
      set(graph.wet.gain, covered ? 0.6 : 0.1, now, 0.4);
    },
    horn(on: boolean): void {
      if (on === honking || !graph) return;
      honking = on;
      set(graph.horn.gain, on ? 0.14 : 0, graph.shared.ctx.currentTime, 0.015);
    },
    setVolume(v: number): void {
      level = v;
      if (graph) set(graph.master.gain, v, graph.shared.ctx.currentTime, 0.02);
    },
    destroy(): void {
      for (const type of GESTURES) target.removeEventListener(type, gesture, { capture: true });
      page.removeEventListener("visibilitychange", sync);
      quiet?.();
      void graph?.shared.ctx.close().catch(ignore);
      graph = null;
    },
  };
}
