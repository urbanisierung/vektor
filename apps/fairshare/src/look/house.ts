/** The Department: walls, windows, drawers and all that hangs about in a room, out of its data. Nothing here stands where one could need it. */
import type { MaterialId } from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import { Chance, seedOf } from "../core/chance";
import { EXIT, type RoomData, type SolidData, UNIT as U, type Way } from "../core/room";
import { cut } from "../core/world";
import { type Kit, Model } from "./kit";

type Rect = readonly [number, number, number, number];
/** How a part of the house looks. */
export interface Wing {
  readonly wall: MaterialId;
  readonly panel: MaterialId;
  readonly trim: MaterialId;
  readonly floor: MaterialId;
  readonly ceiling: MaterialId;
  readonly drawer: MaterialId;
  readonly top: MaterialId;
  readonly windows: "tall" | "round" | "high";
  /** The light outside. */
  readonly sun: { direction: [number, number, number]; color: [number, number, number] };
  readonly sky: number;
  /** Of the lamps under the ceiling. */
  readonly lamps: number;
  readonly fog: number;
  readonly exposure: number;
}
const unit = (x: number, y: number, z: number): [number, number, number] => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
export function wings(kit: Kit): Wing[] {
  const oak = kit.of("wood", 0xa9743f);
  const walnut = kit.of("wood", 0x6e4527);
  const white = kit.of("plaster", 0xf6efdf);
  return [
    // The counter hall, in the morning.
    {
      wall: kit.of("plaster", 0xf0ddb4),
      panel: kit.of("tile", 0x6f9f86, { tiling: 1 / 1.2 }),
      trim: oak,
      floor: kit.of("terrazzo", 0xe9e0cf),
      ceiling: white,
      drawer: kit.of("wood", 0xb98048),
      top: kit.of("terrazzo", 0xd9d3c2),
      windows: "tall",
      sun: { direction: unit(-0.72, 0.56, 0.36), color: [7.4, 6.2, 4.6] },
      sky: 3.1,
      lamps: 0.5,
      fog: 0.006,
      exposure: 1,
    },
    // Weights and Measures, at noon.
    {
      wall: kit.of("plaster", 0xe6bd78),
      panel: walnut,
      trim: walnut,
      floor: kit.of("boards", 0xc08a52),
      ceiling: white,
      drawer: kit.of("wood", 0xb27a45),
      top: kit.of("wood", 0x9a6636),
      windows: "tall",
      sun: { direction: unit(-0.6, 0.72, 0.34), color: [7.8, 6.7, 5.0] },
      sky: 3.1,
      lamps: 0.7,
      fog: 0.008,
      exposure: 1.05,
    },
    // The Sunny Side: plants and glazed tiles.
    {
      wall: kit.of("plaster", 0xe9ecd2),
      panel: kit.of("tile", 0x3f8a78, { tiling: 1 / 1.2 }),
      trim: kit.of("wood", 0xe9c488),
      floor: kit.of("terrazzo", 0xdfe5d6),
      ceiling: white,
      drawer: kit.of("wood", 0xcfa268),
      top: kit.of("tile", 0xe4d9b6, { tiling: 1 / 1.2 }),
      windows: "round",
      sun: { direction: unit(-0.66, 0.6, 0.42), color: [7.6, 6.6, 4.8] },
      sky: 3.3,
      lamps: 0.25,
      fog: 0.009,
      exposure: 0.92,
    },
    // Personnel, in the afternoon.
    {
      wall: kit.of("plaster", 0xe9a987),
      panel: kit.of("wood", 0xf6d7a2),
      trim: kit.of("wood", 0xf4cd92),
      floor: kit.of("boards", 0xd3a26c),
      ceiling: white,
      drawer: kit.of("wood", 0xf2bf78),
      top: kit.of("wood", 0xc08a52),
      windows: "tall",
      sun: { direction: unit(-0.78, 0.46, 0.34), color: [8.2, 5.9, 3.6] },
      sky: 2.7,
      lamps: 0.7,
      fog: 0.009,
      exposure: 1,
    },
    // Red Ink: the cellar, where the last light falls in from the street.
    {
      wall: kit.of("brick", 0xf2dcc2),
      panel: kit.of("plaster", 0x8e2f28),
      trim: walnut,
      floor: kit.of("tile", 0xb8604a, { tiling: 1 / 1.2 }),
      ceiling: kit.of("brick", 0xf7ead6),
      drawer: kit.of("wood", 0x7a3b2a),
      top: kit.of("wood", 0x8a5a38),
      windows: "high",
      sun: { direction: unit(-0.8, 0.42, 0.3), color: [8, 4.6, 2.3] },
      sky: 1.6,
      lamps: 2.6,
      fog: 0.012,
      exposure: 1.05,
    },
    // The long account: the archive under the roof, in the evening.
    {
      wall: kit.of("plaster", 0x5c8f93),
      panel: walnut,
      trim: kit.of("wood", 0x8a5a30),
      floor: kit.of("boards", 0x9c6638),
      ceiling: kit.of("wood", 0x7a4f2d),
      drawer: kit.of("wood", 0xa06a3c),
      top: kit.of("wood", 0xa9743f),
      windows: "round",
      sun: { direction: unit(-0.82, 0.36, 0.3), color: [9.5, 5.2, 2.2] },
      sky: 1.7,
      lamps: 2.1,
      fog: 0.012,
      exposure: 1.05,
    },
  ];
}

/** Boxes in measures. */
export class Builder {
  readonly model = new Model();
  box(
    m: MaterialId,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    bevel = 0,
  ): void {
    // prettier-ignore
    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return;
    this.model
      .flat(m)
      .box(
        [((x0 + x1) / 2) * U, ((y0 + y1) / 2) * U, ((z0 + z1) / 2) * U],
        [((x1 - x0) / 2) * U, ((y1 - y0) / 2) * U, ((z1 - z0) / 2) * U],
        bevel * U,
      );
  }
  /** A box in front of a wall: `u` along it, `d` away from it into the room. */
  on(
    m: MaterialId,
    f: Face,
    u0: number,
    y0: number,
    d0: number,
    u1: number,
    y1: number,
    d1: number,
    bevel = 0,
  ): void {
    // prettier-ignore
    const [a, b] = [f.at + f.out * d0, f.at + f.out * d1];
    const [lo, hi] = a < b ? [a, b] : [b, a];
    if (f.flat) this.box(m, u0, y0, lo, u1, y1, hi, bevel);
    else this.box(m, lo, y0, u0, hi, y1, u1, bevel);
  }
  /** A place in front of a wall, in metres. */
  spot(f: Face, u: number, y: number, d: number): V3 {
    const n = f.at + f.out * d;
    return f.flat ? [u * U, y * U, n * U] : [n * U, y * U, u * U];
  }
  round(m: MaterialId): Mesher {
    return this.model.round(m);
  }
}
/** A flat side of something: `flat`: it runs along x. `out`: the way it looks along its axis. */
export interface Face {
  readonly flat: boolean;
  readonly at: number;
  readonly out: 1 | -1;
  readonly from: number;
  readonly to: number;
}
const outer = (room: RoomData): Record<Way, Face> => {
  const [w, , d] = room.size;
  return {
    n: { flat: true, at: 0, out: 1, from: 0, to: w },
    s: { flat: true, at: d, out: -1, from: 0, to: w },
    w: { flat: false, at: 0, out: 1, from: 0, to: d },
    e: { flat: false, at: w, out: -1, from: 0, to: d },
  };
};

/** What of a wall is hidden behind something built against it, or taken: from, to, and up to where. */
function taken(
  room: RoomData,
  side: Way,
): { from: number; to: number; low: number; top: number }[] {
  const [w, , d] = room.size;
  const face = outer(room)[side];
  const near = (a0: number, a1: number): boolean =>
    side === "n" || side === "w" ? a0 < 0.6 : a1 > (side === "s" ? d : w) - 0.6;
  const out: { from: number; to: number; low: number; top: number }[] = [];
  for (const { at, by } of room.solids ?? []) {
    const [u, n] = face.flat ? [0, 2] : [2, 0];
    if (near(at[n]!, at[n]! + by[n]!)) out.push({ from: at[u]!, to: at[u]! + by[u]!, low: at[1], top: at[1] + by[1] }); // prettier-ignore
  }
  for (const t of room.things) {
    const [u, n] = face.flat ? [t.at[0], t.at[2]] : [t.at[2], t.at[0]];
    if (t.kind === "hole" || t.kind === "clock" || t.kind === "lamp") {
      if (near(n, n)) out.push({ from: u - 2.6, to: u + 2.6, low: t.at[1] - 2.6, top: t.at[1] + 5 }); // prettier-ignore
    }
  }
  for (const b of room.doors ?? [])
    if (near(face.flat ? b.at[2] : b.at[0], face.flat ? b.at[2] : b.at[0]))
      out.push({ from: (face.flat ? b.at[0] : b.at[2]) - 2, to: (face.flat ? b.at[0] : b.at[2]) + 2, low: b.at[1], top: b.at[1] + 6 }); // prettier-ignore
  const { exit } = room;
  if (exit.side === side) out.push({ from: exit.at - 2.6, to: exit.at + 2.6, low: exit.y ?? 0, top: (exit.y ?? 0) + (exit.h ?? EXIT.h) + 1.6 }); // prettier-ignore
  return out;
}

export interface Built {
  /** Where lamps hang, metres. */
  readonly lamps: V3[];
}
/** Everything of a room that never changes. Walls with holes in them are `holeWalls`. */
export function* buildRoom(kit: Kit, room: RoomData, wing: Wing): Generator<void, Built> {
  const chance = new Chance(seedOf(room.id));
  const [w, h, d] = room.size;
  const faces = outer(room);
  const brass = kit.of("brass", 0xd2a24c, { metallic: 1 });
  const dark = kit.plain(0x1c1712, 0.8);
  const b = new Builder();

  // Floor, with drops into the cellar of undeliverable mail.
  const pits = (room.pits ?? []).map(([x, z, a, c]): Rect => [x, z, x + a, z + c]);
  for (const [x0, z0, x1, z1] of cut([0, 0, w, d], pits)) b.box(wing.floor, x0, -0.5, z0, x1, 0, z1); // prettier-ignore
  // A border, laid in brass.
  if (wing.windows !== "high")
    for (const [x0, z0, x1, z1] of [
      [1, 1, w - 1, 1.08],
      [1, d - 1.08, w - 1, d - 1],
      [1, 1, 1.08, d - 1],
      [w - 1.08, 1, w - 1, d - 1],
    ] as Rect[])
      // prettier-ignore
      for (const [p, q, r, s] of cut([x0, z0, x1, z1], pits.map((c): Rect => [c[0] - 0.2, c[1] - 0.2, c[2] + 0.2, c[3] + 0.2]))) // prettier-ignore
        b.box(brass, p, -0.05, q, r, 0.008, s);
  const shaft = kit.of("brick", 0xd9bfa2);
  const page = kit.of("paper", 0xf3ead6);
  const kraft = kit.of("paper", 0xc9985f);
  for (const [x0, z0, x1, z1] of pits) {
    b.box(shaft, x0 - 0.5, -9, z0 - 0.5, x0, -0.5, z1 + 0.5);
    b.box(shaft, x1, -9, z0 - 0.5, x1 + 0.5, -0.5, z1 + 0.5);
    b.box(shaft, x0, -9, z0 - 0.5, x1, -0.5, z0);
    b.box(shaft, x0, -9, z1, x1, -0.5, z1 + 0.5);
    b.box(dark, x0, -9.4, z0, x1, -9, z1);
    // An edge that one sees.
    for (const [p, q, r, s] of [
      [x0 - 0.22, z0 - 0.22, x1 + 0.22, z0],
      [x0 - 0.22, z1, x1 + 0.22, z1 + 0.22],
      [x0 - 0.22, z0, x0, z1],
      [x1, z0, x1 + 0.22, z1],
    ] as Rect[])
      // prettier-ignore
      b.box(brass, Math.max(0, p), -0.5, Math.max(0, q), Math.min(w, r), 0.03, Math.min(d, s), 0.02);
    const n = Math.min(420, Math.round((x1 - x0) * (z1 - z0) * 3));
    for (let i = 0; i < n; i++) {
      const s = chance.between(0.25, 0.7);
      const [x, z] = [chance.between(x0 + 0.5, x1 - 0.5), chance.between(z0 + 0.5, z1 - 0.5)];
      const y = -8.9 + 1.7 * (0.5 + 0.5 * Math.sin(x * 0.9) * Math.cos(z * 0.7)) + chance.next() * 0.5; // prettier-ignore
      b.model.flat(chance.next() < 0.7 ? page : kraft).box([x * U, y * U, z * U], [s * U, 0.02 * U, s * 0.7 * U], 0, chance.next() * 3); // prettier-ignore
    }
  }
  yield;

  // Outer walls with their windows.
  const sunny = { n: false, s: wing.windows !== "high", w: true, e: false } as const;
  const deep = 1.1;
  const glass = kit.plain(0xeaf4f2, 0.06, { opacity: 0.1 });
  for (const side of ["n", "s", "w", "e"] as const) {
    const f = faces[side];
    const busy = taken(room, side);
    // A wall with an opening that changes is built elsewhere: `holeWall`.
    const holed = room.things.some((t) => {
      const n = f.flat ? t.at[2] : t.at[0];
      const across = t.way === "n" || t.way === "s";
      return (
        t.kind === "hole" &&
        across === f.flat &&
        (f.at - n) * f.out >= -0.01 &&
        (f.at - n) * f.out <= deep
      );
    });
    const windows: Rect[] = [];
    if (sunny[side]) {
      const [wide, gap] = wing.windows === "high" ? [3.4, 7] : wing.windows === "round" ? [3.6, 5.2] : [3, 4.8]; // prettier-ignore
      const count = Math.max(1, Math.floor((f.to - f.from - 1.5) / gap));
      for (let i = 0; i < count; i++) {
        const u = f.from + ((i + 0.5) * (f.to - f.from)) / count;
        const span = busy.filter((t) => t.from < u + wide / 2 + 0.4 && t.to > u - wide / 2 - 0.4);
        let sill = wing.windows === "high" ? h - 3.6 : 4;
        for (const t of span) if (t.low < 5) sill = Math.max(sill, t.top + 0.8);
        let top = h - 1.3;
        for (const t of span) if (t.low >= 5) top = Math.min(top, t.low - 0.5);
        if (top - sill > 1.9) windows.push([u - wide / 2, sill, u + wide / 2, Math.min(top, sill + 9)]); // prettier-ignore
      }
    }
    const { exit } = room;
    const door: Rect[] = exit.side === side ? [[exit.at - EXIT.w / 2, exit.y ?? 0, exit.at + EXIT.w / 2, (exit.y ?? 0) + (exit.h ?? EXIT.h)]] : []; // prettier-ignore
    if (!holed)
      for (const [p, q, r, s] of cut([f.from - 0.5, -0.5, f.to + 0.5, h], [...windows, ...door]))
        b.on(wing.wall, f, p, q, -deep, r, s, 0);
    for (const o of windows) window(b, kit, f, o, deep, wing, glass);
    trims(b, f, h, wing, [...door, ...busy.filter((t) => t.low < 3).map((t): Rect => [t.from, Math.max(0, t.low), t.to, t.top])]); // prettier-ignore
    yield;
  }
  doorway(b, kit, room, wing);
  yield;

  // Ceiling: beams, and globes of milk glass between them.
  b.box(wing.ceiling, -0.5, h, -0.5, w + 0.5, h + 0.6, d + 0.5);
  const lamps: V3[] = [];
  const bays = Math.max(2, Math.round(d / 5));
  for (let i = 0; i <= bays; i++) {
    const z = (i * d) / bays;
    b.box(wing.trim, 0, h - 0.7, Math.max(0, z - 0.32), w, h, Math.min(d, z + 0.32), 0.05);
  }
  const milk = kit.material({ baseColor: [0.75, 0.7, 0.6], roughness: 0.35, emissive: [1.5 * wing.lamps, 1.15 * wing.lamps, 0.7 * wing.lamps] }); // prettier-ignore
  const rows = w > 15 ? 2 : 1;
  for (let i = 0; i < bays; i += bays > 4 ? 2 : 1)
    for (let k = 0; k < rows; k++) {
      const [x, z] = [((k + 0.5) * w) / rows, ((i + 0.5) * d) / bays];
      const y = h - 1.9;
      const busy = (room.solids ?? []).some(({ at, by }) => at[1] + by[1] > y - 1 && x > at[0] - 1 && x < at[0] + by[0] + 1 && z > at[2] - 1 && z < at[2] + by[2] + 1); // prettier-ignore
      const under = [...(room.lifts ?? []).map((l) => l.at), ...(room.balances ?? []).flatMap((p) => [p.a, p.b])]; // prettier-ignore
      if (busy || under.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5)) continue;
      const at: V3 = [x * U, y * U, z * U];
      b.round(brass).pipe([[at[0], (h - 0.02) * U, at[2]], [at[0], (y + 0.6) * U, at[2]]], 0.012, 6); // prettier-ignore
      b.round(brass).lathe([[0.2, 0], [0.2, 0.085], [0.235, 0.07], [0.25, 0]].map(([p, q]) => [p!, q!] as const), 16, at, "y"); // prettier-ignore
      b.round(milk).lathe(ball(0.19), 18, at, "y");
      lamps.push(at);
    }
  yield;

  for (const s of room.solids ?? []) {
    solid(b, kit, room, s, wing, chance);
    yield;
  }
  yield* clutter(b, kit, room, wing, chance);
  kit.place(b.model);
  return { lamps };
}
const ball = (r: number, from = 0): [number, number][] =>
  Array.from({ length: 11 }, (_, i) => {
    const a = from + (i / 10) * (Math.PI - from);
    return [-Math.cos(a) * r, i === 10 || (i === 0 && !from) ? 0 : Math.sin(a) * r];
  });

function window(
  b: Builder,
  kit: Kit,
  f: Face,
  [p, q, r, s]: Rect,
  deep: number,
  wing: Wing,
  glass: MaterialId,
): void {
  const wood = kit.of("wood", wing.windows === "high" ? 0x5e3c24 : 0xf2e7cf);
  const t = 0.16;
  // Frame, bars, and a board to put flowers on.
  for (const u of [p, r - t]) b.on(wood, f, u, q, -deep + 0.1, u + t, s, -deep + 0.45, 0.02);
  for (const y of [q, s - t]) b.on(wood, f, p, y, -deep + 0.1, r, y + t, -deep + 0.45, 0.02);
  const n = r - p > 3.2 ? 3 : 2;
  for (let i = 1; i < n; i++) {
    const u = p + ((r - p) * i) / n;
    b.on(wood, f, u - 0.06, q, -deep + 0.15, u + 0.06, s, -deep + 0.38);
  }
  const rows = Math.max(1, Math.round((s - q) / 1.7));
  for (let i = 1; i < rows; i++) {
    const y = q + ((s - q) * i) / rows;
    b.on(wood, f, p, y - 0.06, -deep + 0.15, r, y + 0.06, -deep + 0.38);
  }
  if (wing.windows === "round") {
    // Corners that make an arch of it.
    const c = (p + r) / 2;
    const half = (r - p) / 2;
    const high = Math.min(half, (s - q) * 0.5);
    for (const side of [-1, 1]) {
      const arc = Array.from({ length: 9 }, (_, i): [number, number] => {
        const a = (i / 8) * (Math.PI / 2);
        return [c + side * Math.cos(a) * half, s - high + Math.sin(a) * high];
      });
      for (let i = 0; i < 8; i++) {
        const [a0, a1] = [arc[i]!, arc[i + 1]!];
        const top = s;
        const lo = Math.min(a0[0], a1[0]);
        const hi = Math.max(a0[0], a1[0]);
        const face = (d: number, out: 1 | -1): void => {
          const at = (u: number, y: number): V3 => b.spot(f, u, y, d);
          b.model.flat(wing.wall).face([at(a0[0], a0[1]), at(a1[0], a1[1]), at(a1[0], top), at(a0[0], top)], f.flat ? [0, 0, f.out * out] : [f.out * out, 0, 0]); // prettier-ignore
        };
        face(0, 1);
        face(-deep, -1);
        b.model.flat(wing.wall).face([b.spot(f, a0[0], a0[1], 0), b.spot(f, a1[0], a1[1], 0), b.spot(f, a1[0], a1[1], -deep), b.spot(f, a0[0], a0[1], -deep)], [f.flat ? (c - (lo + hi) / 2) : 0, -1, f.flat ? 0 : (c - (lo + hi) / 2)]); // prettier-ignore
      }
    }
  }
  b.on(glass, f, p + t, q + t, -deep + 0.24, r - t, s - t, -deep + 0.28);
  b.on(wing.trim, f, p - 0.25, q - 0.18, -deep + 0.4, r + 0.25, q, 0.32, 0.04);
}

/** Skirting, panels up to the rail, and the moulding under the ceiling. */
function trims(b: Builder, f: Face, h: number, wing: Wing, away: readonly Rect[]): void {
  const strip = (m: MaterialId, y0: number, y1: number, out: number, bevel: number): void => {
    for (const [p, q, r, s] of cut([f.from, y0, f.to, y1], away)) if (r - p > 0.05) b.on(m, f, p, q, 0, r, s, out, bevel); // prettier-ignore
  };
  if (wing.windows !== "high") {
    strip(wing.panel, 0.45, 3, 0.05, 0);
    strip(wing.trim, 3, 3.22, 0.2, 0.04);
  } else strip(wing.panel, 0.45, 3, 0.04, 0);
  strip(wing.trim, 0, 0.45, 0.14, 0.04);
  if (h > 5) strip(wing.ceiling, h - 0.4, h, 0.3, 0.1);
}

/** The way out: a corridor in the light, and the frame around its shutter. */
function doorway(b: Builder, kit: Kit, room: RoomData, wing: Wing): void {
  const { side, at, y = 0, h = EXIT.h } = room.exit;
  const f = outer(room)[side];
  const [p, r] = [at - EXIT.w / 2, at + EXIT.w / 2];
  const far = -EXIT.deep - 1;
  const carpet = kit.of("leather", 0x9c2f2a);
  b.on(wing.floor, f, p - 0.6, y - 0.5, far, r + 0.6, y, 0);
  b.on(carpet, f, p + 0.7, y, far, r - 0.7, y + 0.03, -1.6);
  b.on(wing.wall, f, p - 0.6, y, far, p, y + h, -1.1);
  b.on(wing.wall, f, r, y, far, r + 0.6, y + h, -1.1);
  b.on(wing.ceiling, f, p - 0.6, y + h, far, r + 0.6, y + h + 0.5, -1.1);
  b.on(wing.wall, f, p - 0.6, y - 0.5, far - 0.5, r + 0.6, y + h, far);
  // A picture at its end, so that there is something to walk to.
  b.on(
    kit.of("brass", 0xd2a24c, { metallic: 1 }),
    f,
    at - 0.9,
    y + 2,
    far,
    at + 0.9,
    y + 4.2,
    far + 0.12,
    0.05,
  );
  b.on(kit.glow(0xffd79a, 1.6), f, at - 0.75, y + 2.15, far + 0.1, at + 0.75, y + 4.05, far + 0.14);
  frame(b, wing.trim, f, p, y, r, y + h, 0.42);
}
/** Wood around an opening. */
export function frame(
  b: Builder,
  m: MaterialId,
  f: Face,
  p: number,
  q: number,
  r: number,
  s: number,
  t: number,
): void {
  // prettier-ignore
  b.on(m, f, p - t, q, -0.05, p, s, 0.26, 0.05);
  b.on(m, f, r, q, -0.05, r + t, s, 0.26, 0.05);
  b.on(m, f, p - t - 0.12, s, -0.05, r + t + 0.12, s + t, 0.32, 0.05);
}

/** One thing that is built into the room. */
function solid(
  b: Builder,
  kit: Kit,
  room: RoomData,
  { kind, at, by }: SolidData,
  wing: Wing,
  chance: Chance,
): void {
  // prettier-ignore
  const [w, h, d] = room.size;
  const [x0, y0, z0] = at;
  const [x1, y1, z1] = [x0 + by[0], y0 + by[1], z0 + by[2]];
  const brass = kit.of("brass", 0xd2a24c, { metallic: 1 });
  const along = by[0] >= by[2];
  if (kind === "glass") {
    const pane = kit.plain(0xd8ece6, 0.05, { opacity: 0.16 });
    b.box(pane, x0 + 0.02, y0, z0 + 0.02, x1 - 0.02, y1, z1 - 0.02);
    const t = 0.14;
    const n = Math.max(1, Math.round((along ? by[0] : by[2]) / 4));
    for (let i = 0; i <= n; i++) {
      const u = (along ? x0 : z0) + ((along ? by[0] : by[2]) * i) / n;
      if (along) b.box(wing.trim, Math.max(x0, u - t), y0, z0 - 0.06, Math.min(x1, u + t), y1, z1 + 0.06, 0.03); // prettier-ignore
      else b.box(wing.trim, x0 - 0.06, y0, Math.max(z0, u - t), x1 + 0.06, y1, Math.min(z1, u + t), 0.03); // prettier-ignore
    }
    for (const y of [y0, y1 - 0.24]) b.box(wing.trim, x0 - 0.06, y, z0 - 0.06, x1 + 0.06, y + 0.24, z1 + 0.06, 0.03); // prettier-ignore
    return;
  }
  if (kind === "bars") {
    const long = along ? by[0] : by[2];
    const n = Math.max(2, Math.round(long / 1.15));
    const mid = along ? (z0 + z1) / 2 : (x0 + x1) / 2;
    for (let i = 0; i <= n; i++) {
      const u = (along ? x0 : z0) + 0.08 + ((long - 0.16) * i) / n;
      const p = (y: number): V3 => (along ? [u * U, y * U, mid * U] : [mid * U, y * U, u * U]);
      b.round(brass).pipe([p(y0), p(y1)], 0.02, 8);
    }
    for (const y of [y0 + 1.15, y1 - 0.12, ...(y1 - y0 > 5 ? [y0 + 3.4] : [])])
      if (along) b.box(brass, x0, y, mid - 0.09, x1, y + 0.12, mid + 0.09, 0.02);
      else b.box(brass, mid - 0.09, y, z0, mid + 0.09, y + 0.12, z1, 0.02);
    return;
  }
  if (kind === "wood" || kind === "rail") {
    b.box(kind === "wood" ? kit.of("wood", 0x9a6636) : brass, x0, y0, z0, x1, y1, z1, 0.05);
    return;
  }
  const full = y1 >= h - 0.1;
  const holed = room.things.some((t) => t.kind === "hole" && t.at[0] > x0 - 0.01 && t.at[0] < x1 + 0.01 && t.at[2] > z0 - 0.01 && t.at[2] < z1 + 0.01 && t.at[1] >= y0 && t.at[1] < y1); // prettier-ignore
  const faces: (Face & { side: Way })[] = [];
  if (z0 > 0.05) faces.push({ side: "n", flat: true, at: z0, out: -1, from: x0, to: x1 });
  if (z1 < d - 0.05) faces.push({ side: "s", flat: true, at: z1, out: 1, from: x0, to: x1 });
  if (x0 > 0.05) faces.push({ side: "w", flat: false, at: x0, out: -1, from: z0, to: z1 });
  if (x1 < w - 0.05) faces.push({ side: "e", flat: false, at: x1, out: 1, from: z0, to: z1 });
  if (full || by[1] > 9 || Math.min(by[0], by[2]) < 1.4) {
    // A wall, or something as thin as one.
    if (!holed) b.box(wing.wall, x0, y0, z0, x1, y1, z1);
    if (y0 > 0.1) return;
    for (const f of faces) {
      if (f.to - f.from < 0.6) continue;
      if (!holed) {
        b.on(wing.trim, f, f.from, 0, 0, f.to, 0.45, 0.14, 0.04);
        if (y1 > 3.4) {
          b.on(wing.panel, f, f.from, 0.45, 0, f.to, 3, 0.05);
          b.on(wing.trim, f, f.from, 3, 0, f.to, 3.22, 0.18, 0.04);
        }
      }
    }
    if (!full)
      b.box(wing.trim, x0 - 0.12, y1 - 0.25, z0 - 0.12, x1 + 0.12, y1 + 0.004, z1 + 0.12, 0.05);
    return;
  }
  // Filing cabinets: a drawer is one measure high, so that one can count.
  b.box(wing.drawer, x0 + 0.05, y0, z0 + 0.05, x1 - 0.05, y1 - 0.16, z1 - 0.05);
  b.box(wing.top, x0 - (x0 > 0.05 ? 0.1 : 0), y1 - 0.16, z0 - (z0 > 0.05 ? 0.1 : 0), x1 + (x1 < w - 0.05 ? 0.1 : 0), y1, z1 + (z1 < d - 0.05 ? 0.1 : 0), 0.04); // prettier-ignore
  const card = kit.of("paper", 0xf6edd6);
  for (const f of faces) {
    const long = f.to - f.from;
    const n = Math.max(1, Math.round(long / 2.1));
    const wide = long / n;
    const rows = Math.max(1, Math.round(by[1]));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < n; c++) {
        const [p, q] = [f.from + c * wide, y0 + (r * by[1]) / rows];
        const s = q + by[1] / rows - (r === rows - 1 ? 0.2 : 0.05);
        // Some were never quite shut.
        const open = chance.next() < 0.07 ? chance.between(0.12, 0.3) : 0.02;
        b.on(wing.drawer, f, p + 0.05, q + 0.04, -0.1, p + wide - 0.05, s, 0.05 + open, 0.03);
        const mid = p + wide / 2;
        b.on(brass, f, mid - 0.3, q + 0.5, 0, mid + 0.3, q + 0.78, 0.07 + open, 0.01);
        b.on(card, f, mid - 0.24, q + 0.54, 0, mid + 0.24, q + 0.74, 0.085 + open);
        b.round(brass).pipe([b.spot(f, mid - 0.2, q + 0.3, 0.05 + open), b.spot(f, mid - 0.17, q + 0.27, 0.17 + open), b.spot(f, mid + 0.17, q + 0.27, 0.17 + open), b.spot(f, mid + 0.2, q + 0.3, 0.05 + open)], 0.011, 6); // prettier-ignore
      }
  }
}

/** The plaster around openings that change, anew each time. */
export function holeWall(
  kit: Kit,
  wing: Wing,
  box: readonly number[],
  along: "x" | "z",
  holes: readonly Rect[],
): () => void {
  // prettier-ignore
  const [x0, y0, z0, x1, y1, z1] = box as [number, number, number, number, number, number];
  const b = new Builder();
  const base = Math.max(y0, -0.5);
  for (const [p, q, r, s] of cut(along === "z" ? [x0, base, x1, y1] : [z0, base, z1, y1], holes))
    if (along === "z") b.box(wing.wall, p, q, z0, r, s, z1);
    else b.box(wing.wall, x0, q, p, x1, s, r);
  // The rail leaves room for the frame of an opening and the dial above it.
  const wide = holes.map(([p, q, r, s]) => [p - 0.35, q, r + 0.35, s + 0.8] as const);
  for (const [f0, out] of [
    [along === "z" ? z0 : x0, -1],
    [along === "z" ? z1 : x1, 1],
  ] as const) {
    const f: Face = { flat: along === "z", at: f0, out, from: along === "z" ? x0 : z0, to: along === "z" ? x1 : z1 }; // prettier-ignore
    for (const [p, q, r, s] of cut([f.from, 0, f.to, 0.45], holes)) b.on(wing.trim, f, p, q, 0, r, s, 0.12); // prettier-ignore
    for (const [p, q, r, s] of cut([f.from, 0.45, f.to, 3], holes)) b.on(wing.panel, f, p, q, 0, r, s, 0.04); // prettier-ignore
    for (const [p, q, r, s] of cut([f.from, 3, f.to, 3.22], wide)) b.on(wing.trim, f, p, q, 0, r, s, 0.16); // prettier-ignore
  }
  return kit.passing(b.model);
}

/** Radiators under windows, notices, tubes for the post, ferns in the corners. */
function* clutter(
  b: Builder,
  kit: Kit,
  room: RoomData,
  wing: Wing,
  chance: Chance,
): Generator<void> {
  const [w, h, d] = room.size;
  const faces = outer(room);
  const brass = kit.of("brass", 0xd2a24c, { metallic: 1 });
  const iron = kit.plain(wing.windows === "high" ? 0x57433a : 0xefe6d2, 0.45);
  const free = (side: Way, from: number, to: number, low: number, top: number): boolean =>
    !taken(room, side).some((t) => t.from < to + 0.3 && t.to > from - 0.3 && t.low < top && t.top > low); // prettier-ignore
  // Two tubes run along under the ceiling and come down beside the way in.
  for (const side of ["e", "n"] as const) {
    const f = faces[side];
    for (const i of [0, 1]) {
      const [y, r] = [h - 1.5 - i * 0.55, 0.06];
      if (free(side, f.from, f.to, y - 0.5, y + 0.5) || side === "e")
        b.round(brass).pipe([b.spot(f, f.from, y, 0.45), b.spot(f, f.to, y, 0.45)], r, 10);
    }
    for (let u = f.from + 2; u < f.to; u += 4) b.on(brass, f, u, h - 2.3, 0, u + 0.16, h - 1.2, 0.5, 0.02); // prettier-ignore
  }
  yield;
  // Radiators.
  for (const side of ["w", "s"] as const) {
    if (wing.windows === "high") break;
    const f = faces[side];
    const gap = 4.8;
    const count = Math.max(1, Math.floor((f.to - f.from - 1.5) / gap));
    for (let i = 0; i < count; i++) {
      const u = f.from + ((i + 0.5) * (f.to - f.from)) / count;
      if (!free(side, u - 1.3, u + 1.3, 0, 3)) continue;
      for (let k = 0; k < 9; k++) {
        const p = u - 1.2 + k * 0.28;
        b.on(iron, f, p, 0.35, 0.08, p + 0.2, 2.1, 0.42, 0.07);
      }
      b.on(iron, f, u - 1.25, 0.5, 0.18, u + 1.25, 0.66, 0.34, 0.05);
      b.on(iron, f, u - 1.25, 1.75, 0.18, u + 1.25, 1.9, 0.34, 0.05);
    }
    yield;
  }
  // Notices and pictures on the walls without sun.
  const inks = [0xb5452f, 0x2f5f7d, 0xd9a13a, 0x3f7a5c, 0x7a4b6e, 0x262320];
  for (const side of ["e", "n"] as const) {
    const f = faces[side];
    for (let u = f.from + 2.2 + chance.next(); u < f.to - 1.6; u += chance.between(3.4, 5.4)) {
      const [wide, tall] = [chance.between(0.7, 1.35), chance.between(0.8, 1.5)];
      const y = 5 + chance.between(-0.2, 0.5);
      if (!free(side, u - wide, u + wide, y - tall, y + tall) || y + tall > h - 2.6) continue;
      picture(b, kit, f, u, y, wide, tall, chance, inks);
    }
    yield;
  }
  // Ferns: a pot in each corner that nobody needs, and on the window boards.
  const pot = kit.of("plaster", 0xc4673f);
  for (const [side, u, corner] of [
    ["w", 0.95, [0.95, 0.95]],
    ["w", d - 0.95, [0.95, d - 0.95]],
    ["e", 0.95, [w - 0.95, 0.95]],
    ["e", d - 0.95, [w - 0.95, d - 0.95]],
  ] as const) {
    // prettier-ignore
    const [x, z] = corner;
    const open = (room.pits ?? []).every(([px, pz, a, c]) => x < px - 0.6 || x > px + a + 0.6 || z < pz - 0.6 || z > pz + c + 0.6); // prettier-ignore
    const other: Way = z < d / 2 ? "n" : "s";
    if (!open || !free(side, u - 0.9, u + 0.9, 0, 5) || !free(other, x - 0.9, x + 0.9, 0, 5)) continue; // prettier-ignore
    if (near(room, x, z)) continue;
    b.round(pot).lathe([[0, 0], [0, 0.13], [0.24, 0.17], [0.25, 0.2], [0.3, 0.2], [0.3, 0.165], [0.26, 0]], 18, [x * U, 0, z * U], "y"); // prettier-ignore
    fern(b, kit, [x * U, 0.27, z * U], chance.between(1.15, 1.6), chance, wing.windows === "round" ? 38 : 28); // prettier-ignore
    yield;
  }
  if (wing.windows === "round" && h > 7) {
    // Baskets that hang in the light.
    for (let i = 0; i < 3; i++) {
      const [x, z] = [chance.between(2, w - 2), ((i + 0.5) * d) / 3];
      const y = h - chance.between(2.4, 3.2);
      const busy = (room.solids ?? []).some(({ at, by }) => at[1] + by[1] > y - 5 && x > at[0] - 2 && x < at[0] + by[0] + 2 && z > at[2] - 2 && z < at[2] + by[2] + 2) || near(room, x, z); // prettier-ignore
      if (busy) continue;
      b.round(kit.of("leather", 0x9a7a4a)).lathe([[-0.14, 0], [-0.12, 0.1], [0, 0.19], [0.03, 0.19], [0.03, 0.16], [0, 0]], 14, [x * U, y * U, z * U], "y"); // prettier-ignore
      b.round(brass).pipe(
        [
          [x * U, y * U, z * U],
          [x * U, h * U, z * U],
        ],
        0.006,
        5,
      );
      fern(b, kit, [x * U, y * U, z * U], 0.62, chance, 20, true);
      yield;
    }
  }
}
/** Something with a size, or a scale, is right here. */
const near = (room: RoomData, x: number, z: number): boolean =>
  [...room.things.map((t) => t.at), ...(room.plates ?? []).map((p) => p.at), ...(room.flowers ?? []).map((p) => p.at), [room.start.x, 0, room.start.z] as const].some((p) => Math.hypot(p[0] - x, p[2] - z) < 3.4); // prettier-ignore

function picture(
  b: Builder,
  kit: Kit,
  f: Face,
  u: number,
  y: number,
  wide: number,
  tall: number,
  chance: Chance,
  inks: readonly number[],
): void {
  // prettier-ignore
  const wood = kit.of("wood", 0x5e3c24);
  b.on(wood, f, u - wide - 0.1, y - tall - 0.1, 0, u + wide + 0.1, y + tall + 0.1, 0.14, 0.04);
  b.on(kit.of("paper", 0xf3e8cd), f, u - wide, y - tall, 0.1, u + wide, y + tall, 0.155);
  const [a, c] = [kit.of("paper", chance.one(inks)), kit.of("paper", chance.one(inks))];
  const kind = chance.below(4);
  const [iw, it] = [wide * 0.78, tall * 0.8];
  if (kind === 0) {
    // Bars that say that something has risen.
    for (let i = 0; i < 5; i++) {
      const p = u - iw + (i * 2 * iw) / 5;
      b.on(i % 2 ? a : c, f, p + 0.03, y - it, 0.15, p + (2 * iw) / 5 - 0.03, y - it + it * 1.7 * chance.between(0.25, 1), 0.165); // prettier-ignore
    }
  } else if (kind === 1) {
    // A cake, evenly cut.
    const r = Math.min(iw, it);
    const s = chance.whole(3, 7);
    for (let i = 0; i < s; i++) {
      const pts: V3[] = [b.spot(f, u, y, 0.165)];
      for (let k = 0; k <= 5; k++) {
        const t = ((i + 0.03 + (k / 5) * 0.94) / s) * Math.PI * 2;
        pts.push(b.spot(f, u + Math.cos(t) * r, y + Math.sin(t) * r, 0.165));
      }
      b.model.flat(i % 2 ? a : c).face(pts, f.flat ? [0, 0, f.out] : [f.out, 0, 0]);
    }
  } else if (kind === 2) {
    // A form, filled in.
    const ink = kit.of("paper", 0x5b5248);
    for (let i = 0; i < 7; i++) b.on(ink, f, u - iw, y + it - (i * 2 * it) / 7, 0.15, u - iw + 2 * iw * chance.between(0.4, 1), y + it - (i * 2 * it) / 7 + 0.035, 0.16); // prettier-ignore
    b.on(a, f, u + iw * 0.35, y - it, 0.15, u + iw * 0.9, y - it * 0.55, 0.165);
  } else {
    // Two halves of a landscape.
    b.on(a, f, u - wide * 0.9, y - tall * 0.9, 0.15, u + wide * 0.9, y - tall * 0.05, 0.16);
    b.on(c, f, u - wide * 0.9, y - tall * 0.05, 0.15, u + wide * 0.9, y + tall * 0.9, 0.158);
    const r = Math.min(wide, tall) * 0.34;
    const pts = Array.from({ length: 16 }, (_, k): V3 => b.spot(f, u + wide * 0.3 + Math.cos((k / 16) * 6.283) * r, y + tall * 0.35 + Math.sin((k / 16) * 6.283) * r, 0.168)); // prettier-ignore
    b.model.flat(kit.of("paper", 0xf1c75a)).face(pts, f.flat ? [0, 0, f.out] : [f.out, 0, 0]);
  }
}

/** Fronds that rise and bend over, or with `hangs` fall. */
export function fern(
  b: { model: Model },
  kit: Kit,
  at: V3,
  size: number,
  chance: Chance,
  fronds: number,
  hangs = false,
): void {
  // prettier-ignore
  const greens = [0x4f8a3a, 0x3f7434, 0x6aa246].map((c) => kit.of("leaf", c, { translucency: 0.45, tiling: 0 })); // prettier-ignore
  for (let i = 0; i < fronds; i++) {
    const m = b.model.flat(greens[i % 3]!);
    const a = (i / fronds) * Math.PI * 2 * 2.4 + chance.next() * 0.5;
    const long = size * chance.between(0.55, 1);
    const up = hangs ? chance.between(0.1, 0.5) : chance.between(0.7, 1.5);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const point = (t: number): V3 => {
      const out = long * t * (0.55 + 0.45 * t);
      const y = long * (up * t - (hangs ? 1.7 : 1.15) * t * t);
      return [at[0] + c * out, at[1] + y, at[2] + s * out];
    };
    const steps = kit.lean ? 5 : 8;
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const [p, q] = [point(t - 0.5 / steps), point(t + 0.55 / steps)];
      // Pairs of small leaves, shorter towards the tip.
      const wide = long * 0.33 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.86));
      for (const side of [-1, 1]) {
        const tip: V3 = [(p[0] + q[0]) / 2 + (q[0] - p[0]) * 0.7 - s * wide * side, (p[1] + q[1]) / 2 - wide * 0.28, (p[2] + q[2]) / 2 + (q[2] - p[2]) * 0.7 + c * wide * side]; // prettier-ignore
        if (side > 0) m.tri(p, q, tip);
        else m.tri(q, p, tip);
      }
    }
  }
}

/** What one sees out of the windows: lawn, trees, and the other wing of the house. It stays for good. */
export function outside(kit: Kit): Model {
  const chance = new Chance(77);
  const m = new Model();
  const y = -3.6;
  const lawn = kit.of("grass", 0x6f9a48);
  m.flat(lawn).face(
    [
      [-160, y, -160],
      [-160, y, 160],
      [160, y, 160],
      [160, y, -160],
    ],
    [0, 1, 0],
  );
  const path = kit.plain(0xd8c8a4, 0.95);
  m.flat(path).box([-19, y, 5], [2.2, 0.03, 80], 0);
  m.flat(path).box([-45, y, 6], [26, 0.03, 1.8], 0);
  const bark = kit.plain(0x5a4030, 0.9);
  const crowns = [0x4c7d35, 0x5f8f3c, 0x3f6d35].map((c) => kit.of("grass", c));
  for (let i = 0; i < 46; i++) {
    const [x, z] = i < 14 ? [i % 2 ? -23.5 : -14.5, -40 + i * 6.4] : [chance.between(-90, -30), chance.between(-90, 90)]; // prettier-ignore
    const r = chance.between(1.7, 2.9);
    const high = i < 14 ? 2.6 : 3.4;
    m.round(bark).pipe(
      [
        [x, y, z],
        [x, y + high, z],
      ],
      0.17,
      7,
    );
    for (let k = 0; k < 5; k++) {
      const [a, t] = [k * 2.4, k === 0 ? 0 : 0.55];
      const s = r * (k === 0 ? 1 : 0.62);
      m.round(crowns[i % 3]!).lathe(ball(s), 11, [x + Math.cos(a) * r * t, y + high + r * (0.75 + 0.3 * Math.sin(k * 1.7)), z + Math.sin(a) * r * t], "y"); // prettier-ignore
    }
  }
  // The other wing, windows and all.
  const wall = kit.of("plaster", 0xe9cf9d);
  const roof = kit.of("brick", 0xc96a48);
  const pane = kit.plain(0x5a7686, 0.12, { metallic: 0.4 });
  const white = kit.plain(0xf5ecd8, 0.7);
  for (const [x, z, long, high, turn] of [
    [-64, 0, 46, 12, 0],
    [-30, 96, 40, 11, 1],
  ] as const) {
    const at = (u: number, yy: number, n: number): V3 => (turn ? [x + u, y + yy, z - n] : [x + n, y + yy, z + u]); // prettier-ignore
    const half = (u: number, yy: number, n: number): V3 => (turn ? [u, yy, n] : [n, yy, u]);
    m.flat(wall).box(at(0, high / 2, 0), half(long, high / 2, 6));
    m.flat(white).box(at(0, high, 0), half(long + 0.4, 0.3, 6.4), 0.1);
    m.flat(roof).prism([[-6.6, 0], [6.6, 0], [0, 5]], at(0, high + 0.3, 0), turn ? [0, 0, 1] : [1, 0, 0], [0, 1, 0], long); // prettier-ignore
    for (let u = -long + 3; u < long - 2; u += 4.2)
      for (let k = 0; k < 3; k++) {
        m.flat(white).box(at(u, 2.6 + k * 3.7, 6), half(1.05, 1.45, 0.08));
        m.flat(pane).box(at(u, 2.6 + k * 3.7, 6.06), half(0.85, 1.25, 0.06));
        m.flat(white).box(at(u, 2.6 + k * 3.7, 6.1), half(0.05, 1.25, 0.07));
      }
  }
  return m;
}
