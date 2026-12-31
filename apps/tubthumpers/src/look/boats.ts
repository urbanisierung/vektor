/** The fleet: wind-up toys of tin, wood and sponge. The bow looks along +x, right is +z, 0 is the middle of the hull. */
import type { Mesher, V3 } from "@vektor/shell";
import type { BoatName } from "../core/tuning";
import { type Kit, Model } from "./kit";

export interface Coat {
  hull: number;
  trim: number;
}
const TAU = Math.PI * 2;
const CREAM = 0xf8eed6;
const DARK = 0x23262e;

/** A hull out of ribs: x, half width at deck, height of deck, how deep, and how full below (1 is a box, 2 round). */
type Rib = readonly [x: number, wide: number, deck: number, deep: number, full: number];
function hull(skin: Mesher, deck: Mesher, ribs: readonly Rib[], bulwark = 0.1): void {
  const n = 14;
  const at = ([x, w, top, deep, full]: Rib, k: number, inset = 0): V3 => {
    const a = (k / n) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = (v: number): number => Math.sign(v) * Math.abs(v) ** (1 / full);
    return [x, top - (top + deep) * r(s), -(w - inset) * r(c)];
  };
  // Smooth between the ribs given.
  const all: Rib[] = [];
  for (let i = 0; i < ribs.length - 1; i++) {
    const [a, b, c, d] = [ribs[Math.max(0, i - 1)]!, ribs[i]!, ribs[i + 1]!, ribs[Math.min(ribs.length - 1, i + 2)]!]; // prettier-ignore
    for (let s = 0; s < 4; s++) {
      const t = s / 4;
      all.push(
        b.map((_, k) => {
          const [p, q, r, u] = [a[k]!, b[k]!, c[k]!, d[k]!];
          return (
            q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - u + t * (3 * (q - r) + u - p)))
          );
        }) as unknown as Rib,
      );
    }
  }
  all.push(ribs.at(-1)!);
  const rows = all.map((rib) => Array.from({ length: n + 1 }, (_, k) => at(rib, k)));
  skin.grid(rows.toReversed());
  // Ends.
  for (const [row, out] of [[rows[0]!, -1], [rows.at(-1)!, 1]] as const) skin.face(row, [out, 0, 0]); // prettier-ignore
  // The deck lies a little lower than the edge, with a wall around it.
  const t = 0.07;
  const inner = all.map((rib) => [[rib[0] * 0.985, rib[2], -(Math.max(0.01, rib[1] - t))], [rib[0] * 0.985, rib[2], Math.max(0.01, rib[1] - t)]] as [V3, V3]); // prettier-ignore
  const low = (p: V3): V3 => [p[0], p[1] - bulwark, p[2]];
  skin.grid(all.map((rib, i) => [rows[i]!.at(-1)!, inner[i]![1], low(inner[i]![1])]).toReversed());
  skin.grid(all.map((rib, i) => [low(inner[i]![0]), inner[i]![0], rows[i]![0]!]).toReversed());
  deck.grid(inner.map(([a, b]) => [low(a), low(b)]));
}
const ball = (mesh: Mesher, at: V3, r: V3 | number, segments = 16): void => {
  const [rx, ry, rz] = typeof r === "number" ? [r, r, r] : r;
  const rows: V3[][] = [];
  const half = segments / 2;
  for (let k = 0; k <= half; k++) {
    const h = 0.0005 + (k / half) * (Math.PI - 0.001);
    rows.push(
      Array.from({ length: segments + 1 }, (_, s) => {
        const a = (s / segments) * TAU;
        return [at[0] + Math.cos(a) * Math.sin(h) * rx, at[1] + Math.cos(h) * ry, at[2] + Math.sin(a) * Math.sin(h) * rz] as V3; // prettier-ignore
      }),
    );
  }
  mesh.grid(rows);
};
/** A ring like a rubber fender along an outline. */
const band = (mesh: Mesher, ribs: readonly Rib[], y: number, r: number, out = 0.02): void => {
  const right: V3[] = ribs.map(([x, w, top]) => [x, top + y, w + out]);
  const left: V3[] = ribs.map(([x, w, top]) => [x, top + y, -w - out]);
  mesh.pipe([...right, ...left.toReversed()], r, 8);
};
const chimney = (
  kit: Kit,
  m: Model,
  at: V3,
  r: number,
  high: number,
  colour: number,
  top = DARK,
): void => {
  // prettier-ignore
  m.round(kit.of("toy", colour)).lathe([[0, r * 1.06], [high * 0.7, r], [high * 0.7, 0.01]], 16, at, "y"); // prettier-ignore
  m.round(kit.of("toy", top)).lathe([[high * 0.68, r * 1.08], [high * 0.95, r * 1.1], [high, r * 1.2], [high, r * 0.8], [high * 0.8, r * 0.75], [high * 0.8, 0.01]], 16, at, "y"); // prettier-ignore
};
const porthole = (kit: Kit, m: Model, at: V3, r: number, axis: "x" | "z", side = 1): void => {
  const ring = m.round(kit.of("metal", 0xe2b04a, { metallic: 1 }));
  const glass = m.round(kit.of("toy", 0x9fd4e8, { roughness: 0.35 }));
  const path = Array.from({ length: 15 }, (_, i) => {
    const a = (i / 14) * TAU;
    return (axis === "z" ? [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r, at[2]] : [at[0], at[1] + Math.sin(a) * r, at[2] + Math.cos(a) * r]) as V3; // prettier-ignore
  });
  ring.pipe(path, r * 0.24, 6);
  glass.face(path.slice(0, -1), axis === "z" ? [0, 0, side] : [side, 0, 0]);
};

/** The key at the back of every boat; it turns as long as the clockwork runs. Its axis is x. */
export function windKey(kit: Kit): Model {
  const m = new Model();
  const brass = m.round(kit.of("metal", 0xf0be55, { metallic: 1 }));
  brass.pipe([[0, 0, 0], [-0.4, 0, 0]], 0.055, 8); // prettier-ignore
  for (const s of [-1, 1]) {
    const loop = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * TAU;
      return [-0.5 - Math.cos(a) * 0.13, s * (0.2 + Math.sin(a) * 0.2), 0] as V3;
    });
    brass.pipe(loop, 0.05, 7);
  }
  return m;
}
/** Where the key sits. */
export const KEY: Readonly<Record<BoatName, V3>> = {
  tug: [-1.42, 0.42, 0],
  duck: [-1.02, 0.62, 0],
  wheel: [-0.72, 1.02, 0],
  sub: [-1.55, 0.2, 0],
  sponge: [-1.3, 0.55, 0],
  zip: [-1.5, 0.42, 0],
  nut: [-1.22, 0.45, 0],
  dish: [-1.42, 0.32, 0],
};
/** The wheel of the paddle steamer, turning about z. */
export function paddles(kit: Kit, coat: Coat): Model {
  const m = new Model();
  const wood = m.flat(kit.of("toy", coat.trim));
  const iron = m.round(kit.of("toy", DARK));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const u: V3 = [c, s, 0];
    wood.prism([[0.3, -0.035], [0.56, -0.035], [0.56, 0.035], [0.3, 0.035]], [0, 0, 0], u, [-s, c, 0], 0.5); // prettier-ignore
    for (const z of [-0.42, 0.42]) iron.pipe([[0, 0, z], [c * 0.5, s * 0.5, z]], 0.03, 5); // prettier-ignore
  }
  for (const z of [-0.42, 0.42])
    iron.pipe(Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * TAU) * 0.44, Math.sin((i / 16) * TAU) * 0.44, z] as V3), 0.035, 6); // prettier-ignore
  iron.pipe([[0, 0, -0.6], [0, 0, 0.6]], 0.06, 8); // prettier-ignore
  return m;
}
export const WHEEL_AT: V3 = [-1.28, 0.22, 0];

const BUILD: Readonly<Record<BoatName, (kit: Kit, m: Model, coat: Coat) => void>> = {
  tug(kit, m, { hull: H, trim: T }) {
    const ribs: Rib[] = [[-1.4, 0.5, 0.42, 0.4, 2.2], [-1.05, 0.76, 0.38, 0.5, 2.6], [0, 0.84, 0.4, 0.55, 2.8], [0.8, 0.72, 0.52, 0.5, 2.4], [1.28, 0.36, 0.68, 0.36, 2], [1.48, 0.06, 0.76, 0.1, 1.6]]; // prettier-ignore
    hull(m.round(kit.of("toy", H, { clearcoat: 0.8 })), m.round(kit.of("wood", 0xb98452)), ribs);
    band(m.round(kit.of("stone", 0x2b2c31, { roughness: 0.8 })), ribs, -0.13, 0.1);
    const nose = m.round(kit.of("stone", 0x2b2c31, { roughness: 0.8 }));
    ball(nose, [1.42, 0.45, 0], [0.2, 0.26, 0.24]);
    const house = m.flat(kit.of("toy", CREAM, { clearcoat: 0.6 }));
    house.box([-0.08, 0.68, 0], [0.42, 0.36, 0.42], 0.07);
    m.flat(kit.of("toy", 0x3b5b74, { roughness: 0.3 })).box(
      [0.33, 0.78, 0],
      [0.03, 0.13, 0.31],
      0.02,
    );
    for (const z of [-0.41, 0.41]) m.flat(kit.of("toy", 0x3b5b74, { roughness: 0.3 })).box([-0.02, 0.78, z], [0.26, 0.13, 0.03], 0.02); // prettier-ignore
    m.flat(kit.of("toy", T, { clearcoat: 0.8 })).box([-0.02, 1.08, 0], [0.56, 0.055, 0.54], 0.05);
    chimney(kit, m, [-0.72, 0.36, 0], 0.2, 1.02, T);
    ball(m.round(kit.glow(0xffe2a0, 2.2)), [0.18, 1.2, 0], 0.08, 10);
  },
  duck(kit, m, { hull: H, trim: T }) {
    const coat = m.round(kit.of("toy", H, { clearcoat: 0.8 }));
    for (const z of [-0.55, 0.55]) {
      const ribs: Rib[] = [[-1.4, 0.1, 0.16, 0.12, 2], [-0.9, 0.24, 0.12, 0.42, 2], [0.4, 0.26, 0.14, 0.5, 2], [1.1, 0.16, 0.24, 0.36, 1.8], [1.45, 0.03, 0.34, 0.02, 1.6]]; // prettier-ignore
      const [skin, deck] = [new Model(), new Model()];
      hull(skin.round(0 as never), deck.round(0 as never), ribs, 0.04);
      m.round(kit.of("toy", T, { clearcoat: 0.8 })).append(skin.round(0 as never), {
        at: [0, 0, z],
        yaw: 0,
      });
      m.round(kit.of("toy", CREAM)).append(deck.round(0 as never), { at: [0, 0, z], yaw: 0 });
    }
    // A duck lies across both, its bill low over the water.
    ball(coat, [-0.2, 0.42, 0], [1.0, 0.42, 0.6], 20);
    coat.lathe(
      [
        [-1.25, 0.02],
        [-1.1, 0.12],
        [-0.8, 0.3],
      ],
      12,
      [0, 0.62, 0],
      "x",
    );
    ball(coat, [0.62, 0.86, 0], 0.4, 18);
    for (const z of [-1, 1]) {
      ball(
        m.round(kit.of("toy", T, { clearcoat: 0.8 })),
        [-0.35, 0.52, z * 0.5],
        [0.52, 0.24, 0.16],
        14,
      );
      ball(m.round(kit.of("toy", CREAM)), [0.8, 0.98, z * 0.27], [0.1, 0.13, 0.1], 10);
      ball(m.round(kit.of("toy", DARK, { roughness: 0.4 })), [0.87, 0.99, z * 0.31], 0.065, 10);
    }
    const bill = m.round(kit.of("toy", 0xff8a1c, { clearcoat: 0.8 }));
    ball(bill, [1.14, 0.7, 0], [0.42, 0.075, 0.36], 16);
    ball(bill, [1.16, 0.56, 0], [0.4, 0.06, 0.32], 16);
  },
  wheel(kit, m, { hull: H, trim: T }) {
    const ribs: Rib[] = [[-1.1, 0.68, 0.24, 0.34, 4], [-0.6, 0.76, 0.24, 0.4, 4], [0.6, 0.74, 0.26, 0.42, 3.4], [1.2, 0.44, 0.34, 0.34, 2.4], [1.48, 0.1, 0.42, 0.1, 1.8]]; // prettier-ignore
    hull(
      m.round(kit.of("toy", H, { clearcoat: 0.8 })),
      m.round(kit.of("wood", 0xc79560)),
      ribs,
      0.06,
    );
    const white = m.flat(kit.of("toy", CREAM, { clearcoat: 0.5 }));
    white.box([-0.02, 0.42, 0], [0.7, 0.2, 0.5], 0.04);
    m.flat(kit.of("toy", H, { clearcoat: 0.8 })).box([0, 0.66, 0], [0.92, 0.04, 0.68], 0.04);
    white.box([-0.12, 0.86, 0], [0.42, 0.16, 0.34], 0.04);
    m.flat(kit.of("toy", T, { clearcoat: 0.8 })).box([-0.1, 1.06, 0], [0.56, 0.045, 0.46], 0.04);
    for (const x of [-0.8, 0, 0.8]) for (const z of [-0.6, 0.6]) m.round(kit.of("toy", CREAM)).pipe([[x, 0.2, z], [x, 0.66, z]], 0.035, 6); // prettier-ignore
    for (const x of [-0.42, 0, 0.42]) for (const z of [-1, 1]) porthole(kit, m, [x, 0.45, z * 0.51], 0.09, "z", z); // prettier-ignore
    for (const z of [-0.3, 0.3]) chimney(kit, m, [0.5, 0.68, z], 0.11, 0.86, T);
    for (const z of [-0.62, 0.62]) m.flat(kit.of("toy", H)).box([-1.2, 0.24, z], [0.3, 0.06, 0.045], 0.02); // prettier-ignore
  },
  sub(kit, m, { hull: H, trim: T }) {
    const coat = m.round(kit.of("toy", H, { clearcoat: 0.8 }));
    coat.lathe([[-1.5, 0.02], [-1.42, 0.14], [-1.05, 0.38], [-0.5, 0.56], [0.3, 0.6], [0.95, 0.5], [1.32, 0.28], [1.46, 0.02]], 22, [0, 0.02, 0], "x"); // prettier-ignore
    const trim = m.round(kit.of("toy", T, { clearcoat: 0.8 }));
    for (const [x, r] of [[-0.62, 0.55], [0.62, 0.575]] as const) trim.lathe([[x - 0.06, r], [x - 0.05, r + 0.035], [x + 0.05, r + 0.035], [x + 0.06, r]], 22, [0, 0.02, 0], "x"); // prettier-ignore
    coat.lathe(
      [
        [0.4, 0.42],
        [0.86, 0.34],
        [0.94, 0.3],
        [0.95, 0.02],
      ],
      18,
      [-0.05, 0, 0],
      "y",
    );
    trim.lathe(
      [
        [0.93, 0.36],
        [1.0, 0.36],
        [1.0, 0.02],
      ],
      18,
      [-0.05, 0, 0],
      "y",
    );
    const brass = m.round(kit.of("metal", 0xe8b54c, { metallic: 1 }));
    brass.pipe([[-0.05, 0.9, 0.05], [-0.05, 1.42, 0.05], [0.16, 1.42, 0.05]], 0.055, 8); // prettier-ignore
    ball(m.round(kit.of("toy", 0x9fd4e8, { roughness: 0.3 })), [0.18, 1.42, 0.05], 0.065, 10);
    for (const x of [-0.25, 0.2])
      for (const z of [-1, 1]) porthole(kit, m, [x, 0.22, z * 0.57], 0.12, "z", z);
    porthole(kit, m, [1.02, 0.18, 0], 0.17, "x", 1);
    const fin = m.flat(kit.of("toy", T, { clearcoat: 0.8 }));
    for (const z of [-0.62, 0.62]) fin.box([-1.12, 0.02, z * 0.7], [0.2, 0.03, 0.3], 0.03);
    fin.prism([[-1.4, 0.05], [-0.95, 0.3], [-1.08, 0.72], [-1.44, 0.72]], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.035); // prettier-ignore
    for (const s of [-1, 1]) ball(m.round(kit.glow(0xffe9b0, 2.4)), [1.2, 0.34, s * 0.2], 0.06, 8);
  },
  sponge(kit, m, { hull: H, trim: T }) {
    // A cushion of rubber, on it a sponge with holes, and a fan.
    const skirt = m.round(kit.of("stone", 0x2f3138, { roughness: 0.75 }));
    skirt.pipe(outline(1, -0.14), 0.24, 12);
    m.flat(kit.of("toy", T, { clearcoat: 0.7 })).box([0, 0.1, 0], [1.18, 0.07, 0.68], 0.06);
    const soft = m.flat(kit.of("cloth", H));
    soft.box([0.08, 0.4, 0], [1.0, 0.24, 0.6], 0.13);
    const holes = m.round(kit.of("cloth", H, { baseColor: [0.02, 0.02, 0.02], roughness: 1 }));
    // Holes: flat dark discs, a hair above.
    const hole = (x: number, y: number, z: number, r: number, axis: 0 | 1 | 2): void => {
      const s = axis === 0 ? Math.sign(x) : axis === 1 ? 1 : Math.sign(z);
      const out: V3 = [axis === 0 ? s : 0, axis === 1 ? s : 0, axis === 2 ? s : 0];
      holes.face(Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * TAU;
        const [c, d] = [Math.cos(a) * r, Math.sin(a) * r * 0.8];
        return (axis === 0 ? [x, y + c, z + d] : axis === 1 ? [x + c, y, z + d] : [x + c, y + d, z]) as V3;
      }), out); // prettier-ignore
    };
    for (let i = 0; i < 26; i++) {
      const [a, b] = [((i * 0.618) % 1) - 0.5, ((i * 0.381 + 0.13) % 1) - 0.5];
      const r = 0.045 + 0.055 * ((i * 0.27) % 1);
      if (i % 3 === 0) hole(0.08 + a * 1.55, 0.644, b * 0.85, r, 1);
      else if (i % 3 === 1)
        hole(0.08 + a * 1.55, 0.4 + b * 0.24, i % 2 ? 0.604 : -0.604, r * 0.8, 2);
      else hole(i % 2 ? 1.084 : -0.924, 0.4 + b * 0.24, a * 0.8, r * 0.8, 0);
    }
    const eyes = m.round(kit.of("toy", CREAM, { clearcoat: 0.8 }));
    const dots = m.round(kit.of("toy", DARK, { roughness: 0.4 }));
    for (const z of [-0.24, 0.24]) {
      ball(eyes, [0.92, 0.7, z], 0.17, 14);
      ball(dots, [1.05, 0.73, z], 0.075, 10);
    }
    const cage = m.round(kit.of("toy", T, { clearcoat: 0.7 }));
    cage.pipe(Array.from({ length: 21 }, (_, i) => [-0.82, 0.98 + Math.sin((i / 20) * TAU) * 0.36, Math.cos((i / 20) * TAU) * 0.36] as V3), 0.06, 8); // prettier-ignore
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      m.flat(kit.of("toy", CREAM)).prism([[0.05, -0.05], [0.3, -0.09], [0.3, 0.09], [0.05, 0.05]], [-0.82, 0.98, 0], [0, Math.sin(a), Math.cos(a)], [0.5, Math.cos(a) * 0.86, -Math.sin(a) * 0.86], 0.012); // prettier-ignore
    }
  },
  zip(kit, m, { hull: H, trim: T }) {
    const ribs: Rib[] = [[-1.45, 0.52, 0.34, 0.22, 3], [-0.8, 0.62, 0.34, 0.34, 2.6], [0.2, 0.54, 0.36, 0.42, 2], [1.0, 0.3, 0.4, 0.3, 1.7], [1.6, 0.02, 0.44, 0.0, 1.5]]; // prettier-ignore
    hull(
      m.round(kit.of("toy", H, { clearcoat: 1 })),
      m.round(kit.of("toy", H, { clearcoat: 1 })),
      ribs,
      -0.03,
    );
    const trim = m.round(kit.of("toy", T, { clearcoat: 1 }));
    trim.lathe(
      [
        [-0.15, 0.02],
        [-0.1, 0.2],
        [0.35, 0.24],
        [0.8, 0.14],
        [1.1, 0.01],
      ],
      16,
      [0.05, 0.36, 0],
      "x",
    );
    m.flat(kit.of("toy", 0x20242c)).box([-0.42, 0.38, 0], [0.26, 0.06, 0.28], 0.04);
    ball(m.round(kit.of("toy", CREAM, { clearcoat: 1 })), [-0.42, 0.62, 0], 0.2, 16);
    m.round(kit.of("toy", DARK)).lathe(
      [
        [-0.02, 0.205],
        [0.05, 0.215],
        [0.09, 0.19],
      ],
      14,
      [-0.42, 0.62, 0],
      "x",
    );
    const glass = m.flat(kit.of("toy", 0x9fd4e8, { roughness: 0.3 }));
    glass.prism([[-0.2, 0.0], [0.0, 0.3], [0.04, 0.3], [-0.1, 0.0]], [-0.02, 0.38, 0], [-1, 0, 0], [0, 1, 0], 0.26); // prettier-ignore
    const steel = m.round(kit.of("metal", 0xdfe4ea, { metallic: 1 }));
    for (const z of [-0.36, 0.36]) {
      steel.pipe([[-0.55, 0.42, z], [-0.95, 0.5, z * 1.15], [-1.5, 0.5, z * 1.2]], 0.075, 10); // prettier-ignore
      steel.pipe([[-0.75, 0.38, z], [-1.05, 0.38, z * 1.28], [-1.45, 0.38, z * 1.32]], 0.06, 8); // prettier-ignore
    }
    m.flat(kit.of("toy", T, { clearcoat: 1 })).prism([[-1.0, 0.3], [-1.3, 0.92], [-1.58, 0.92], [-1.46, 0.3]], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.04); // prettier-ignore
    const disc = m.round(kit.of("toy", CREAM));
    for (const z of [-1, 1]) disc.face(Array.from({ length: 18 }, (_, i) => [-1.38 + Math.cos((i / 18) * TAU) * 0.15, 0.68 + Math.sin((i / 18) * TAU) * 0.15, z * 0.044] as V3), [0, 0, z]); // prettier-ignore
  },
  nut(kit, m, { hull: H, trim: T }) {
    const shell = m.round(kit.of("wood", 0xb87a42));
    // Wrinkled half a walnut.
    const rows: V3[][] = [];
    const n = 40;
    for (let k = 0; k <= 9; k++) {
      const h = (k / 9) * (Math.PI / 2);
      rows.push(
        Array.from({ length: n + 1 }, (_, i) => {
          const a = (i / n) * TAU;
          const bump =
            1 +
            0.035 * Math.sin(a * 9 + k * 1.7) * Math.sin(h) +
            0.03 * Math.sin(a * 5 - k * 2.3) * Math.sin(h);
          const point = 1 + 0.16 * Math.max(0, Math.cos(a)) ** 8;
          return [Math.cos(a) * Math.sin(h + 0.001) * 1.22 * bump * point, 0.32 - Math.cos(h) * 0.82 * bump, Math.sin(a) * Math.sin(h + 0.001) * 0.8 * bump] as V3; // prettier-ignore
        }),
      );
    }
    shell.grid(rows.toReversed());
    const rim: V3[] = Array.from({ length: 33 }, (_, i) => {
      const a = (i / 32) * TAU;
      return [
        Math.cos(a) * 1.2 * (1 + 0.16 * Math.max(0, Math.cos(a)) ** 8),
        0.34,
        Math.sin(a) * 0.78,
      ];
    });
    m.round(kit.of("toy", H, { clearcoat: 0.8 })).pipe(rim, 0.095, 9);
    m.round(kit.of("wood", 0xe2b57d)).face(rim.slice(0, -1).map(([x, , z]) => [x * 0.97, 0.26, z * 0.97] as V3), [0, 1, 0]); // prettier-ignore
    m.round(kit.of("wood", 0xd9a566)).pipe([[0.1, 0.2, 0], [0.1, 2.0, 0]], 0.055, 8); // prettier-ignore
    // A sail that is full of wind, on both sides.
    const sail = m.round(kit.of("cloth", T));
    const mark = m.round(kit.of("cloth", H));
    for (const [mesh, a, b] of [
      [sail, 0, 0.38],
      [mark, 0.38, 0.64],
      [sail, 0.64, 1],
    ] as const) {
      const grid = Array.from({ length: 5 }, (_, k) => Array.from({ length: 11 }, (_o, i) => cloth(i / 5 - 1, a + ((b - a) * k) / 4))); // prettier-ignore
      mesh.grid(grid);
      mesh.grid(grid.map((r) => r.map(([x, y, z]) => [x + 0.02, y, z] as V3).toReversed()));
    }
    m.flat(kit.of("toy", H)).prism([[0, 0], [-0.4, -0.11], [0, -0.22]], [0.08, 2.02, 0], [1, 0, 0], [0, 1, 0], 0.012); // prettier-ignore
  },
  dish(kit, m, { hull: H, trim: T }) {
    const glaze = m.round(kit.of("toy", H, { clearcoat: 1 }));
    glaze.grid([oval(0.01, -0.5), oval(0.3, -0.5), oval(0.62, -0.46), oval(0.86, -0.2), oval(0.98, 0.14), oval(1.04, 0.22), oval(0.98, 0.25), oval(0.88, 0.12), oval(0.75, 0.0), oval(0.02, -0.02)].toReversed()); // prettier-ignore
    m.round(kit.of("metal", 0xe8b54c, { metallic: 1 })).pipe(oval(1.04, 0.235), 0.035, 6);
    const soap = m.flat(kit.of("toy", T, { roughness: 1.3, clearcoat: 0.3 }));
    soap.box([0.08, 0.26, 0], [0.8, 0.24, 0.46], 0.16);
    soap.box([0.08, 0.5, 0], [0.52, 0.03, 0.26], 0.03);
    // Lather with two in it who look out, and a brush for a mast.
    const foam = m.round(kit.of("plaster", 0xffffff, { roughness: 0.6 }));
    for (const [x, y, z, r] of [[-0.42, 0.62, 0.1, 0.26], [-0.62, 0.52, -0.18, 0.22], [-0.2, 0.58, -0.22, 0.2], [-0.72, 0.5, 0.2, 0.18], [-0.3, 0.78, -0.04, 0.17]] as const) ball(foam, [x, y, z], r, 12); // prettier-ignore
    for (const [x, z, c] of [
      [0.3, 0.16, 0xf2c79a],
      [0.42, -0.18, 0x8a5a3c],
    ] as const) {
      ball(m.round(kit.of("toy", c)), [x, 0.72, z], 0.15, 12);
      m.round(kit.of("toy", H, { clearcoat: 0.8 })).lathe([[0.76, 0.17], [0.86, 0.15], [0.92, 0.06], [0.92, 0.01]], 12, [x, 0, z], "y"); // prettier-ignore
    }
    const brush = m.round(kit.of("toy", H, { clearcoat: 1 }));
    brush.pipe([[-0.95, 0.1, 0], [-0.98, 1.0, 0], [-1.06, 1.62, 0]], 0.065, 8); // prettier-ignore
    m.flat(kit.of("cloth", CREAM)).box([-0.92, 1.42, 0], [0.12, 0.18, 0.07], 0.02);
  },
};
const cloth = (u: number, v: number): V3 => [0.1 + 0.42 * Math.sin(Math.PI * (0.12 + v * 0.8)) * Math.cos(u * 1.35), 0.62 + v * 1.22, u * (0.72 - 0.2 * v)]; // prettier-ignore
const oval = (r: number, y: number): V3[] =>
  Array.from({ length: 37 }, (_, i) => {
    const a = (i / 36) * TAU;
    const wave = 1 + 0.025 * Math.cos(a * 12);
    return [Math.cos(a) * 1.45 * r * wave, y, Math.sin(a) * 0.86 * r * wave];
  });
const boxy = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.5;
const outline = (r: number, y: number): V3[] =>
  Array.from({ length: 29 }, (_, i) => {
    const a = (i / 28) * TAU;

    return [boxy(Math.cos(a)) * 1.22 * r, y, boxy(Math.sin(a)) * 0.68 * r];
  });
export function boat(kit: Kit, name: BoatName, coat: Coat): Model {
  const m = new Model();
  BUILD[name](kit, m, coat);
  return m;
}
