/** The key moments rendered without speakers, for `render.mjs`. */
import { CueKind, Phase } from "@vektor/football-wasm";
import { bank } from "./bank";
import { createGraph, type Feeling, type Graph } from "./graph";

const volumes = { master: 0.8, crowd: 0.8, effects: 0.8, music: 0.6 };
const calm: Feeling = { tension: [0.05, 0], joy: [0, 0] };
const hot: Feeling = { tension: [0.95, 0], joy: [0, 0] };

interface Moment {
  seconds: number;
  run(g: Graph): void;
}
const MOMENTS: Record<string, Moment> = {
  murmur: { seconds: 5.5, run: (g) => g.mood(calm, 0) },
  attack: {
    seconds: 6,
    run(g) {
      g.mood(calm, 0);
      g.mood(hot, 1.5);
      g.miss(0, 4);
    },
  },
  goal: {
    seconds: 12,
    run(g) {
      g.mood(hot, 0);
      g.cue(CueKind.kick, 28, 1, 0.8, 0.3);
      g.goal(0, 1.5);
      g.cue(CueKind.net, 20, 1.55, 0.8, 0.5);
      g.whistle(Phase.goal, 1.5);
    },
  },
  chant: {
    seconds: 14,
    run(g) {
      g.mood(calm, 0);
      g.chants(
        [
          { song: 1, beat: 0, share: 1, stand: 2 },
          { song: -1, beat: 0, share: 0, stand: 3 },
        ],
        0.2,
      );
    },
  },
  kick: {
    seconds: 4,
    run(g) {
      g.mood(calm, 0);
      g.cue(CueKind.kick, 8, 0.5, 0.8, -0.3);
      g.cue(CueKind.kick, 30, 1.3, 0.8, 0);
      g.cue(CueKind.frame, 22, 2, 0.8, 0.4);
      g.cue(CueKind.bounce, 8, 2.8, 0.8, 0.2);
      g.cue(CueKind.tackle, 1, 3.3, 0.8, 0);
    },
  },
  whistle: {
    seconds: 6,
    run(g) {
      g.mood(calm, 0);
      g.whistle(Phase.fullTime, 0.3);
    },
  },
  menu: {
    seconds: 18,
    run(g) {
      g.menu(true, true, volumes, 0);
      g.mood(calm, 0);
    },
  },
  /** Everything at once, far too loud: the ceiling has to hold. */
  worst: {
    seconds: 6,
    run(g) {
      g.volumes({ master: 1, crowd: 1, effects: 1, music: 1 }, 0);
      g.menu(true, false, { master: 1, crowd: 1, effects: 1, music: 1 }, 0);
      g.rain(true);
      g.mood(hot, 0);
      for (let i = 0; i < 6; i++) {
        g.goal(0, 1 + i * 0.05);
        g.cue(CueKind.frame, 40, 1 + i * 0.01, 1, 0);
        g.whistle(Phase.fullTime, 1);
      }
    },
  },
};

export const NAMES = Object.keys(MOMENTS);

export async function renderMoment(name: string) {
  const { seconds, run } = MOMENTS[name]!;
  const rate = 48_000;
  const ctx = new OfflineAudioContext(2, seconds * rate, rate);
  const graph = createGraph(ctx);
  const t0 = performance.now();
  for (const item of bank(["lanterns", "tramuntana"])) graph.add(item);
  const made = performance.now() - t0;
  run(graph);
  const out = await ctx.startRendering();
  return { rate, made, channels: [0, 1].map((c) => Array.from(out.getChannelData(c))) };
}
