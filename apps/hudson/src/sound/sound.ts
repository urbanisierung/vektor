/**
 * All sound of Hudson, synthesised with Web Audio. Silent and unbuilt until `unlock`.
 * Every node is made once; a frame and every event only move or schedule parameters.
 */
import { isPhone, resumeSound } from "@vektor/shell";
import type { Hearing, Volumes } from "../play/api";
import { dial, filter, gain, loop, oscillator, rainDrops, whiteNoise } from "./kit";
import { createMix, masterLevel, mix } from "./mix";
import { createMusic } from "./music";

const ignore = (): void => {};

function build(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 8;
  // The compressor adds make-up gain: leave room under full scale.
  limiter.connect(gain(ctx, 0.7, ctx.destination));
  const master = gain(ctx, 1, limiter);
  const engineBus = gain(ctx, 1, master);
  const worldBus = gain(ctx, 1, master);
  const musicBus = gain(ctx, 1, master);
  /** Both fall silent here when paused. */
  const engineOn = gain(ctx, 1, engineBus);
  const worldOn = gain(ctx, 1, worldBus);

  const noise = whiteNoise(ctx);
  const osc = (type: OscillatorType, hz: number, to: AudioNode | AudioParam): OscillatorNode => {
    const node = oscillator(ctx, type, hz);
    if (to instanceof AudioParam) node.connect(to);
    else node.connect(to);
    node.start();
    return node;
  };
  /** A level that swings a parameter. */
  const depth = (value: number, param: AudioParam): GainNode => {
    const node = gain(ctx, value);
    node.connect(param);
    return node;
  };
  /** Looped noise through one filter into a level. */
  const bed = (type: BiquadFilterType, hz: number, q: number, to: AudioNode, buffer = noise) => {
    const level = gain(ctx, 0, to);
    const shape = filter(ctx, type, hz, q);
    shape.connect(level);
    loop(ctx, buffer).connect(shape);
    return { level, shape };
  };

  // Engine: firing tone, its half, and noise, behind the cabin wall or the air.
  const wall = filter(ctx, "lowpass", 3000);
  const engine = gain(ctx, 0, engineOn);
  wall.connect(engine);
  const firing = osc("sawtooth", 80, gain(ctx, 0.16, wall));
  const half = osc("square", 40, gain(ctx, 0.08, wall));
  const exhaust = gain(ctx, 0.1, wall);
  const bark = filter(ctx, "bandpass", 240, 0.8);
  bark.connect(exhaust);
  loop(ctx, noise).connect(bark);
  // Rotor: low noise chopped by the blades.
  const slapLevel = gain(ctx, 0, engineOn);
  const chop = gain(ctx, 0.5, slapLevel);
  const thump = filter(ctx, "lowpass", 320, 1);
  thump.connect(chop);
  loop(ctx, noise).connect(thump);
  const blades = osc("sawtooth", 20, depth(-0.5, chop.gain));

  const wind = bed("bandpass", 500, 0.5, worldOn);
  const flaps = gain(ctx, 0, engineOn);
  const motor = filter(ctx, "bandpass", 600, 3);
  motor.connect(flaps);
  osc("sawtooth", 196, gain(ctx, 0.18, motor));
  const wheels = bed("lowpass", 180, 1, worldOn);
  // Water slapping the floats, never quite evenly.
  const water = bed("bandpass", 700, 0.7, worldOn);
  osc("sine", 1.7, depth(260, water.shape.frequency));
  const stall = gain(ctx, 0, worldOn);
  const horn = filter(ctx, "lowpass", 1400);
  horn.connect(stall);
  osc("square", 415, gain(ctx, 0.05, horn));
  osc("square", 494, gain(ctx, 0.035, horn));
  const rain = bed("highpass", 1800, 0.5, worldOn, rainDrops(ctx));

  const hum = bed("lowpass", 170, 0.6, worldOn);
  // Far sirens: a slow wail through much air.
  const siren = gain(ctx, 0, worldOn);
  const air = filter(ctx, "lowpass", 900);
  air.connect(siren);
  const wail = osc("triangle", 700, air);
  osc("sine", 0.23, depth(170, wail.frequency));
  const gullLevel = gain(ctx, 0, worldOn);
  const gull = osc("triangle", 1500, gullLevel);
  const ferryLevel = gain(ctx, 0, worldOn);
  const ferry = filter(ctx, "lowpass", 500);
  ferry.connect(ferryLevel);
  osc("sawtooth", 98, ferry);
  osc("sawtooth", 123.5, ferry);
  // A train: rumble that knocks over the rail joints.
  const trainLevel = gain(ctx, 0, worldOn);
  const knock = gain(ctx, 0.6, trainLevel);
  const rumble = filter(ctx, "bandpass", 260, 1);
  rumble.connect(knock);
  loop(ctx, noise).connect(rumble);
  osc("square", 3.4, depth(0.4, knock.gain));

  const thud = bed("lowpass", 130, 1, worldBus);

  return {
    ctx,
    master: dial(master.gain),
    engineBus: dial(engineBus.gain),
    worldBus: dial(worldBus.gain),
    musicBus: dial(musicBus.gain, 0.8),
    engineOn: dial(engineOn.gain, 0.05),
    worldOn: dial(worldOn.gain, 0.05),
    engine: dial(engine.gain, 0.08),
    firing: dial(firing.frequency, 0.05),
    half: dial(half.frequency, 0.05),
    bark: dial(bark.frequency, 0.08),
    cut: dial(wall.frequency, 0.15),
    slap: dial(slapLevel.gain, 0.08),
    blades: dial(blades.frequency, 0.05),
    wind: dial(wind.level.gain, 0.2),
    windHz: dial(wind.shape.frequency, 0.2),
    flaps: dial(flaps.gain, 0.06),
    wheels: dial(wheels.level.gain, 0.08),
    water: dial(water.level.gain, 0.15),
    stall: dial(stall.gain, 0.03),
    rain: dial(rain.level.gain, 0.3),
    hum: dial(hum.level.gain, 0.5),
    siren: siren.gain,
    gull: gull.frequency,
    gullLevel: gullLevel.gain,
    ferry: ferryLevel.gain,
    train: trainLevel.gain,
    thud: thud.level.gain,
    song: createMusic(ctx, musicBus),
  };
}

type Graph = ReturnType<typeof build>;

/** Rises to `peak` and falls away again, on a gain that otherwise rests at zero. */
function swell(param: AudioParam, at: number, peak: number, rise: number, fall: number): void {
  param.cancelScheduledValues(at);
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(peak, at + rise);
  param.linearRampToValueAtTime(0, at + rise + fall);
}

/** Things heard now and then: seconds until the next, at least and at most. */
const EVERY = { siren: [25, 70], gull: [4, 14], ferry: [40, 90], train: [30, 80] } as const;
const later = ([low, high]: readonly [number, number]): number =>
  low + Math.random() * (high - low);

export function createSound(make: () => AudioContext = () => new AudioContext()) {
  let graph: Graph | undefined;
  let stopResume = ignore;
  const phone = isPhone();
  let volume: Volumes = { master: 0.8, engine: 0.8, world: 0.8, music: 0.6 };
  let playing = false;
  let flaps: number | undefined;
  const levels = createMix();
  const wait = { siren: 8, gull: 3, ferry: 14, train: 20 };

  const onHide = (): void => {
    if (!graph) return;
    void (document.hidden ? graph.ctx.suspend() : graph.ctx.resume()).catch(ignore);
  };

  return {
    /** From a user gesture: the first call makes the `AudioContext`. */
    unlock(): void {
      if (!graph) {
        graph = build(make());
        // iOS: a `pointerdown` does not start sound, and calls interrupt it.
        stopResume = resumeSound(graph.ctx);
        document.addEventListener("visibilitychange", onHide);
      }
      if (graph.ctx.state === "suspended") void graph.ctx.resume().catch(ignore);
    },
    setVolumes(v: Volumes): void {
      volume = v;
    },
    music(on: boolean): void {
      playing = on;
    },
    /** Once per frame. */
    update(h: Hearing): void {
      const g = graph;
      if (!g || g.ctx.state !== "running") return;
      const at = g.ctx.currentTime;
      g.master(masterLevel(volume.master, h.paused, phone), at);
      g.engineBus(volume.engine, at);
      g.worldBus(volume.world, at);
      g.musicBus(playing ? volume.music : 0, at);
      g.engineOn(h.paused ? 0 : 1, at);
      g.worldOn(h.paused ? 0 : 1, at);
      const dt = Number.isFinite(h.dt) ? h.dt : 0;
      if (playing) g.song.update(dt);
      if (h.paused) return;

      const m = mix(h, flaps ?? h.flaps, levels);
      flaps = h.flaps;
      g.engine(m.engine, at);
      g.firing(m.engineHz, at);
      g.half(m.engineHz / 2, at);
      g.bark(120 + m.engineHz * 2, at);
      g.cut(m.engineCut, at);
      g.slap(0.7 * m.slap, at);
      g.blades(m.slapHz, at);
      g.wind(0.35 * m.wind, at);
      g.windHz(m.windHz, at);
      g.flaps(m.flaps, at);
      g.wheels(0.5 * m.wheels, at);
      g.water(0.3 * m.water, at);
      g.stall(m.stall, at);
      g.rain(0.25 * m.rain, at);
      g.hum(0.18 * m.hum, at);

      if (h.thud) swell(g.thud, at, 0.9, 0.01, 0.45);
      if ((wait.siren -= dt) <= 0) {
        wait.siren = later(EVERY.siren);
        swell(g.siren, at, 0.025 * m.sirens, 4, 6);
      }
      if ((wait.gull -= dt) <= 0) {
        wait.gull = later(EVERY.gull);
        const hz = 1300 + Math.random() * 500;
        g.gull.cancelScheduledValues(at);
        g.gullLevel.cancelScheduledValues(at);
        for (let i = 0; i < 3; i++) {
          const t = at + i * 0.4;
          g.gull.setValueAtTime(hz, t);
          g.gull.linearRampToValueAtTime(hz * 1.35, t + 0.08);
          g.gull.exponentialRampToValueAtTime(hz * 0.8, t + 0.3);
          g.gullLevel.setValueAtTime(0, t);
          g.gullLevel.linearRampToValueAtTime(0.05 * m.gulls, t + 0.05);
          g.gullLevel.linearRampToValueAtTime(0, t + 0.3);
        }
      }
      if ((wait.ferry -= dt) <= 0) {
        wait.ferry = later(EVERY.ferry);
        swell(g.ferry, at, 0.09 * m.horns, 0.4, 2.6);
      }
      if ((wait.train -= dt) <= 0) {
        wait.train = later(EVERY.train);
        swell(g.train, at, 0.12 * m.train, 5, 7);
      }
    },
    dispose(): void {
      if (!graph) return;
      stopResume();
      document.removeEventListener("visibilitychange", onHide);
      void graph.ctx.close().catch(ignore);
      graph = undefined;
    },
  };
}
