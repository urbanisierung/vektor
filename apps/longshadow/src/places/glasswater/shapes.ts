/** What stands still at the Glasswater and the kit has no shape for. Points are local to the piece: y up, -z ahead. */
import type { V3 } from "@vektor/shell";
import type { Piece } from "../kit";
import { bar, box, type Job, jitter, type Name, pole, rope } from "../kit/props-wood";

/** `OLD_LEVEL`: where the lake stood when the posts were driven. */
const OLD_LEVEL = 31;
const LAKE = 28;

/** Materials of this place only, which `Job.of` does not know by name. */
const own = (job: Job, name: string, size: number, level?: "near" | "far") => {
  const tool = job.of(name as Name, level);
  return { stock: tool.stock, size };
};

/** Small stones that stand out of a face, so that no wall is a flat box. `out` is the face's normal axis and sign. */
function proud(job: Job, [w, h, d]: V3, axis: 0 | 2, sign: number, bottom: number): void {
  const across = axis === 0 ? d : w;
  const deep = axis === 0 ? w : d;
  const high = h - bottom;
  if (high < 0.3 || across < 0.3) return;
  const at = (u: number, y: number, out: number): V3 =>
    axis === 0 ? [sign * (deep / 2 + out), y, u] : [u, y, sign * (deep / 2 + out)];
  const dims = (u: number, y: number, out: number): V3 => (axis === 0 ? [out, y, u] : [u, y, out]);
  const { luck } = job;
  const count = Math.round(across * high * 0.75);
  // The west side has been in the sun for twenty-three years, and is pale.
  const stone = axis === 0 && sign < 0 ? own(job, "stone", 0.9) : job.of("rubble");
  for (let i = 0; i < count; i++) {
    const wide = Math.min(across, 0.22 + luck() * 0.4);
    const tall = Math.min(high, 0.14 + luck() * 0.16);
    const u = jitter(luck) * (across / 2 - wide / 2);
    const y = bottom + tall / 2 + luck() * (high - tall);
    box(stone, at(u, y, 0), dims(wide, tall, 0.06 + luck() * 0.05), 0.02);
  }
  // Moss where the afternoon never comes: on the faces that look east, along the top and in the joints.
  if (axis !== 0 || sign < 0) return;
  const moss = job.of("thatchMoss");
  // Cushions that have crept into each other, thickest under the coping.
  for (let i = 0; i < Math.round(across * 1.3); i++) {
    const u = jitter(luck) * (across / 2 - 0.2);
    const y = luck() < 0.6 ? h - 0.08 : bottom + luck() * (high - 0.2);
    for (let k = 0; k < 7; k++) {
      const [wide, tall] = [0.05 + luck() * 0.13, 0.03 + luck() * 0.08];
      const to = Math.max(-across / 2 + wide, Math.min(across / 2 - wide, u + jitter(luck) * 0.28));
      const low = Math.max(bottom, Math.min(h - tall / 2, y - luck() * 0.16));
      box(moss, at(to, low, 0), dims(wide, tall, 0.035 + luck() * 0.05), 0.03);
    }
  }
}

/** Rubble masonry of any size; `size.y` up from its foot, which may lie in the lake. */
function masonry(job: Job, piece: Piece): void {
  const [w, h, d] = piece.size;
  box(job.of("rubble"), [0, h / 2, 0], [w, h, d], 0.04);
  box(job.of("rubble", "far"), [0, h / 2, 0], [w, h, d], 0);
  // Nothing under water is looked at closely.
  const bottom = Math.max(0, LAKE - 0.3 - piece.at[1]);
  for (const sign of [-1, 1]) {
    proud(job, piece.size, 0, sign, bottom);
    proud(job, piece.size, 2, sign, bottom);
  }
}

/** A pyramid of slate that has settled towards the east, with a rod on top. */
function roof(job: Job, { size: [w, h] }: Piece): void {
  const half = w / 2;
  const top: V3 = [0.45, h, 0.25];
  const corners: V3[] = [
    [-half, 0, half],
    [half, 0, half],
    [half, 0, -half],
    [-half, 0, -half],
  ];
  for (const level of ["near", "far"] as const) {
    const slate = job.of("slate", level);
    for (let i = 0; i < 4; i++) {
      const [a, b] = [corners[i]!, corners[(i + 1) % 4]!];
      const long = Math.hypot(half, h) / slate.size;
      slate.stock.face(
        [a, b, top],
        [
          [0, long],
          [w / slate.size, long],
          [w / 2 / slate.size, 0],
        ],
      );
    }
    slate.stock.face(corners.toReversed(), [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ]);
  }
  const wood = job.of("timber");
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i]!, corners[(i + 1) % 4]!];
    bar(wood, a, b, 0.16, 0.22, 0.02);
    bar(job.of("iron"), a, top, 0.1, 0.07, 0);
  }
  for (const level of ["near", "far"] as const)
    bar(job.of("iron", level), top, [0.56, h + 1.5, 0.32], 0.07, 0.07, 0);
  bar(job.of("brass"), [0.55, h + 1.2, -0.1], [0.55, h + 1.3, 0.75], 0.04, 0.16, 0);
}

/** A stake: dark and weedy where the lake once stood, pale above. */
function stilt(job: Job, { at, size: [w, h] }: Piece): void {
  const { luck } = job;
  const old = Math.min(h, Math.max(0, OLD_LEVEL - at[1]));
  const r = w / 2;
  if (old > 0) pole(own(job, "wetTimber", 1.2), [0, 0, 0], [0, old, 0], r * 1.08, r, 8, luck);
  if (old < h) pole(job.of("timber"), [0, old, 0], [0, h, 0], r, r * 0.92, 8, luck);
  pole(own(job, "wetTimber", 1.2, "far"), [0, 0, 0], [0, h, 0], r, r, 4, luck, false);
  if (old <= 0 || old >= h) return;
  const weed = job.of("thatchMoss");
  pole(weed, [0, old - 0.09, 0], [0, old + 0.02, 0], r * 1.3, r * 1.2, 8, luck, false);
  for (let i = 0; i < 6; i++) {
    const a = luck() * 6.3;
    const out: V3 = [Math.sin(a) * r * 1.2, old - 0.05, Math.cos(a) * r * 1.2];
    bar(weed, out, [out[0] * 1.15, old - 0.3 - luck() * 0.5, out[2] * 1.15], 0.05, 0.012, 0);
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
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / 5;
      const [y, z] = [h / 2 + jitter(luck) * 0.04, jitter(luck) * 0.09];
      pole(stone, [x - w / 10 + 0.03, y, z], [x + w / 10 - 0.03, y, z], h / 2, h / 2, 12, luck);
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
export function drawOwn(job: Job, piece: Piece): void {
  const what = piece.style & 15;
  const gear = [net, bundle, eels];
  const draws = [
    reeds,
    masonry,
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
