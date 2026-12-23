/** What stands still at the Glasswater and the kit has no shape for. Points are local to the piece: y up, -z ahead. */
import { add, cross, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Piece } from "../kit";
import { bar, box, type Job, jitter, type Name, pole, rope } from "../kit/props-wood";
import { drawMasonry, HIGH_WATER, own } from "./church";

const LAKE = 28;
const FLAT = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;

const mix = (a: V3, b: V3, t: number): V3 => add(a, scale(sub(b, a), t));

/**
 * The spire: slates in courses on a frame that has settled, many of them gone, and a cock that the last wind left
 * bent.
 */
function roof(job: Job, { size: [w, h] }: Piece): void {
  const { luck } = job;
  const half = w / 2;
  const top: V3 = [0.45, h, 0.25];
  const corners: V3[] = [
    [-half, 0, half],
    [half, 0, half],
    [half, 0, -half],
    [-half, 0, -half],
  ];
  const [rows, cols] = [15, 17];
  const slate = job.of("slate");
  const under = job.of("wetTimber" as Name);
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i]!, corners[(i + 1) % 4]!];
    const out = unit(cross(sub(b, a), sub(top, a)));
    // A point of this side, sagged in its middle; `lift` metres off it.
    const at = (u: number, v: number, lift = 0): V3 => {
      const p = mix(mix(a, b, u), top, v);
      const sag = Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 1.3) * Math.PI) * 0.22;
      return add(p, add(scale(out, lift), [0, -sag, 0]));
    };
    // Two holes where the laths show, each side its own.
    const holes = [0, 1].map(() => [
      0.15 + luck() * 0.7,
      0.1 + luck() * 0.55,
      0.06 + luck() * 0.09,
    ]);
    for (let r = 0; r < rows; r++) {
      const [v0, v1] = [r / rows, (r + 1) / rows];
      const n = Math.max(1, Math.round(cols * (1 - v0)));
      const shift = (r % 2) * 0.5;
      for (let c = 0; c <= n; c++) {
        const [u0, u1] = [Math.max(0, (c - shift) / n), Math.min(1, (c + 1 - shift) / n)];
        if (u1 - u0 < 0.01) continue;
        const gone = holes.some(([u, v, size]) => Math.hypot((u0 + u1) / 2 - u!, v0 - v!) < size!);
        if (gone || luck() < 0.025) continue;
        const loose = luck() < 0.05 ? 0.09 + luck() * 0.14 : 0;
        const edge = v0 - loose / h - 0.012;
        const lift = 0.05 + luck() * 0.025;
        const [left, right] = [u0 + 0.004, u1 - 0.004];
        const face = [
          at(left, edge, lift),
          at(right, edge, lift),
          at(right, v1, 0.01),
          at(left, v1, 0.01),
        ];
        const shade = luck() * 3;
        const uv = [
          [shade, 0.5],
          [shade + 0.22, 0.5],
          [shade + 0.22, 0.6],
          [shade, 0.6],
        ] as const;
        slate.stock.face(face, uv);
      }
    }
    // Boards under the slates, and the dark behind them.
    for (let r = 0; r < 10; r++) {
      const [v0, v1] = [r / 10, (r + 0.93) / 10];
      under.stock.face(
        [at(0, v0, -0.02), at(0.5, v0, -0.02), at(0.5, v1, -0.02), at(0, v1, -0.02)],
        FLAT,
      );
      under.stock.face(
        [at(0.5, v0, -0.02), at(1, v0, -0.02), at(1, v1, -0.02), at(0.5, v1, -0.02)],
        FLAT,
      );
    }
    const long = Math.hypot(half, h) / slate.size;
    job.of("slate", "far").stock.face(
      [a, b, top],
      [
        [0, long],
        [w / slate.size, long],
        [w / 2 / slate.size, 0],
      ],
    );
  }
  under.stock.face(corners.toReversed(), FLAT);
  const wood = job.of("timber");
  const iron = job.of("iron");
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i]!, corners[(i + 1) % 4]!];
    bar(wood, a, b, 0.18, 0.24, 0.02);
    bar(iron, a, top, 0.14, 0.1, 0.02);
  }
  // The rod stands, bends, and the cock on it looks at the ground.
  const bend: V3 = [0.5, h + 0.95, 0.3];
  const end: V3 = [1.15, h + 1.45, 0.42];
  for (const level of ["near", "far"] as const) {
    bar(job.of("iron", level), top, bend, 0.09, 0.09, 0);
    bar(job.of("iron", level), bend, end, 0.07, 0.07, 0);
  }
  box(iron, [0.47, h + 0.35, 0.27], [0.24, 0.24, 0.24], 0.1);
  bar(iron, [0.5, h + 0.75, -0.25], [0.5, h + 0.75, 0.85], 0.035, 0.035, 0);
  const cock: V3[] = [
    [-0.42, 0.06, 0],
    [-0.1, -0.02, 0],
    [0.3, 0.12, 0],
    [0.36, 0.34, 0],
    [0.5, 0.36, 0],
    [0.28, 0.46, 0],
    [0.14, 0.24, 0],
    [-0.18, 0.2, 0],
    [-0.5, 0.48, 0],
  ];
  // Turned as the rod is bent.
  const shape = cock.map(([x, y]): V3 => add(end, [x * 0.86 + y * 0.5, y * 0.86 - x * 0.5, 0]));
  for (let i = 2; i < shape.length; i++) {
    iron.stock.face([shape[0]!, shape[i - 1]!, shape[i]!], FLAT.slice(0, 3));
    iron.stock.face([shape[0]!, shape[i]!, shape[i - 1]!], FLAT.slice(0, 3));
  }
}

/** A stake: dark where the lake left it, with a pale crust and a dark line where the lake once stood. */
function stilt(job: Job, { at, size: [w, h] }: Piece): void {
  const { luck } = job;
  const r = w / 2;
  const bands = [
    ["wetTimber", HIGH_WATER - 0.42, 1.08],
    ["crust", HIGH_WATER - 0.12, 1.1],
    ["wetTimber", HIGH_WATER + 0.06, 1.14],
    ["timber", 1e9, 1],
  ] as const;
  let from = 0;
  for (const [name, end, fat] of bands) {
    const to = Math.min(h, end - at[1]);
    if (to - from < 0.01) continue;
    pole(own(job, name, 1.2), [0, from, 0], [0, to, 0], r * fat, r * fat * 0.98, 8, luck);
    from = to;
  }
  pole(own(job, "wetTimber", 1.2, "far"), [0, 0, 0], [0, h, 0], r, r, 4, luck, false);
  // Weed at the water.
  const low = LAKE - at[1];
  if (low < 0.1 || low > h - 0.2) return;
  const weed = job.of("thatchMoss");
  for (let i = 0; i < 9; i++) {
    const a = luck() * 6.3;
    const out: V3 = [Math.sin(a) * r * 1.2, low + 0.1 + luck() * 0.3, Math.cos(a) * r * 1.2];
    bar(weed, out, [out[0] * 1.2, low - 0.15, out[2] * 1.2], 0.05, 0.014, 0);
  }
}

/** A net hung to dry, floats along its head. It never dried: the sun is where it was. */
function net(job: Job, { size: [w, h] }: Piece): void {
  const { luck } = job;
  const wood = job.of("timber");
  const line = job.of("rope");
  for (const x of [-w / 2, w / 2]) pole(wood, [x, -0.2, 0], [x, h + 0.1, 0], 0.06, 0.04, 6, luck);
  pole(wood, [-w / 2, h, 0], [w / 2, h, 0], 0.035, 0.035, 6, luck);
  const hang = (u: number, v: number): V3 => [
    -w / 2 + u * w,
    h - v * (h - 0.35) - Math.sin(u * Math.PI) * v * 0.25,
    Math.sin(u * 11) * 0.09 * v + v * v * 0.18,
  ];
  const [across, down] = [18, 9];
  for (let i = 0; i <= across; i++)
    for (let j = 0; j < down; j++)
      for (const way of [-1, 1]) {
        const to = i + way;
        if (to < 0 || to > across || (i + j) % 2 !== 0) continue;
        bar(line, hang(i / across, j / down), hang(to / across, (j + 1) / down), 0.012, 0.012, 0);
      }
  for (let i = 1; i < 9; i++) {
    const at = hang(i / 9, 0);
    pole(job.of("planks"), at, [at[0] + 0.16, at[1], at[2]], 0.055, 0.055, 6, luck);
  }
}

function bundle(job: Job, { size: [w, h, d] }: Piece): void {
  const { luck } = job;
  const reed = job.of("thatch");
  for (let i = 0; i < 34; i++) {
    const a = luck() * 6.3;
    const r = Math.sqrt(luck());
    const at = (x: number, spread: number): V3 => [
      x,
      h / 2 + Math.sin(a) * r * h * 0.42 * spread,
      Math.cos(a) * r * d * 0.42 * spread,
    ];
    const long = w / 2 + jitter(luck) * 0.14;
    pole(reed, at(-long, 1.15), at(0, 0.6), 0.02, 0.028, 4, luck, false);
    pole(reed, at(0, 0.6), at(long, 1.2), 0.028, 0.012, 4, luck, false);
  }
  const tie = job.of("rope");
  for (const x of [-w / 5, w / 5])
    for (let i = 0; i < 10; i++) {
      const on = (k: number): V3 => [
        x,
        h / 2 + Math.sin(k * 0.628) * h * 0.3,
        Math.cos(k * 0.628) * d * 0.3,
      ];
      bar(tie, on(i), on(i + 1), 0.03, 0.02, 0);
    }
}

/** A basket trap for eels: hoops and rods, its mouth turned in. */
function eels(job: Job, { size: [w, h] }: Piece): void {
  const wicker = job.of("wicker");
  const radius = (t: number): number =>
    (h / 2) * (t > 0.82 ? 1 - (t - 0.82) * 3.6 : 0.62 + t * 0.46);
  const at = (t: number, k: number): V3 => {
    const a = (k / 12) * Math.PI * 2;
    return [-w / 2 + t * w, h / 2 + Math.sin(a) * radius(t), Math.cos(a) * radius(t)];
  };
  for (let k = 0; k < 12; k++)
    for (let i = 0; i < 6; i++) bar(wicker, at(i / 6, k), at((i + 1) / 6, k), 0.022, 0.014, 0);
  for (const t of [0, 0.3, 0.6, 0.82, 1])
    for (let k = 0; k < 12; k++) bar(wicker, at(t, k), at(t, k + 1), 0.028, 0.02, 0);
}

/** Reed standing in the shallows, last year's and this year's, which is the same. */
function reeds(job: Job, { size: [w, h, d] }: Piece): void {
  const { luck } = job;
  const straw = job.of("thatch");
  const green = job.of("thatchMoss");
  for (let i = 0; i < 150; i++) {
    const [x, z] = [jitter(luck) * (w / 2), jitter(luck) * (d / 2)];
    const tall = h * (0.55 + luck() * 0.5);
    const lean: V3 = [x + jitter(luck) * 0.35, tall, z + jitter(luck) * 0.35];
    const wide = 0.018 + luck() * 0.018;
    const blade: V3[] = [[x - wide, 0, z], [x + wide, 0, z], lean];
    const uv = [
      [0, 0],
      [0.1, 0],
      [0.05, 1],
    ] as const;
    const tool = i % 3 === 0 ? green : straw;
    tool.stock.face(blade, uv);
    tool.stock.face(blade.toReversed(), uv);
    if (i % 17 === 0)
      pole(own(job, "wetTimber", 1.2), [lean[0], tall - 0.22, lean[2]], lean, 0.035, 0.03, 5, luck);
  }
}

/** The eel weir: wattle between stakes, under a coping of thatch that sheds rain that never comes. */
function weir(job: Job, { at, size: [long, h] }: Piece): void {
  const { luck } = job;
  const wood = job.of("timber");
  const wicker = job.of("wicker");
  // Its length is local x.
  const n = Math.round(long / 0.9);
  for (let i = 0; i <= n; i++) {
    const x = -long / 2 + (i * long) / n;
    pole(wood, [x, 0, 0], [x, h + 0.1, 0], 0.07, 0.05, 6, luck);
  }
  const bottom = Math.max(0, LAKE - 0.2 - at[1]);
  for (let y = bottom; y < h; y += 0.11)
    for (let i = 0; i < n; i++) {
      const side = (i + Math.round(y / 0.11)) % 2 === 0 ? 0.06 : -0.06;
      const x = -long / 2 + (i * long) / n;
      const next = x + long / n;
      bar(wicker, [x, y, -side], [(x + next) / 2, y + jitter(luck) * 0.015, side], 0.03, 0.1, 0);
      bar(wicker, [(x + next) / 2, y + jitter(luck) * 0.015, side], [next, y, -side], 0.03, 0.1, 0);
    }
  box(job.of("wicker", "far"), [0, (h + bottom) / 2, 0], [long, h - bottom, 0.14], 0);
  for (const level of ["near", "far"] as const) {
    const thatch = job.of("thatch", level);
    for (const side of [-1, 1]) {
      const points: V3[] = [
        [-long / 2, h, side * 1.15],
        [long / 2, h, side * 1.15],
        [long / 2, h + 0.42, 0],
        [-long / 2, h + 0.42, 0],
      ];
      const face = side > 0 ? points : points.toReversed();
      thatch.stock.sheet(face, [1, 0, 0], [0, 0.34, -side * 0.94], thatch.size);
      thatch.stock.sheet(face.toReversed(), [1, 0, 0], [0, 0.34, -side * 0.94], thatch.size);
    }
  }
}

/** A roof of which only the ridge is out of the water. */
function sunk(job: Job, { size: [w, h, d] }: Piece): void {
  for (const level of ["near", "far"] as const) {
    const slate = job.of("slate", level);
    for (const side of [-1, 1]) {
      const points: V3[] = [
        [-w / 2, -h, side * (d / 2 + 0.6)],
        [w / 2, -h, side * (d / 2 + 0.6)],
        [w / 2, 0.08, 0],
        [-w / 2, 0.08, 0],
      ];
      slate.stock.sheet(
        side > 0 ? points : points.toReversed(),
        [1, 0, 0],
        [0, 0.7, -side * 0.7],
        slate.size,
      );
    }
    bar(job.of("rubble", level), [-w / 2, 0, 0], [w / 2, 0, 0], 0.3, 0.14, 0.03);
  }
  const moss = job.of("thatchMoss");
  for (let i = 0; i < 14; i++) {
    const x = jitter(job.luck) * (w / 2 - 0.3);
    const z = jitter(job.luck) * 0.7;
    box(moss, [x, -Math.abs(z) * 0.95 - 0.02, z], [0.2 + job.luck() * 0.4, 0.07, 0.25], 0.03);
  }
}

/** Style bits 4-5 = 1: a pier that fell, in its drums. Else a grave slab that leans. */
function slab(job: Job, { size: [w, h, d], style }: Piece): void {
  const { luck } = job;
  const stone = own(job, "stone", 0.8);
  if (((style >> 4) & 3) === 1) {
    const drum = own(job, "ashlar");
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / 5;
      const [y, z] = [h / 2 + jitter(luck) * 0.04, jitter(luck) * 0.09];
      pole(drum, [x - w / 10 + 0.03, y, z], [x + w / 10 - 0.03, y, z], h / 2, h / 2, 12, luck);
    }
    return;
  }
  const kind = style >> 6;
  const lean = 0.12 * (kind - 1.5);
  const top: V3 = [lean * 0.4, h * 0.95, lean];
  bar(stone, [0, -0.1, 0], top, w, d, 0.04, [0, 0, 1]);
  if (kind % 2 === 0)
    pole(
      stone,
      [top[0], top[1], top[2] - d / 2],
      [top[0], top[1], top[2] + d / 2],
      w / 2,
      w / 2,
      14,
      luck,
    );
  box(job.of("thatchMoss"), [w * 0.2, 0.08, d], [w * 0.7, 0.16, 0.2], 0.05);
}

function plate(job: Job, { size: [w, h] }: Piece): void {
  const brass = job.of("brass");
  box(brass, [0, 0, 0], [w, h, 0.03], 0.006);
  for (let i = 0; i < 4; i++)
    box(
      job.of("iron"),
      [0, h * (0.28 - i * 0.18), -0.02],
      [w * (0.75 - (i % 2) * 0.2), 0.022, 0.008],
      0,
    );
}

/** What the ferry has lain on for twenty-three years, and the furrow it will make. */
function rollers(job: Job, { size: [w, h, d] }: Piece): void {
  const wood = job.of("timber");
  for (let i = 0; i < 5; i++) {
    const x = -w / 2 + 0.4 + (i * (w - 0.8)) / 4;
    pole(wood, [x, h / 2, -d / 2], [x, h / 2, d / 2], h / 2, h / 2, 10, job.luck);
  }
  for (const z of [-0.8, 0.8]) {
    box(job.of("planks"), [-3.5, 0.03, z], [8, 0.08, 0.28], 0.02);
    for (let i = 0; i < 4; i++)
      pole(
        wood,
        [-4.6 - i * 3.1, 0.1, -d / 2],
        [-4.6 - i * 3.1, 0.1, d / 2],
        0.13,
        0.13,
        8,
        job.luck,
      );
  }
}

function bed(job: Job, { size: [w, h, d] }: Piece): void {
  const wood = job.of("planks");
  box(wood, [0, h * 0.5, 0], [w, 0.12, d], 0.02);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      box(job.of("timber"), [(x * w) / 2, h * 0.45, (z * d) / 2], [0.1, h * 0.9, 0.1], 0.015);
  box(wood, [w / 2, h, 0], [0.07, 0.6, d], 0.02);
  box(job.of("linen"), [0, h * 0.72, 0], [w - 0.14, 0.18, d - 0.1], 0.07);
  // Thrown back, as somebody left it.
  box(job.of("cloth"), [-w * 0.2, h * 0.93, 0.03], [w * 0.55, 0.09, d - 0.04], 0.04);
}

/** A floor of boards on one pole, with reed hung round its edge: a hide, or a mooring head. */
function cap(job: Job, { size: [w, h, d] }: Piece): void {
  const { luck } = job;
  const boards = job.of("planks");
  const wood = job.of("timber");
  const n = Math.round(w / 0.27);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    bar(boards, [x, h - 0.04, -d / 2], [x, h - 0.04 - luck() * 0.01, d / 2], w / n - 0.012, 0.07);
  }
  for (const s of [-1, 1]) {
    bar(wood, [-w / 2, h - 0.15, (s * d) / 2.4], [w / 2, h - 0.15, (s * d) / 2.4], 0.14, 0.16);
    bar(wood, [(s * w) / 2.6, 0.05, 0], [0, -0.7, 0], 0.1, 0.1);
    bar(wood, [0, 0.05, (s * d) / 2.6], [0, -0.7, 0], 0.1, 0.1);
  }
  const reed = job.of("thatch");
  for (let i = 0; i < 160; i++) {
    const t = i / 40;
    const side = Math.floor(t);
    const u = (t - side - 0.5) * w;
    const at = (y: number): V3 =>
      side % 2 === 0 ? [u, y, (side - 1) * (d / 2)] : [(side - 2) * (w / 2), y, u];
    bar(reed, at(h - 0.08), at(-0.1 - luck() * 0.3), 0.05, 0.02, 0);
  }
  box(job.of("planks", "far"), [0, h / 2, 0], [w, h, d], 0);
}

/** The arch that broke: voussoirs out from the pier, the last one hanging low. */
function arm(job: Job, { size: [long, h, d] }: Piece): void {
  const { luck } = job;
  const stone = own(job, "stone", 0.9);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const x = -long / 2 + ((i + 0.5) * long) / n;
    box(
      stone,
      [x, h / 2 + jitter(luck) * 0.03, 0],
      [long / n - 0.02, h, d + jitter(luck) * 0.04],
      0.03,
    );
    box(
      job.of("rubble"),
      [x, -0.12 - (n - i) * 0.04, 0],
      [long / n - 0.04, 0.24 + (n - i) * 0.08, d * 0.8],
      0.04,
    );
  }
  box(job.of("thatchMoss"), [0, h + 0.02, 0], [long * 0.6, 0.07, d * 0.7], 0.03);
  rope(job.of("rope"), [long / 2 - 0.25, 0, 0], [long / 2 - 0.25, -0.7, 0], 0, 1, luck);
  box(job.of("rubble", "far"), [0, h / 2, 0], [long, h, d], 0);
}

function headstock(job: Job, { size: [w, h, d] }: Piece): void {
  for (const level of ["near", "far"] as const)
    box(job.of("timber", level), [0, 0, 0], [w, h, d], 0.03);
  for (const x of [-0.5, 0.5, -w / 2 + 0.7, w / 2 - 0.7])
    box(job.of("iron"), [x, 0, 0], [0.07, h + 0.02, d + 0.02], 0.004);
}

/** By `look` in glasswater.rs: the style's first four bits, and for gear the next four. */
export function drawOwn(job: Job, piece: Piece, masonry: readonly Piece[]): void {
  const what = piece.style & 15;
  const gear = [net, bundle, eels];
  const draws = [
    reeds,
    () => drawMasonry(job, piece, masonry),
    roof,
    stilt,
    gear[(piece.style >> 4) & 15],
    undefined,
    weir,
    sunk,
    slab,
    undefined,
    plate,
    rollers,
    bed,
    cap,
    arm,
    headstock,
  ];
  draws[what]?.(job, piece);
}
