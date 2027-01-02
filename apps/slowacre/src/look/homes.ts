/** The hut in the middle, and a house for each who stays. All doors look to z; two metres from middle to wall. */
import type { MaterialId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { PersonId } from "../core/people";
import { blade } from "./crops";
import { type Kit, Model, type Texture } from "./kit";
import { dice } from "./noise";
import { ball } from "./tortoise";

export interface Style {
  w: number;
  d: number;
  h: number;
  /** Rise of the roof. */
  up: number;
  wall: number;
  walls?: Texture;
  frame: number;
  roof: number;
  roofs?: Texture;
  door: number;
  /** Panes are lit at night, 0xffc46a. */
  timber?: boolean;
  chimney?: number;
}
export const lampPane = (kit: Kit): MaterialId => kit.glow(0xffb95a, 2.8, true);

/** A roof with a hollow back and eaves that turn up a little: old, and well looked after. */
export function roof(
  m: Model,
  material: MaterialId,
  w: number,
  d: number,
  y: number,
  up: number,
  over = 0.38,
  thick = 0.14,
): void {
  // prettier-ignore
  const n = 7;
  const c = 9;
  for (const s of [-1, 1]) {
    const row = (t: number, down: number): V3[] => {
      const line = Array.from({ length: c }, (_, j): V3 => {
        const v = (j / (c - 1)) * 2 - 1;
        const curve = (1 - t) ** 1.28;
        const sag = 0.1 * (1 - v * v) * (1 - t * 0.6);
        return [s * t * (w + over), y - over * 0.28 + (up + over * 0.28) * curve - sag - down, v * (d + over) * (1 + 0.04 * (1 - t))]; // prettier-ignore
      });
      return s > 0 ? line : line.toReversed();
    };
    const rows: V3[][] = [];
    for (let i = 0; i <= n; i++) rows.push(row(i / n, 0));
    const under: V3[][] = [];
    for (let i = n; i >= 0; i--) under.push(row(i / n, thick));
    m.round(material).grid(rows);
    m.round(material).grid(under);
    m.round(material).grid([rows.at(-1)!, under[0]!]);
    for (const end of [0, c - 1]) {
      const a = rows.map((r) => r[end]!);
      const b = under.map((r) => r[end]!).toReversed();
      m.flat(material).grid(end === 0 ? [a, b] : [b, a]);
    }
  }
  m.round(material).pipe(Array.from({ length: c }, (_, j): V3 => { const v = (j / (c - 1)) * 2 - 1; return [0, y + up - 0.1 * (1 - v * v) + 0.01, v * (d + over) * 1.04]; }), 0.085, 7); // prettier-ignore
}
export function door(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  z: number,
  hex: number,
  frame: number,
  size = 1,
): void {
  // prettier-ignore
  const [w, h] = [0.42 * size, 1.35 * size];
  const arch = (r: number, out: number): V3[] => [
    [x - r, y, z + out],
    ...Array.from({ length: 9 }, (_, i): V3 => {
      const a = Math.PI - (i / 8) * Math.PI;
      return [x + Math.cos(a) * r, y + h + Math.sin(a) * r * 0.8, z + out];
    }),
    [x + r, y, z + out],
  ];
  m.flat(kit.of("planks", hex)).face(arch(w, 0.05), [0, 0, 1]);
  m.round(kit.of("wood", frame)).pipe(arch(w + 0.03, 0.04), 0.065, 6);
  ball(
    m.round(kit.plain(0xd9a93a, 0.3)),
    [x + w * 0.62, y + h * 0.55, z + 0.09],
    0.045,
    [1, 1, 1],
    8,
  );
  m.flat(kit.of("limestone", 0xb8ae9c)).box([x, y - 0.04, z + 0.3], [w * 1.35, 0.08, 0.3], 0.03);
}
export function roundWindow(kit: Kit, m: Model, at: V3, r: number, frame: number, side = 0): void {
  // `side`: 0 looks to z, 1 to x, -1 to -x, 2 to -z.
  const to = (a: number, k: number, out: number): V3 => {
    const [u, v] = [Math.cos(a) * r * k, Math.sin(a) * r * k];
    if (side === 0) return [at[0] + u, at[1] + v, at[2] + out];
    if (side === 2) return [at[0] - u, at[1] + v, at[2] - out];
    return [at[0] + side * out, at[1] + v, at[2] - side * u];
  };
  const ring = (k: number, out: number): V3[] => Array.from({ length: 13 }, (_, i) => to((i / 12) * 6.2832, k, out)); // prettier-ignore
  m.flat(lampPane(kit)).face(ring(1, 0.03).slice(0, 12), side === 0 ? [0, 0, 1] : side === 2 ? [0, 0, -1] : [side, 0, 0]); // prettier-ignore
  const wood = m.round(kit.of("wood", frame));
  wood.pipe(ring(1.05, 0.03), 0.05, 6);
  wood.pipe([to(0, 1, 0.045), to(Math.PI, 1, 0.045)], 0.022, 5);
  wood.pipe([to(Math.PI / 2, 1, 0.045), to(-Math.PI / 2, 1, 0.045)], 0.022, 5);
}
/** A lantern that hangs from an iron arm. Its light is put there by the farm. */
export function lantern(kit: Kit, m: Model, at: V3): void {
  const iron = kit.plain(0x2b2622, 0.5);
  m.round(kit.glow(0xffb95a, 3.4, true)).lathe([[-0.13, 0.05], [-0.1, 0.085], [0.08, 0.085], [0.1, 0.05]], 8, at, "y"); // prettier-ignore
  m.flat(iron).lathe(
    [
      [0.09, 0.12],
      [0.19, 0.02],
    ],
    6,
    at,
    "y",
  );
  m.flat(iron).lathe(
    [
      [-0.16, 0.08],
      [-0.12, 0.1],
    ],
    6,
    at,
    "y",
  );
  m.round(iron).pipe([[at[0], at[1] + 0.18, at[2]], [at[0], at[1] + 0.3, at[2]], [at[0], at[1] + 0.3, at[2] - 0.32]], 0.014, 5); // prettier-ignore
}
export function flowers(
  kit: Kit,
  m: Model,
  x: number,
  y: number,
  z: number,
  wide: number,
  hexes: readonly number[],
  seed: number,
): void {
  // prettier-ignore
  const roll = dice(seed);
  for (let i = 0; i < wide * 14; i++) {
    const [px, pz, h] = [x + roll(-wide / 2, wide / 2), z + roll(-0.1, 0.1), roll(0.08, 0.22)];
    blade(m.round(kit.of("leaf", 0x5f8a42)), [px, y, pz], roll(0, 6.3), 0.2, 0.07, 0.7);
    if (i % 2) ball(m.round(kit.of("cloth", hexes[i % hexes.length]!)), [px, y + h, pz], 0.05, [1, 0.75, 1], 7); // prettier-ignore
  }
}
export function chimney(kit: Kit, m: Model, x: number, y: number, z: number, h: number): void {
  const stone = kit.of("limestone", 0xa79a88);
  m.flat(stone).box([x, y + h / 2, z], [0.25, h / 2, 0.25], 0.04);
  m.flat(stone).box([x, y + h, z], [0.31, 0.07, 0.31], 0.03);
  m.round(kit.of("plaster", 0xb8623c)).lathe([[0, 0.13], [0.26, 0.1], [0.27, 0.07]], 9, [x, y + h + 0.05, z], "y"); // prettier-ignore
}
export function cottage(kit: Kit, s: Style, m = new Model()): Model {
  const { w, d, h, up } = s;
  const wall = kit.of(s.walls ?? "plaster", s.wall);
  const frame = kit.of("wood", s.frame);
  m.flat(kit.of("limestone", 0xa79a88)).box([0, 0.02, 0], [w + 0.1, 0.26, d + 0.1], 0.07);
  m.flat(wall).box([0, h / 2 + 0.1, 0], [w, h / 2 + 0.02, d], 0.03);
  for (const z of [-1, 1]) m.flat(wall).face([[-w, h, z * d], [w, h, z * d], [w * 0.5, h + up * 0.42, z * d], [0, h + up * 0.98, z * d], [-w * 0.5, h + up * 0.42, z * d]], [0, 0, z]); // prettier-ignore
  if (s.timber) {
    const beam = m.flat(frame);
    for (const x of [-1, 1]) for (const z of [-1, 1]) beam.box([x * w, h / 2 + 0.12, z * d], [0.085, h / 2 + 0.06, 0.085], 0.02); // prettier-ignore
    for (const z of [-1, 1]) beam.box([0, h, z * d], [w + 0.1, 0.075, 0.08], 0.02);
    for (const x of [-1, 1]) beam.box([x * w, h * 0.55, 0], [0.05, 0.05, d], 0.01);
    for (const z of [-1, 1]) m.round(frame).pipe([[0, h, z * (d + 0.02)], [0, h + up * 0.86, z * (d + 0.02)]], 0.055, 5); // prettier-ignore
  }
  roof(m, kit.of(s.roofs ?? "shingle", s.roof), w, d, h, up);
  door(kit, m, -w * 0.32, 0.27, d, s.door, s.frame, Math.min(1, h / 2));
  if (s.chimney) chimney(kit, m, w * 0.5, h + up * 0.2, -d * 0.4, s.chimney);
  return m;
}

/** Where one sleeps, writes, and wakes up to a letter. Its door looks towards her tail: turn it by half. */
export function hutModel(kit: Kit): Model {
  const m = cottage(kit, { w: 1.75, d: 1.95, h: 1.95, up: 1.75, wall: 0xf2e4c4, frame: 0x6a4428, roof: 0xb5502f, door: 0x2f7a78, timber: true, chimney: 1.7 }); // prettier-ignore
  roundWindow(kit, m, [0.85, 1.25, 1.97], 0.36, 0x6a4428);
  roundWindow(kit, m, [0, 2.6, 1.98], 0.24, 0x6a4428);
  for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) roundWindow(kit, m, [s * 1.77, 1.25, z], 0.32, 0x6a4428, s); // prettier-ignore
  // A dormer over the door side, a bench, a box of flowers, the weather cock.
  m.flat(kit.of("wood", 0x8a5f38)).box([0.85, 0.72, 2.1], [0.45, 0.09, 0.13], 0.02);
  flowers(kit, m, 0.85, 0.78, 2.12, 0.85, [0xe8503a, 0xf4c04a, 0xf6f0e4], 4);
  lantern(kit, m, [-1.22, 1.85, 2.42]);
  const brass = kit.plain(0xc99a3a, 0.35);
  m.round(brass).pipe(
    [
      [0, 3.6, 0.9],
      [0, 4.35, 0.9],
    ],
    0.018,
    5,
  );
  // On it stands a small tortoise.
  ball(m.round(brass), [0, 4.44, 0.9], 0.17, [0.75, 0.6, 1.15], 12);
  ball(m.round(brass), [0, 4.46, 1.13], 0.06, [1, 0.9, 1.3], 8);
  for (const x of [-0.09, 0.09]) for (const z of [-0.1, 0.12]) m.flat(brass).box([x, 4.36, 0.9 + z], [0.028, 0.05, 0.03]); // prettier-ignore
  return m;
}

export function homeModel(kit: Kit, id: PersonId): Model {
  const m = new Model();
  const wood = kit.of("wood", 0x7a5636);
  const brass = kit.plain(0xc99a3a, 0.35);
  switch (id) {
    case "ottoline": {
      // Her ferry, keel up.
      const w = 1.35;
      m.flat(kit.of("planks", 0x4f6470)).box([0, 0.9, 0], [w, 0.85, 1.6], 0.03);
      const hull = (sx: number, k: number, y: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => { const v = (i / 12) * 2 - 1; const t = Math.max(0, 1 - Math.abs(v) ** 2.6); return [sx * (w + 0.35) * k * t, y + 0.28 * v * v * (1 - (1 - k) * 0.5), v * 2.25]; }); // prettier-ignore
      const rows = [[1, 1.62], [1, 1.85], [0.93, 2.2], [0.72, 2.6], [0.4, 2.85], [0, 2.95]] as const; // prettier-ignore
      for (const s of [1, -1]) {
        const all = rows.map(([k, y]) => hull(s, k, y)).toReversed();
        const [red, white] = [m.round(kit.of("planks", 0xb5402f)), m.round(kit.of("planks", 0xe9e2cf))]; // prettier-ignore
        const side = (r: V3[][]): V3[][] => (s > 0 ? r : r.map((l) => l.toReversed()));
        red.grid(side(all.slice(0, 4)));
        white.grid(side(all.slice(3)));
        white.grid(side([hull(s, 1, 1.62), hull(s, 0, 1.7)]));
      }
      m.round(wood).pipe(hull(0, 0, 2.97), 0.07, 6);
      door(kit, m, 0, 0.1, 1.6, 0xe3b23c, 0x3a2f28, 0.92);
      for (const s of [-1, 1]) roundWindow(kit, m, [s * (w + 0.02), 0.95, 0], 0.32, 0xc99a3a, s);
      for (const s of [-1, 1]) m.round(wood).pipe([[1.0, 0.1, 1.72], [1.1 + s * 0.22, 1.5, 1.7]], 0.035, 6); // prettier-ignore
      lantern(kit, m, [0.62, 1.55, 1.98]);
      break;
    }
    case "nettie":
      cottage(kit, { w: 1.15, d: 1.25, h: 1.35, up: 1.35, wall: 0x9cc7ae, frame: 0xf0e4c8, roof: 0xd9532e, door: 0xf0c04a, timber: true }, m); // prettier-ignore
      roundWindow(kit, m, [0.55, 0.95, 1.27], 0.25, 0xf0e4c8);
      for (const s of [-1, 1]) roundWindow(kit, m, [s * 1.17, 0.9, 0], 0.27, 0xf0e4c8, s);
      // A kite on the roof, for leaving in a hurry.
      m.round(wood).pipe(
        [
          [0.4, 1.9, -0.5],
          [0.75, 3.6, -0.8],
        ],
        0.025,
        5,
      );
      m.flat(kit.of("cloth", 0x4a7fb0)).face([[0.75, 4.1, -0.75], [1.15, 3.55, -0.75], [0.75, 2.85, -0.75], [0.35, 3.55, -0.75]], [0, 0, 1]); // prettier-ignore
      m.flat(kit.of("cloth", 0xf0c04a)).face([[0.75, 4.1, -0.77], [1.15, 3.55, -0.77], [0.75, 2.85, -0.77], [0.35, 3.55, -0.77]], [0, 0, -1]); // prettier-ignore
      flowers(kit, m, 0.55, 0.05, 1.5, 0.8, [0xf0c04a, 0xffffff], 7);
      break;
    case "casimir": {
      // An old mushroom, inspected and found habitable.
      m.round(kit.of("plaster", 0xefe3c8)).lathe([[-0.2, 1.5], [0.2, 1.32], [1.2, 1.12], [2.1, 1.25], [2.25, 0.2]], 22, [0, 0, 0], "y"); // prettier-ignore
      m.round(kit.of("cloth", 0xc8a878)).lathe(
        [
          [2.0, 1.1],
          [1.85, 1.9],
          [1.8, 2.1],
        ],
        24,
        [0, 0, 0],
        "y",
      );
      m.round(kit.of("leaf", 0xa5532c, { roughness: 0.55 })).lathe([[1.76, 2.08], [1.86, 2.2], [2.35, 1.95], [2.95, 1.35], [3.3, 0.65], [3.4, 0.02]], 26, [0, 0, 0], "y"); // prettier-ignore
      const roll = dice(5);
      for (let i = 0; i < 13; i++) {
        const [a, t] = [i * 2.4, roll(0.15, 0.9)];
        const r = 1.95 * Math.sqrt(t);
        ball(m.round(kit.of("plaster", 0xf4ead2)), [Math.sin(a) * r, 3.38 - 1.05 * t * t - 0.25 * t, Math.cos(a) * r], roll(0.12, 0.24), [1, 0.4, 1], 9); // prettier-ignore
      }
      door(kit, m, -0.2, 0.12, 1.24, 0x4a6a4a, 0x5b4128, 0.95);
      roundWindow(kit, m, [0.62, 1.35, 1.03], 0.24, 0x5b4128);
      for (const s of [-1, 1]) roundWindow(kit, m, [s * 1.14, 1.35, 0], 0.26, 0x5b4128, s);
      lantern(kit, m, [-0.85, 1.75, 1.45]);
      break;
    }
    case "thistle":
      // A town hall in the size of a stable.
      cottage(kit, { w: 1.45, d: 1.4, h: 1.9, up: 0.95, wall: 0xe9dcc4, frame: 0xf8f2e2, roof: 0x4a6278, door: 0x7a2a3a }, m); // prettier-ignore
      for (const x of [-1.2, -0.4, 0.4, 1.2].map((v) => v * 1.05)) m.round(kit.of("plaster", 0xfbf6ea)).lathe([[0, 0.17], [0.1, 0.13], [1.7, 0.105], [1.84, 0.17]], 12, [x, 0.05, 1.95], "y"); // prettier-ignore
      m.flat(kit.of("plaster", 0xfbf6ea)).box([0, 2.0, 1.75], [1.62, 0.11, 0.4], 0.03);
      m.flat(kit.of("limestone", 0xb8ae9c)).box([0, 0.02, 1.85], [1.65, 0.1, 0.5], 0.03);
      m.flat(kit.of("plaster", 0xe9dcc4)).face([[-1.55, 2.1, 2.05], [1.55, 2.1, 2.05], [0, 2.95, 2.05]], [0, 0, 1]); // prettier-ignore
      ball(m.round(brass), [0, 2.42, 2.06], 0.17, [1, 1, 0.3], 14);
      m.round(kit.of("plaster", 0xfbf6ea)).lathe([[2.75, 0.42], [3.35, 0.4], [3.4, 0.5]], 10, [0, 0, 0], "y"); // prettier-ignore
      m.round(kit.of("shingle", 0x4a6278)).lathe([[3.4, 0.52], [3.7, 0.42], [3.95, 0.12], [4.2, 0.015]], 14, [0, 0, 0], "y"); // prettier-ignore
      ball(m.round(brass), [0, 4.22, 0], 0.08, [1, 1, 1], 8);
      for (const s of [-1, 1]) roundWindow(kit, m, [s * 1.47, 1.15, 0], 0.34, 0xf8f2e2, s);
      break;
    case "ismene": {
      const clay = kit.of("plaster", 0xc4754a);
      m.round(clay).lathe([[-0.2, 1.6], [0.3, 1.52], [1.7, 1.38], [2.0, 1.36], [2.02, 1.18], [1.85, 1.1]], 24, [0, 0, -0.2], "y"); // prettier-ignore
      m.round(kit.of("trodden", 0xffffff)).lathe(
        [
          [1.84, 1.15],
          [1.86, 0.02],
        ],
        20,
        [0, 0, -0.2],
        "y",
      );
      m.round(clay).lathe([[1.7, 0.75], [2.75, 0.66], [2.95, 0.4], [3.02, 0.02]], 18, [-0.45, 0, -0.55], "y"); // prettier-ignore
      for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.6; m.round(wood).pipe([[Math.sin(a) * 1.2, 1.62, Math.cos(a) * 1.2 - 0.2], [Math.sin(a) * 1.72, 1.6, Math.cos(a) * 1.72 - 0.2]], 0.06, 6); } // prettier-ignore
      door(kit, m, -0.15, 0.1, 1.24, 0x3f8a80, 0x5c3a22, 0.95);
      roundWindow(kit, m, [0.72, 1.05, 1.06], 0.22, 0x5c3a22);
      for (const s of [-1, 1]) roundWindow(kit, m, [s * 1.42, 1.1, -0.2], 0.24, 0x5c3a22, s);
      // The well that has water.
      m.round(kit.of("limestone", 0xb59a80)).lathe([[0, 0.42], [0.5, 0.4], [0.52, 0.28], [0.2, 0.27]], 14, [1.25, 0, 1.55], "y"); // prettier-ignore
      m.round(wood).pipe([[0.85, 0.3, 1.55], [0.85, 1.25, 1.55], [1.65, 1.25, 1.55], [1.65, 0.3, 1.55]], 0.04, 6); // prettier-ignore
      ball(m.round(kit.plain(0x2c6f86, 0.05)), [1.25, 0.36, 1.55], 0.28, [1, 0.1, 1], 12);
      break;
    }
    case "dorrit": {
      cottage(kit, { w: 1.4, d: 1.45, h: 1.75, up: 1.05, wall: 0x8a7350, walls: "planks", frame: 0x4a3a2a, roof: 0x5f9a84, roofs: "metal", door: 0xb03a4a, timber: true }, m); // prettier-ignore
      roundWindow(kit, m, [0.7, 1.15, 1.47], 0.33, 0xb08a3a);
      for (const s of [-1, 1]) roundWindow(kit, m, [s * 1.42, 1.1, 0.2], 0.3, 0xb08a3a, s);
      const gear = (at: V3, r: number, hex: number): void => {
        const g = m.flat(kit.plain(hex, 0.4));
        g.lathe(
          [
            [-0.06, r * 0.55],
            [-0.06, r],
            [0.06, r],
            [0.06, r * 0.55],
          ],
          20,
          at,
          "x",
        );
        for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; g.box([at[0], at[1] + Math.cos(a) * r * 1.08, at[2] + Math.sin(a) * r * 1.08], [0.055, r * 0.13, r * 0.13], 0); } // prettier-ignore
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; g.pipe([[at[0], at[1] + Math.cos(a) * r * 0.8, at[2] + Math.sin(a) * r * 0.8], [at[0], at[1] - Math.cos(a) * r * 0.8, at[2] - Math.sin(a) * r * 0.8]], 0.04, 5); } // prettier-ignore
      };
      gear([1.52, 1.75, -0.55], 0.55, 0xb08a3a);
      gear([1.54, 1.02, -1.02], 0.32, 0x9a5a34);
      for (const [x, h] of [
        [-0.75, 1.5],
        [-0.4, 1.1],
        [-1.05, 0.85],
      ] as const) {
        // prettier-ignore
        m.round(kit.plain(0xa8623a, 0.4)).pipe([[x, 2.0, -0.7], [x, 2.2 + h, -0.7]], 0.09, 9);
        m.round(kit.plain(0xa8623a, 0.4)).lathe([[2.2 + h, 0.16], [2.45 + h, 0.02]], 9, [x, 0.08, -0.7], "y"); // prettier-ignore
      }
      lantern(kit, m, [-1.0, 1.7, 1.85]);
      break;
    }
    case "halloran":
      cottage(kit, { w: 1.2, d: 1.5, h: 1.9, up: 2.0, wall: 0xf4f1ea, frame: 0x7a8ca0, roof: 0x6f8296, door: 0x7a8ca0 }, m); // prettier-ignore
      roundWindow(kit, m, [0, 2.7, 1.53], 0.28, 0x7a8ca0);
      for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) roundWindow(kit, m, [s * 1.22, 1.15, z], 0.26, 0x7a8ca0, s); // prettier-ignore
      // A small bell under its own roof.
      m.flat(kit.of("plaster", 0xf4f1ea)).box([0, 4.1, 0.9], [0.32, 0.14, 0.16], 0.02);
      for (const s of [-1, 1]) m.flat(kit.of("plaster", 0xf4f1ea)).box([s * 0.27, 4.4, 0.9], [0.06, 0.32, 0.12], 0.02); // prettier-ignore
      m.round(brass).lathe(
        [
          [4.25, 0.15],
          [4.32, 0.12],
          [4.5, 0.08],
          [4.55, 0.01],
        ],
        10,
        [0, 0, 0.9],
        "y",
      );
      m.flat(kit.of("shingle", 0x6f8296)).lathe(
        [
          [4.68, 0.5],
          [5.15, 0.02],
        ],
        4,
        [0, 0, 0.9],
        "y",
      );
      flowers(kit, m, 0.55, 0.05, 1.8, 0.9, [0xf8f8ff, 0xcfe0f4], 11);
      break;
    case "marguerite": {
      cottage(kit, { w: 1.3, d: 1.4, h: 2.7, up: 1.25, wall: 0x5c6f98, frame: 0xe4d9ba, roof: 0x7a2a3a, door: 0xe4b04a, timber: true, chimney: 1 }, m); // prettier-ignore
      roundWindow(kit, m, [0.62, 1.2, 1.42], 0.28, 0xe4d9ba);
      roundWindow(kit, m, [0, 2.45, 1.42], 0.32, 0xe4d9ba);
      for (const s of [-1, 1]) for (const y of [1.2, 2.3]) roundWindow(kit, m, [s * 1.32, y, 0], 0.27, 0xe4d9ba, s); // prettier-ignore
      // Whatever it points at is somewhere else by now.
      m.round(brass).pipe(
        [
          [-0.75, 3.7, 0.6],
          [-1.35, 4.25, 1.25],
        ],
        0.12,
        10,
      );
      m.round(brass).pipe(
        [
          [-1.3, 4.2, 1.2],
          [-1.55, 4.42, 1.46],
        ],
        0.16,
        10,
      );
      m.round(wood).pipe(
        [
          [-0.75, 3.2, 0.6],
          [-0.85, 3.8, 0.7],
        ],
        0.05,
        6,
      );
      ball(m.round(kit.of("plaster", 0x4a90a8)), [1.35, 0.85, 1.55], 0.3, [1, 1, 1], 14);
      m.round(brass).pipe(Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * 6.283; return [1.35 + Math.cos(a) * 0.36, 0.85 + Math.sin(a) * 0.36, 1.55]; }), 0.02, 5); // prettier-ignore
      m.round(wood).lathe(
        [
          [0, 0.24],
          [0.08, 0.06],
          [0.5, 0.05],
        ],
        9,
        [1.35, 0, 1.55],
        "y",
      );
      break;
    }
    case "lucjan": {
      for (let i = 0; i < 4; i++) m.round(kit.of("plaster", i % 2 ? 0x39465e : 0xefe6d2)).lathe([[i * 0.72 - 0.1, 1.3 - i * 0.12], [i * 0.72 + 0.72, 1.18 - i * 0.12]], 22, [0, 0, 0], "y"); // prettier-ignore
      m.flat(wood).lathe(
        [
          [2.85, 0.7],
          [2.86, 1.12],
          [2.96, 1.12],
          [2.97, 0.4],
        ],
        16,
        [0, 0, 0],
        "y",
      );
      m.round(kit.glow(0xffb040, 3.4, true)).lathe([[2.97, 0.5], [3.1, 0.6], [3.55, 0.6], [3.7, 0.5]], 12, [0, 0, 0], "y"); // prettier-ignore
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; m.round(kit.plain(0x2b2622, 0.5)).pipe([[Math.sin(a) * 0.66, 2.95, Math.cos(a) * 0.66], [Math.sin(a) * 0.66, 3.75, Math.cos(a) * 0.66]], 0.025, 5); } // prettier-ignore
      m.round(kit.of("shingle", 0x9a4a30)).lathe([[3.7, 0.85], [3.8, 0.8], [4.25, 0.35], [4.7, 0.02]], 18, [0, 0, 0], "y"); // prettier-ignore
      door(kit, m, 0, 0.1, 1.24, 0xe0a24a, 0x3c2a1a, 0.95);
      roundWindow(kit, m, [0, 2.3, 0.97], 0.22, 0x3c2a1a);
      for (const s of [-1, 1]) roundWindow(kit, m, [s * 1.17, 1.3, 0], 0.24, 0x3c2a1a, s);
      // What did not fit into the shop.
      m.round(wood).pipe([[-0.9, 2.2, 0.9], [-1.2, 1.95, 1.4], [-1.5, 2.05, 1.7], [-1.6, 0, 1.75]], 0.03, 5); // prettier-ignore
      [0xffb45c, 0xff7a4a, 0x8fc7ff].forEach((c, i) => ball(m.round(kit.glow(c, 2.4, true)), [-0.98 - i * 0.24, 1.85 - (i % 2) * 0.12, 1.02 + i * 0.25], 0.14, [1, 1.15, 1], 10)); // prettier-ignore
      break;
    }
    case "rusk":
      cottage(kit, { w: 1.4, d: 1.4, h: 1.7, up: 1.45, wall: 0xe6bd7c, frame: 0x6a4428, roof: 0xc9a45a, roofs: "wicker", door: 0x9a4a30, timber: true }, m); // prettier-ignore
      roundWindow(kit, m, [0.7, 1.1, 1.42], 0.33, 0x6a4428);
      roundWindow(kit, m, [-1.42, 1.05, 0], 0.3, 0x6a4428, -1);
      // An oven as big as the baker.
      m.round(kit.of("plaster", 0xb8623c)).lathe([[-0.1, 0.95], [0.5, 0.95], [1.1, 0.72], [1.45, 0.3], [1.5, 0.02]], 18, [1.45, 0, 0.2], "y"); // prettier-ignore
      ball(m.round(kit.glow(0xff6a20, 3.2)), [1.5, 0.55, 1.02], 0.24, [1.1, 0.8, 0.35], 12);
      chimney(kit, m, 1.45, 1.1, -0.2, 2.4);
      m.flat(kit.of("planks", 0x9a7248)).box([-0.6, 0.55, 1.9], [0.5, 0.05, 0.22], 0.02);
      for (let i = 0; i < 4; i++) ball(m.round(kit.of("leaf", 0xc98a44)), [-0.95 + i * 0.24, 0.67, 1.9], 0.12, [0.85, 0.65, 1.3], 9); // prettier-ignore
      for (const x of [-1, -0.2]) m.flat(wood).box([x, 0.26, 1.9], [0.04, 0.27, 0.15]);
  }
  return m;
}
