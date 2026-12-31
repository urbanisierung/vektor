/** Furniture of the whole town: walls, doors, lamps, shelves full of lost things. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { Chance } from "../core/chance";
import { type Draw, type Kit, Model } from "./kit";

export const SERIF = "Georgia, 'Times New Roman', serif";
/** A wall that faces us, with holes: x of the middle, width, from what height, how high. */
// prettier-ignore
export function wall(m: Model, mat: MaterialId, x0: number, x1: number, z: number, high: number, holes: readonly (readonly [number, number, number, number])[] = [], thick = 0.24, y = 0): void {
  let x = x0;
  const put = (a: number, b: number, low: number, top: number): void => {
    if (b - a > 0.005 && top - low > 0.005) m.box(mat, (a + b) / 2, y + low, z - thick / 2, b - a, top - low, thick);
  };
  for (const [hx, w, low, h] of [...holes].toSorted((p, q) => p[0] - q[0])) {
    put(x, hx - w / 2, 0, high);
    put(hx - w / 2, hx + w / 2, 0, low);
    put(hx - w / 2, hx + w / 2, low + h, high);
    x = hx + w / 2;
  }
  put(x, x1, 0, high);
}
/** A wall at the side, seen from inside. */
// prettier-ignore
export function side(m: Model, mat: MaterialId, x: number, z0: number, z1: number, high: number, holes: readonly (readonly [number, number, number, number])[] = [], thick = 0.24): void {
  const away = x < 0 ? -1 : 1;
  let z = z0;
  const put = (a: number, b: number, low: number, top: number): void => {
    if (b - a > 0.005 && top - low > 0.005) m.box(mat, x + (away * thick) / 2, low, (a + b) / 2, thick, top - low, b - a);
  };
  for (const [hz, w, low, h] of [...holes].toSorted((p, q) => p[0] - q[0])) {
    put(z, hz - w / 2, 0, high);
    put(hz - w / 2, hz + w / 2, 0, low);
    put(hz - w / 2, hz + w / 2, low + h, high);
    z = hz + w / 2;
  }
  put(z, z1, 0, high);
}
export interface DoorLook {
  w?: number;
  h?: number;
  wood: MaterialId;
  frame: MaterialId;
  /** What one sees through the upper half. */
  pane?: MaterialId;
  arch?: boolean;
}
/** A door that stands at 0, 0, 0 and faces us. */
export function door(kit: Kit, { w = 1.25, h = 2.35, wood, frame, pane: glass, arch }: DoorLook): Model {
  const m = new Model();
  m.box(frame, -w / 2 - 0.09, 0, 0.02, 0.18, h + 0.16, 0.3, 0.03);
  m.box(frame, w / 2 + 0.09, 0, 0.02, 0.18, h + 0.16, 0.3, 0.03);
  m.box(frame, 0, h, 0.02, w + 0.5, 0.2, 0.34, 0.04);
  if (arch) m.cut(frame, 0, h + 0.18, 0.02, Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * Math.PI) * (w / 2 + 0.2), Math.sin((i / 16) * Math.PI) * 0.42] as const), 0.26); // prettier-ignore
  const split = glass ? h * 0.42 : h * 0.5;
  m.box(wood, 0, 0, 0, w, split - 0.05, 0.08);
  m.box(wood, 0, 0.14, 0.05, w * 0.72, split - 0.34, 0.04, 0.015);
  if (glass) {
    for (const s of [-1, 1]) m.box(wood, s * (w / 2 - 0.09), split - 0.05, 0, 0.18, h - split + 0.05, 0.08);
    m.box(wood, 0, split - 0.05, 0, w, 0.16, 0.09);
    m.box(wood, 0, h - 0.16, 0, w, 0.16, 0.08);
    m.box(wood, 0, split, 0, 0.045, h - split, 0.07);
    m.box(wood, 0, split + (h - split) * 0.55, 0, w, 0.045, 0.07);
    m.box(glass, 0, split + 0.05, -0.02, w - 0.3, h - split - 0.2, 0.02);
  } else {
    m.box(wood, 0, split - 0.05, 0, w, h - split + 0.05, 0.08);
    m.box(wood, 0, split + 0.1, 0.05, w * 0.72, h - split - 0.28, 0.04, 0.015);
  }
  m.ball(kit.brass(), w / 2 - 0.13, h * 0.45, 0.1, 0.052, [1, 1, 1], 10);
  return m;
} // prettier-ignore
/** A window at 0, 0, 0: its lower middle. */
// prettier-ignore
export function pane(frame: MaterialId, glass: MaterialId, w: number, h: number, across = 2, up = 3): Model {
  const m = new Model();
  m.box(glass, 0, 0, -0.04, w, h, 0.02);
  for (const s of [-1, 1]) m.box(frame, s * (w / 2 + 0.05), -0.05, 0, 0.12, h + 0.1, 0.16, 0.02);
  m.box(frame, 0, h, 0, w + 0.3, 0.14, 0.2, 0.03);
  m.box(frame, 0, -0.12, 0.05, w + 0.36, 0.12, 0.32, 0.03);
  for (let i = 1; i < across; i++) m.box(frame, -w / 2 + (w * i) / across, 0, 0, 0.045, h, 0.07);
  for (let i = 1; i < up; i++) m.box(frame, 0, (h * i) / up, 0, w, 0.045, 0.07);
  return m;
}
/** A lamp on a wire or a rod: a shade like a bell. Zero is the bulb. */
export function hanging(kit: Kit, colour: number, long: number, size = 1, glow = 9): Model {
  const m = new Model();
  const shade = kit.of("metal", colour, { roughness: 0.8 });
  m.pipe(kit.plain(0x1c1a1e, 0.6), [[0, 0.2 * size, 0], [0, long, 0]], 0.013, 6);
  m.turned(shade, 0, 0, 0, [[-0.02, 0.33 * size], [-0.02, 0.345 * size], [0.05 * size, 0.27 * size], [0.13 * size, 0.12 * size], [0.22 * size, 0.06 * size], [0.27 * size, 0.01]], 22); // prettier-ignore
  m.turned(kit.plain(0xfff2d8, 0.8), 0, 0, 0, [[0.12 * size, 0.1 * size], [0.04 * size, 0.25 * size], [-0.02, 0.325 * size]], 22); // prettier-ignore
  m.ball(kit.glow(0xffc878, glow), 0, 0.01, 0, 0.07 * size, [1, 1.1, 1], 10);
  return m;
} // prettier-ignore
export function jar(kit: Kit, r: number, h: number, inside?: MaterialId, lid = 0xb8863a): Model {
  const m = new Model();
  m.turned(kit.glass(0xd8ecf0, 0.28), 0, 0, 0, [[0, 0.01], [0, r * 0.94], [0.02, r], [h * 0.76, r], [h * 0.86, r * 0.78], [h * 0.9, r * 0.78]], 16); // prettier-ignore
  m.turned(kit.of("metal", lid), 0, h * 0.88, 0, [[0, 0.01], [0, r * 0.86], [h * 0.12, r * 0.86], [h * 0.14, r * 0.7], [h * 0.14, 0.01]], 16); // prettier-ignore
  if (inside !== undefined) m.ball(inside, 0, h * 0.4, 0, r * 0.62, [1, 1.05, 1], 12);
  return m;
}
export function carton(
  kit: Kit,
  w: number,
  h: number,
  d: number,
  hex = 0xb88a58,
  label = true,
): Model {
  // prettier-ignore
  const m = new Model();
  m.box(kit.of("paper", hex), 0, 0, 0, w, h, d, 0.012);
  const cord = kit.plain(0x8a5a34, 0.9);
  m.box(cord, 0, -0.002, 0, 0.018, h + 0.01, d + 0.014);
  m.box(cord, 0, -0.002, 0, w + 0.014, h + 0.01, 0.018);
  if (label) m.box(kit.of("paper", 0xf6ecd4), w * 0.2, h * 0.3, d / 2, w * 0.36, h * 0.34, 0.012);
  return m;
}
export function suitcase(kit: Kit, w: number, h: number, d: number, hex: number): Model {
  const m = new Model();
  m.box(kit.of("cloth", hex), 0, 0, 0, w, h, d, 0.03);
  const strap = kit.plain(0x5a3a22, 0.6);
  for (const s of [-1, 1]) {
    m.box(strap, s * w * 0.28, -0.004, 0, 0.045, h + 0.012, d + 0.016);
    for (const t of [-1, 1]) for (const y of [0.01, h - 0.07]) m.box(kit.brass(), s * (w / 2 - 0.028), y, t * (d / 2 - 0.02), 0.07, 0.06, 0.05); // prettier-ignore
  }
  m.pipe(strap, [[-0.08, h, 0], [-0.07, h + 0.05, 0], [0.07, h + 0.05, 0], [0.08, h, 0]], 0.014, 6);
  return m;
} // prettier-ignore
/** Board after board with whatever people lose. Zero is the lower middle. */
// prettier-ignore
export function shelves(kit: Kit, w: number, h: number, boards: number, seed: number, full = 0.9, wood = 0x8a5a38, keep: readonly (readonly [board: number, x: number, w: number])[] = []): Model {
  const m = new Model();
  const c = new Chance(seed);
  const oak = kit.of("wood", wood);
  const d = 0.55;
  for (const s of [-1, 1]) m.box(oak, (s * w) / 2, 0, 0, 0.08, h, d, 0.01);
  m.box(kit.of("planks", wood - 0x1a1208 > 0 ? 0x5e3d28 : wood), 0, 0, -d / 2, w, h, 0.04);
  const tints = [0xc8433a, 0x2f7a78, 0xe0a030, 0x4a6a9a, 0x8a4a6a, 0x5a8a4a, 0xd87a4a, 0xe8d8b0, 0x6a5a8a];
  for (let b = 0; b <= boards; b++) {
    const y = (h / boards) * b;
    m.box(oak, 0, y - 0.03, 0, w, 0.05, d + 0.04, 0.008);
    if (b === boards) break;
    const room = h / boards - 0.14;
    let x = -w / 2 + 0.1;
    while (x < w / 2 - 0.2) {
      const wide = 0.14 + c.next() * 0.3;
      const mid = x + wide / 2;
      if (mid + wide / 2 > w / 2 - 0.06) break;
      const free = keep.some(([kb, kx, kw]) => kb === b && Math.abs(kx - mid) < (kw + wide) / 2);
      x += wide + 0.03;
      if (free || c.next() > full) continue;
      const tint = tints[c.below(tints.length)]!;
      const kind = c.below(9);
      const tall = Math.min(room, 0.2 + c.next() * 0.28);
      const yy = y + 0.02;
      if (kind < 2) m.add(carton(kit, wide * 0.95, tall, 0.34, c.next() < 0.5 ? 0xb88a58 : tint), mid, yy, 0, (c.next() - 0.5) * 0.3);
      else if (kind === 2) {
        for (let i = 0; i < Math.floor(wide / 0.05); i++) m.box(kit.of("paper", tints[c.below(tints.length)]!), x - wide + i * 0.05 - 0.005, yy, 0.02, 0.042, tall * (0.75 + 0.25 * c.next()), 0.26, 0.005);
      } else if (kind === 3) m.add(jar(kit, Math.min(0.12, wide * 0.4), tall * 0.9, kit.glow(tint, 0.7)), mid, yy, 0.05);
      else if (kind === 4) m.add(suitcase(kit, wide, tall * 0.9, 0.24, tint), mid, yy, 0, (c.next() - 0.5) * 0.4);
      else if (kind === 5) {
        // A hat.
        m.turned(kit.of("cloth", tint), mid, yy, 0.02, [[0, 0.01], [0, wide * 0.52], [0.018, wide * 0.5], [0.02, wide * 0.32], [0.13, wide * 0.29], [0.15, 0.01]], 16);
      } else if (kind === 6) {
        // Boots, one of them.
        m.box(kit.plain(0x4a2f22, 0.5), mid, yy, 0, 0.1, tall * 0.8, 0.12, 0.03).box(kit.plain(0x4a2f22, 0.5), mid, yy, 0.09, 0.1, 0.09, 0.2, 0.03);
      } else if (kind === 7) {
        // A bear.
        const fur = kit.of("cloth", 0xb07a48);
        m.ball(fur, mid, yy + 0.09, 0, 0.09, [1, 1.05, 0.9], 10).ball(fur, mid, yy + 0.225, 0.01, 0.07, [1, 1, 1], 10);
        for (const s of [-1, 1]) m.ball(fur, mid + s * 0.055, yy + 0.285, 0, 0.026, [1, 1, 0.7], 7).ball(fur, mid + s * 0.09, yy + 0.12, 0.05, 0.032, [1, 1, 1.3], 7).ball(fur, mid + s * 0.05, yy + 0.03, 0.09, 0.036, [1, 1, 1.4], 7).ball(kit.plain(0x17120f, 0.2), mid + s * 0.027, yy + 0.24, 0.075, 0.01, [1, 1, 1], 6);
      } else {
        m.turned(kit.of("metal", tint), mid, yy, 0, [[0, 0.01], [0, 0.07], [0.02, 0.075], [0.04, 0.02], [tall * 0.6, 0.02], [tall * 0.6, wide * 0.36], [tall * 0.95, wide * 0.2], [tall * 0.95, 0.01]], 14);
      }
    }
  }
  return m;
}
export function table(
  m: Model,
  mat: MaterialId,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
): void {
  // prettier-ignore
  m.box(mat, x, y + h - 0.06, z, w, 0.06, d, 0.015);
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(mat, x + a * (w / 2 - 0.08), y, z + b * (d / 2 - 0.08), 0.07, h - 0.05, 0.07, 0.01); // prettier-ignore
  m.box(mat, x, y + h - 0.16, z, w - 0.14, 0.1, d - 0.14);
}
export function roundTable(
  m: Model,
  top: MaterialId,
  foot: MaterialId,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
): void {
  // prettier-ignore
  m.turned(top, x, y, z, [[h - 0.04, 0.01], [h - 0.04, r], [h, r], [h, 0.01]], 28); // prettier-ignore
  m.turned(foot, x, y, z, [[0, 0.01], [0, r * 0.5], [0.04, r * 0.45], [0.1, 0.05], [h - 0.04, 0.05]], 16); // prettier-ignore
}
/** A chair that faces `yaw`. */
export function chair(kit: Kit, wood: number, seat: number, tall = 1.05): Model {
  const m = new Model();
  const w = kit.of("wood", wood);
  for (const a of [-1, 1]) {
    m.box(w, a * 0.2, 0, 0.19, 0.045, 0.45, 0.045);
    m.box(w, a * 0.2, 0, -0.2, 0.045, tall, 0.045);
  }
  m.box(w, 0, 0.41, 0, 0.46, 0.05, 0.46, 0.01);
  m.box(kit.of("cloth", seat), 0, 0.45, 0.01, 0.4, 0.05, 0.4, 0.02);
  m.box(w, 0, tall - 0.14, -0.2, 0.44, 0.12, 0.035, 0.01);
  m.box(w, 0, tall - 0.36, -0.2, 0.44, 0.07, 0.03, 0.01);
  return m;
}
export function lampPost(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  z: number,
  tall = 3,
  hex = 0x26323a,
): void {
  // prettier-ignore
  const iron = kit.of("metal", hex, { roughness: 1 });
  m.turned(iron, x, y, z, [[0, 0.01], [0, 0.19], [0.12, 0.19], [0.2, 0.11], [0.5, 0.075], [0.55, 0.1], [0.6, 0.06], [tall - 0.1, 0.045], [tall - 0.05, 0.1], [tall, 0.12], [tall, 0.01]], 14); // prettier-ignore
  m.turned(kit.glow(0xffc068, 7), x, y + tall, z, [[0.0, 0.01], [0.0, 0.09], [0.3, 0.155], [0.34, 0.01]], 6); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.2832;
    m.pipe(iron, [[x + Math.sin(a) * 0.105, y + tall, z + Math.cos(a) * 0.105], [x + Math.sin(a) * 0.18, y + tall + 0.35, z + Math.cos(a) * 0.18]], 0.012, 5); // prettier-ignore
  }
  m.turned(iron, x, y + tall + 0.34, z, [[0, 0.01], [0, 0.23], [0.05, 0.2], [0.16, 0.07], [0.24, 0.045], [0.3, 0.01]], 12); // prettier-ignore
}
/** A heap: snow, sand, coal. */
export function heap(m: Model, mat: MaterialId, x: number, y: number, z: number, w: number, h: number, d: number, seed = 1): void { // prettier-ignore
  const n = 22;
  const rows: V3[][] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    rows.push(Array.from({ length: n }, (_, k): V3 => {
      const a = (k / n) * 6.2832;
      const wave = 1 + 0.1 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 5 + seed * 2.3);
      const r = Math.cos((t * Math.PI) / 2) ** 0.8 * wave;
      return [x + Math.sin(a) * r * w * 0.5, y + h * Math.sin((t * Math.PI) / 2) ** 1.4 * (1 + 0.08 * Math.sin(a * 2 + seed)), z + Math.cos(a) * r * d * 0.5]; // prettier-ignore
    }));
  }
  m.round(mat).grid(rows, true);
} // prettier-ignore
export function palm(kit: Kit, m: Model, x: number, y: number, z: number, tall: number, seed = 1, pot = 0xb5653a): void { // prettier-ignore
  m.turned(kit.of("plaster", pot), x, y, z, [[0, 0.01], [0, 0.24], [0.4, 0.33], [0.4, 0.37], [0.48, 0.37], [0.48, 0.3], [0.44, 0.01]], 18); // prettier-ignore
  const trunk = kit.of("wood", 0x8a6a44);
  m.pipe(trunk, [[x, y + 0.4, z], [x + 0.05, y + tall * 0.5, z], [x, y + tall, z]], 0.07, 9);
  const leaf = kit.of("leaf", 0x3f8a4a, { translucency: 0.4, roughness: 0.8 });
  for (let i = 0; i < 11; i++) {
    const a = seed + i * 2.4;
    const long = 0.8 + 0.35 * Math.sin(i * 1.7 + seed);
    const rise = 0.5 - (i % 4) * 0.22;
    const rows: V3[][] = Array.from({ length: 9 }, (_, k): V3[] => {
      const t = k / 8;
      const w = 0.13 * Math.sin(Math.min(1, t * 0.95 + 0.06) * Math.PI) + 0.004;
      const r = t * long;
      const h = tall + rise * t * 1.6 - t * t * (0.9 + 0.2 * (i % 3)) * long;
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      return [-1, 0, 1].map((s): V3 => [x + sx * r + sz * w * s, y + h - Math.abs(s) * 0.05, z + sz * r - sx * w * s]); // prettier-ignore
    });
    m.sheet(leaf, rows);
  }
} // prettier-ignore
export function fir(kit: Kit, m: Model, x: number, y: number, z: number, tall: number, snow = true, hex = 0x2f5a48): void { // prettier-ignore
  m.post(kit.of("wood", 0x5a3d28), x, y, z, tall * 0.045, tall * 0.3);
  const green = kit.of("leaf", hex);
  const white = kit.of("snow", 0xffffff);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const [low, r, h] = [tall * (0.16 + t * 0.7), tall * 0.27 * (1 - t * 0.8), tall * 0.32 * (1 - t * 0.35)]; // prettier-ignore
    const ring = (k: number, rr: number): V3[] => Array.from({ length: 18 }, (_, j): V3 => {
      const a = (j / 18) * 6.2832 + i;
      const q = rr * (j % 2 ? 1 : 0.8);
      return [x + Math.sin(a) * q, y + low + k * h - (j % 2 ? 0.06 * tall * (1 - k) * 0.5 : 0), z + Math.cos(a) * q];
    });
    m.flat(green).grid([ring(0.08, r * 0.55), ring(0, r), ring(1, 0.01)], true);
    if (snow) m.flat(white).grid([ring(0.42, r * 0.66), ring(0.46, r * 0.62), ring(1.02, 0.01)], true);
  }
} // prettier-ignore
/** A sign: words in a frame. Lines that begin with "^" are small. */
// prettier-ignore
export const sign = (lines: readonly string[], ink: string, paper: string, frame = ink): Draw => (c, w, h) => {
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = frame;
  c.lineWidth = Math.max(3, h * 0.035);
  c.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
  c.fillStyle = ink;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const size = (h * 0.74) / lines.length;
  lines.forEach((line, i) => {
    const small = line.startsWith("^");
    const text = small ? line.slice(1) : line;
    let px = size * (small ? 0.52 : 0.82);
    c.font = `${small ? "italic " : "bold "}${px}px ${SERIF}`;
    const wide = c.measureText(text).width;
    if (wide > w * 0.84) {
      px *= (w * 0.84) / wide;
      c.font = `${small ? "italic " : "bold "}${px}px ${SERIF}`;
    }
    c.fillText(text, w / 2, h * 0.13 + size * (i + 0.5));
  });
};
/** A clock's face, without hands unless `time` is given in hours. */
export const dial = (time: number | null, paper = "#f7ecd2", ink = "#2a2430"): Draw => (c, w, h) => { // prettier-ignore
  const [x, y, r] = [w / 2, h / 2, w / 2];
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineWidth = r * 0.025;
  c.beginPath();
  c.arc(x, y, r * 0.93, 0, 7);
  c.stroke();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `bold ${r * 0.2}px ${SERIF}`;
  "XII I II III IV V VI VII VIII IX X XI".split(" ").forEach((t, i) => {
    const a = (i / 12) * Math.PI * 2;
    c.save();
    c.translate(x + Math.sin(a) * r * 0.75, y - Math.cos(a) * r * 0.75);
    c.rotate(a);
    c.fillText(t, 0, 0);
    c.restore();
  });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    c.beginPath();
    c.moveTo(x + Math.sin(a) * r * 0.93, y - Math.cos(a) * r * 0.93);
    c.lineTo(x + Math.sin(a) * r * (i % 5 ? 0.89 : 0.86), y - Math.cos(a) * r * (i % 5 ? 0.89 : 0.86));
    c.stroke();
  }
  if (time === null) return;
  c.lineCap = "round";
  for (const [turn, long, wide] of [[time / 12, 0.45, 0.075], [time % 1, 0.7, 0.045]] as const) {
    c.lineWidth = r * wide;
    c.beginPath();
    c.moveTo(x - Math.sin(turn * 6.2832) * r * 0.1, y + Math.cos(turn * 6.2832) * r * 0.1);
    c.lineTo(x + Math.sin(turn * 6.2832) * r * long, y - Math.cos(turn * 6.2832) * r * long);
    c.stroke();
  }
}; // prettier-ignore
/** A clock on a wall: rim and face. */
export function wallClock(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  z: number,
  r: number,
  time: number | null,
  rim = 0x7a4a2a,
): void {
  // prettier-ignore
  m.disc(kit.of("wood", rim), x, y, z + 0.05, r * 1.14, 0.1, 30);
  kit.board(kit.painted(256, 256, dial(time)), x, y, z + 0.112, r * 2, r * 2, 0, 0, true);
}
