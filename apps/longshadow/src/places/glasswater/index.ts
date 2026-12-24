import type { Engine } from "@vektor/engine";
import { Flag, flag, PartKind, Place, type Valley } from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { type Level, piecesOf, Site, Stock, type Stuff } from "../kit";
import { EAST } from "../kit/east";
import { drawHouse } from "../kit/house";
import { createMoving, type DrawThing } from "../kit/moving";
import { drawProp } from "../kit/props";
import { bar, boat, box, type Job, jobFor, type Name, pole, rope } from "../kit/props-wood";
import { STUFFS } from "../kit/stuffs";
import { drawOwn } from "./shapes";
import { createWater } from "./water";

/** Mirrors `look` in crates/longshadow/src/places/glasswater.rs. */
const Look = {
  splash: 20,
  ferry: 21,
  sheet: 22,
  column: 23,
  spout: 24,
  wheel: 25,
  lift: 26,
  stone: 27,
  stream: 28,
} as const;
/** `look::MASONRY`, `look::HAND`, and `TOLLED`. */
const MASONRY = 1;
const HAND = 9;
const TOLLED = 163;

/** The dressed stone of the church, as the lake left it; `ashlar` is what never was under water. */
const MATERIALS: Readonly<Record<string, Stuff>> = {
  ...STUFFS,
  ashlar: EAST.ashlar!,
  paving: EAST.paving!,
  crust: { ...EAST.ashlar!, baseColor: [1.18, 1.12, 0.93] },
  wetStone: { ...EAST.ashlar!, baseColor: [0.27, 0.28, 0.2], roughness: 0.7 },
};

/** Small things of one look borrow a material, so that the village costs few draws of its own. */
const SAME: Readonly<Record<string, string>> = {
  floor: "planks",
  stone: "ashlar",
  plaster: "ashlar",
  clay: "ashlar",
  cloth: "linen",
  curtain: "linen",
  glass: "iron",
};
class Church extends Site {
  override stock(wanted: string, level?: Level): Stock {
    return super.stock(SAME[wanted] ?? wanted, level);
  }
}

/** A job that fills the stocks of a moving thing, in its own space. */
function moved(stock: (name: string) => Stock): Job {
  const sizes: Partial<Record<Name, number>> = { planks: 1.6, timber: 1.2, iron: 0.5, rope: 0.3 };
  const unused = new Stock();
  let seed = 1;
  return {
    of: (name, level) => ({
      stock: level === "far" ? unused : stock(name).stand([0, 0, 0], 0),
      size: sizes[name] ?? 1,
    }),
    luck: () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  };
}

/** On a circle that stands upright, `turns` round from the top. */
const round = (turns: number, radius: number, z: number): V3 => [
  Math.sin(turns * Math.PI * 2) * radius,
  Math.cos(turns * Math.PI * 2) * radius,
  z,
];
/** The stone's strap, in twelve pieces. */
const hoop = (i: number, w: number, d: number): V3 => [
  Math.sin((i / 12) * Math.PI * 2) * w * 0.52,
  0,
  Math.cos((i / 12) * Math.PI * 2) * d * 0.52,
];

/** Jory's: a flat-floored rowing ferry with boards to stand on at the height of her feet. */
const ferry: DrawThing = (stock, [w, h, d]) => {
  const job = moved(stock);
  boat(
    {
      of: (name, level) => ({ ...job.of(name, level), stock: stock(name).stand([0, -0.55, 0], 0) }),
      luck: job.luck,
    },
    { kind: PartKind.boat, at: [0, 0, 0], yaw: 0, size: [w + 0.5, 1.15, d + 0.15], style: 0 },
  );
  const boards = job.of("planks");
  const n = Math.round(d / 0.24);
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / n;
    const half = w / 2 - Math.abs(z) * 0.35;
    bar(boards, [-half, h / 2 - 0.025, z], [half, h / 2 - 0.025, z], d / n - 0.012, 0.05);
  }
  // The pole he pushes her with, and the box for the fares.
  pole(
    job.of("timber"),
    [-2.2, h / 2 + 0.06, -0.8],
    [2.4, h / 2 + 0.06, -0.72],
    0.04,
    0.03,
    7,
    job.luck,
  );
  box(job.of("iron"), [2.3, h / 2 + 0.13, 0.4], [0.3, 0.24, 0.22], 0.02);
  rope(job.of("timber"), [-w / 2, h / 2, 0], [-w / 2 - 0.5, -h / 2, 0.6], 0.15, 5, job.luck);
};

const wheel: DrawThing = (stock, [w, , deep]) => {
  const job = moved(stock);
  const [timber, planks, iron] = [job.of("timber"), job.of("planks"), job.of("iron")];
  const r = w / 2;
  for (const z of [-deep / 2 + 0.05, deep / 2 - 0.05])
    for (let i = 0; i < 16; i++) {
      bar(
        timber,
        round(i / 16, r - 0.14, z),
        round((i + 1) / 16, r - 0.14, z),
        0.07,
        0.12,
        0.008,
        [0, 0, 1],
      );
      if (i % 2 === 0)
        bar(timber, [0, 0, z], round(i / 16, r - 0.14, z), 0.06, 0.07, 0.008, [0, 0, 1]);
    }
  for (let i = 0; i < 16; i++)
    bar(
      planks,
      round(i / 16, r - 0.1, 0),
      round(i / 16, r + 0.02, 0),
      deep,
      0.03,
      0.004,
      [0, 0, 1],
    );
  pole(iron, [0, 0, -deep / 2 - 0.5], [0, 0, deep / 2 + 0.2], 0.09, 0.09, 10, job.luck);
};

/** The lift: boards in an iron frame, hung on four short chains from a yoke. */
const lift: DrawThing = (stock, [w, h, d]) => {
  const job = moved(stock);
  const [planks, iron, line] = [job.of("planks"), job.of("iron"), job.of("iron")];
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / 6;
    bar(planks, [x, h / 2 - 0.035, -d / 2], [x, h / 2 - 0.035, d / 2], w / 6 - 0.012, 0.06);
  }
  for (const s of [-1, 1]) {
    bar(iron, [-w / 2, -0.04, (s * d) / 2], [w / 2, -0.04, (s * d) / 2], 0.05, 0.12);
    bar(iron, [(s * w) / 2, -0.04, -d / 2], [(s * w) / 2, -0.04, d / 2], 0.05, 0.12);
    for (const t of [-1, 1]) rope(line, [(s * w) / 2, 0, (t * d) / 2], [0, 2.1, 0], 0, 1, job.luck);
  }
};

/** The hung stone: a boss of the broken arch in an iron strap. */
const stone: DrawThing = (stock, [w, h, d]) => {
  const job = moved(stock);
  const rock = stock("rubble").stand([0, 0, 0], 0);
  // Rough hewn: a few rings, every corner its own way out, and flat faces between them.
  const rings = [0.34, 0.5, 0.47, 0.3].map((r, j) =>
    Array.from({ length: 9 }, (_, i): V3 => {
      const a = (i / 9) * Math.PI * 2;
      const out = r * (0.82 + job.luck() * 0.34);
      const y = -h / 2 + (j / 3) * h + (job.luck() - 0.5) * h * 0.16;
      return [Math.sin(a) * out * w, y, Math.cos(a) * out * d];
    }),
  );
  const face = (points: V3[]): void =>
    rock.face(
      points,
      points.map((p, i) => [(p[0] + p[2]) / 1.6 + (i % 2) * 0.01, p[1] / 1.6] as const),
    );
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 9; i++) {
      const k = (i + 1) % 9;
      face([rings[j]![i]!, rings[j]![k]!, rings[j + 1]![k]!]);
      face([rings[j]![i]!, rings[j + 1]![k]!, rings[j + 1]![i]!]);
    }
  face(rings[3]!);
  face(rings[0]!.toReversed());
  const iron = job.of("iron");
  for (let i = 0; i < 12; i++) {
    bar(iron, hoop(i, w, d), hoop(i + 1, w, d), 0.04, 0.09, 0);
  }
  bar(iron, [0, h / 2, 0], [0, h / 2 + 0.2, 0], 0.07, 0.07);
};

/** Minute 8 shows once the drowned bell has sounded. */
function createHand(engine: Engine, sim: Sim, [x, y, z]: V3): (time: number) => void {
  const stock = new Stock();
  stock.beam([0, -0.02, 0], [0, 0.16, 0], 0.03, 0.01, 1, 0.003);
  stock.beam([0, 0.16, 0], [0, 0.25, 0], 0.014, 0.008, 1, 0.002);
  for (let n = 0; n < 16; n++) {
    const [a, b] = [round(n / 16, 0.045, 0), round((n + 1) / 16, 0.045, 0)];
    stock.beam([a[0], a[1] - 0.065, 0], [b[0], b[1] - 0.065, 0], 0.011, 0.011, 1, 0.002);
  }
  const transforms = engine.createTransforms(1);
  engine.addBatch({
    mesh: engine.addMesh(stock.build()),
    material: engine.addMaterial({ baseColor: [0.86, 0.62, 0.26], roughness: 0.22, metallic: 1 }),
    transforms,
    instances: new Uint32Array([0]),
    far: 90,
  });
  const matrix = new Float32Array(16);
  return (time) => {
    matrix.fill(0);
    if (flag(sim, TOLLED) && !flag(sim, Flag.MINUTES + 8)) {
      const [s, c] = [Math.sin(time * 0.7), Math.cos(time * 0.7)];
      matrix[0] = matrix[10] = c * 1.3;
      matrix[2] = -s * 1.3;
      matrix[8] = s * 1.3;
      matrix[5] = 1.3;
      matrix.set([x, y + 0.62, z, 1], 12);
    }
    transforms.write(matrix);
  };
}

export function createGlasswater(engine: Engine, sim: Sim, valley: Valley): Part {
  // One site for all: from the village to the belfry it is a hundred metres.
  const site = new Church(engine, [-470, 30, 140], MATERIALS, 210);
  let hand: V3 = [0, 0, 0];
  const pieces = piecesOf(valley, Place.glasswater);
  const masonry = pieces.filter((p) => p.kind === PartKind.own && (p.style & 15) === MASONRY);
  for (const piece of pieces) {
    if (piece.kind === PartKind.house) drawHouse(site, piece);
    else if (piece.kind !== PartKind.own) drawProp(site, piece);
    else if ((piece.style & 15) === HAND) hand = piece.at;
    else drawOwn(jobFor(site, piece), piece, masonry);
  }
  site.finish();

  const moving = createMoving(engine, sim, valley, STUFFS, {
    [Look.ferry]: ferry,
    [Look.wheel]: wheel,
    [Look.lift]: lift,
    [Look.stone]: stone,
  });
  const water = createWater(engine, sim, valley, {
    [Look.splash]: "splash",
    [Look.sheet]: "sheet",
    [Look.column]: "sheet",
    [Look.spout]: "sheet",
    [Look.stream]: "stream",
  });
  const showHand = createHand(engine, sim, hand);
  return {
    update(dt, time) {
      moving.update();
      water.update(dt, time);
      showHand(time);
    },
  };
}
