/** All sound, synthesised with Web Audio. Silent and unbuilt until the first user gesture. */
import type { Camera } from "@vektor/engine";
import { Cue, CUE_STRIDE, resumeSound, type Sim } from "@vektor/shell";
import { Kind, Match, Move, Phase, Runner, RUNNER_STRIDE, SEATS } from "@vektor/tag-wasm";
import { CueKind } from "@vektor/tag-wasm";
import { courtyardImpulse, filter, gain, loop, surfaceAt, wallAt, whiteNoise } from "./audio-kit";

const GESTURES = ["keydown", "pointerdown", "pointerup"] as const;
const PANNERS = 10;
/** Others' footsteps beyond this are not worth their nodes. */
const HEARING = 35;
const DANGER = 12;

/** A rejected resume or suspend needs nothing: the next gesture or visibility change retries. */
const ignore = (): void => {};
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const vary = (): number => 0.92 + Math.random() * 0.16;

function set(param: AudioParam, value: number, at: number, tau = 0.05): void {
  param.setTargetAtTime(value, at, tau);
}

function build(ctx: AudioContext, volume: number) {
  const master = gain(ctx, volume, ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 4;
  limiter.ratio.value = 16;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;
  limiter.connect(master);
  const convolver = ctx.createConvolver();
  convolver.buffer = courtyardImpulse(ctx);
  convolver.connect(gain(ctx, 0.35, limiter));

  // Sounds of the game go through `sfx`, the courtyard itself through `ambience`.
  const sfx = gain(ctx, 0.7, limiter);
  sfx.connect(gain(ctx, 0.4, convolver));
  const ambience = gain(ctx, 1, limiter);

  const panners = Array.from({ length: PANNERS }, () => {
    const node = ctx.createPanner();
    node.panningModel = "equalpower";
    node.distanceModel = "inverse";
    node.refDistance = 4;
    node.rolloffFactor = 1.1;
    node.connect(sfx);
    return node;
  });

  const noise = whiteNoise(ctx);
  const source = loop(ctx, noise);
  const band = (type: BiquadFilterType, hz: number, q: number, level: number, to: AudioNode) => {
    const shape = filter(ctx, type, hz, q);
    const amount = gain(ctx, level, to);
    source.connect(shape).connect(amount);
    return { shape, amount };
  };
  band("lowpass", 900, 0.5, 0.008, ambience); // air
  band("lowpass", 130, 0.7, 0.05, ambience); // the city, far off
  const hum = ctx.createOscillator();
  hum.frequency.value = 58;
  hum.connect(gain(ctx, 0.006, ambience));
  hum.start();

  return {
    ctx,
    noise,
    master,
    sfx,
    ambience,
    panners,
    /** When each panner is free again. */
    busy: new Float64Array(PANNERS),
    wind: band("bandpass", 400, 0.6, 0, sfx),
    scrape: band("bandpass", 1900, 1.2, 0, sfx),
    birdIn: 6 + Math.random() * 10,
    beatIn: 0,
  };
}

type Graph = ReturnType<typeof build>;

/** A panner at this place: the one that has been free longest. */
function spot(g: Graph, x: number, y: number, z: number): AudioNode {
  let free = 0;
  for (let i = 1; i < PANNERS; i++) if (g.busy[i]! < g.busy[free]!) free = i;
  g.busy[free] = g.ctx.currentTime + 0.6;
  const node = g.panners[free]!;
  node.positionX.value = x;
  node.positionY.value = y;
  node.positionZ.value = z;
  return node;
}

/** A decaying one-shot from `source`, which must not have been started. */
function hit(
  g: Graph,
  source: AudioScheduledSourceNode,
  through: BiquadFilterNode | null,
  to: AudioNode,
  level: number,
  seconds: number,
  delay: number,
  attack = 0.004,
): void {
  const at = g.ctx.currentTime + delay;
  const env = gain(g.ctx, 0, to);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(level, at + attack);
  env.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  if (through) source.connect(through).connect(env);
  else source.connect(env);
  source.addEventListener("ended", () => env.disconnect());
  source.start(at);
  source.stop(at + seconds + 0.02);
}

/** Filtered noise; with `sweep` the filter glides there. */
function burst(
  g: Graph,
  to: AudioNode,
  type: BiquadFilterType,
  hz: number,
  q: number,
  level: number,
  seconds: number,
  delay = 0,
  sweep = 0,
): void {
  const source = g.ctx.createBufferSource();
  source.buffer = g.noise;
  source.loop = true;
  source.playbackRate.value = vary();
  const shape = filter(g.ctx, type, hz, q);
  if (sweep) {
    const at = g.ctx.currentTime + delay;
    shape.frequency.setValueAtTime(hz, at);
    shape.frequency.exponentialRampToValueAtTime(sweep, at + seconds * 0.6);
  }
  hit(g, source, shape, to, level, seconds, delay, sweep ? seconds * 0.3 : 0.004);
}

/** An oscillator gliding from `from` to `to` Hz. */
function tone(
  g: Graph,
  out: AudioNode,
  type: OscillatorType,
  from: number,
  to: number,
  level: number,
  seconds: number,
  delay = 0,
): void {
  const source = g.ctx.createOscillator();
  source.type = type;
  const at = g.ctx.currentTime + delay;
  source.frequency.setValueAtTime(from, at);
  source.frequency.exponentialRampToValueAtTime(to, at + seconds);
  hit(g, source, null, out, level, seconds, delay);
}

const thump = (g: Graph, out: AudioNode, hz: number, level: number, seconds: number, delay = 0) =>
  tone(g, out, "sine", hz * vary(), hz * 0.45, level, seconds, delay);

function step(g: Graph, out: AudioNode, kind: number, level: number, sharp: boolean): void {
  const p = vary();
  if (kind === Kind.steel) {
    thump(g, out, 130, 0.25 * level, 0.08);
    burst(g, out, "bandpass", 390 * p, 16, 1.1 * level, 0.24);
    burst(g, out, "bandpass", 940 * p, 22, 0.7 * level, 0.18);
  } else if (kind === Kind.glass) {
    burst(g, out, "highpass", 3800 * p, 1, 0.16 * level, 0.03);
    tone(g, out, "sine", 1850 * p, 1800 * p, 0.08 * level, 0.07);
  } else {
    thump(g, out, 95, (sharp ? 0.18 : 0.35) * level, 0.07);
    burst(g, out, "lowpass", 650 * p, 0.8, 0.35 * level, 0.07);
    burst(g, out, "bandpass", (sharp ? 4600 : 3000) * p, 1.2, (sharp ? 0.3 : 0.1) * level, 0.05);
  }
}

function footfall(g: Graph, sim: Sim, camera: Camera, seat: number): void {
  const f = sim.floats;
  const o = seat * RUNNER_STRIDE;
  const x = f[o + Runner.pos]!;
  const y = f[o + Runner.pos + 1]!;
  const z = f[o + Runner.pos + 2]!;
  const own = seat === sim.seat;
  const c = camera.position;
  if (!own && Math.hypot(x - c[0]!, y - c[1]!, z - c[2]!) > HEARING) return;
  const out = own ? g.sfx : spot(g, x, y, z);
  const speed = Math.hypot(f[o + Runner.vel]!, f[o + Runner.vel + 2]!);
  const level = 0.25 + 0.75 * clamp01(speed / 9);
  const move = f[o + Runner.move];
  if (move === Move.wallLeft || move === Move.wallRight) {
    const side = move === Move.wallLeft ? -0.45 : 0.45;
    const yaw = f[o + Runner.yaw]!;
    const kind = wallAt(sim, x + Math.cos(yaw) * side, y + 0.9, z - Math.sin(yaw) * side);
    step(g, out, kind, level, true);
  } else step(g, out, surfaceAt(sim, x, y, z), level, false);
}

function beep(g: Graph, seconds: number): void {
  const last = seconds <= 0;
  const hz = last ? 1320 : 660;
  tone(g, g.sfx, "sine", hz, hz, 0.25, last ? 0.5 : 0.15);
}

function tagged(g: Graph, sim: Sim, seat: number, tagger: number, out: AudioNode): void {
  const involved = seat === sim.seat || tagger === sim.seat;
  const at = involved ? g.sfx : out;
  thump(g, at, 110, 0.8, 0.25);
  burst(g, at, "lowpass", 2500, 0.8, 0.6, 0.14);
  if (seat === sim.seat) {
    tone(g, g.sfx, "sawtooth", 740, 320, 0.18, 0.6, 0.05);
    tone(g, g.sfx, "sawtooth", 698, 300, 0.18, 0.6, 0.05);
  } else if (tagger === sim.seat) {
    [880, 1109, 1319].forEach((hz, i) => tone(g, g.sfx, "sine", hz, hz, 0.2, 0.3, 0.05 + i * 0.07));
  }
}

function sound(g: Graph, sim: Sim, at: number): void {
  const c = sim.cues;
  const kind = c[at + Cue.kind]!;
  const seat = c[at + Cue.seat]!;
  const strength = c[at + Cue.strength]!;
  if (kind === CueKind.countdown) return beep(g, strength);
  const out =
    seat === sim.seat
      ? g.sfx
      : spot(g, c[at + Cue.pos]!, c[at + Cue.pos + 1]!, c[at + Cue.pos + 2]!);
  if (kind === CueKind.jump) {
    burst(g, out, "bandpass", 1300, 0.8, 0.18, 0.12);
    burst(g, out, "bandpass", 650, 2.5, 0.12, 0.2, 0.03);
  } else if (kind === CueKind.land) {
    const s = 0.2 + 0.8 * clamp01(strength / 14);
    thump(g, out, 85, 0.9 * s, 0.2);
    burst(g, out, "lowpass", 700, 0.8, 0.7 * s, 0.16);
    burst(g, out, "bandpass", 2800, 1, 0.25 * s, 0.1);
  } else if (kind === CueKind.wallRun) {
    burst(g, out, "highpass", 2600, 0.8, 0.22, 0.14);
  } else if (kind === CueKind.kick) {
    thump(g, out, 150, 0.5, 0.1);
    burst(g, out, "bandpass", 1100, 1, 0.4, 0.09);
  } else if (kind === CueKind.slide) {
    burst(g, out, "bandpass", 900, 0.8, 0.25, 0.2);
  } else if (kind === CueKind.mantle) {
    burst(g, out, "bandpass", 1700, 2, 0.45, 0.05);
    burst(g, out, "bandpass", 1500, 2, 0.4, 0.05, 0.09);
    burst(g, out, "bandpass", 800, 0.7, 0.15, 0.3, 0.1);
  } else if (kind === CueKind.lunge) {
    burst(g, out, "bandpass", 350, 1.4, 0.55, 0.35, 0, 2600);
  } else if (kind === CueKind.tag) {
    tagged(g, sim, seat, strength, out);
  } else if (kind === CueKind.caught) {
    tone(g, out, "triangle", 440, 110, 0.3, 0.7);
  }
}

/** A short song somewhere far off. */
function bird(g: Graph, camera: Camera): void {
  const angle = Math.random() * 2 * Math.PI;
  const c = camera.position;
  const out = spot(g, c[0]! + Math.cos(angle) * 14, c[1]! + 8, c[2]! + Math.sin(angle) * 14);
  const hz = 2600 + Math.random() * 1800;
  const notes = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < notes; i++) {
    tone(g, out, "sine", hz * vary(), hz * 1.25 * vary(), 0.035, 0.09, i * 0.13);
  }
}

/** Distance from the own runner to the nearest hunter, if the own runner is none. */
function danger(sim: Sim): number {
  const { floats: f, words, seat } = sim;
  const hunters = words[Match.hunters]!;
  const phase = words[Match.phase];
  const o = seat * RUNNER_STRIDE;
  let nearest = Infinity;
  if (phase === Phase.results || hunters & (1 << seat) || !f[o + Runner.active]) return nearest;
  for (let i = 0; i < SEATS; i++) {
    const at = i * RUNNER_STRIDE;
    if (!(hunters & (1 << i)) || !f[at + Runner.active]) continue;
    const x = f[at + Runner.pos]! - f[o + Runner.pos]!;
    const y = f[at + Runner.pos + 1]! - f[o + Runner.pos + 1]!;
    const z = f[at + Runner.pos + 2]! - f[o + Runner.pos + 2]!;
    nearest = Math.min(nearest, Math.hypot(x, y, z));
  }
  return nearest;
}

function listen(ctx: AudioContext, camera: Camera): void {
  const { position: p, target: t } = camera;
  const x = p[0]!;
  const y = p[1]!;
  const z = p[2]!;
  const fx = t[0]! - x;
  const fy = t[1]! - y;
  const fz = t[2]! - z;
  const length = Math.hypot(fx, fy, fz) || 1;
  const l = ctx.listener;
  // Firefox has only the deprecated setters.
  if (!l.positionX) {
    l.setPosition(x, y, z);
    l.setOrientation(fx / length, fy / length, fz / length, 0, 1, 0);
    return;
  }
  const now = ctx.currentTime;
  set(l.positionX, x, now, 0.02);
  set(l.positionY, y, now, 0.02);
  set(l.positionZ, z, now, 0.02);
  set(l.forwardX, fx / length, now, 0.02);
  set(l.forwardY, fy / length, now, 0.02);
  set(l.forwardZ, fz / length, now, 0.02);
  l.upX.value = 0;
  l.upY.value = 1;
  l.upZ.value = 0;
}

export function createAudio(volume: number, target: Window = window) {
  let graph: Graph | null = null;
  let level = volume;
  const page = target.document;

  const sync = (): void => {
    const ctx = graph?.ctx;
    if (ctx) void (page.hidden ? ctx.suspend() : ctx.resume()).catch(ignore);
  };
  const gesture = (event: Event): void => {
    // Escape does not count as activation.
    if ((event as KeyboardEvent).key === "Escape") return;
    if (!graph) {
      const { AudioContext } = target as Window & typeof globalThis;
      graph = build(new AudioContext(), level);
      // iOS "interrupts" the sound for calls and the like.
      resumeSound(graph.ctx, target);
      sync();
    } else if (graph.ctx.state !== "running") sync();
  };
  for (const type of GESTURES) target.addEventListener(type, gesture, { capture: true });
  page.addEventListener("visibilitychange", sync);

  return {
    setVolume(v: number): void {
      level = v;
      if (graph) set(graph.master.gain, v, graph.ctx.currentTime, 0.02);
    },
    update(
      sim: Sim,
      camera: Camera,
      cues: number,
      strikes: Uint8Array,
      dt: number,
      quiet: boolean,
    ): void {
      if (!graph || page.hidden) return;
      const g = graph;
      const now = g.ctx.currentTime;
      listen(g.ctx, camera);
      set(g.sfx.gain, quiet ? 0 : 0.7, now);
      set(g.ambience.gain, quiet ? 0.4 : 1, now, 0.3);

      const f = sim.floats;
      const o = sim.seat * RUNNER_STRIDE;
      const active = !quiet && f[o + Runner.active] !== 0;
      const vy = f[o + Runner.vel + 1]!;
      const flat = Math.hypot(f[o + Runner.vel]!, f[o + Runner.vel + 2]!);
      const speed = Math.hypot(flat, vy);
      const wind = active ? 0.18 * clamp01((speed - 6) / 9) + 0.2 * clamp01((-vy - 6) / 12) : 0;
      set(g.wind.amount.gain, wind, now, 0.15);
      set(g.wind.shape.frequency, 250 + 55 * speed, now, 0.15);
      const sliding = active && f[o + Runner.move] === Move.slide;
      set(g.scrape.amount.gain, sliding ? 0.2 * clamp01(flat / 9) : 0, now);
      set(g.scrape.shape.frequency, 900 + 120 * flat, now);
      if (quiet) return;

      for (let seat = 0; seat < SEATS; seat++) {
        if (strikes[seat] && f[seat * RUNNER_STRIDE + Runner.active]) {
          footfall(g, sim, camera, seat);
        }
      }
      for (let i = 0; i < cues; i++) sound(g, sim, i * CUE_STRIDE);

      const near = danger(sim);
      if (near > DANGER) g.beatIn = 0;
      else if ((g.beatIn -= dt) <= 0) {
        g.beatIn = 0.4 + 0.6 * (near / DANGER);
        const loud = 0.7 - 0.3 * (near / DANGER);
        thump(g, g.sfx, 70, loud, 0.14);
        thump(g, g.sfx, 60, loud * 0.7, 0.14, 0.15);
      }

      if ((g.birdIn -= dt) <= 0) {
        g.birdIn = 8 + Math.random() * 20;
        bird(g, camera);
      }
    },
  };
}
