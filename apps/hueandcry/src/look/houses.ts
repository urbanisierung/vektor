/** Houses of six kinds. One looks down on them: most of the work is in the roofs. */
import type { MaterialId } from "@vektor/engine";
import { breathe } from "@vektor/shell";
import { Chance } from "../core/chance";
import type { Building, City } from "../core/city";
import { type Front, type Kit, Model } from "./kit";

type V3 = [number, number, number];
/** A frame at a house: x to the right along its front, z out of the front, y up from its foot. */
export class Frame {
  private readonly c: number;
  private readonly s: number;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly yaw: number,
  ) {
    this.c = Math.cos(yaw);
    this.s = Math.sin(yaw);
  }
  at(x: number, y: number, z: number): V3 {
    return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c];
  }
  out(x: number, y: number, z: number): V3 {
    return [x * this.c + z * this.s, y, -x * this.s + z * this.c];
  }
}
/** A box in a frame. */
export function block(
  m: Model,
  what: MaterialId,
  f: Frame,
  x: number,
  y: number,
  z: number,
  hx: number,
  hy: number,
  hz: number,
  bevel = 0,
): void {
  // prettier-ignore
  m.flat(what).box(f.at(x, y, z), [hx, hy, hz], bevel, f.yaw);
}
/** Four walls with windows, from y0 to y1. `wide` metres to a window, `tall` to a floor. */
export function walls(
  m: Model,
  what: MaterialId,
  f: Frame,
  hw: number,
  hd: number,
  y0: number,
  y1: number,
  wide: number,
  tall: number,
  seed: number,
  x = 0,
  z = 0,
): void {
  // prettier-ignore
  const sheet = m.sheet(what);
  const v0 = (seed % 4) / 4;
  const v1 = v0 + (y1 - y0) / tall / 4;
  const sides: [number, number, number, number, number][] = [
    [-hw, hd, hw, hd, hw * 2],
    [hw, hd, hw, -hd, hd * 2],
    [hw, -hd, -hw, -hd, hw * 2],
    [-hw, -hd, -hw, hd, hd * 2],
  ];
  for (const [i, [ax, az, bx, bz, long]] of sides.entries()) {
    const n = Math.max(1, Math.round(long / wide));
    const u0 = ((seed + i * 3) % 4) / 4;
    sheet.quad(f.at(x + ax, y0, z + az), f.at(x + bx, y0, z + bz), f.at(x + bx, y1, z + bz), f.at(x + ax, y1, z + az), u0, v0, u0 + n / 4, v1); // prettier-ignore
  }
}
/** Two slopes, the ridge along x or z, with gables of `end`. */
export function gable(
  m: Model,
  roof: MaterialId,
  end: MaterialId,
  f: Frame,
  hw: number,
  hd: number,
  y: number,
  rise: number,
  along: "x" | "z",
  eaves = 0.45,
  x = 0,
  z = 0,
): void {
  // prettier-ignore
  const at = (a: number, b: number, h: number): V3 => (along === "x" ? f.at(x + a, y + h, z + b) : f.at(x + b, y + h, z + a)); // prettier-ignore
  const out = (a: number, b: number, h: number): V3 => (along === "x" ? f.out(a, h, b) : f.out(b, h, a)); // prettier-ignore
  const [l, w] = along === "x" ? [hw, hd] : [hd, hw];
  const drop = (rise / w) * eaves;
  for (const s of [-1, 1]) {
    const [a, b] = [l + eaves * 0.6, w + eaves];
    m.flat(roof).face([at(-a, s * b, -drop), at(a, s * b, -drop), at(a, 0, rise), at(-a, 0, rise)], out(0, s * rise, w)); // prettier-ignore
    // The eaves have a thickness.
    m.flat(roof).face([at(-a, s * b, -drop), at(a, s * b, -drop), at(a, s * b, -drop - 0.22), at(-a, s * b, -drop - 0.22)], out(0, s, 0)); // prettier-ignore
    m.flat(end).face([at(s * l, -w, 0), at(s * l, w, 0), at(s * l, 0, rise)], out(s, 0, 0));
    m.flat(roof).face([at(s * a, -b, -drop), at(s * a, 0, rise), at(s * a, 0, rise - 0.25), at(s * a, -b, -drop - 0.25)], out(s, 0, 0)); // prettier-ignore
    m.flat(roof).face([at(s * a, b, -drop), at(s * a, 0, rise), at(s * a, 0, rise - 0.25), at(s * a, b, -drop - 0.25)], out(s, 0, 0)); // prettier-ignore
  }
}
/** Four slopes up to a ridge or a point. */
export function hip(
  m: Model,
  roof: MaterialId,
  f: Frame,
  hw: number,
  hd: number,
  y: number,
  rise: number,
  eaves = 0.5,
): void {
  // prettier-ignore
  const [w, d] = [hw + eaves, hd + eaves];
  const ridge = Math.max(0, w - d);
  const back = Math.max(0, d - w);
  const [p, q] = [f.at(-ridge, y + rise, back), f.at(ridge, y + rise, -back)];
  const c = [f.at(-w, y - 0.1, d), f.at(w, y - 0.1, d), f.at(w, y - 0.1, -d), f.at(-w, y - 0.1, -d)] as [V3, V3, V3, V3]; // prettier-ignore
  const face = (list: V3[], out: V3): void => m.flat(roof).face(list, out);
  if (back === 0) {
    face([c[0], c[1], q, p], f.out(0, rise, d));
    face([c[2], c[3], p, q], f.out(0, rise, -d));
    face([c[1], c[2], q], f.out(d, rise, 0));
    face([c[3], c[0], p], f.out(-d, rise, 0));
  } else {
    face([c[0], c[1], p], f.out(0, rise, w));
    face([c[2], c[3], q], f.out(0, rise, -w));
    face([c[1], c[2], q, p], f.out(w, rise, 0));
    face([c[3], c[0], p, q], f.out(-w, rise, 0));
  }
  for (let i = 0; i < 4; i++) {
    const [a, b] = [c[i]!, c[(i + 1) % 4]!];
    face([a, b, [b[0], b[1] - 0.24, b[2]], [a[0], a[1] - 0.24, a[2]]], [(a[0] + b[0]) / 2 - f.x, 0, (a[2] + b[2]) / 2 - f.z]); // prettier-ignore
  }
}

export interface Palette {
  tar: MaterialId[];
  tiles: MaterialId[];
  brick: MaterialId;
  parapet: MaterialId[];
  metal: MaterialId;
  dark: MaterialId;
  wood: MaterialId;
  glass: MaterialId;
  copper: MaterialId;
  cloths: MaterialId[];
  awnings: MaterialId[];
  leaf: MaterialId;
  white: MaterialId;
  front: (front: Front, colour: number) => MaterialId;
}
export const palette = (kit: Kit): Palette => ({
  tar: [0x6a6763, 0x575a5e, 0x7d7468, 0x85786a].map((c) => kit.of("tar", c, { porosity: 0.8 })),
  tiles: [0xb4583a, 0xa3492f, 0xc2714a, 0x8a4a38, 0x5d6670].map((c) => kit.of("tiles", c, { porosity: 0.25 })), // prettier-ignore
  brick: kit.of("brick", 0x9b5a42),
  parapet: [0xd9ccb2, 0xb9a78c, 0xc78e6c, 0xa9a69c].map((c) =>
    kit.of("plaster", c, { porosity: 0.3 }),
  ),
  metal: kit.of("sheet", 0x9aa2a4, { porosity: 0.3 }),
  dark: kit.plain(0x35383c, 0.6),
  wood: kit.of("wood", 0x8a6542),
  glass: kit.plain(0x2c4048, 0.12, { emissive: [2.2, 1.5, 0.75], atNight: true }),
  copper: kit.of("sheet", 0x6fa38f, { porosity: 0.2 }),
  cloths: [0xf0ebde, 0xd65a4a, 0x4d86b8, 0xe7b53f, 0x7fae8a, 0xd98ba6].map((c) => kit.of("cloth", c, { translucency: 0.35 })), // prettier-ignore
  awnings: [0xc9402f, 0x2f7d6a, 0xe0a02e, 0x3b659c, 0xd56f8a].map((c) => kit.of("cloth", c, { translucency: 0.3 })), // prettier-ignore
  leaf: kit.of("leaf", 0x55803c),
  white: kit.of("cloth", 0xf1ece0, { translucency: 0.3 }),
  front: (front, colour) => kit.front(front, colour),
});
const TOWN = [0xe8d3a8, 0xe3b48e, 0xd99a7c, 0xc9d0b4, 0xe9e0cc, 0xb7c6c9, 0xe2c37c, 0xcf8f86];
const BRICKS = [0xc27a56, 0xa85f45, 0xd0a06c, 0x9f7560, 0xb8b09c];
const DECO = [0xf0dfbc, 0xe6bca4, 0xbfd3c4, 0xe9cf8c, 0xd8c8d4];
const VILLA = [0xf4e8cf, 0xf0c9a8, 0xdfe3d0, 0xf2d9d0, 0xe6d58e];
const GREY = 0x9b9d9e;

/** Everything that stands about on a flat roof. */
function clutter(
  m: Model,
  p: Palette,
  f: Frame,
  hw: number,
  hd: number,
  y: number,
  chance: Chance,
): void {
  // prettier-ignore
  const spots = Math.max(2, Math.round((hw * hd) / 9));
  const taken: [number, number, number][] = [];
  const free = (r: number): [number, number] | null => {
    for (let i = 0; i < 8; i++) {
      const [x, z] = [chance.between(-hw + r + 0.3, hw - r - 0.3), chance.between(-hd + r + 0.3, hd - r - 0.3)]; // prettier-ignore
      if (hw < r + 0.4 || hd < r + 0.4 || taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)) continue; // prettier-ignore
      taken.push([x, z, r]);
      return [x, z];
    }
    return null;
  };
  for (let i = 0; i < spots; i++) {
    const what = chance.next();
    const at = free(what < 0.12 ? 1.7 : what < 0.55 ? 1 : 1.5);
    if (!at) continue;
    const [x, z] = at;
    if (what < 0.12) {
      // The house of the stairs.
      block(m, chance.of(p.parapet), f, x, y + 1.1, z, 1.3, 1.1, 1.5);
      block(m, chance.of(p.tar), f, x, y + 2.25, z, 1.45, 0.07, 1.65);
      block(m, p.dark, f, x, y + 0.9, z + 1.5, 0.45, 0.85, 0.04);
    } else if (what < 0.34) {
      block(m, p.brick, f, x, y + 0.75, z, 0.75, 0.75, 0.4);
      for (const o of [-0.4, 0, 0.4]) m.round(chance.next() < 0.7 ? p.tiles[2]! : p.dark).lathe([[0, 0.16], [0.55, 0.13], [0.55, 0]], 8, f.at(x + o, y + 1.5, z), "y"); // prettier-ignore
    } else if (what < 0.5) {
      // Rooflight.
      block(m, p.parapet[3]!, f, x, y + 0.2, z, 1, 0.22, 0.75);
      block(m, p.glass, f, x, y + 0.44, z, 0.88, 0.05, 0.63);
    } else if (what < 0.62) {
      // Water tank on legs.
      for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]] as const) block(m, p.dark, f, x + a, y + 0.7, z + b, 0.06, 0.7, 0.06); // prettier-ignore
      m.round(p.wood).lathe([[0, 0], [0, 1], [1.7, 1], [2.5, 0]], 14, f.at(x, y + 1.35, z), "y"); // prettier-ignore
    } else if (what < 0.82) {
      // Washing.
      const n = 3 + chance.below(3);
      const l = 1.4;
      for (const s of [-1, 1]) block(m, p.wood, f, x + s * l, y + 0.8, z, 0.05, 0.8, 0.05);
      const deep = chance.next() < 0.5 ? 0.35 : -0.35;
      for (let k = 0; k < n; k++) {
        const a = -l + 0.2 + (k * (2 * l - 0.3)) / n;
        const b = a + (2 * l - 0.5) / n;
        const h = chance.between(0.7, 1.1);
        const cloth = m.flat(chance.of(p.cloths));
        const list: [V3, V3, V3, V3] = [f.at(x + a, y + 1.5, z), f.at(x + b, y + 1.5, z), f.at(x + b, y + 1.5 - h, z + deep), f.at(x + a, y + 1.5 - h, z + deep)]; // prettier-ignore
        cloth.face(list, f.out(0, 0.3, 1));
        cloth.face(list, f.out(0, -0.3, -1));
      }
    } else if (what < 0.92) {
      block(m, p.metal, f, x, y + 0.45, z, 0.8, 0.45, 0.6);
      m.round(p.dark).lathe([[0, 0.42], [0.06, 0.42], [0.06, 0]], 10, f.at(x, y + 0.9, z), "y"); // prettier-ignore
    } else {
      // Somebody grows tomatoes.
      block(m, p.wood, f, x, y + 0.2, z, 1.2, 0.2, 0.5);
      for (const o of [-0.8, 0, 0.8]) m.round(p.leaf).lathe([[0, 0], [0.1, 0.42], [0.5, 0.4], [0.75, 0]], 7, f.at(x + o, y + 0.35, z), "y"); // prettier-ignore
    }
  }
}
export const BASE = -2.6;
/** Its foot: the lowest ground around it, a little under. */
export function footing(city: City, b: Building): number {
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  let y = Infinity;
  for (const [x, z] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) y = Math.min(y, city.land(b.x + x * b.hw * c + z * b.hd * s, b.z - x * b.hw * s + z * b.hd * c)); // prettier-ignore
  return y;
}
function house(m: Model, p: Palette, city: City, b: Building): void {
  const chance = new Chance(b.seed * 13 + 7);
  const low = footing(city, b);
  const y = city.land(b.x, b.z);
  const f = new Frame(b.x, y, b.z, b.yaw);
  const { hw, hd, high, seed } = b;
  const foot = low - y - 0.3;
  if (foot < -0.35) block(m, p.parapet[1]!, f, 0, foot / 2, 0, hw - 0.02, -foot / 2, hd - 0.02);
  // Grey & Sons have been here already.
  const grey = b.floors > 1 && chance.next() < 0.1;
  const flat = (top: number, w = hw, d = hd, x = 0, z = 0): void => {
    const rim = chance.of(p.parapet);
    block(m, chance.of(p.tar), f, x, top - 0.1, z, w - 0.2, 0.12, d - 0.2);
    for (const s of [-1, 1]) {
      block(m, rim, f, x + s * (w - 0.16), top + 0.2, z, 0.18, 0.42, d);
      block(m, rim, f, x, top + 0.2, z + s * (d - 0.16), w, 0.42, 0.18);
    }
  };
  const shops = (colour: number): void => {
    // A ground floor of glass towards the street, with a blind over it.
    const n = Math.max(1, Math.round((hw * 2) / 3.4));
    const h = 3.2;
    m.sheet(p.front("shop", colour)).quad(f.at(-hw, 0, hd + 0.06), f.at(hw, 0, hd + 0.06), f.at(hw, h, hd + 0.06), f.at(-hw, h, hd + 0.06), (seed % 4) / 4, 0, (seed % 4) / 4 + n / 4, 0.25); // prettier-ignore
    const cloth = chance.of(p.awnings);
    const [a, d] = [hw - 0.5, 1.5];
    const stripes = Math.round(a * 2);
    for (let k = 0; k < stripes; k++) {
      const [x0, x1] = [-a + (k * 2 * a) / stripes, -a + ((k + 1) * 2 * a) / stripes];
      const of = m.flat(k % 2 ? p.white : cloth);
      of.face([f.at(x0, 2.9, hd), f.at(x1, 2.9, hd), f.at(x1, 2.35, hd + d), f.at(x0, 2.35, hd + d)], f.out(0, 1, 0.4)); // prettier-ignore
      of.face([f.at(x0, 2.35, hd + d), f.at(x1, 2.35, hd + d), f.at(x1, 2.05, hd + d), f.at(x0, 2.05, hd + d)], f.out(0, 0, 1)); // prettier-ignore
    }
  };
  switch (b.style) {
    case "warehouse": {
      const c = grey ? GREY : chance.of(BRICKS);
      walls(m, p.front("ware", c), f, hw, hd, 0, high, 3.2, 4, seed);
      const roof = chance.next() < 0.6 ? p.metal : chance.of(p.tiles);
      if (hw > 5 && chance.next() < 0.5) {
        // Saw-teeth with glass to the north.
        const n = Math.max(2, Math.round(hw / 2.2));
        const w = (hw * 2) / n;
        for (let k = 0; k < n; k++) {
          const x0 = -hw + k * w;
          m.flat(roof).face([f.at(x0, high, -hd - 0.2), f.at(x0, high, hd + 0.2), f.at(x0 + w, high + 1.7, hd + 0.2), f.at(x0 + w, high + 1.7, -hd - 0.2)], f.out(-1.7, w, 0)); // prettier-ignore
          m.flat(p.glass).face([f.at(x0 + w, high + 0.2, -hd), f.at(x0 + w, high + 0.2, hd), f.at(x0 + w, high + 1.62, hd), f.at(x0 + w, high + 1.62, -hd)], f.out(1, 0, 0)); // prettier-ignore
          for (const s of [-1, 1]) m.flat(p.brick).face([f.at(x0, high, s * hd), f.at(x0 + w, high, s * hd), f.at(x0 + w, high + 1.7, s * hd)], f.out(0, 0, s)); // prettier-ignore
        }
      } else {
        const rise = Math.min(hw, hd) * 0.55;
        gable(m, roof, p.brick, f, hw, hd, high, rise, hw > hd ? "x" : "z", 0.4);
        const l = Math.max(hw, hd) * 0.55;
        // A lantern of glass along the ridge.
        if (hw > 4) {
          const [x, z] = hw > hd ? [l, 0.7] : [0.7, l];
          block(m, p.glass, f, 0, high + rise + 0.25, 0, x, 0.35, z);
          block(m, p.metal, f, 0, high + rise + 0.65, 0, x + 0.2, 0.07, z + 0.2);
        }
      }
      // The beam of the hoist.
      block(m, p.dark, f, 0, high - 0.4, hd + 0.6, 0.12, 0.14, 0.9);
      break;
    }
    case "gable": {
      const c = grey ? GREY : chance.of([...BRICKS, 0xd9b36a, 0xb9584a, 0x7f9a93, 0xe6dcc4]);
      walls(m, p.front("gable", c), f, hw, hd, 0, high, 2, 3.4, seed);
      const rise = hw * 1.05;
      gable(m, chance.of(p.tiles), p.parapet[b.seed % 4]!, f, hw, hd, high, rise, "z", 0.2);
      // Stepped front.
      const wall = p.parapet[(b.seed + 1) % 4]!;
      for (let k = 0; k < 4; k++) block(m, wall, f, 0, high + (rise / 4) * (k + 0.5) + 0.2, hd - 0.05, hw * (1 - k / 4) + 0.12, rise / 8 + 0.06, 0.24); // prettier-ignore
      block(m, p.brick, f, hw * 0.45, high + rise * 0.85, -hd * 0.4, 0.4, 1, 0.55);
      block(m, p.dark, f, hw * 0.45, high + rise * 0.85 + 1.02, -hd * 0.4, 0.3, 0.05, 0.42);
      break;
    }
    case "town": {
      const c = grey ? GREY : chance.of(TOWN);
      walls(m, p.front("town", c), f, hw, hd, 0, high, 2.2, 3.4, seed);
      if (hd > 4.4) shops(c);
      if (chance.next() < 0.5) {
        flat(high);
        clutter(m, p, f, hw - 0.4, hd - 0.4, high + 0.02, chance);
      } else {
        // Mansard: steep tiles, a flat middle, dormers.
        const rise = 2.6;
        const roof = chance.of(p.tiles);
        const [w, d] = [hw - 1.5, hd - 1.5];
        for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) // prettier-ignore
          m.flat(roof).face([f.at(ax * (hw + 0.2), high, az * (hd + 0.2)), f.at(bx * (hw + 0.2), high, bz * (hd + 0.2)), f.at(bx * w, high + rise, bz * d), f.at(ax * w, high + rise, az * d)], f.out((ax + bx) * rise, 1.6, (az + bz) * rise)); // prettier-ignore
        block(m, p.parapet[seed % 4]!, f, 0, high + 0.02, 0, hw + 0.28, 0.14, hd + 0.28);
        block(m, chance.of(p.tar), f, 0, high + rise, 0, w + 0.05, 0.08, d + 0.05);
        const n = Math.max(1, Math.floor(hw / 1.7));
        for (let k = 0; k < n; k++)
          for (const s of [-1, 1]) {
            const x = -hw + ((k + 0.5) * 2 * hw) / n;
            block(m, p.parapet[0]!, f, x, high + 1.1, s * (hd - 0.55), 0.6, 0.85, 0.6);
            block(m, p.glass, f, x, high + 1.1, s * (hd + 0.06), 0.4, 0.55, 0.03);
            block(m, p.metal, f, x, high + 2, s * (hd - 0.5), 0.72, 0.07, 0.72);
          }
        if (w > 1.5 && d > 1.5) clutter(m, p, f, w, d, high + rise + 0.05, chance);
      }
      break;
    }
    case "office": {
      const c = grey ? GREY : chance.of([0xb9c4c0, 0xd8cdb4, 0xa9b7bd, 0xc7b8a0]);
      walls(m, p.front("office", c), f, hw, hd, 0, high, 1.9, 3.6, seed);
      flat(high);
      clutter(m, p, f, hw - 0.5, hd - 0.5, high + 0.02, chance);
      block(m, p.metal, f, 0, high + 1.4, -hd * 0.3, hw * 0.45, 1.4, hd * 0.3);
      block(m, chance.of(p.tar), f, 0, high + 2.85, -hd * 0.3, hw * 0.47, 0.08, hd * 0.32);
      break;
    }
    case "deco": {
      const c = grey ? GREY : chance.of(DECO);
      const mat = p.front("deco", c);
      const step = high - 3.4;
      walls(m, mat, f, hw, hd, 0, step, 2.1, 3.4, seed);
      shops(c);
      flat(step);
      const [w, d] = [hw * 0.72, hd * 0.68];
      walls(m, mat, f, w, d, step, high + 1, 2.1, 3.4, seed + 1);
      flat(high + 1, w, d);
      block(m, p.parapet[0]!, f, 0, high + 1.6, hd * 0.68, 0.9, 2.4, 0.35);
      block(m, chance.next() < 0.5 ? p.copper : p.parapet[2]!, f, 0, high + 4.1, hd * 0.68, 0.5, 0.5, 0.3); // prettier-ignore
      clutter(m, p, f, w - 0.4, d - 0.4, high + 1.02, chance);
      break;
    }
    case "villa": {
      const c = grey ? GREY : chance.of(VILLA);
      walls(m, p.front("town", c), f, hw, hd, 0, high, 2.6, 3.1, seed);
      hip(m, p.tiles[b.seed % 4]!, f, hw, hd, high, Math.min(hw, hd) * 0.62);
      block(m, p.brick, f, hw * 0.5, high + 1.9, 0, 0.45, 1.5, 0.45);
      // A porch, a path, a hedge, now and then a pool.
      block(m, p.parapet[0]!, f, 0, 2.75, hd + 1, 1.7, 0.12, 1.1);
      for (const s of [-1.45, 1.45]) block(m, p.white, f, s, 1.35, hd + 1.9, 0.12, 1.35, 0.12);
      break;
    }
    case "cottage": {
      const c = grey ? GREY : chance.of([...TOWN, ...VILLA]);
      walls(m, p.front("town", c), f, hw, hd, 0, high, 2.4, 3.1, seed);
      gable(m, chance.of(p.tiles), p.parapet[b.seed % 4]!, f, hw, hd, high, Math.min(hw, hd) * 0.72, hw >= hd ? "x" : "z"); // prettier-ignore
      if (hw > 3)
        block(m, p.brick, f, hw * 0.55, high + Math.min(hw, hd) * 0.6, hd * 0.2, 0.36, 1, 0.36);
      break;
    }
    case "booth": {
      const [a, w] = [chance.of(p.awnings), p.white];
      block(m, p.wood, f, 0, 1.3, 0, hw - 0.3, 1.3, hd - 0.3);
      const n = Math.max(4, Math.round(hw * 1.6));
      const rise = 1.6;
      for (let k = 0; k < n; k++)
        for (const s of [-1, 1]) {
          const [x0, x1] = [-hw + (k * 2 * hw) / n, -hw + ((k + 1) * 2 * hw) / n];
          m.flat(k % 2 ? w : a).face([f.at(x0, 2.5, s * (hd + 0.4)), f.at(x1, 2.5, s * (hd + 0.4)), f.at(x1, 2.5 + rise, 0), f.at(x0, 2.5 + rise, 0)], f.out(0, hd, s * rise)); // prettier-ignore
          m.flat(k % 2 ? w : a).face([f.at(x0, 2.5, s * (hd + 0.4)), f.at(x1, 2.5, s * (hd + 0.4)), f.at(x1, 2.1, s * (hd + 0.4)), f.at(x0, 2.1, s * (hd + 0.4))], f.out(0, 0, s)); // prettier-ignore
        }
      for (const s of [-1, 1]) m.flat(w).face([f.at(s * hw, 2.5, -hd - 0.4), f.at(s * hw, 2.5, hd + 0.4), f.at(s * hw, 2.5 + rise, 0)], f.out(s, 0, 0)); // prettier-ignore
      break;
    }
    default:
  }
}
export async function houses(kit: Kit, city: City, p: Palette): Promise<void> {
  // By quarters of the city, so that what is far away is not drawn.
  const groups = new Map<string, Building[]>();
  for (const b of city.buildings) {
    if (b.style === "place") continue;
    const key = `${Math.floor(b.x / 130)},${Math.floor(b.z / 130)}`;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  for (const list of groups.values()) {
    const m = new Model();
    for (const [i, b] of list.entries()) {
      house(m, p, city, b);
      if (i % 14 === 13) await breathe();
    }
    kit.place(m);
    await breathe();
  }
}
