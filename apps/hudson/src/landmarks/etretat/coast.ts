/** The Alabaster Coast: forty kilometres of chalk, and at Étretat three arches and a needle. */
import { coast, type Edge, gate, needle } from "../kit/chalk";
import type { Model } from "../kit/model";
import { EDGES } from "./line";

/** About this long is one model. */
const PIECE = 2300;

/** Runs in pieces that share their ends. */
function pieces(edge: Edge): Edge[] {
  const all: [number, number, number][][] = [];
  let [now, long]: [[number, number, number][], number] = [[], 0];
  edge.forEach(([x, z, y], i) => {
    const before = edge[i - 1];
    if (before) long += Math.hypot(x - before[0], z - before[1]);
    now.push([x, z, y]);
    if (long > PIECE && edge.length - i > 4) {
      all.push(now);
      [now, long] = [[[x, z, y]], 0];
    }
  });
  all.push(now);
  return all;
}

const WALLS: readonly Model[] = EDGES.flatMap((edge, run) =>
  pieces(edge).map((piece, k): Model => {
    const middle = piece[Math.floor(piece.length / 2)]!;
    return {
      id: `chalk-${run}-${k}`,
      scenery: true,
      at: [middle[0], 0, middle[1]],
      far: 2700,
      build: (kit) =>
        coast(kit, [middle[0], 0, middle[1]], piece, {
          stuff: "chalk",
          band: "chalkBand",
          cap: "bayGrass",
          seed: 3 + run * 7,
          cut: 13,
          bed: 9,
          rough: 7,
          lean: 0.07,
          shores: EDGES,
        }),
    };
  }),
);

const gates: Model = {
  id: "aiguille",
  at: [-2640, 0, -12_440],
  far: 3400,
  build(kit) {
    const at = this.at;
    // Porte d'Aval, the elephant that drinks, and its needle.
    gate(kit, at, {
      from: [-2572, -12_438],
      to: [-2648, -12_476],
      tops: [61, 46],
      thick: [34, 15],
      hole: { t: 0.53, wide: 30, high: 36 },
      stuff: "chalk",
      band: "chalkBand",
      seed: 4,
    });
    needle(kit, at, [-2694, -12_442], 12.5, 54, "chalk", "chalkBand", 2);
  },
};
const manneporte: Model = {
  id: "manneporte",
  at: [-2950, 0, -12_125],
  far: 3400,
  build(kit) {
    gate(kit, this.at, {
      from: [-2890, -12_100],
      to: [-2996, -12_140],
      tops: [80, 74],
      thick: [46, 30],
      hole: { t: 0.5, wide: 46, high: 58 },
      stuff: "chalk",
      band: "chalkBand",
      seed: 9,
    });
  },
};
const amont: Model = {
  id: "amont",
  at: [-1720, 0, -13_260],
  far: 3000,
  build(kit) {
    gate(kit, this.at, {
      from: [-1688, -13_236],
      to: [-1756, -13_292],
      tops: [63, 30],
      thick: [34, 15],
      hole: { t: 0.62, wide: 19, high: 22 },
      stuff: "chalk",
      band: "chalkBand",
      seed: 14,
    });
  },
};
const stacks: Model = {
  id: "chalk-stacks",
  scenery: true,
  // A hut at the foot of the cape, where the chalk stands now.
  marks: [13],
  at: [300, 0, -14_000],
  far: 2600,
  build(kit) {
    needle(kit, this.at, [972, -14_244], 11, 32, "chalk", "chalkBand", 21);
    needle(kit, this.at, [-366, -13_728], 14, 22, "chalk", "chalkBand", 25);
  },
};

export const COAST: readonly Model[] = [...WALLS, gates, manneporte, amont, stacks];
