import type { Engine } from "@vektor/engine";
import { awake, flag, HELD_STRIDE, PartKind, Place, type Valley } from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { heightOf } from "../corrie/ground";
import { type Piece, piecesOf, Site, Stock } from "../kit";
import { drawHouse } from "../kit/house";
import { createMoving, type DrawThing } from "../kit/moving";
import { drawProp } from "../kit/props";
import { bar, box, type Job, jobFor, pole, rope } from "../kit/props-wood";
import { STUFFS } from "../kit/stuffs";
import { flowers, garden } from "./garden";

/** Mirrors `look` in crates/longshadow/src/places/haverley.rs. */
const Look = { wheel: 1, water: 2, pallet: 3, kettle: 4, trapdoor: 5, door: 6 } as const;
const Own = { launder: 1, loft: 2, gantry: 3, mast: 4, cat: 5, garden: 6, flowers: 7 } as const;
/** `CAT` in haverley.rs: how often she has moved on. */
const CAT = 134;

/** A wooden trough on trestles; `y` counts down from its rim. */
function launder(job: Job, { size: [w, high, long] }: Piece): void {
  const [planks, timber] = [job.of("planks"), job.of("timber")];
  for (const side of [-1, 1])
    box(planks, [side * (w / 2 - 0.03), -0.22, 0], [0.05, 0.46, long], 0.006);
  box(planks, [0, -0.44, 0], [w - 0.08, 0.05, long], 0.006);
  const n = Math.round(long / 4.5);
  for (let i = 0; i < n; i++) {
    const z = -long / 2 + ((i + 0.3) * long) / n;
    box(timber, [0, -0.54, z], [w + 0.5, 0.16, 0.16], 0.015);
    for (const side of [-1, 1]) {
      bar(timber, [side * 0.72, -high - 0.3, z], [side * 0.36, -0.5, z], 0.16, 0.16, 0.015);
      box(timber, [side * (w / 2 + 0.05), -0.25, z], [0.08, 0.6, 0.08], 0.01);
    }
    box(timber, [0, -high * 0.62, z], [1.25, 0.12, 0.08], 0.01);
    bar(timber, [-0.6, -high * 0.9, z], [0.5, -high * 0.35, z], 0.06, 0.12, 0.01);
    if (i === 0) continue;
    const back = z - long / n;
    bar(timber, [0.5, -high * 0.62, back], [0.4, -0.7, z], 0.07, 0.12, 0.01);
  }
}

/** Boards that close the loft towards the room, and its floor with the hatch. */
function loft(job: Job, { size: [w, h, d] }: Piece): void {
  const [planks, timber] = [job.of("planks"), job.of("timber")];
  const [left, right, deep] = [0.2, w / 2 - 0.45, d / 2 - 0.45];
  const boards = (x0: number, x1: number, z0: number, z1: number): void =>
    box(planks, [(x0 + x1) / 2, h + 0.115, (z0 + z1) / 2], [x1 - x0, 0.05, z1 - z0], 0.004);
  boards(left, 0.6, -deep, deep);
  boards(1.7, right, -deep, deep);
  boards(0.6, 1.7, -deep, -0.55);
  boards(0.6, 1.7, 0.55, deep);
  for (const x of [left + 0.08, 0.5, 1.8, 2.7, 3.6])
    box(timber, [x, h - 0.01, 0], [0.13, 0.2, 2 * deep], 0.012);
  for (const z of [-0.63, 0.63]) box(timber, [1.15, h - 0.01, z], [1.2, 0.18, 0.13], 0.012);
  for (let z = -deep + 0.1; z < deep; z += 0.2) {
    const top = h + (d / 2 - Math.abs(z)) * 0.84 - 0.06;
    if (top > h + 0.2)
      box(planks, [left, (h + 0.1 + top) / 2, z], [0.03, top - h - 0.1, 0.194], 0.004);
  }
}

function gantry(job: Job, { size: [w, h] }: Piece): void {
  const [timber, iron] = [job.of("timber"), job.of("iron")];
  for (const side of [-1, 1]) {
    const x = (side * (w - 0.2)) / 2;
    box(timber, [x, h / 2 - 0.3, 0], [0.24, h + 0.6, 0.24], 0.02);
    for (const z of [-1, 1]) bar(timber, [x, 0.1, z * 1.3], [x, 2.3, z * 0.1], 0.13, 0.16, 0.015);
    bar(timber, [x, 3.1, 0], [side * 0.5, 4, 0], 0.12, 0.16, 0.015);
    box(timber, [x, 0.05, 0], [0.26, 0.2, 2.8], 0.02);
  }
  box(timber, [0, h - 0.1, 0], [w + 0.6, 0.26, 0.26], 0.02);
  // The block, and the drum with its crank.
  iron.stock.lathe(
    [0, h - 0.62, 0],
    [
      [0, 0.02],
      [0.02, 0.16],
      [0.09, 0.13],
      [0.16, 0.16],
      [0.18, 0.02],
    ],
    14,
    iron.size,
  );
  bar(iron, [0, h - 0.5, 0], [0, h - 0.2, 0], 0.05, 0.05);
  pole(timber, [-w / 2 + 0.1, 1.05, 0], [w / 2 - 0.1, 1.05, 0], 0.13, 0.13, 10, job.luck);
  bar(iron, [-w / 2 - 0.35, 1.05, 0], [-w / 2, 1.05, 0], 0.04, 0.04);
  bar(iron, [-w / 2 - 0.33, 1.05, 0], [-w / 2 - 0.33, 0.7, 0.12], 0.05, 0.03);
  bar(iron, [-w / 2 - 0.62, 0.7, 0.12], [-w / 2 - 0.32, 0.7, 0.12], 0.04, 0.04);
  rope(job.of("rope"), [0.1, 1.17, 0], [0.1, h - 0.6, 0], 0, 1, job.luck);
}

function mast(job: Job, { size: [w, h] }: Piece): void {
  const [timber, iron, line] = [job.of("timber"), job.of("iron"), job.of("rope")];
  pole(timber, [0, -0.8, 0], [0, h, 0], w / 2, w * 0.32, 10, job.luck);
  for (const y of [h - 0.4, h - 1.6])
    iron.stock.lathe(
      [0, y, 0],
      [
        [0, 0],
        [0, w * 0.4],
        [0.07, w * 0.4],
        [0.07, 0],
      ],
      10,
      iron.size,
    );
  for (const [x, z] of [
    [-3.4, 3],
    [3.4, 3],
    [0, 4.6],
  ] as const) {
    rope(line, [0, h - 0.4, 0], [x, 0.05, z], 0.05, 3, job.luck);
    bar(timber, [x * 1.02, 0.4, z * 1.02], [x * 0.98, -0.4, z * 0.98], 0.08, 0.08);
  }
}

/** The cable from the gantry to the mast, which hangs through. */
function cable(site: Site, from: Piece, to: Piece): void {
  const job = jobFor(site, { ...from, yaw: 0 });
  const end: V3 = [
    to.at[0] - from.at[0],
    to.at[1] - from.at[1] + to.size[1] - 0.4,
    to.at[2] - from.at[2],
  ];
  rope(job.of("rope"), [0, from.size[1] - 0.55, 0], end, 1.6, 24, job.luck);
}

/** A cat asleep, rolled up, its tail over its nose. */
function sleeper(): Stock {
  const stock = new Stock();
  const rows: V3[][] = [];
  const parts = 22;
  for (let r = 0; r <= parts; r++) {
    // Along the spine: tail, haunches, back, neck, head.
    const t = r / parts;
    const a = -0.6 + t * 5.4;
    const middle = 0.125 - 0.02 * t;
    const thick =
      t < 0.2
        ? 0.014 + t * 0.12
        : t < 0.5
          ? 0.04 + 0.06 * Math.sin(((t - 0.2) / 0.3) * 1.57)
          : t < 0.8
            ? 0.1 - (t - 0.5) * 0.12
            : 0.062 - (t - 0.8) * 0.16;
    const c: V3 = [Math.sin(a) * middle, thick * 0.85, Math.cos(a) * middle];
    rows.push(
      Array.from({ length: 13 }, (_, i): V3 => {
        const b = (i / 12) * Math.PI * 2;
        const out = Math.cos(b) * thick;
        return [
          c[0] + Math.sin(a) * out,
          c[1] + Math.sin(b) * thick * 0.95,
          c[2] + Math.cos(a) * out,
        ];
      }),
    );
  }
  stock.grid(rows, (r, i) => [i / 12, r / 9]);
  const tip = rows.at(-1)![0]!;
  for (const side of [-0.022, 0.022])
    stock.face(
      [
        [tip[0] - 0.05 + side, 0.1, tip[2] + 0.018],
        [tip[0] - 0.02 + side, 0.1, tip[2] + 0.018],
        [tip[0] - 0.035 + side, 0.145, tip[2] + 0.01],
      ],
      [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
    );
  return stock;
}

const tool = (stock: Stock, size: number) => ({ stock, size });

/** The mill's wheel: overshot, eight arms, thirty buckets, green with moss that has dried. */
const wheel: DrawThing = (stock, [w, , deep]) => {
  const [timber, planks, iron] = [
    tool(stock("timber"), 1.2),
    tool(stock("planks"), 1.6),
    tool(stock("iron"), 0.5),
  ];
  const r = w / 2;
  const n = 32;
  const at = (i: number, radius: number, z: number): V3 => {
    const a = (i / n) * Math.PI * 2;
    return [Math.sin(a) * radius, Math.cos(a) * radius, z];
  };
  for (const z of [-deep / 2 + 0.04, deep / 2 - 0.04])
    for (let i = 0; i < n; i++) {
      const up = at(i + 0.5, 1, 0);
      bar(timber, at(i, r - 0.2, z), at(i + 1, r - 0.2, z), 0.08, 0.4, 0.006, up);
    }
  for (let i = 0; i < n; i++) {
    const up = at(i + 0.5, 1, 0);
    // Sole boards, and a bent bucket on each.
    bar(
      planks,
      at(i + 0.5, r - 0.39, -deep / 2 + 0.05),
      at(i + 0.5, r - 0.39, deep / 2 - 0.05),
      0.42,
      0.03,
      0.003,
      up,
    );
    const floor = (k: number, radius: number): [V3, V3] => [
      at(k, radius, -deep / 2 + 0.06),
      at(k, radius, deep / 2 - 0.06),
    ];
    const [a, b] = [floor(i, r - 0.38), floor(i + 0.85, r - 0.02)];
    const quad = [a[0], a[1], b[1], b[0]];
    const uvs = [
      [0, 0],
      [0.6, 0],
      [0.6, 0.25],
      [0, 0.25],
    ] as const;
    planks.stock.face(quad, uvs);
    planks.stock.face(quad.toReversed(), uvs.toReversed());
  }
  for (const z of [-deep / 2 + 0.12, deep / 2 - 0.12])
    for (let i = 0; i < 4; i++)
      bar(
        timber,
        at(i * 4 + 2, r - 0.3, z),
        at(i * 4 + 18, r - 0.3, z),
        0.12,
        0.17,
        0.012,
        [0, 0, 1],
      );
  bar(timber, [0, 0, -deep / 2 - 0.75], [0, 0, deep / 2 + 0.75], 0.42, 0.42, 0.1);
  for (const z of [-deep / 2 - 0.1, deep / 2 + 0.1])
    bar(iron, [0, 0, z - 0.03], [0, 0, z + 0.03], 0.46, 0.46, 0.11);
};

/** Stones of the old wall in a sling of ropes. */
const pallet: DrawThing = (stock, [w, h, d], at) => {
  const site = { stock: (name: string) => stock(name), origin: at };
  const planks = tool(site.stock("planks"), 1.6);
  const stone = tool(site.stock("stone"), 0.5);
  const line = tool(site.stock("rope"), 0.3);
  for (let i = 0; i < 6; i++)
    box(planks, [0, -h / 2 + 0.03, -d / 2 + (d * (i + 0.5)) / 6], [w, 0.05, d / 6 - 0.02]);
  let seed = 1;
  const luck = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 2; k++)
        box(
          stone,
          [
            (i - 1) * w * 0.31 + 0.03 * (luck() - 0.5),
            -h / 2 + 0.2 + layer * 0.27,
            (k - 0.5) * d * 0.46,
          ],
          [w * (0.25 + 0.05 * luck()), 0.23 + 0.03 * luck(), d * (0.36 + 0.08 * luck())],
          0.04,
        );
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      rope(line, [(x * w) / 2, -h / 2, (z * d) / 2], [0, h / 2 + 1.4, 0], 0, 1, luck);
};

const steady = (): number => 0.4;
const hoop = (i: number): V3 => [
  Math.sin((i / 8 - 0.5) * 2.9) * 0.15,
  0.02 + Math.cos((i / 8 - 0.5) * 2.9) * 0.22,
  0,
];

const kettle: DrawThing = (stock) => {
  const iron = tool(stock("iron"), 0.5);
  iron.stock.lathe(
    [0, -0.14, 0],
    [
      [0, 0],
      [0, 0.12],
      [0.04, 0.165],
      [0.13, 0.17],
      [0.21, 0.12],
      [0.22, 0.085],
      [0.25, 0.05],
      [0.27, 0.02],
      [0.3, 0.02],
      [0.31, 0],
    ],
    18,
    0.5,
  );
  pole(iron, [0.14, 0, 0], [0.26, 0.09, 0], 0.022, 0.014, 7, steady);
  for (let i = 0; i < 8; i++) bar(iron, hoop(i), hoop(i + 1), 0.014, 0.014, 0.003);
  for (let i = 0; i < 5; i++)
    bar(iron, [0, 0.24 + i * 0.16, 0], [0, 0.38 + i * 0.16, 0], 0.02, 0.035);
};

const slab =
  (upright: boolean): DrawThing =>
  (stock, [w, h, d]) => {
    const [planks, timber, iron] = [
      tool(stock("planks"), 1.6),
      tool(stock("timber"), 1.2),
      tool(stock("iron"), 0.5),
    ];
    const n = Math.round(w / 0.2);
    const [tall, thick] = upright ? [h, d] : [d, h];
    const put = (x: number, along: number, out: number): V3 =>
      upright ? [x, along, -out] : [x, out, along];
    const lay = (a: V3, b: V3, wide: number, deep: number, what: typeof planks): void =>
      bar(what, a, b, deep, wide, 0.004, upright ? undefined : [1, 0, 0]);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      box(
        planks,
        [x, 0, 0],
        upright ? [w / n - 0.006, tall, thick * 0.6] : [w / n - 0.006, thick * 0.6, tall],
      );
    }
    for (const y of [-tall * 0.34, tall * 0.34]) {
      lay(
        put(-w / 2 + 0.05, y, thick * 0.5),
        put(w / 2 - 0.05, y, thick * 0.5),
        0.12,
        0.03,
        timber,
      );
      lay(
        put(-w / 2 + 0.05, y, -thick * 0.45),
        put(w / 2 - 0.3, y, -thick * 0.45),
        0.05,
        0.012,
        iron,
      );
    }
    bar(iron, put(w / 2 - 0.15, -0.08, thick), put(w / 2 - 0.15, 0.08, thick), 0.02, 0.02);
  };

export function createHaverley(engine: Engine, sim: Sim, valley: Valley): Part {
  const pieces = piecesOf(valley, Place.haverley);
  const middle = pieces[0]!.at;
  const site = new Site(engine, [-420, middle[1], 422], STUFFS, 150);
  const high = heightOf(valley);
  const cats: V3[] = [];
  const byOwn = new Map<number, Piece>();
  for (const piece of pieces) {
    if (piece.kind === PartKind.house) drawHouse(site, piece);
    else if (piece.kind === PartKind.own) {
      const what = piece.style & 15;
      byOwn.set(what, piece);
      if (what === Own.cat) cats[piece.style >> 4] = piece.at;
      else if (what === Own.garden || what === Own.flowers) {
        const [sin, cos] = [Math.sin(piece.yaw), Math.cos(piece.yaw)];
        const at = (x: number, z: number): number =>
          high(piece.at[0] + cos * x + sin * z, piece.at[2] + cos * z - sin * x) - piece.at[1];
        (what === Own.garden ? garden : flowers)(site, piece, at);
      } else {
        const draw = {
          [Own.launder]: launder,
          [Own.loft]: loft,
          [Own.gantry]: gantry,
          [Own.mast]: mast,
        }[what];
        draw?.(jobFor(site, piece), piece);
      }
    } else drawProp(site, piece);
  }
  cable(site, byOwn.get(Own.gantry)!, byOwn.get(Own.mast)!);
  site.finish();

  const moving = createMoving(engine, sim, valley, STUFFS, {
    [Look.wheel]: wheel,
    [Look.pallet]: pallet,
    [Look.kettle]: kettle,
    [Look.trapdoor]: slab(false),
    [Look.door]: slab(true),
  });

  const catAt = engine.createTransforms(1);
  const matrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  engine.addBatch({
    mesh: engine.addMesh(sleeper().build()),
    material: engine.addMaterial({ baseColor: [0.3, 0.14, 0.05], roughness: 0.95 }),
    transforms: catAt,
    instances: new Uint32Array([0]),
    far: 80,
  });

  const kettleIs = moving.things.find((i) => valley.held[i * HELD_STRIDE + 8] === Look.kettle)!;
  const wheelIs = moving.things.find((i) => valley.held[i * HELD_STRIDE + 8] === Look.wheel)!;
  const [kx, ky, kz] = valley.held.subarray(
    kettleIs * HELD_STRIDE + 1,
    kettleIs * HELD_STRIDE + 4,
  ) as unknown as V3;
  const [wx, wy, wz] = valley.held.subarray(
    wheelIs * HELD_STRIDE + 1,
    wheelIs * HELD_STRIDE + 4,
  ) as unknown as V3;
  return {
    update(dt) {
      moving.update();
      let at = 0;
      for (let i = 0; i < 3; i++) if (flag(sim, CAT + i)) at++;
      matrix.set(cats[at]!, 12);
      catAt.write(matrix);
      if (awake(sim, kettleIs)) {
        engine.effects.emit(1, kx, ky - 0.42, kz, 0, 0.7, 0, 30 * dt);
        engine.effects.emit(0, kx, ky + 0.2, kz, 0, 0.8, 0, 8 * dt);
      }
      if (awake(sim, wheelIs)) engine.effects.emit(2, wx, wy + 2.4, wz - 0.5, 0, 0.4, 0.8, 90 * dt);
    },
  };
}
