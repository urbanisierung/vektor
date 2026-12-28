/** The ground from wall to wall, its water and rubber, the help on the road, and the barriers. */
import {
  Car,
  CAR_STRIDE,
  CELLS,
  LINE_WATER_AT,
  Own,
  OWN_AT,
  WATER_AT,
  Word,
} from "@vektor/formula-wasm";
import { isLean, TRACK_STATES } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { createBarriers } from "./barriers";
import { planBridge } from "./bridge";
import { COLUMNS, EDGES, KERB, layCover, layFacts, layPoints, LINE } from "./lay";
import { createHumps } from "./humps";
import { createMarks } from "./marks";
import { GROUND } from "./surfaces";

export async function createRoad(stage: Stage): Promise<Part> {
  const { engine, road, sim, view, circuit } = stage;
  const { colours } = circuit;
  const { grid } = road.facts;
  const lean = isLean(engine.context.quality.tier);
  const layers = ["asphalt", "gravel", "turf", "concrete"];
  const four = (of: (name: string) => number) => layers.map(of) as [number, number, number, number];
  const bridge = circuit.crossing && planBridge(road, circuit.crossing);
  const track = engine.setTrack({
    length: road.length,
    points: layPoints(road, lean ? 4 : 2, bridge?.tight),
    columns: COLUMNS,
    edges: EDGES,
    facts: layFacts(road),
    cover: layCover(road, circuit.painted, lean, circuit.look?.verge),
    kerb: KERB,
    line: LINE,
    layers: four((name) => SURFACES[name]!),
    repeats: four((name) => GROUND.layers[name]!),
    grass: colours?.grass ?? [0.085, 0.118, 0.03],
    gravel: colours?.gravel ?? [0.4, 0.35, 0.27],
    kerbs: colours?.kerbs ?? [
      [0.45, 0.022, 0.02],
      [0.68, 0.68, 0.65],
    ],
    paint: colours?.paint ?? [
      [0.012, 0.15, 0.18],
      [0.55, 0.46, 0.31],
    ],
    grid: { first: grid.first, step: grid.step, d: grid.d, side: grid.side, places: 20 },
    seed: 7,
  });
  await breathe();
  await createBarriers(stage, circuit.barriers);
  await breathe();
  createHumps(stage, circuit.humps);
  if (circuit.marks) createMarks(stage, circuit.marks);

  // TRACK_STATES is a multiple of the sim's pieces: between two of them the water rises evenly.
  const fine = TRACK_STATES / CELLS;
  return {
    update() {
      const { floats, words } = sim;
      const { state, guide } = track;
      const laps = Math.min(1, floats[OWN_AT + Own.lap]! / 20);
      for (let i = 0; i < TRACK_STATES; i++) {
        const at = (i + 0.5) / fine - 0.5 + CELLS;
        const a = Math.floor(at);
        const t = at - a;
        for (let k = 0; k < 2; k++) {
          const from = k ? LINE_WATER_AT : WATER_AT;
          const water =
            floats[from + (a % CELLS)]! * (1 - t) + floats[from + ((a + 1) % CELLS)]! * t;
          const byte = Math.round(Math.max(0, Math.min(1, water)) * 255);
          if (state[i * 4 + k] === byte) continue;
          state[i * 4 + k] = byte;
          track.changed = true;
        }
        const rubber = Math.round(laps * 255);
        if (state[i * 4 + 2] === rubber) continue;
        state[i * 4 + 2] = rubber;
        state[i * 4 + 3] = rubber;
        track.changed = true;
      }
      const o = words[Word.own]! * CAR_STRIDE;
      guide.on = view.line ? 1 : 0;
      guide.s = floats[o + Car.s]!;
      guide.speed = floats[o + Car.speed]!;
    },
  };
}
