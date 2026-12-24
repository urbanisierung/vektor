/**
 * All sound of Longshadow, synthesised with Web Audio. Silent and unbuilt until `resume`.
 * Nodes are made on events only; a frame in between just moves a few dials.
 */
import type { Camera } from "@vektor/engine";
import {
  Act,
  CueKind,
  Flag,
  Hero,
  HeroBit,
  LIGHT_AT,
  Light,
  flag,
  type Valley,
  stands,
} from "@vektor/longshadow-wasm";
import { Cue, CUE_STRIDE, type Sim, resumeSound } from "@vektor/shell";
import type { Volumes } from "../play/api";
import { dial, filter, gain, loop, oscillator, shot, valleyImpulse, whiteNoise } from "./kit";
import {
  BELL_PARTIALS,
  attenuation,
  breathing,
  cutoff,
  nearestPlace,
  nearestWater,
  newBells,
  pan,
  sample,
  shadeAfter,
  stepSound,
  stride,
  treeGrid,
  treesAt,
  windLevel,
  worldLevel,
  type Step,
} from "./mix";
import { createMusic } from "./music";

/** Seconds between two looks around: shade, water, birds. */
const LOOK_EVERY = 0.25;
/** Prime of the bell of each hour, hertz; the first is unused. */
const BELL_HZ = [0, 220, 196, 261.6, 164.8, 146.8];
const ignore = (): void => {};

function build(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 6;
  limiter.connect(ctx.destination);
  const master = gain(ctx, 1, limiter);
  const effects = gain(ctx, 1, master);
  const ambience = gain(ctx, 1, master);
  const music = gain(ctx, 1, master);
  /** Effects and ambience fall silent here when paused. */
  const effectsOn = gain(ctx, 1, effects);
  const ambienceOn = gain(ctx, 1, ambience);
  /** The world, which shade muffles. */
  const under = (to: AudioNode) => {
    const level = gain(ctx, 1, to);
    const top = filter(ctx, "lowpass", 18_000);
    top.connect(level);
    return { in: top, hz: dial(top.frequency, 0.3), level: dial(level.gain, 0.3) };
  };
  const near = under(effectsOn);
  const far = under(ambienceOn);
  /** Bells carry over the whole valley, shade or not. */
  const bells = gain(ctx, 1, effectsOn);
  const echo = ctx.createConvolver();
  echo.buffer = valleyImpulse(ctx);
  bells.connect(echo).connect(effectsOn);

  const noise = whiteNoise(ctx);
  const bed = (type: BiquadFilterType, hz: number, q: number) => {
    const shape = filter(ctx, type, hz, q);
    const level = gain(ctx, 0, far.in);
    loop(ctx, noise).connect(shape).connect(level);
    return { level: dial(level.gain, 0.4), hz: dial(shape.frequency, 0.6) };
  };
  const rushShape = filter(ctx, "bandpass", 700, 0.8);
  const rush = gain(ctx, 0, near.in);
  loop(ctx, noise).connect(rushShape).connect(rush);

  return {
    ctx,
    master: dial(master.gain),
    effects: dial(effects.gain),
    ambience: dial(ambience.gain),
    music: dial(music.gain),
    effectsOn: dial(effectsOn.gain, 0.05),
    ambienceOn: dial(ambienceOn.gain, 0.05),
    near,
    far,
    bells,
    noise,
    wind: bed("bandpass", 420, 0.6),
    water: bed("bandpass", 1900, 0.5),
    roar: bed("lowpass", 520, 0.7),
    rush: dial(rush.gain, 0.15),
    rushHz: dial(rushShape.frequency, 0.2),
    song: createMusic(ctx, music),
  };
}

type Graph = ReturnType<typeof build>;

/** The bells that have rung, a bit per hour. */
function bellBits(sim: Sim): number {
  let bits = 0;
  for (let hour = 1; hour <= 5; hour++) if (flag(sim, Flag.BELLS + hour)) bits |= 1 << hour;
  return bits;
}

export function createSound(valley: Valley, volumes: Volumes) {
  let graph: Graph | undefined;
  let volume = volumes;
  const trees = treeGrid(valley.plants);
  const water = { water: Infinity, fall: Infinity };
  let lookIn = 0;
  let lit = true;
  let shade = 0;
  let walked = 0;
  let breathIn = 0;
  let breathOut = false;
  let birdIn = 3;
  let bellsRung = -1;

  // One-shots. Each builds its own short chain and drops it when done.

  /** Filtered noise; `end` sweeps the filter. */
  function burst(g: Graph, to: AudioNode, s: Step, delay = 0, end = s.hz, attack = 0.005): void {
    const source = g.ctx.createBufferSource();
    source.buffer = g.noise;
    source.loop = true;
    source.playbackRate.value = 0.85 + Math.random() * 0.3;
    const shape = filter(g.ctx, s.type, s.hz, s.q);
    if (end !== s.hz)
      shape.frequency.exponentialRampToValueAtTime(end, g.ctx.currentTime + delay + s.seconds);
    shot(g.ctx, source, shape, to, s.peak, s.seconds, delay, attack);
  }

  function noise(
    g: Graph,
    to: AudioNode,
    type: Step["type"],
    hz: number,
    q: number,
    peak: number,
    seconds: number,
    delay = 0,
    end = hz,
    attack = 0.005,
  ): void {
    burst(g, to, { type, hz, q, peak, seconds }, delay, end, attack);
  }

  /** A sine that may slide to `end` hertz. */
  function tone(
    g: Graph,
    to: AudioNode,
    hz: number,
    peak: number,
    seconds: number,
    delay = 0,
    end = hz,
    attack = 0.005,
  ): void {
    const source = oscillator(g.ctx, "sine", hz);
    if (end !== hz) {
      source.frequency.setValueAtTime(hz, g.ctx.currentTime + delay);
      source.frequency.exponentialRampToValueAtTime(end, g.ctx.currentTime + delay + seconds);
    }
    shot(g.ctx, source, null, to, peak, seconds, delay, attack);
  }

  /** Into the near world, from where a cue happened. */
  function placed(g: Graph, sim: Sim, camera: Camera, at: number): AudioNode {
    const { position: p, target: t } = camera;
    const dx = sim.cues[at + Cue.pos]! - p[0]!;
    const dy = sim.cues[at + Cue.pos + 1]! - p[1]!;
    const dz = sim.cues[at + Cue.pos + 2]! - p[2]!;
    const side = g.ctx.createStereoPanner();
    side.pan.value = pan(dx, dz, t[0]! - p[0]!, t[2]! - p[2]!);
    side.connect(g.near.in);
    return gain(g.ctx, Math.min(1, 2 * attenuation(Math.hypot(dx, dy, dz))), side);
  }

  /** Struck bronze: partials that do not agree. */
  function bronze(g: Graph, to: AudioNode, hz: number, peak: number, seconds: number): void {
    tone(g, to, hz, peak, seconds);
    tone(g, to, hz * 2.32, peak * 0.6, seconds * 0.6);
    tone(g, to, hz * 3.87, peak * 0.4, seconds * 0.35);
    noise(g, to, "bandpass", hz * 8, 3, peak, 0.05);
  }

  function ring(g: Graph, hz: number): void {
    for (const p of BELL_PARTIALS) {
      // Two strokes; each partial in a pair that beats slowly.
      for (const delay of [0, 2.6]) {
        tone(g, g.bells, hz * p.ratio, p.peak * 0.3, p.seconds, delay);
        tone(g, g.bells, hz * p.ratio * 1.0025, p.peak * 0.12, p.seconds * 0.8, delay);
      }
    }
  }

  function footfall(g: Graph, cover: number, loud: number): void {
    const s = stepSound(cover);
    burst(g, g.near.in, { ...s, peak: s.peak * loud });
    tone(g, g.near.in, 110, 0.1 * loud, 0.07, 0, 55);
  }

  function cue(g: Graph, sim: Sim, camera: Camera, at: number): void {
    const kind = sim.cues[at + Cue.kind]!;
    const own = sim.cues[at + Cue.seat] === 0;
    const s = sim.cues[at + Cue.strength]!;
    const x = sim.cues[at + Cue.pos]!;
    const z = sim.cues[at + Cue.pos + 2]!;
    const out = g.near.in;
    switch (kind) {
      case CueKind.jump:
        noise(g, out, "bandpass", 900, 0.8, 0.18, 0.18, 0, 1800);
        break;
      case CueKind.land: {
        const hard = Math.min(1, 0.3 + s / 14);
        footfall(g, sample(valley, valley.cover, x, z), 1 + hard);
        tone(g, out, 90, 0.35 * hard, 0.18, 0, 45);
        break;
      }
      case CueKind.roll:
        noise(g, out, "lowpass", 1400, 0.7, 0.3, 0.45, 0, 500, 0.08);
        break;
      case CueKind.grip:
        noise(g, out, "bandpass", 1500, 2, 0.22, 0.07);
        break;
      case CueKind.splash:
        noise(g, out, "lowpass", 3000, 0.7, Math.min(0.6, 0.25 + s / 30), 0.6, 0, 500);
        break;
      case CueKind.open:
        // Waxed linen catching the air.
        noise(g, out, "bandpass", s > 0 ? 500 : 1600, 1, 0.35, 0.22, 0, s > 0 ? 1700 : 500);
        tone(g, out, 160, 0.15, 0.08, s > 0 ? 0.15 : 0, 80);
        break;
      case CueKind.tired:
        noise(g, out, "bandpass", 1100, 1.5, 0.22, 0.5, 0, 700, 0.15);
        break;
      case CueKind.slip:
        // Fingers scraping off stone, and a gasp.
        noise(g, out, "bandpass", 2400, 2, 0.35, 0.25, 0, 800);
        noise(g, out, "bandpass", 900, 2, 0.2, 0.3, 0.1, 1600, 0.08);
        break;
      case CueKind.bell:
        // The striker on the bell; the hour that it gives rings by itself.
        bronze(g, placed(g, sim, camera, at), 220, 0.35, 2.5);
        break;
      // Wardens are bronze.
      case CueKind.foeHeld:
        bronze(g, placed(g, sim, camera, at), s > 0 ? 180 : 90, 0.2, s > 0 ? 0.8 : 1.6);
        break;
      case CueKind.foeHit:
        bronze(g, placed(g, sim, camera, at), 170, 0.35, 1.2);
        break;
      case CueKind.foeNotice: {
        const to = placed(g, sim, camera, at);
        bronze(g, to, 196, 0.2, 0.8);
        tone(g, to, 392, 0.14, 0.6, 0.18, 440, 0.05);
        break;
      }
      case CueKind.foeWind:
        tone(g, placed(g, sim, camera, at), 70, 0.3, 0.6, 0, 140, 0.3);
        break;
      case CueKind.foeBlow: {
        const to = placed(g, sim, camera, at);
        noise(g, to, "bandpass", 700, 1, 0.3, 0.25, 0, 1600, 0.05);
        bronze(g, to, 110, 0.2, 0.7);
        break;
      }
      case CueKind.foeOpen:
        bronze(g, placed(g, sim, camera, at), 300, 0.2, 1);
        break;
      case CueKind.foeBreak: {
        const to = placed(g, sim, camera, at);
        bronze(g, to, 80, 0.45, 2.5);
        noise(g, to, "lowpass", 2000, 0.7, 0.35, 0.8, 0.05, 300);
        break;
      }
      case CueKind.bolt:
        noise(g, placed(g, sim, camera, at), "bandpass", 1400, 3, 0.25, 0.35, 0, 600, 0.08);
        break;
      case CueKind.hurt:
        tone(g, out, 160, 0.45, 0.25, 0, 60);
        noise(g, out, "bandpass", 700, 1, 0.3, 0.2);
        break;
      case CueKind.strike:
        if (own) noise(g, out, "bandpass", 500, 1.2, 0.25, 0.3, 0, 1500, 0.1);
        else bronze(g, placed(g, sim, camera, at), 130, 0.22, 0.6);
        break;
      case CueKind.hit: {
        const to = placed(g, sim, camera, at);
        bronze(g, to, 240 - 60 * Math.min(1, s), 0.3, 1.4);
        break;
      }
      case CueKind.held:
        // The strength is the thing's index, plus a half when it woke.
        if (s % 1 > 0) noise(g, placed(g, sim, camera, at), "lowpass", 300, 1, 0.3, 0.9, 0, 3000);
        else tone(g, placed(g, sim, camera, at), 900, 0.08, 0.8, 0, 880);
        break;
      case CueKind.turn:
        tone(g, out, 73, 0.3, 3, 0, 98, 1.2);
        break;
      case CueKind.lamp:
        bronze(g, out, 620, 0.07, 0.3);
        break;
      case CueKind.plant:
        tone(g, out, 130, 0.3, 0.14, 0, 70);
        noise(g, out, "bandpass", 1200, 1, 0.2, 0.1);
        break;
      case CueKind.wake:
        tone(g, out, 147, 0.2, 2, 0, 147, 0.8);
        tone(g, out, 220, 0.1, 2, 0.3, 220, 0.8);
        break;
    }
  }

  /** Steps, cloth and breath, from how Tam moves. */
  function body(g: Graph, sim: Sim, dt: number): void {
    const f = sim.floats;
    const act = f[Hero.act]!;
    const vx = f[Hero.vel]!;
    const vy = f[Hero.vel + 1]!;
    const vz = f[Hero.vel + 2]!;
    const speed = Math.hypot(vx, vz);
    const at = g.ctx.currentTime;
    const walking = act === Act.ground && speed > 0.4;
    if (walking || (act === Act.swim && speed > 0.4)) walked += speed * dt;
    else walked = 0;
    if (walked >= stride(speed) * (walking ? 1 : 1.8)) {
      walked = 0;
      const x = f[Hero.pos]!;
      const z = f[Hero.pos + 2]!;
      const loud = Math.min(1, 0.35 + speed / 8);
      if (!walking) noise(g, g.near.in, "lowpass", 1300, 0.8, 0.2, 0.4, 0, 500, 0.08);
      else if (f[Hero.pos + 1]! - sample(valley, valley.heights, x, z) > 1.5)
        // On a wall, a roof or held water, not on the ground.
        footfall(g, 2, loud);
      else footfall(g, sample(valley, valley.cover, x, z), loud);
      if (walking && speed > 3)
        noise(g, g.near.in, "bandpass", 2600, 0.6, 0.05, 0.18, 0.05, 1800, 0.06);
    }
    const gliding = act === Act.glide ? Math.hypot(speed, vy) : 0;
    const falling = act === Act.air ? Math.max(0, -vy - 6) : 0;
    g.rush(Math.min(0.35, gliding * 0.02 + falling * 0.02), at);
    g.rushHz(400 + 60 * gliding + 40 * falling, at);
    const breath = breathing(f[Hero.breath]!, (f[Hero.bits]! & HeroBit.spent) !== 0);
    if (!breath) breathIn = 0;
    else if ((breathIn -= dt) <= 0) {
      breathIn = breath.every;
      breathOut = !breathOut;
      noise(
        g,
        g.near.in,
        "bandpass",
        breathOut ? 800 : 1300,
        2,
        breath.peak,
        0.45,
        0,
        breathOut ? 600 : 1500,
        0.15,
      );
    }
  }

  /** The sun has a clear way to Tam's head. */
  function inLight(sim: Sim): boolean {
    const f = sim.floats;
    const sx = f[LIGHT_AT + Light.sun]!;
    const sy = f[LIGHT_AT + Light.sun + 1]!;
    const sz = f[LIGHT_AT + Light.sun + 2]!;
    // Below the horizon at midnight.
    if (sy <= 0.02) return false;
    const x = f[Hero.pos]!;
    const y = f[Hero.pos + 1]! + 1.6;
    const z = f[Hero.pos + 2]!;
    return valley.ray(x, y, z, sx, sy, sz, 700) >= 700;
  }

  function bird(g: Graph): void {
    const side = g.ctx.createStereoPanner();
    side.pan.value = Math.random() * 1.6 - 0.8;
    side.connect(g.far.in);
    const hz = 2600 + Math.random() * 2200;
    const slide = Math.random() < 0.5 ? 0.75 : 1.3;
    const calls = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < calls; i++)
      tone(g, side, hz * (1 + 0.08 * (i % 2)), 0.05, 0.09, i * 0.13, hz * slide, 0.02);
  }

  const onHide = (): void => {
    if (document.hidden) void graph?.ctx.suspend().catch(ignore);
  };

  return {
    /** From a user gesture: the first call makes the `AudioContext`. */
    resume(): void {
      if (!graph) {
        graph = build(new AudioContext());
        document.addEventListener("visibilitychange", onHide);
        // From now on every touch and key, and coming back to the page, wakes it.
        resumeSound(graph.ctx);
        if (graph.ctx.state === "suspended") void graph.ctx.resume().catch(ignore);
      }
    },
    /** Another world was loaded: what it holds is not news. */
    reset(): void {
      bellsRung = -1;
      shade = walked = 0;
    },
    setVolumes(v: Volumes): void {
      volume = v;
    },
    /** Once per frame, after the camera is in place. */
    update(sim: Sim, camera: Camera, cues: number, dt: number, paused: boolean): void {
      const g = graph;
      if (!g || g.ctx.state !== "running") return;
      const at = g.ctx.currentTime;
      g.master(volume.master, at);
      g.effects(volume.effects, at);
      g.ambience(volume.ambience, at);
      g.music(volume.music, at);
      g.effectsOn(paused ? 0 : 1, at);
      g.ambienceOn(paused ? 0 : 1, at);

      const f = sim.floats;
      const x = f[Hero.pos]!;
      const z = f[Hero.pos + 2]!;
      if ((lookIn -= dt) <= 0) {
        lookIn = LOOK_EVERY;
        lit = inLight(sim);
        nearestWater(valley.streams, x, z, water, (stretch) => stands(sim, stretch));
        g.water.level(0.16 * attenuation(water.water), at);
        g.roar.level(0.5 * attenuation(water.fall / 5), at);
        const height = f[Hero.pos + 1]!;
        const wood = treesAt(trees, x, z);
        const gust = 0.75 + 0.5 * Math.random();
        g.wind.level(windLevel(height, wood) * gust, at);
        // Leaves hiss higher than open air.
        g.wind.hz((300 + height) * gust + 1400 * wood, at);
      }
      shade = shadeAfter(shade, lit, dt);
      for (let i = 0; i < 2; i++) {
        const world = i === 0 ? g.near : g.far;
        world.hz(cutoff(shade), at);
        world.level(worldLevel(shade), at);
      }
      g.song.update(dt, shade, nearestPlace(x, z), flag(sim, Flag.EVENING));

      // The first look only remembers: what a save holds has rung long ago.
      const rung = bellBits(sim);
      const hour = bellsRung < 0 ? -1 : newBells(bellsRung, rung);
      bellsRung = rung;
      if (hour > 0) ring(g, BELL_HZ[hour]!);

      if (paused) return;
      body(g, sim, dt);
      if (lit && shade < 0.5 && (birdIn -= dt) <= 0) {
        birdIn = 2 + Math.random() * 7;
        bird(g);
      }
      for (let i = 0; i < cues; i++) cue(g, sim, camera, i * CUE_STRIDE);
    },
  };
}
