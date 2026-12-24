/**
 * All sound of Wayleave, synthesised with Web Audio. Silent and unbuilt until the first touch, click
 * or key. The city's nodes are made once; a frame only moves parameters.
 */
import { resumeSound } from "@vektor/shell";
import { dial, filter, gain, loop, oscillator, rainDrops, whiteNoise } from "./kit";
import { createMix, mix, type Scene } from "./mix";
import { createMusic } from "./music";

export type { Scene };

export type Kind =
  | "pick"
  | "build"
  | "road"
  | "zone"
  | "remove"
  | "refuse"
  | "undo"
  | "news"
  | "milestone"
  | "money";

const ignore = (): void => {};
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

function build(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 8;
  // The compressor adds make-up gain: leave room under full scale.
  limiter.connect(gain(ctx, 0.7, ctx.destination));
  const master = gain(ctx, 1, limiter);
  const effects = gain(ctx, 1, master);
  const musicBus = gain(ctx, 1, master);
  const noise = whiteNoise(ctx);

  /** A level that swings a parameter. */
  const swing = (type: OscillatorType, hz: number, depth: number, param: AudioParam): void => {
    const node = gain(ctx, depth);
    node.connect(param);
    oscillator(ctx, type, hz, node);
  };
  /** Looped noise through one filter into `to`. */
  const bed = (type: BiquadFilterType, hz: number, q: number, to: AudioNode, buffer = noise) => {
    const shape = filter(ctx, type, hz, q);
    shape.connect(to);
    loop(ctx, buffer, shape);
    return shape;
  };
  const level = (to: AudioNode = effects): GainNode => gain(ctx, 0, to);

  const traffic = level();
  bed("lowpass", 220, 0.8, traffic);
  // Cars passing: a hiss that comes and goes.
  const passing = gain(ctx, 0.12, traffic);
  bed("bandpass", 900, 0.6, passing);
  swing("sine", 0.13, 0.08, passing.gain);
  swing("sine", 0.31, 0.04, passing.gain);

  // A murmur: three bands of a voice, each swelling at its own pace.
  const voices = level();
  for (const [hz, rate, loud] of [
    [350, 2.3, 0.9],
    [700, 3.7, 0.6],
    [1500, 5.1, 0.25],
  ] as const) {
    const syllables = gain(ctx, loud * 0.5, voices);
    bed("bandpass", hz, 4, syllables);
    swing("sine", rate, loud * 0.35, syllables.gain);
    swing("sine", rate * 0.37, loud * 0.15, syllables.gain);
  }

  const industry = level();
  const drone = filter(ctx, "lowpass", 260);
  drone.connect(industry);
  oscillator(ctx, "sawtooth", 55, gain(ctx, 0.3, drone));
  oscillator(ctx, "sawtooth", 82.7, gain(ctx, 0.18, drone));

  const water = level();
  const lapping = bed("bandpass", 600, 0.8, water);
  swing("sine", 0.7, 220, lapping.frequency);
  swing("sine", 1.9, 90, lapping.frequency);

  const wind = level();
  const gusts = bed("bandpass", 420, 0.6, wind);
  swing("sine", 0.09, 140, gusts.frequency);

  const rain = level();
  bed("highpass", 1600, 0.5, rain, rainDrops(ctx));

  const crickets = level();
  const chirping = gain(ctx, 0.5, crickets);
  const trill = gain(ctx, 0.5, chirping);
  oscillator(ctx, "sine", 4300, trill);
  swing("square", 31, 0.5, trill.gain);
  swing("square", 1.6, 0.5, chirping.gain);

  const birds = level();
  const bird = gain(ctx, 0, birds);
  const chirp = oscillator(ctx, "sine", 3000, bird);
  const clank = gain(ctx, 0, industry);
  const metal = filter(ctx, "bandpass", 1200, 9);
  metal.connect(clank);
  loop(ctx, noise, metal);

  /** A short tone of its own, gone when it has rung. `slide` is the pitch it glides to. */
  function tone(
    type: OscillatorType,
    hz: number,
    after: number,
    seconds: number,
    peak: number,
    slide = hz,
  ): void {
    const at = ctx.currentTime + after;
    const osc = ctx.createOscillator();
    const env = gain(ctx, 0, effects);
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(slide, at + seconds);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + 0.006);
    env.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    osc.connect(env);
    osc.addEventListener("ended", () => env.disconnect());
    osc.start(at);
    osc.stop(at + seconds);
  }
  /** The same with noise: a scrape, a brush, a crumble. */
  function hush(hz: number, after: number, seconds: number, peak: number, slide = hz): void {
    const at = ctx.currentTime + after;
    const source = ctx.createBufferSource();
    const band = filter(ctx, "bandpass", hz, 1.2);
    const env = gain(ctx, 0, effects);
    source.buffer = noise;
    band.frequency.setValueAtTime(hz, at);
    band.frequency.exponentialRampToValueAtTime(slide, at + seconds);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    source.connect(band);
    band.connect(env);
    source.addEventListener("ended", () => env.disconnect());
    source.start(at, Math.random() * 2);
    source.stop(at + seconds);
  }

  const clicks: Record<Kind, () => void> = {
    pick: () => tone("sine", 880, 0, 0.07, 0.18, 1175),
    build: () => {
      tone("sine", 150, 0, 0.16, 0.5, 60);
      hush(2200, 0, 0.07, 0.2);
      tone("triangle", 660, 0.06, 0.18, 0.12);
    },
    road: () => {
      hush(500, 0, 0.14, 0.45, 1400);
      tone("sine", 220, 0, 0.09, 0.2, 140);
    },
    zone: () => {
      hush(1800, 0, 0.18, 0.18, 3600);
      tone("sine", 523, 0, 0.12, 0.14);
      tone("sine", 784, 0.05, 0.14, 0.12);
    },
    remove: () => {
      hush(1200, 0, 0.3, 0.5, 200);
      tone("sine", 120, 0, 0.2, 0.35, 45);
    },
    refuse: () => {
      tone("triangle", 196, 0, 0.11, 0.25);
      tone("triangle", 156, 0.1, 0.18, 0.25);
    },
    undo: () => {
      hush(2400, 0, 0.14, 0.2, 700);
      tone("sine", 700, 0, 0.14, 0.18, 440);
    },
    news: () => {
      tone("sine", 784, 0, 0.35, 0.14);
      tone("sine", 1047, 0.13, 0.5, 0.12);
    },
    milestone: () => {
      [523, 659, 784, 1047].forEach((hz, i) => {
        tone("triangle", hz, i * 0.11, 0.7, 0.16);
        tone("sine", hz * 2, i * 0.11, 0.4, 0.05);
      });
    },
    money: () => {
      tone("sine", 1319, 0, 0.12, 0.14);
      tone("sine", 1760, 0.07, 0.3, 0.14);
      tone("sine", 3520, 0.07, 0.15, 0.04);
    },
  };

  return {
    ctx,
    master: dial(master.gain, 0.05),
    effects: dial(effects.gain, 0.05),
    musicBus: dial(musicBus.gain, 0.6),
    traffic: dial(traffic.gain, 0.4),
    voices: dial(voices.gain, 0.4),
    industry: dial(industry.gain, 0.4),
    water: dial(water.gain, 0.4),
    wind: dial(wind.gain, 0.4),
    rain: dial(rain.gain, 0.6),
    crickets: dial(crickets.gain, 0.8),
    birds: dial(birds.gain, 0.4),
    /** One bird's two to five notes. */
    sing(): void {
      const at = ctx.currentTime;
      const hz = 2400 + Math.random() * 1800;
      const notes = 2 + Math.floor(Math.random() * 4);
      chirp.frequency.cancelScheduledValues(at);
      bird.gain.cancelScheduledValues(at);
      for (let i = 0; i < notes; i++) {
        const t = at + i * 0.13;
        chirp.frequency.setValueAtTime(hz, t);
        chirp.frequency.exponentialRampToValueAtTime(hz * (i % 2 ? 0.8 : 1.3), t + 0.08);
        bird.gain.setValueAtTime(0, t);
        bird.gain.linearRampToValueAtTime(0.12, t + 0.02);
        bird.gain.linearRampToValueAtTime(0, t + 0.09);
      }
    },
    /** A hammer somewhere in the works. */
    knock(): void {
      const at = ctx.currentTime;
      metal.frequency.setValueAtTime(600 + Math.random() * 1200, at);
      clank.gain.cancelScheduledValues(at);
      clank.gain.setValueAtTime(0, at);
      clank.gain.linearRampToValueAtTime(1.2, at + 0.005);
      clank.gain.linearRampToValueAtTime(0, at + 0.25);
    },
    clicks,
    song: createMusic(ctx, musicBus),
  };
}

type Graph = ReturnType<typeof build>;

export function createSound(make: () => AudioContext = () => new AudioContext()) {
  let graph: Graph | undefined;
  let stopResume = ignore;
  let master = 0.8;
  let music = 0.5;
  let effects = 0.8;
  const levels = createMix();
  let birdIn = 2;
  let knockIn = 3;
  let lastKind: Kind | undefined;
  let lastAt = 0;

  const setVolumes = (g: Graph): void => {
    const at = g.ctx.currentTime;
    g.master(master, at);
    g.effects(effects, at);
    g.musicBus(music, at);
  };
  const onHide = (): void => {
    if (graph && document.hidden) void graph.ctx.suspend().catch(ignore);
  };
  const unlisten = (): void => {
    for (const type of GESTURES) window.removeEventListener(type, unlock, true);
  };
  function unlock(): void {
    unlisten();
    graph = build(make());
    setVolumes(graph);
    stopResume = resumeSound(graph.ctx);
    document.addEventListener("visibilitychange", onHide);
    void graph.ctx.resume().catch(ignore);
  }
  // Capture: built before the game's own handler asks for the click's sound.
  for (const type of GESTURES) window.addEventListener(type, unlock, true);

  return {
    /** Once per frame. */
    update(dt: number, scene: Scene): void {
      const g = graph;
      if (!g || g.ctx.state !== "running") return;
      const at = g.ctx.currentTime;
      const m = mix(scene, levels);
      g.traffic(0.3 * m.traffic, at);
      g.voices(0.35 * m.voices, at);
      g.industry(0.25 * m.industry, at);
      g.water(0.2 * m.water, at);
      g.wind(0.2 * m.wind, at);
      g.rain(0.3 * m.rain, at);
      g.crickets(0.04 * m.crickets, at);
      g.birds(m.birds, at);
      const step = Number.isFinite(dt) ? dt : 0;
      if (music > 0) g.song.update(step);
      if ((birdIn -= step) <= 0) {
        birdIn = 0.8 + Math.random() * 4;
        if (m.birds > 0.02) g.sing();
      }
      if ((knockIn -= step) <= 0) {
        knockIn = 0.6 + Math.random() * 3;
        if (m.industry > 0.02) g.knock();
      }
    },
    play(kind: Kind): void {
      const g = graph;
      if (!g || document.hidden || g.ctx.state === "closed") return;
      // Interrupted sound would pile up and burst later. At time 0 it is only now starting.
      if (g.ctx.state !== "running" && g.ctx.currentTime > 0) return;
      // A dragged road asks many times over.
      if (kind === lastKind && g.ctx.currentTime - lastAt < 0.05) return;
      lastKind = kind;
      lastAt = g.ctx.currentTime;
      g.clicks[kind]();
    },
    /** Each 0..1. */
    volume(toMaster: number, toMusic: number, toEffects: number): void {
      master = toMaster;
      music = toMusic;
      effects = toEffects;
      if (graph) setVolumes(graph);
    },
    dispose(): void {
      unlisten();
      if (!graph) return;
      stopResume();
      document.removeEventListener("visibilitychange", onHide);
      void graph.ctx.close().catch(ignore);
      graph = undefined;
    },
  };
}
