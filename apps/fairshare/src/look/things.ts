/** Everything that has a size, or minds one. Things are one measure large here and get their size from their matrix. */
import type { MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Tint } from "../core/room";
import { UNIT as U } from "../core/room";
import { type Kit, Model } from "./kit";

export const COLOURS: Readonly<Record<Tint, number>> = {
  red: 0xc23a2b,
  blue: 0x2b6ba6,
  green: 0x3c8c58,
  yellow: 0xe3a828,
  violet: 0x7c5098,
  orange: 0xdd7426,
  white: 0xf1e8d4,
  black: 0x3d383d,
};
const TAU = Math.PI * 2;
const brassOf = (kit: Kit) => kit.of("brass", 0xd2a24c, { metallic: 1 });
type Pair = readonly [number, number];
const turned = (
  m: Model,
  material: Parameters<Model["round"]>[0],
  profile: readonly Pair[],
  n: number,
  at: V3 = [0, 0, 0],
): void =>
  // prettier-ignore
  m.round(material).lathe(profile, n, at, "y");

/** A circle, or an ellipse, that looks along z. */
const ring = (z: number, rx: number, ry = rx, y = 0, n = 24): V3[] =>
  Array.from({ length: n }, (_, i): V3 => [Math.cos((i / n) * TAU) * rx, y + Math.sin((i / n) * TAU) * ry, z]); // prettier-ignore
/** A slice of a finger. */
const slice = (z: number, r: number, y: number): V3[] => ring(z, r, r * 0.95, y, 18);
/** Corners of what owes. */
const corner = (x: number, y: number, z: number): V3 => [x * 0.47, 0.5 + y * 0.47, z * 0.47];
/** A balloon from the ring at its bottom to its crown. */
const silk = (t: number): Pair => {
  const s = Math.sin(t * Math.PI * 0.94 + 0.18 * (1 - t));
  return [t, 0.5 * s ** 0.75 * (1 - 0.32 * (1 - t) ** 3)];
};

/** Parcels: paper in their colour, a ribbon crosswise, brass at the corners. Edge 1, standing on 0. */
export function parcel(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const paper = kit.of("paper", COLOURS[tint]);
  const ribbon = kit.of("leather", tint === "white" ? 0xb98048 : 0xf0e2c0);
  const brass = brassOf(kit);
  m.flat(paper).box([0, 0.5, 0], [0.48, 0.48, 0.48], 0.035);
  m.flat(ribbon).box([0, 0.5, 0], [0.488, 0.488, 0.055], 0.008);
  m.flat(ribbon).box([0, 0.5, 0], [0.055, 0.488, 0.488], 0.008);
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) m.flat(brass).box([x * 0.432, 0.5 + y * 0.432, z * 0.432], [0.066, 0.066, 0.066], 0.014); // prettier-ignore
  medals(m, brass, 0.5, 0.5, 0.21);
  return m;
}
/** Round seats for the numbers, on four sides and on top. */
function medals(
  m: Model,
  brass: Parameters<Model["round"]>[0],
  half: number,
  y: number,
  r: number,
  top = true,
): void {
  // prettier-ignore
  const dirs: [V3, V3, V3][] = [
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
    [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
    [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  ]; // prettier-ignore
  if (top) dirs.push([[0, 1, 0], [1, 0, 0], [0, 0, -1]]); // prettier-ignore
  for (const [n, u, v] of dirs) {
    const at = (a: number, radius: number, d: number): V3 => {
      const [c, s] = [Math.cos(a) * radius, Math.sin(a) * radius];
      const o = half + d;
      return [n[0] * o + u[0] * c + v[0] * s, y + n[1] * o + u[1] * c + v[1] * s, n[2] * o + u[2] * c + v[2] * s]; // prettier-ignore
    };
    const row = (radius: number, d: number): V3[] => Array.from({ length: 24 }, (_, i) => at((i / 24) * TAU, radius, d)); // prettier-ignore
    m.round(brass).grid([row(r + 0.03, -0.02), row(r + 0.03, 0.008), row(r + 0.012, 0.02), row(r - 0.006, 0.012)], true); // prettier-ignore
  }
}
/** What owes: a parcel of red ink, all edges and nothing inside. */
export function debt(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const ink = kit.glow(0xff2a1a, 2.2);
  const dark = kit.plain(COLOURS[tint], 0.08, { opacity: 0.34 });
  const brass = brassOf(kit);
  m.flat(dark).box([0, 0.5, 0], [0.46, 0.46, 0.46], 0.02);
  for (const a of [-1, 1])
    for (const c of [-1, 1]) {
      m.round(ink).pipe([corner(-1, a, c), corner(1, a, c)], 0.014, 6);
      m.round(ink).pipe([corner(a, -1, c), corner(a, 1, c)], 0.014, 6);
      m.round(ink).pipe([corner(a, c, -1), corner(a, c, 1)], 0.014, 6);
      for (const e of [-1, 1]) m.flat(brass).box(corner(a, c, e), [0.05, 0.05, 0.05], 0.012);
    }
  medals(m, brass, 0.475, 0.5, 0.21);
  return m;
}
/** Nothing at all, but it is still on the sheet. */
export function nothing(kit: Kit): Model {
  const m = new Model();
  m.round(kit.glow(0xff3a22, 5)).lathe(sphere(0.035), 12, [0, 0, 0], "y");
  return m;
}
export const sphere = (r: number, n = 10): Pair[] =>
  Array.from({ length: n + 1 }, (_, i): Pair => {
    const a = (i / n) * Math.PI;
    return [-Math.cos(a) * r, i === 0 || i === n ? 0 : Math.sin(a) * r];
  });

/** A cube of brass bars with a sheet of silver from corner to corner. */
export function mirror(kit: Kit, tint: Tint, back: boolean): Model {
  const m = new Model();
  const brass = brassOf(kit);
  const paint = kit.of("wood", COLOURS[tint]);
  const silver = kit.plain(0xf4f6f4, 0.04, { metallic: 1 });
  m.flat(paint).box([0, 0.045, 0], [0.48, 0.045, 0.48], 0.02);
  m.flat(paint).box([0, 0.955, 0], [0.48, 0.045, 0.48], 0.02);
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.round(brass).pipe([[x * 0.44, 0.06, z * 0.44], [x * 0.44, 0.94, z * 0.44]], 0.026, 8); // prettier-ignore
  const yaw = back ? -Math.PI / 4 : Math.PI / 4;
  m.flat(silver).box([0, 0.5, 0], [0.55, 0.38, 0.012], 0, yaw);
  m.flat(brass).box([0, 0.5, 0], [0.57, 0.405, 0.008], 0, yaw);
  medals(m, brass, 0.476, 0.955, 0.001, false);
  return m;
}
/** Boards, and a coil that one step sets free. Its size is in x and z, its height in y. */
export function spring(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const steel = kit.plain(0xc9ccd0, 0.28, { metallic: 1 });
  const wood = kit.of("wood", 0x8a5a38);
  m.flat(wood).box([0, 0.08, 0], [0.5, 0.08, 0.5], 0.03);
  const coil: V3[] = Array.from({ length: 61 }, (_, i) => {
    const a = (i / 60) * TAU * 4;
    return [Math.cos(a) * 0.32, 0.18 + (i / 60) * 0.62, Math.sin(a) * 0.32];
  });
  m.round(steel).pipe(coil, 0.045, 8);
  turned(m, kit.of("leather", COLOURS[tint]), [[0.82, 0], [0.82, 0.44], [0.92, 0.5], [1, 0.46], [1, 0]], 28); // prettier-ignore
  return m;
}
/** One measure of a column that can be drawn out like a telescope. */
export function drum(kit: Kit, tint: Tint, w: number, k: number): Model {
  const m = new Model();
  const r = (w / 2) * U - k * 0.012;
  const body = kit.of("plaster", COLOURS[tint]);
  const brass = brassOf(kit);
  m.flat(body).box([0, U / 2, 0], [r, U / 2 - 0.02, r], 0.02);
  m.flat(brass).box([0, U - 0.018, 0], [r + 0.012, 0.018, r + 0.012], 0.006);
  return m;
}
/** The top of a column. */
export function capital(kit: Kit, w: number): Model {
  const m = new Model();
  const r = (w / 2) * U;
  m.flat(kit.of("wood", 0xa9743f)).box([0, -0.035, 0], [r, 0.035, r], 0.012);
  return m;
}
/** A leaf of a folding ruler, two measures long, from 0 along -z. */
export function leaf(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const paint = kit.of("wood", COLOURS[tint]);
  const ink = kit.plain(0x2a2420, 0.7);
  const long = 2 * U;
  m.flat(paint).box([0, -0.07, -long / 2], [1.06 * U, 0.065, long / 2 - 0.006], 0.014);
  for (let i = 0; i < 20; i++) {
    const z = -((i + 0.5) / 20) * long;
    const wide = i % 10 === 4 ? 0.2 : i % 5 === 4 ? 0.14 : 0.08;
    for (const side of [-1, 1]) m.flat(ink).box([side * (1.02 * U - wide), -0.003, z], [wide, 0.003, 0.004], 0); // prettier-ignore
  }
  for (const x of [-0.72, 0.72]) turned(m, brassOf(kit), [[-0.15, 0], [-0.15, 0.05], [0.004, 0.05], [0.012, 0.03], [0.012, 0]], 14, [x * U, 0, 0]); // prettier-ignore
  return m;
}
/** The frame of a hole, like that of a painting. Opening 1 by 1 in x and y from 0, thin in z. */
export function holeFrame(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const gold = brassOf(kit);
  const paint = kit.of("wood", COLOURS[tint]);
  for (const [material, t, z] of [
    [paint, 0.11, 0.5],
    [gold, 0.045, 0.53],
  ] as const) {
    m.flat(material).box([0, 1 + t / 2, 0], [0.5 + t, t / 2, z], 0.012);
    m.flat(material).box([0, -t / 2, 0], [0.5 + t, t / 2, z], 0.012);
    for (const s of [-1, 1]) m.flat(material).box([s * (0.5 + t / 2), 0.5, 0], [t / 2, 0.5, z], 0.012); // prettier-ignore
  }
  return m;
}
/** Silk in gores, a net, and a ring to tie things to. Standing on 0, one high. */
export function balloon(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const [a, b] = [kit.of("leather", COLOURS[tint], { translucency: 0.35 }), kit.of("leather", 0xf3e7cb, { translucency: 0.35 })]; // prettier-ignore
  const n = 12;
  for (let g = 0; g < n; g++) {
    const rows: V3[][] = [];
    for (let i = 0; i <= 14; i++) {
      const [y, r] = silk(i / 14);
      rows.push(
        Array.from({ length: 4 }, (_, k): V3 => {
          const c = ((g + k / 3) / n) * TAU;
          const puff = r * (1 + 0.05 * Math.sin((k / 3) * Math.PI));
          return [Math.sin(c) * puff, y, Math.cos(c) * puff];
        }),
      );
    }
    m.round(g % 2 ? a : b).grid(rows);
  }
  for (let g = 0; g < n; g += 2) {
    const c = (g / n) * TAU;
    m.round(kit.plain(0x6b5236, 0.9)).pipe(Array.from({ length: 12 }, (_, i): V3 => { const [y, r] = silk((i / 11) * 0.97); return [Math.sin(c) * r * 1.012, y, Math.cos(c) * r * 1.012]; }), 0.004, 5); // prettier-ignore
  }
  turned(
    m,
    brassOf(kit),
    [
      [-0.02, 0.05],
      [-0.02, 0.09],
      [0.02, 0.09],
      [0.02, 0.05],
    ],
    20,
  );
  return m;
}
/** A lantern that throws along -z. Around its middle, one measure for `1`. */
export function lamp(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const brass = brassOf(kit);
  const paint = kit.of("wood", COLOURS[tint]);
  m.flat(paint).box([0, 0, 0.12], [0.4, 0.4, 0.36], 0.05);
  m.round(brass).grid([ring(-0.2, 0.26), ring(-0.62, 0.36), ring(-0.62, 0.32), ring(-0.4, 0.25)], true); // prettier-ignore
  m.flat(kit.glow(0xffdf9e, 26)).face(ring(-0.42, 0.26), [0, 0, -1]);
  turned(
    m,
    brass,
    [
      [0.38, 0],
      [0.38, 0.2],
      [0.46, 0.2],
      [0.6, 0.06],
      [0.6, 0],
    ],
    18,
    [0, 0, 0.12],
  );
  return m;
}
/** The case of a clock, one high, looking along +z. Its hands are separate. */
export function clock(kit: Kit, tint: Tint): Model {
  const m = new Model();
  const paint = kit.of("wood", COLOURS[tint]);
  m.round(paint).grid(
    [
      ring(-0.06, 0.5, 0.5, 0.5, 40),
      ring(0.08, 0.5, 0.5, 0.5, 40),
      ring(0.1, 0.47, 0.47, 0.5, 40),
      ring(0.06, 0.42, 0.42, 0.5, 40),
    ],
    true,
  );
  m.round(brassOf(kit)).grid(
    [
      ring(0.06, 0.43, 0.43, 0.5, 40),
      ring(0.08, 0.42, 0.42, 0.5, 40),
      ring(0.05, 0.4, 0.4, 0.5, 40),
    ],
    true,
  );
  m.flat(kit.plain(0xf8f0dc, 0.4)).face(ring(0.05, 0.41, 0.41, 0.5, 40), [0, 0, 1]);
  const ink = kit.plain(0x2a2420, 0.6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (r: number, w: number): V3 => [c * r - s * w, 0.5 + s * r + c * w, 0.053];
    const w = i % 3 ? 0.008 : 0.016;
    m.flat(ink).face([at(0.32, -w), at(0.38, -w), at(0.38, w), at(0.32, w)], [0, 0, 1]);
  }
  // The half in which what hangs on it is open.
  const green = kit.plain(0x5c9a6a, 0.5);
  const arc: V3[] = [];
  for (let i = 0; i <= 20; i++) arc.push([Math.sin((i / 20) * Math.PI) * 0.3, 0.5 + Math.cos((i / 20) * Math.PI) * 0.3, 0.0515]); // prettier-ignore
  m.flat(green).face(arc, [0, 0, 1]);
  return m;
}
export function clockHand(kit: Kit): Model {
  const m = new Model();
  const ink = kit.plain(0x2a2420, 0.4);
  m.flat(ink).prism([[-0.018, -0.08], [0.018, -0.08], [0.012, 0.33], [0, 0.37], [-0.012, 0.33]], [0, 0, 0.066], [1, 0, 0], [0, 1, 0], 0.006); // prettier-ignore
  return m;
}

/** A postal scale let into the floor: `w` measures wide. */
export function plate(kit: Kit, w: number): Model {
  const m = new Model();
  const r = (w / 2) * U;
  const brass = brassOf(kit);
  m.flat(brass).box([0, 0.075, 0], [r - 0.03, 0.022, r - 0.03], 0.012);
  // Ribs, so that nothing slips.
  const felt = kit.of("leather", 0x7c3b30);
  m.flat(felt).box([0, 0.098, 0], [r - 0.12, 0.004, r - 0.12], 0);
  return m;
}
export function plateFrame(kit: Kit, w: number): Model {
  const m = new Model();
  const r = (w / 2) * U;
  const dark = kit.of("wood", 0x4a3020);
  for (const s of [-1, 1]) {
    m.flat(dark).box([s * (r - 0.012), 0.035, 0], [0.026, 0.035, r + 0.014], 0.01);
    m.flat(dark).box([0, 0.035, s * (r - 0.012)], [r + 0.014, 0.035, 0.026], 0.01);
  }
  return m;
}
/** What a scale wants stands on a post beside it. */
export function post(kit: Kit): Model {
  const m = new Model();
  const brass = brassOf(kit);
  m.round(brass).pipe(
    [
      [0, 0, 0],
      [0, 0.42, 0],
    ],
    0.016,
    8,
  );
  turned(
    m,
    brass,
    [
      [0, 0],
      [0, 0.07],
      [0.02, 0.06],
      [0.03, 0],
    ],
    16,
  );
  m.round(brass).grid([ring(-0.02, 0.2, 0.2, 0.62, 28), ring(-0.03, 0.225, 0.225, 0.62, 28), ring(0.03, 0.225, 0.225, 0.62, 28), ring(0.02, 0.2, 0.2, 0.62, 28)], true); // prettier-ignore
  m.flat(kit.plain(0xf3e8cd, 0.5)).face(ring(-0.018, 0.205, 0.205, 0.62, 28), [0, 0, -1]);
  return m;
}
/** Pot, stalk and leaves; the head is `petals` and `heart`. */
export function stalk(kit: Kit): Model {
  const m = new Model();
  turned(m, kit.of("plaster", 0xc4673f), [[0, 0], [0, 0.15], [0.26, 0.2], [0.27, 0.235], [0.34, 0.235], [0.34, 0.2], [0.29, 0]], 20); // prettier-ignore
  const green = kit.of("leaf", 0x4d8a3a, { translucency: 0.4 });
  m.round(green).pipe(
    [
      [0, 0.28, 0],
      [0.02, 0.45, 0.01],
      [0, 0.66, 0],
    ],
    0.018,
    7,
  );
  for (const [a, y] of [
    [0.4, 0.42],
    [2.6, 0.5],
    [4.4, 0.36],
  ] as const) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, w: number, h: number): V3 => [c * r - s * w, y + h, s * r + c * w];
    for (const w of [-1, 1]) {
      m.flat(green).face([p(0, 0, 0), p(0.12, w * 0.06, 0.05), p(0.26, 0, -0.01)], [0, 1, 0]);
    }
  }
  return m;
}
export function petals(kit: Kit, shy: boolean): Model {
  const m = new Model();
  const paint = kit.of("leaf", shy ? 0xc9b6ff : 0xffb51e, { translucency: 0.5 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + (i % 2) * 0.05;
    const lift = i % 2 ? 0.045 : 0.012;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p = (r: number, w: number, h: number): V3 => [c * r - s * w, h, s * r + c * w];
    m.flat(paint).face([p(0.09, 0, lift), p(0.17, 0.034, lift + 0.03), p(0.27, 0, lift + 0.012), p(0.17, -0.034, lift + 0.03)], [0, 1, 0]); // prettier-ignore
  }
  return m;
}
export function heart(kit: Kit, shy: boolean): Model {
  const m = new Model();
  turned(m, kit.of("grass", shy ? 0x4a3a6a : 0x5a3418), [[-0.03, 0], [-0.02, 0.09], [0.02, 0.105], [0.045, 0.07], [0.055, 0]], 20); // prettier-ignore
  return m;
}
/** A deck to stand on. `ropes`: height of the ring that it hangs from. */
export function deck(kit: Kit, w: number, ropes: number): Model {
  const m = new Model();
  const r = (w / 2) * U;
  m.flat(kit.of("wood", 0x9a6636)).box([0, -0.06, 0], [r - 0.02, 0.055, r - 0.02], 0.015);
  const brass = brassOf(kit);
  for (const s of [-1, 1]) {
    m.flat(brass).box([s * (r - 0.012), -0.085, 0], [0.012, 0.075, r], 0.006);
    m.flat(brass).box([0, -0.085, s * (r - 0.012)], [r, 0.075, 0.012], 0.006);
  }
  if (ropes > 0) {
    const line = kit.plain(0xa88a5a, 0.9);
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.round(line).pipe([[x * (r - 0.05), -0.02, z * (r - 0.05)], [x * 0.09, ropes, z * 0.09]], 0.011, 6); // prettier-ignore
    turned(m, brass, [[ropes - 0.03, 0.08], [ropes - 0.03, 0.13], [ropes + 0.03, 0.13], [ropes + 0.03, 0.08]], 20); // prettier-ignore
  }
  return m;
}
export function wheels(kit: Kit, w: number): Model {
  const m = new Model();
  const iron = kit.plain(0x4a4642, 0.4, { metallic: 0.8 });
  for (const s of [-1, 1]) m.round(iron).lathe([[-0.03, 0], [-0.03, 0.1], [0.03, 0.1], [0.03, 0]], 18, [s * (w / 2 - 0.5) * U, 0, 0], "x"); // prettier-ignore
  m.round(iron).pipe(
    [
      [-(w / 2 - 0.5) * U, 0, 0],
      [(w / 2 - 0.5) * U, 0, 0],
    ],
    0.02,
    8,
  );
  return m;
}
/** A line one long, for ropes: along y. */
export function rope(kit: Kit): Model {
  const m = new Model();
  m.round(kit.plain(0xa88a5a, 0.9)).pipe(
    [
      [0, 0, 0],
      [0, 1, 0],
    ],
    0.013,
    6,
  );
  return m;
}
export function pulley(kit: Kit): Model {
  const m = new Model();
  m.round(brassOf(kit)).lathe([[-0.05, 0], [-0.05, 0.16], [-0.02, 0.13], [0.02, 0.13], [0.05, 0.16], [0.05, 0]], 24, [0, 0, 0], "x"); // prettier-ignore
  return m;
}
/** A roller shutter of wood, `w` by `h` measures, standing on 0 in x and y. */
export function shutter(kit: Kit, w: number, h: number): Model {
  const m = new Model();
  const wood = kit.of("wood", 0x8f5e34);
  const n = Math.round(h * 2.4);
  const s = (h * U) / n;
  for (let i = 0; i < n; i++) m.flat(wood).box([0, (i + 0.5) * s, 0], [(w / 2) * U, s / 2 - 0.002, 0.045], 0.018); // prettier-ignore
  m.flat(brassOf(kit)).box([0, 0.03, 0], [(w / 2) * U, 0.03, 0.055], 0.012);
  for (const z of [-1, 1]) m.flat(brassOf(kit)).box([0, 0.12, z * 0.055], [0.14, 0.014, 0.014], 0.005); // prettier-ignore
  return m;
}
export function bulb(kit: Kit, on: boolean): Model {
  const m = new Model();
  turned(m, on ? kit.glow(0x8dff9a, 7) : kit.plain(0x7a2c20, 0.2, { emissive: [0.12, 0.02, 0.01] }), sphere(0.055), 14); // prettier-ignore
  turned(
    m,
    brassOf(kit),
    [
      [-0.075, 0],
      [-0.075, 0.05],
      [-0.035, 0.062],
      [-0.02, 0.045],
    ],
    14,
  );
  return m;
}

/**
 * The glove, seen from its own arm: x right, y up, -z ahead. The hand, then the finger that takes and the one that gives; each finger
 * turns about its root at 0.
 */
export function glove(kit: Kit): { hand: Model; take: Model; give: Model } {
  const skin = kit.of("leather", 0x9a5a2c);
  const seam = kit.of("leather", 0x6a3a1c);
  const cloth = kit.of("leather", 0x24483f);
  const brass = brassOf(kit);
  const hand = new Model();
  // Sleeve, cuff, palm.
  hand.round(cloth).grid([ring(0.62, 0.105, 0.105, -0.05), ring(0.2, 0.082, 0.08), ring(0.17, 0.074, 0.072)].toReversed(), true); // prettier-ignore
  hand.round(seam).grid([ring(0.24, 0.1, 0.098), ring(0.245, 0.112, 0.108), ring(0.15, 0.1, 0.094), ring(0.13, 0.085, 0.078), ring(0.13, 0.05, 0.05)].toReversed(), true); // prettier-ignore
  hand.round(skin).grid([ring(0.15, 0.062, 0.055), ring(0.1, 0.07, 0.056), ring(0.02, 0.1, 0.058), ring(-0.05, 0.105, 0.054), ring(-0.095, 0.092, 0.046), ring(-0.115, 0.05, 0.026), ring(-0.118, 0.001, 0.001)].toReversed(), true); // prettier-ignore
  hand.round(brass).lathe([[-0.006, 0], [-0.006, 0.026], [0.01, 0.022], [0.014, 0]], 18, [0, 0.056, 0.03], "y"); // prettier-ignore
  for (const x of [-0.055, 0.055]) hand.round(seam).pipe([[x, 0.05, 0.08], [x * 0.95, 0.057, 0], [x * 0.9, 0.05, -0.07]], 0.0035, 5); // prettier-ignore
  const finger = (glow: number): Model => {
    const m = new Model();
    m.round(skin).grid([slice(0.03, 0.036, 0), slice(-0.02, 0.044, 0.004), slice(-0.075, 0.041, 0.011), slice(-0.085, 0.037, 0.012), slice(-0.095, 0.041, 0.012), slice(-0.15, 0.037, 0.004), slice(-0.165, 0.035, 0)].toReversed(), true); // prettier-ignore
    m.round(brass).grid([slice(-0.155, 0.04, 0.002), slice(-0.162, 0.043, 0), slice(-0.205, 0.036, -0.006), slice(-0.21, 0.03, -0.007)].toReversed(), true); // prettier-ignore
    m.round(kit.glow(glow, 9)).lathe(sphere(0.026), 14, [0, -0.007, -0.216], "y");
    return m;
  };
  return { hand, take: finger(0x4fb4ff), give: finger(0xffa52e) };
}

/** A round picture that looks along +z, radius 1, v down. */
export function disc(): MeshData {
  const n = 28;
  const vertices = new Float32Array((n + 1) * 8);
  vertices.set([0, 0, 0, 0, 0, 1, 0.5, 0.5]);
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const [c, s] = [Math.cos((i / n) * TAU), Math.sin((i / n) * TAU)];
    vertices.set([c, s, 0, 0, 0, 1, 0.5 + c / 2, 0.5 - s / 2], (i + 1) * 8);
    indices.push(0, i + 1, ((i + 1) % n) + 1);
  }
  return { vertices, indices: new Uint32Array(indices) };
}
/** Enamel with a number on it. */
export function drawNumber(n: number, size = 128): OffscreenCanvas {
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = n < 0 ? "#b3271c" : "#f8f1de";
  c.fillRect(0, 0, size, size);
  c.fillStyle = n < 0 ? "#fff4e2" : "#2a2521";
  c.font = `700 ${size * 0.7}px Georgia, "Times New Roman", serif`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillText(n < 0 ? `−${-n}` : String(n), size / 2, size * 0.75, size * 0.86);
  return canvas;
}
/** What a scale wants, and what lies on it. */
export function drawWant(
  needs: number,
  exact: boolean,
  load: number,
  on: boolean,
  size = 192,
): OffscreenCanvas {
  // prettier-ignore
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = on ? "#cfe8c4" : "#f8f1de";
  c.fillRect(0, 0, size, size);
  c.fillStyle = "#2a2521";
  c.textAlign = "center";
  c.font = `600 ${size * 0.125}px Georgia, serif`;
  c.fillText(exact ? "exactly" : needs < 0 ? "at most" : "at least", size / 2, size * 0.25);
  c.font = `700 ${size * 0.46}px Georgia, "Times New Roman", serif`;
  c.fillText(String(needs).replace("-", "−"), size / 2, size * 0.66);
  c.fillStyle = on ? "#2f7a3e" : "#a8402c";
  c.font = `600 ${size * 0.13}px Georgia, serif`;
  c.fillText(`now ${load}`.replace("-", "−"), size / 2, size * 0.85);
  return canvas;
}
