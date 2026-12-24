/** The small things of villages: stone, clay, metal and wicker here, timber and linen in props-wood.ts. */
import { add, type V3 } from "@vektor/shell";
import { PartKind } from "@vektor/longshadow-wasm";
import type { Piece, Site } from "./index";
import * as timber from "./props-wood";
import { bar, box, flat, jitter, jobFor, pole, slopeOf, type Job, type Tool } from "./props-wood";

/**
 * A rough dressed stone: the upper edges are taken off, and no corner is quite where it should be, but none lies
 * outside `dims`. 18 triangles and no bottom.
 */
function lump(
  tool: Tool,
  [x, y, z]: V3,
  [w, h, d]: V3,
  luck: Job["luck"],
  { rough = 0.025, lean = 0, turn = 0, slope = 0 } = {},
): void {
  const bevel = Math.min(0.03, w / 5, d / 5, h / 4);
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const corners = [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ] as const;
  const ring = (dy: number, inset: number): V3[] =>
    corners.map(([sx, sz]) => {
      const px = sx * (w / 2 - inset - luck() * rough);
      const pz = sz * (d / 2 - inset - luck() * rough);
      const py = dy < 0 ? dy : dy - luck() * rough;
      const rx = px * cos + pz * sin;
      return [x + rx + (py / h) * lean, y + py + rx * slope, z + pz * cos - px * sin];
    });
  const [low, high, top] = [ring(-h / 2, 0), ring(h / 2 - bevel, 0), ring(h / 2, bevel)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    flat(tool, [low[i]!, low[j]!, high[j]!, high[i]!]);
    flat(tool, [high[i]!, high[j]!, top[j]!, top[i]!]);
  }
  flat(tool, top);
}

function wall(job: Job, { size: [long, h, thick], style }: Piece): void {
  const stone = job.of("rubble");
  const { luck } = job;
  const { tan, half } = slopeOf(long, style);
  const cope = Math.min(0.3, h * 0.35);
  const bays = Math.max(2, Math.ceil(half * 1.15));
  // Across the wall: front foot, belly, shoulder, then the back.
  const rows = Array.from({ length: bays + 1 }, (_, i) => {
    const x = -half + (i * 2 * half) / bays;
    const ground = x * tan;
    const at = (y: number, z: number): V3 => [x, ground + y, z + jitter(luck) * 0.02];
    const crest = h - cope + 0.05 + jitter(luck) * 0.03;
    return [
      at(-0.3, -thick / 2),
      at(h * 0.35, -thick / 2 + 0.005),
      at(crest, -thick * 0.4),
      at(crest, thick * 0.4),
      at(h * 0.35, thick / 2 - 0.005),
      at(-0.3, thick / 2),
    ];
  });
  for (let i = 0; i < bays; i++)
    for (let k = 0; k < 5; k++)
      flat(stone, [rows[i + 1]![k]!, rows[i]![k]!, rows[i]![k + 1]!, rows[i + 1]![k + 1]!]);
  flat(stone, rows[0]!);
  flat(stone, rows[bays]!.toReversed());

  // Coping stones on edge, leaning on each other.
  const lean = jitter(luck) * 0.06;
  let x = -half;
  while (x < half - 0.08) {
    const wide = Math.min(0.2 + luck() * 0.14, half - x);
    // Some stand a little lower than others.
    const drop = luck() * 0.045;
    const high = cope - drop + jitter(luck) * 0.01;
    const mid = x + wide / 2;
    lump(
      stone,
      [mid, mid * tan + h - drop - high / 2 + 0.01, jitter(luck) * 0.015],
      [wide * 0.94, high, thick * (0.8 + luck() * 0.12)],
      luck,
      { rough: 0.045, lean: lean + jitter(luck) * 0.025, turn: jitter(luck) * 0.14, slope: tan },
    );
    x += wide;
  }
  for (let i = 0; i < 3; i++) {
    const at = jitter(luck) * (half - 0.3);
    const size = 0.13 + luck() * 0.1;
    const z = (luck() < 0.5 ? -1 : 1) * (thick / 2 + size * 0.45);
    lump(stone, [at, at * tan + size * 0.2, z], [size * 1.3, size * 0.7, size], luck, {
      turn: luck() * 3,
    });
  }

  const far = job.of("rubble", "far");
  const end = (at: number): V3[] => [
    [at, at * tan - 0.3, -thick / 2],
    [at, at * tan + h, -thick * 0.4],
    [at, at * tan + h, thick * 0.4],
    [at, at * tan - 0.3, thick / 2],
  ];
  const [a, b] = [end(-half), end(half)];
  for (let k = 0; k < 3; k++) flat(far, [b[k]!, a[k]!, a[k + 1]!, b[k + 1]!]);
  flat(far, a);
  flat(far, b.toReversed());
}

/** Rubble with big dressed stones at the four edges. */
function block(job: Job, { size: [w, h, d] }: Piece): void {
  const stone = job.of("rubble");
  const { luck } = job;
  box(stone, [0, h / 2, 0], [w - 0.05, h - 0.02, d - 0.05], 0);
  box(job.of("rubble", "far"), [0, h / 2, 0], [w, h, d], 0);
  const courses = Math.max(1, Math.min(9, Math.round(h / 0.36)));
  const rise = h / courses;
  for (let c = 0; c < courses; c++)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const long = (c + (sx * sz > 0 ? 1 : 0)) % 2 === 0;
        const a = Math.min(long ? 0.55 : 0.32, w / 2);
        const b = Math.min(long ? 0.32 : 0.55, d / 2);
        lump(
          stone,
          [sx * (w / 2 - a / 2 + 0.004), (c + 0.5) * rise, sz * (d / 2 - b / 2 + 0.004)],
          [a, rise - 0.025, b],
          luck,
          { rough: 0.018 },
        );
      }
}

/** A ring of single stones under a small slate roof, with windlass and bucket. */
function well(job: Job, { size: [w, h] }: Piece): void {
  const stone = job.of("rubble");
  const wood = job.of("timber");
  const iron = job.of("iron");
  const { luck } = job;
  const r = w / 2;
  const thick = 0.22;
  const rim = 0.8;
  for (let course = 0; course < 3; course++)
    for (let i = 0; i < 10; i++) {
      const a = ((i + course * 0.5) / 10) * Math.PI * 2;
      const mid = r - thick / 2 - 0.01;
      lump(
        stone,
        [Math.sin(a) * mid, (course + 0.5) * (rim / 3), Math.cos(a) * mid],
        [mid * 0.66, rim / 3 - 0.008, thick],
        luck,
        { turn: a, rough: 0.02 },
      );
    }
  const water = Array.from({ length: 10 }, (_, i): V3 => {
    const a = (i / 10) * Math.PI * 2;
    return [Math.sin(a) * (r - thick), 0.3, Math.cos(a) * (r - thick)];
  });
  flat(job.of("glass"), water);
  const post = r - 0.04;
  for (const x of [-post, post]) bar(wood, [x, 0.3, 0], [x, h - 0.3, 0], 0.11, 0.11, 0.015);
  const eave = h - 0.45;
  const slate = job.of("slate");
  for (const side of [-1, 1]) {
    const at = (x: number, t: number, lift = 0): V3 => [
      x,
      h - (h - eave) * t + lift,
      side * r * 0.75 * t,
    ];
    // Three courses of slates, each over the one below.
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 4; i++) {
        const [x0, x1] = [-r - 0.08 + (i * (w + 0.16)) / 4, -r - 0.08 + ((i + 1) * (w + 0.16)) / 4];
        const low = (k + 1) / 3 + luck() * 0.03;
        const corners = [
          at(x0, low, 0.03),
          at(x1 - 0.01, low, 0.02 + luck() * 0.012),
          at(x1 - 0.01, k / 3, 0),
          at(x0, k / 3, 0),
        ];
        const top = side < 0 ? corners.toReversed() : corners;
        flat(slate, top);
        flat(
          slate,
          top.toReversed().map((p) => add(p, [0, -0.015, 0])),
        );
      }
  }
  bar(wood, [-r - 0.08, h - 0.01, 0], [r + 0.08, h - 0.01, 0], 0.09, 0.07);
  for (const x of [-post, post])
    for (const side of [-1, 1])
      bar(wood, [x, h - 0.05, 0], [x, eave - 0.04, side * r * 0.72], 0.05, 0.06);
  const axle = 1.35;
  pole(wood, [-post, axle, 0], [post, axle, 0], 0.075, 0.075, 9, luck);
  pole(iron, [post, axle, 0], [post + 0.1, axle, 0], 0.016, 0.016, 5, luck);
  pole(iron, [post + 0.09, axle, 0], [post + 0.09, axle - 0.2, 0], 0.014, 0.014, 5, luck);
  pole(iron, [post + 0.09, axle - 0.2, 0], [post + 0.17, axle - 0.2, 0], 0.018, 0.018, 5, luck);
  timber.rope(job.of("rope"), [0.02, axle, -0.08], [0.02, 1.05, -0.08], 0, 1, luck);
  const planks = job.of("planks");
  planks.stock.lathe(
    [0.02, 0.8, -0.08],
    [
      [0, 0],
      [0, 0.1],
      [0.2, 0.13],
      [0.19, 0.11],
      [0.03, 0.09],
      [0.03, 0],
    ],
    10,
    planks.size,
  );
  for (const x of [-0.11, 0.11])
    pole(iron, [0.02 + x, 0.99, -0.08], [0.02, 1.06, -0.08], 0.007, 0.007, 4, luck, false);
}

/** Style 0: worn slabs of stone. Style 1: treads on two stringers. Up towards -z, as `steps` in kit.rs. */
function steps(job: Job, { size: [w, h, d], style }: Piece): void {
  const { luck } = job;
  const n = Math.max(1, Math.ceil(h / 0.32));
  const [rise, run] = [h / n, d / n];
  if (style === 1) {
    const boards = job.of("planks");
    const wood = job.of("timber");
    for (let i = 0; i < n; i++) {
      const y = rise * (i + 1) - 0.03;
      const z = -run * (i + 0.5);
      bar(boards, [-w / 2, y, z], [w / 2, y - luck() * 0.01, z], run + 0.02, 0.055, 0.012);
    }
    for (const x of [-w / 2 + 0.09, w / 2 - 0.09])
      bar(wood, [x, -0.05, -0.05], [x, h - 0.17, -d + run * 0.3], 0.07, 0.24, 0.012);
    return;
  }
  const stone = job.of("rubble");
  for (let i = 0; i < n; i++) {
    const top = rise * (i + 1);
    const slabs = Math.max(1, Math.round(w / 0.8));
    let x = -w / 2;
    for (let k = 0; k < slabs; k++) {
      const to = k === slabs - 1 ? w / 2 : -w / 2 + ((k + 1 + jitter(luck) * 0.2) * w) / slabs;
      lump(
        stone,
        [(x + to) / 2, (top - 0.2) / 2, -run * (i + 0.5)],
        [to - x - 0.008, top + 0.2, run + 0.015],
        luck,
        { rough: 0.022 },
      );
      x = to;
    }
  }
}

/** Where a brace meets a leg of the tripod. */
const braced = (foot: V3): V3 => [foot[0] * 0.65, 0.75, foot[2] * 0.65];

/** The foot of the mirror: plinth, tripod and a small brass plate. */
function heliograph(job: Job, { size: [w, h, d] }: Piece): void {
  const stone = job.of("rubble");
  const wood = job.of("timber");
  const { luck } = job;
  const plinth = 0.4;
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      lump(stone, [(x * w) / 4, 0.14, (z * d) / 4], [w / 2 - 0.01, 0.28, d / 2 - 0.01], luck);
  lump(stone, [0, 0.34, 0], [w * 0.9, 0.12, d * 0.9], luck, { rough: 0.02 });
  const legs = [0, 1, 2].map((i): V3 => {
    const a = (i / 3) * Math.PI * 2;
    return [Math.sin(a) * w * 0.34, plinth - 0.02, Math.cos(a) * d * 0.34];
  });
  const far = job.of("timber", "far");
  legs.forEach((foot, i) => {
    const head: V3 = [foot[0] * 0.2, h - 0.06, foot[2] * 0.2];
    bar(wood, foot, head, 0.09, 0.09, 0.015);
    bar(far, foot, head, 0.09, 0.09, 0);
    const next = legs[(i + 1) % 3]!;
    bar(wood, braced(foot), braced(next), 0.045, 0.06);
  });
  pole(wood, [0, h - 0.1, 0], [0, h, 0], 0.15, 0.13, 10, luck);
  const iron = job.of("iron");
  pole(iron, [0, h - 0.13, 0], [0, h - 0.1, 0], 0.165, 0.165, 10, luck);
  // The plate on a board at the front.
  const front = -d * 0.27;
  box(wood, [0, 1, front + 0.03], [0.36, 0.25, 0.04], 0.008);
  bar(wood, [0, 1, front + 0.04], [0, 1, 0], 0.06, 0.06);
  box(job.of("brass"), [0, 1, front], [0.3, 0.2, 0.012], 0.004);
  for (const x of [-0.13, 0.13])
    for (const y of [0.92, 1.08])
      pole(iron, [x, y, front - 0.012], [x, y, front], 0.008, 0.008, 5, luck);
  box(job.of("rubble", "far"), [0, plinth / 2, 0], [w, plinth, d], 0);
}

/** Bronze, `size.x` across, its mouth at 0. */
function bell(job: Job, { size: [across] }: Piece): void {
  const bronze = job.of("brass");
  const wood = job.of("timber");
  const iron = job.of("iron");
  const { luck } = job;
  const r = across / 2;
  const turned = (profile: readonly (readonly [number, number])[]) =>
    bronze.stock.lathe(
      [0, 0, 0],
      profile.map(([y, out]) => [y * across, out * r] as const),
      24,
      bronze.size,
    );
  turned([
    [0, 0.9],
    [0, 0.98],
    [0.035, 1],
  ]);
  turned([
    [0.035, 1],
    [0.11, 0.9],
    [0.22, 0.74],
    [0.42, 0.62],
    [0.64, 0.56],
    [0.73, 0.5],
    [0.78, 0.36],
    [0.8, 0],
  ]);
  // Two raised rings.
  for (const [y, out] of [
    [0.16, 0.83],
    [0.62, 0.565],
  ] as const)
    turned([
      [y - 0.012, out],
      [y, out + 0.04],
      [y + 0.012, out - 0.02],
    ]);
  turned([
    [0.74, 0],
    [0.7, 0.42],
    [0.42, 0.52],
    [0.2, 0.66],
    [0, 0.9],
  ]);
  const yoke = 0.98 * across;
  for (const x of [-0.14, 0.14])
    for (const z of [-0.06, 0.06])
      bar(
        iron,
        [x * across, 0.77 * across, z * across],
        [x * across * 0.6, yoke, z * across],
        0.045 * across,
        0.045 * across,
        0,
        [0, 0, 1],
      );
  bar(
    wood,
    [-0.68 * across, yoke, 0],
    [0.68 * across, yoke, 0],
    0.22 * across,
    0.2 * across,
    0.04 * across,
  );
  for (const x of [-0.34, 0.34])
    box(iron, [x * across, yoke, 0], [0.05 * across, 0.215 * across, 0.235 * across], 0.005);
  for (const side of [-1, 1])
    pole(
      iron,
      [side * 0.66 * across, yoke, 0],
      [side * 0.76 * across, yoke, 0],
      0.05 * across,
      0.05 * across,
      8,
      luck,
    );
  pole(iron, [0, 0.74 * across, 0], [0, 0.14 * across, 0], 0.018 * across, 0.025 * across, 6, luck);
  iron.stock.lathe(
    [0, 0, 0],
    [
      [-0.02, 0],
      [0.01, 0.06],
      [0.08, 0.085],
      [0.15, 0],
    ].map(([y, out]) => [y! * across, out! * across] as const),
    8,
    iron.size,
  );
}

function basket(job: Job, { size: [w, h] }: Piece): void {
  const wicker = job.of("wicker");
  const r = w / 2;
  const turned = (profile: readonly (readonly [number, number])[]) =>
    wicker.stock.lathe([0, 0, 0], profile, 16, wicker.size);
  const rim = h * 0.72;
  turned([
    [0, 0],
    [0, r * 0.68],
    [rim * 0.5, r * 0.88],
    [rim, r * 0.93],
  ]);
  turned([
    [rim - 0.025, r * 0.92],
    [rim, r],
    [rim + 0.02, r * 0.93],
    [rim, r * 0.86],
  ]);
  turned([
    [rim, r * 0.86],
    [0.03, r * 0.64],
    [0.03, 0],
  ]);
  const arc = (i: number): V3 => {
    const a = (i / 8) * Math.PI;
    return [Math.cos(a) * r * 0.92, rim + Math.sin(a) * (h - rim - 0.015), 0];
  };
  for (let i = 0; i < 8; i++) pole(wicker, arc(i), arc(i + 1), 0.015, 0.015, 5, job.luck, false);
}

/** A clay jar whose lip is glazed. */
function pot(job: Job, { size: [w, h] }: Piece): void {
  const clay = job.of("clay");
  const glaze = job.of("glass");
  const r = w / 2;
  const turned = (tool: Tool, profile: readonly (readonly [number, number])[]) =>
    tool.stock.lathe(
      [0, 0, 0],
      profile.map(([y, out]) => [y * h, out * r] as const),
      18,
      tool.size,
    );
  turned(clay, [
    [0, 0],
    [0, 0.6],
    [0.18, 0.88],
    [0.45, 1],
    [0.68, 0.88],
    [0.82, 0.58],
    [0.88, 0.56],
  ]);
  turned(glaze, [
    [0.88, 0.56],
    [0.96, 0.7],
    [1, 0.68],
    [0.98, 0.54],
    [0.88, 0.46],
  ]);
  turned(clay, [
    [0.88, 0.46],
    [0.6, 0.76],
    [0.2, 0.7],
    [0.08, 0],
  ]);
}

const DRAW: Readonly<Record<number, (job: Job, piece: Piece) => void>> = {
  [PartKind.wall]: wall,
  [PartKind.fence]: timber.fence,
  [PartKind.bench]: timber.bench,
  [PartKind.table]: timber.table,
  [PartKind.barrel]: timber.barrel,
  [PartKind.cart]: timber.cart,
  [PartKind.wood]: timber.logs,
  [PartKind.sheets]: timber.sheets,
  [PartKind.sign]: timber.sign,
  [PartKind.well]: well,
  [PartKind.steps]: steps,
  [PartKind.deck]: timber.deck,
  [PartKind.boat]: timber.boat,
  [PartKind.ladder]: timber.ladder,
  [PartKind.post]: timber.post,
  [PartKind.heliograph]: heliograph,
  [PartKind.bell]: bell,
  [PartKind.beam]: timber.beam,
  [PartKind.block]: block,
  [PartKind.basket]: basket,
  [PartKind.pot]: pot,
  [PartKind.stool]: timber.stool,
  [PartKind.awning]: timber.awning,
};

/** False when the piece is no prop. */
export function drawProp(site: Site, piece: Piece): boolean {
  const draw = DRAW[piece.kind];
  draw?.(jobFor(site, piece), piece);
  return draw !== undefined;
}
