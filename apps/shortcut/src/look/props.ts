/** Walls, stairs, beds, statues, lanterns, the house, and what the guests have left on the lawn. */
import { breathe, type Mesher } from "@vektor/shell";
import { growFern } from "@vektor/plants";
import type { GardenName } from "../core/levels";
import { beside, type Maze } from "../core/maze";
import type { Lamp } from "./garden";
import { type Kit, luck, Model, rgb } from "./kit";
import { card, clipped, egg } from "./leaves";
import { CELL, type Lie } from "./lie";
import type { Palette } from "./palette";

type V3 = [number, number, number];
const IRON = 0x1b2523;

/** Along x, its foot at 0. */
export function wall(kit: Kit, m: Model, look: Palette, long: number, high: number): void {
  if (look.wall === "iron") {
    const stone = m.round(kit.of("stone", look.stone));
    stone.box([0, 0.16, 0], [long / 2 + 0.12, 0.16, 0.15], 0.03);
    const iron = m.flat(kit.plain(0x2f4a42, 0.45, { metallic: 0.3 }));
    for (const x of [-1, 0, 1]) iron.box([(x * long) / 2, 0.32 + (high - 0.32) / 2, 0], [x ? 0.045 : 0.025, (high - 0.32) / 2, x ? 0.045 : 0.025]); // prettier-ignore
    for (const y of [0.62, 1]) iron.box([0, high * y, 0], [long / 2, 0.03, 0.035]);
    m.flat(kit.plain(0x7fb5a8, 0.06, { opacity: 0.16 })).box([0, 0.32 + (high - 0.32) / 2, 0], [long / 2, (high - 0.36) / 2, 0.006]); // prettier-ignore
    return;
  }
  const kind = look.wall === "brick" ? "brick" : "stone";
  m.flat(kit.of(kind, look.wall === "brick" ? 0xf2d8c8 : look.stone)).box([0, high / 2, 0], [long / 2 + 0.13, high / 2, 0.14]); // prettier-ignore
  m.round(kit.of("stone", look.stone)).box(
    [0, high + 0.045, 0],
    [long / 2 + 0.2, 0.05, 0.21],
    0.02,
  );
}
export function balustrade(kit: Kit, m: Model, look: Palette, long: number): void {
  const stone = m.round(kit.of("stone", look.stone));
  stone.box([0, 0.08, 0], [long / 2 + 0.14, 0.08, 0.15], 0.02);
  stone.box([0, 0.72, 0], [long / 2 + 0.16, 0.06, 0.17], 0.025);
  for (let i = 0; i < 5; i++)
    stone.lathe([[0.14, 0.07], [0.2, 0.05], [0.36, 0.1], [0.5, 0.05], [0.62, 0.045], [0.68, 0.08]].map(([a, b]) => [a!, b!] as const), 8, [(-0.4 + i * 0.2) * long, 0, 0], "y"); // prettier-ignore
}
/** Holds the upper terrace: `drop` high, with a kerb on top. */
export function retaining(kit: Kit, m: Model, look: Palette, long: number, drop: number): void {
  m.flat(kit.of("stone", look.stone)).box([0, drop / 2, 0], [long / 2 + 0.02, drop / 2 + 0.04, 0.17]); // prettier-ignore
  m.round(kit.of("stone", look.stone, {}, 1.15)).box([0, drop + 0.1, 0], [long / 2 + 0.03, 0.08, 0.23], 0.03); // prettier-ignore
}
/** Down towards +z, the lower ground at 0. */
export function steps(kit: Kit, m: Model, look: Palette, long: number, drop: number): void {
  const stone = m.round(kit.of("stone", look.stone, {}, 1.1));
  const n = 4;
  for (let i = 0; i < n; i++) {
    const y = drop * (1 - (i + 0.5) / n) + 0.05;
    stone.box([0, y / 2, -0.62 + (1.24 * (i + 0.5)) / n], [long / 2 - 0.26, y / 2, 1.24 / n / 2], 0.02); // prettier-ignore
  }
  const side = m.round(kit.of("stone", look.stone));
  for (const s of [-1, 1]) {
    side.box([s * (long / 2 - 0.14), drop * 0.5 + 0.08, 0], [0.13, drop * 0.5 + 0.12, 0.66], 0.04);
    side.lathe([[0.86, 0.02], [0.8, 0.13], [0.68, 0.15], [0.6, 0.06]].map(([a, b]) => [a!, b!] as const).toReversed(), 10, [s * (long / 2 - 0.14), 0.05, 0.5], "y"); // prettier-ignore
  }
}
/** A worn slide of grass over the edge, between two logs: down only. */
export function slide(kit: Kit, m: Model, long: number, drop: number): void {
  const wood = m.round(kit.of("plank", 0x7a5a3c));
  for (const s of [-1, 1]) {
    wood.pipe(
      [
        [s * (long / 2 - 0.2), drop + 0.08, -0.72],
        [s * (long / 2 - 0.2), 0.08, 0.72],
      ],
      0.1,
      8,
    );
  }
  const white = m.flat(kit.of("plank", 0xe8dcc0));
  // An arrow of three boards, painted white.
  for (const k of [0, 1])
    for (const s of [-1, 1]) {
      const z = -0.34 + k * 0.42;
      const at = (x: number, zz: number): V3 => [x, (drop * (0.68 - zz)) / 1.36 + 0.06, zz];
      white.face([at(0, z + 0.24), at(0, z + 0.34), at(s * 0.34, z + 0.06), at(s * 0.34, z - 0.04)], [0, 1, 0.4]); // prettier-ignore
    }
}
export function lantern(kit: Kit, m: Model, look: Palette, name: GardenName): void {
  const iron = m.round(kit.plain(IRON, 0.5));
  iron.pipe(
    [
      [0, 0, 0],
      [0, 1.35, 0],
    ],
    0.04,
    7,
  );
  if (name === "lawn") {
    // Paper, round, on a stick.
    egg(m.round(kit.material({ baseColor: [0.6, 0.25, 0.08], roughness: 0.9, emissive: rgb(0xff8a3a, 2.4) })), [0, 1.62, 0], [0.25, 0.23, 0.25], 12, 8); // prettier-ignore
    iron.box([0, 1.38, 0], [0.09, 0.025, 0.09]);
    iron.box([0, 1.86, 0], [0.09, 0.025, 0.09]);
    return;
  }
  // A globe that is seen from above, too.
  iron.lathe(
    [
      [1.33, 0.03],
      [1.38, 0.12],
      [1.42, 0.13],
      [1.45, 0.09],
    ],
    10,
    [0, 0, 0],
    "y",
  );
  egg(m.round(kit.material({ baseColor: [0, 0, 0], roughness: 1, emissive: [look.lamp[0] * 5, look.lamp[1] * 5, look.lamp[2] * 5] })), [0, 1.58, 0], [0.16, 0.17, 0.16], 12, 8); // prettier-ignore
  iron.lathe(
    [
      [1.73, 0.07],
      [1.77, 0.03],
      [1.83, 0.001],
    ],
    8,
    [0, 0, 0],
    "y",
  );
}
/** An urn with flowers, on a foot. */
function urn(kit: Kit, m: Model, look: Palette, y: number, size = 1): void {
  const stone = m.round(kit.of("stone", look.stone, {}, 1.1));
  const p = [[0, 0.3], [0.08, 0.32], [0.12, 0.2], [0.3, 0.1], [0.4, 0.16], [0.62, 0.38], [0.86, 0.42], [0.95, 0.52], [1, 0.5], [0.96, 0.4]]; // prettier-ignore
  stone.lathe(
    p.map(([a, b]) => [y + a! * size, b! * size] as const),
    14,
    [0, 0, 0],
    "y",
  );
  clipped(m, kit.leaf(look.hedge), kit.plain(look.heart, 1), [{ at: [0, y + 1.12 * size, 0], r: [0.5 * size, 0.32 * size, 0.5 * size] }], 0.24, 0.9, 3); // prettier-ignore
  flowers(kit, m, [0, y + 1.2 * size, 0], 0.48 * size, 18, look.petal);
}
export function flowers(
  kit: Kit,
  m: Model,
  at: V3,
  reach: number,
  n: number,
  colour: readonly [number, number, number],
): void {
  // prettier-ignore
  const soup = m.soup(kit.material({ baseColor: colour, roughness: 0.7, translucency: 0.35, emissive: [colour[0] * 0.03, colour[1] * 0.03, colour[2] * 0.03] })); // prettier-ignore
  const r = luck(n + Math.round(reach * 90));
  for (let i = 0; i < n; i++) {
    const [a, d] = [r(0, 6.28), Math.sqrt(r()) * reach];
    const [x, z] = [at[0] + Math.cos(a) * d, at[2] + Math.sin(a) * d];
    const y = at[1] + 0.22 * (1 - (d / reach) ** 2) + r(0, 0.06);
    const s = r(0.055, 0.1);
    const mid = soup.vertex(x, y + 0.02, z, 0, 1, 0.2, 0.5, 0);
    let last = -1;
    let first = -1;
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * 6.283;
      const v = soup.vertex(x + Math.cos(b) * s, y + 0.03, z - Math.sin(b) * s, Math.cos(b), 1.2, -Math.sin(b), 0.5, 1); // prettier-ignore
      if (last >= 0) soup.tri(mid, last, v);
      else first = v;
      last = v;
    }
    soup.tri(mid, last, first);
  }
}
/** A gnome-sized lady of stone with a jug. */
function statue(kit: Kit, m: Model, look: Palette, y: number): void {
  const stone = m.round(kit.of("stone", look.stone, {}, 1.25));
  stone.box([0, y + 0.3, 0], [0.42, 0.3, 0.42], 0.04);
  stone.box([0, y + 0.64, 0], [0.5, 0.05, 0.5], 0.02);
  const p = [[0.68, 0.36], [0.9, 0.31], [1.3, 0.22], [1.55, 0.19], [1.75, 0.25], [1.92, 0.2], [1.98, 0.08], [2.06, 0.075]]; // prettier-ignore
  stone.lathe(
    p.map(([a, b]) => [y + a!, b!] as const),
    12,
    [0, 0, 0],
    "y",
  );
  egg(stone, [0, y + 2.2, 0.02], [0.13, 0.17, 0.14], 10, 8);
  egg(stone, [0, y + 2.27, -0.08], [0.15, 0.14, 0.13], 10, 7);
  stone.pipe(
    [
      [0.2, y + 1.85, 0],
      [0.4, y + 1.62, 0.12],
      [0.24, y + 1.5, 0.3],
    ],
    0.06,
    7,
  );
  stone.pipe(
    [
      [-0.2, y + 1.85, 0],
      [-0.4, y + 2.1, 0.06],
      [-0.26, y + 2.42, 0.08],
    ],
    0.06,
    7,
  );
  stone.lathe([[2.3, 0.05], [2.36, 0.15], [2.55, 0.17], [2.68, 0.07], [2.74, 0.1]].map(([a, b]) => [y + a!, b!] as const), 10, [-0.2, 0, 0.1], "y"); // prettier-ignore
}

export async function beds(
  kit: Kit,
  name: GardenName,
  look: Palette,
  maze: Maze,
  lie: Lie,
  cells: readonly number[],
  lamps: Lamp[],
): Promise<void> {
  // prettier-ignore
  if (cells.length === 0) return;
  const kerb = new Model();
  const inBed = new Set(cells);
  const stone = kerb.round(kit.of(look.wall === "brick" ? "brick" : "stone", look.wall === "brick" ? 0xf0d0c0 : look.stone)); // prettier-ignore
  const earth = kerb.flat(kit.of("turf", 0xb09070, {}, 0.8));
  const r = luck(cells.length * 13 + 5);
  const free: { x: number; y: number; z: number; wide: number }[] = [];
  for (const c of cells) {
    const [cx, cy] = [c % maze.w, Math.floor(c / maze.w)];
    const [x, z, y] = [lie.x(cx), lie.z(cy), lie.rows[cy]!];
    earth.box([x, y + 0.17, z], [CELL / 2, 0.17, CELL / 2]);
    for (let d = 0; d < 4; d++) {
      const o = beside(maze, c, d);
      if (o < 0 || inBed.has(o)) continue;
      const [dx, dz] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ][d] as [number, number];
      stone.box(
        [x + dx * 0.88, y + 0.22, z + dz * 0.88],
        [dx ? 0.12 : 1, 0.24, dz ? 0.12 : 1],
        0.03,
      );
    }
    free.push({ x, y: y + 0.34, z, wide: 1 });
  }
  kit.stand(kerb, [[0, 0, 0]]);
  await breathe();
  // Every third bed has something tall in it, the others something low.
  const tall = new Model();
  if (name === "kitchen") beans(kit, tall);
  else if (name === "glasshouse") palm(kit, tall);
  else if (name === "lawn") table(kit, tall);
  else if (cells.length < 5) statue(kit, tall, look, 0);
  else urn(kit, tall, look, 0);
  const low = new Model();
  if (name === "kitchen") cabbages(kit, low);
  else if (name === "glasshouse") ferns(kit, low, look);
  else {
    clipped(low, kit.leaf(look.hedge), kit.plain(look.heart, 1), [{ at: [0, 0.16, 0], r: [0.72, 0.34, 0.72] }], 0.28, 0.9, 4); // prettier-ignore
    flowers(kit, low, [0, 0.42, 0], 0.62, 34, look.petal);
  }
  const [ups, downs]: [number[][], number[][]] = [[], []];
  free.forEach((f, i) => {
    const up = cells.length < 3 || i % 3 === 1;
    (up ? ups : downs).push([f.x, f.y, f.z, name === "kitchen" ? 0 : Math.floor(r(0, 4)) * 1.57]);
    if (up && name === "lawn" && lamps.length < 14) lamps.push({ x: f.x, y: f.y + 1.5, z: f.z, colour: look.lamp, gain: 5, range: 5 }); // prettier-ignore
  });
  kit.stand(tall, ups);
  await breathe();
  kit.stand(low, downs);
}
function beans(kit: Kit, m: Model): void {
  const wood = m.round(kit.of("plank", 0xa88458));
  const leaf = m.soup(kit.leaf([0.95, 1.15, 0.7], {}, "twigs"));
  const r = luck(4);
  for (const x of [-0.6, 0, 0.6])
    for (const s of [-1, 1])
      wood.pipe(
        [
          [x, 0, s * 0.45],
          [x, 1.7, -s * 0.06],
        ],
        0.025,
        6,
      );
  wood.pipe(
    [
      [-0.8, 1.55, 0],
      [0.8, 1.55, 0],
    ],
    0.025,
    6,
  );
  for (let i = 0; i < 110; i++) {
    const t = r(0.05, 1);
    const s = r() < 0.5 ? -1 : 1;
    card(leaf, [Math.round(r(-1.4, 1.4)) * 0.6 + r(-0.16, 0.16), t * 1.65, s * 0.45 * (1 - t) + r(-0.08, 0.08)], [r(-0.4, 0.4), 0.4, s], [r(-0.5, 0.5), 1, 0], 0.4, 0.36, "beech"); // prettier-ignore
  }
  flowers(kit, m, [0, 1.3, 0], 0.7, 16, [1, 0.12, 0.05]);
}
function cabbages(kit: Kit, m: Model): void {
  const leaf = m.round(kit.material({ baseColor: [0.16, 0.34, 0.2], roughness: 0.6 }));
  const heart = m.round(kit.material({ baseColor: [0.36, 0.55, 0.25], roughness: 0.6 }));
  for (const x of [-0.45, 0.45])
    for (const z of [-0.45, 0.45]) {
      egg(heart, [x, 0.17, z], [0.2, 0.18, 0.2], 10, 6);
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const lift = 0.08 + 0.016 * k;
        const at = (out: number, side: number, up: number): V3 => [x + c * out - s * side, up, z + s * out + c * side]; // prettier-ignore
        leaf.grid([
          [at(0.06, -0.08, 0.03), at(0.06, 0, 0.02), at(0.06, 0.08, 0.03)],
          [at(0.24, -0.2, lift + 0.1), at(0.25, 0, lift), at(0.24, 0.2, lift + 0.1)],
          [at(0.4, -0.13, lift + 0.2), at(0.42, 0, lift + 0.1), at(0.4, 0.13, lift + 0.2)],
        ].toReversed()); // prettier-ignore
      }
    }
}
function ferns(kit: Kit, m: Model, look: Palette): void {
  const leaf = kit.leaf([look.hedge[0] * 1.5, look.hedge[1] * 1.3, look.hedge[2] * 1.4], {
    translucency: 0.5,
  });
  const soup = m.soup(leaf);
  for (const [i, [x, z]] of (
    [
      [-0.35, -0.3],
      [0.4, 0.35],
    ] as const
  ).entries()) {
    const { leaves } = growFern(i).levels[kit.lean ? 1 : 0]!;
    if (!leaves) continue;
    const ids: number[] = [];
    const v = leaves.vertices;
    for (let o = 0; o < v.length; o += 8) ids.push(soup.vertex(v[o]! * 1.25 + x, v[o + 1]! * 1.3, v[o + 2]! * 1.25 + z, v[o + 3]!, v[o + 4]!, v[o + 5]!, v[o + 6]!, v[o + 7]!)); // prettier-ignore
    for (let k = 0; k < leaves.indices.length; k += 3) soup.tri(ids[leaves.indices[k]!]!, ids[leaves.indices[k + 1]!]!, ids[leaves.indices[k + 2]!]!); // prettier-ignore
  }
  flowers(kit, m, [0, 0.25, 0], 0.7, 9, look.petal);
}
function palm(kit: Kit, m: Model): void {
  m.round(kit.of("plank", 0x8a7050)).pipe(
    [
      [0, 0, 0],
      [0.06, 0.6, 0.02],
      [0.02, 1.25, 0],
    ],
    0.1,
    8,
  );
  const green = m.round(kit.material({ baseColor: [0.07, 0.24, 0.09], roughness: 0.45, translucency: 0.3 })); // prettier-ignore
  for (let k = 0; k < 11; k++) {
    const a = k * 2.399;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = 0.95 + 0.12 * (k % 3);
    const high = 1.55 + 0.04 * k;
    const rows: V3[][] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const w = 0.17 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) + 0.01;
      const y = 1.25 + (high - 1.25) * Math.sin(t * 2.5) * 1.6 - t * t * 0.55;
      rows.push([-1, 0, 1].map((e): V3 => [c * reach * t - s * w * e, y - Math.abs(e) * 0.06, s * reach * t + c * w * e])); // prettier-ignore
    }
    green.grid(rows);
    green.grid(rows.map((row) => row.toReversed()));
  }
}
/** A round table laid for the party. */
function table(kit: Kit, m: Model): void {
  const linen = m.round(kit.of("cloth", 0xf4ede0));
  linen.lathe([[0.05, 0.62], [0.35, 0.6], [0.72, 0.68], [0.76, 0.66], [0.77, 0.001]], 20, [0, 0, 0], "y"); // prettier-ignore
  const cake = m.round(kit.of("cloth", 0xffd8d8, {}, 1.1));
  cake.lathe([[0.76, 0.3], [0.96, 0.29], [0.97, 0.2], [1.13, 0.19], [1.14, 0.11], [1.27, 0.1], [1.28, 0.001]], 16, [0, 0, 0], "y"); // prettier-ignore
  egg(m.round(kit.plain(0xc81e28, 0.3)), [0, 1.32, 0], [0.05, 0.05, 0.05], 8, 6);
  const glass = m.round(kit.material({ baseColor: rgb(0xe8b84a), roughness: 0.1, emissive: rgb(0xffc060, 0.35) })); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3;
    glass.lathe([[0.77, 0.045], [0.785, 0.01], [0.87, 0.01], [0.9, 0.045], [1.0, 0.05]], 8, [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], "y"); // prettier-ignore
  }
}
export function ponds(
  kit: Kit,
  look: Palette,
  maze: Maze,
  lie: Lie,
  cells: readonly number[],
): void {
  const m = new Model();
  const water = m.flat(
    kit.material({ baseColor: [0.012, 0.03, 0.035], roughness: 0.04, clearcoat: 1 }),
  );
  const rim = m.round(kit.of("stone", look.stone, {}, 1.1));
  const pad = m.round(kit.material({ baseColor: [0.08, 0.24, 0.08], roughness: 0.4 }));
  const r = luck(cells.length + 40);
  const all = new Set(cells);
  for (const c of cells) {
    const [cx, cy] = [c % maze.w, Math.floor(c / maze.w)];
    const [x, z, y] = [lie.x(cx), lie.z(cy), lie.rows[cy]!];
    water.face([[x - 1, y - 0.06, z - 1], [x - 1, y - 0.06, z + 1], [x + 1, y - 0.06, z + 1], [x + 1, y - 0.06, z - 1]], [0, 1, 0]); // prettier-ignore
    for (let d = 0; d < 4; d++) {
      const o = beside(maze, c, d);
      if (o >= 0 && all.has(o)) continue;
      const [dx, dz] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ][d] as [number, number];
      rim.box(
        [x + dx * 0.9, y + 0.04, z + dz * 0.9],
        [dx ? 0.14 : 1.02, 0.1, dz ? 0.14 : 1.02],
        0.04,
      );
    }
    for (let i = 0; i < 4; i++) {
      const [px, pz, s] = [x + r(-0.6, 0.6), z + r(-0.6, 0.6), r(0.12, 0.25)];
      const a = r(0, 6);
      const ring = Array.from({ length: 10 }, (_, k): V3 => [px + Math.cos(a + k * 0.62) * s, y - 0.045 + i * 0.004, pz - Math.sin(a + k * 0.62) * s]); // prettier-ignore
      pad.face([[px, y - 0.045 + i * 0.004, pz], ...ring], [0, 1, 0]);
      if (i === 0) flowers(kit, m, [px, y - 0.12, pz], 0.08, 5, [1, 0.7, 0.85]);
    }
  }
  kit.stand(m, [[0, 0, 0]], false);
}

/** The house to the north, a tent, the ribs of the glasshouse: what tells where one is. */
export async function surroundings(
  kit: Kit,
  name: GardenName,
  look: Palette,
  hx: number,
  hz: number,
  top: number,
  lamps: Lamp[],
): Promise<void> {
  // prettier-ignore
  if (name === "glasshouse") {
    const m = new Model();
    const iron = m.round(kit.plain(0x35544a, 0.45, { metallic: 0.3 }));
    // Only the far half of the roof: one looks in from above.
    for (let i = 0; i <= 6; i++) {
      const x = (i / 3 - 1) * (hx + 0.4);
      iron.pipe(Array.from({ length: 9 }, (_, k): V3 => {
        const a = (k / 8) * 1.1;
        return [x, 1.1 + Math.sin(a) * 6.5, -hz - 0.3 - 0.1 + (1 - Math.cos(a)) * 5 - 1.2];
      }), 0.07, 6); // prettier-ignore
    }
    for (const k of [0, 3, 6]) {
      const a = (k / 8) * 1.1;
      iron.pipe([[-hx - 0.4, 1.1 + Math.sin(a) * 6.5, -hz - 1.6 + (1 - Math.cos(a)) * 5], [hx + 0.4, 1.1 + Math.sin(a) * 6.5, -hz - 1.6 + (1 - Math.cos(a)) * 5]], 0.05, 6); // prettier-ignore
    }
    kit.stand(m, [[0, 0, 0]], false);
    const p = new Model();
    palm(kit, p);
    const at: number[][] = [];
    const r = luck(8);
    for (let i = 0; i < 16; i++) {
      const s = i % 2 ? 1 : -1;
      at.push([s * (hx + r(1.2, 3.4)), -0.1, r(-1, 0.9) * hz, r(0, 6), 0, 0, r(1.2, 2.1)]);
    }
    for (let i = 0; i < 9; i++) at.push([(i / 4 - 1) * hx, -0.1, -hz - r(1.6, 3), r(0, 6), 0, 0, r(1.3, 2.3)]); // prettier-ignore
    kit.stand(p, at);
    return;
  }
  const m = new Model();
  const z = -hz - 9;
  const brick = m.flat(kit.of(name === "kitchen" ? "brick" : "stone", name === "kitchen" ? 0xe8c8b8 : look.stone, {}, 0.8)); // prettier-ignore
  const trim = m.round(kit.of("stone", look.stone));
  const roof = m.flat(kit.of("plank", 0x394452, {}, 0.8));
  const [wide, high] = [hx * 1.05, 7.5];
  brick.box([0, top + high / 2, z - 3], [wide, high / 2, 3]);
  trim.box([0, top + high, z - 2.9], [wide + 0.3, 0.16, 3.3], 0.05);
  trim.box([0, top + high * 0.5, z + 0.02], [wide + 0.05, 0.08, 0.1], 0.03);
  roof.face([[-wide - 0.4, top + high + 0.1, z + 0.5], [wide + 0.4, top + high + 0.1, z + 0.5], [wide - 2, top + high + 3.4, z - 3], [-wide + 2, top + high + 3.4, z - 3]], [0, 1, 1]); // prettier-ignore
  const lit = m.flat(kit.material({ baseColor: [0.02, 0.02, 0.02], roughness: 0.2, emissive: rgb(0xffb75e, look.night < 0.2 ? 1.6 : 2.6) })); // prettier-ignore
  const dim = m.flat(kit.material({ baseColor: [0.02, 0.03, 0.05], roughness: 0.08 }));
  const r = luck(name.length + 2);
  const n = Math.max(5, Math.round(wide / 1.5));
  for (let i = 0; i < n; i++)
    for (const f of [0, 1]) {
      const x = ((i + 0.5) / n - 0.5) * 2 * (wide - 0.6);
      const y = top + 1.95 + f * 3.6;
      const pane = r() < (name === "lawn" ? 0.95 : 0.55) ? lit : dim;
      for (const s of [-1, 1]) for (const v of [-1, 0, 1]) pane.box([x + s * 0.28, y + v * 0.58, z + 0.02], [0.25, 0.26, 0.03]); // prettier-ignore
      trim.box([x, y - 1, z + 0.1], [0.75, 0.07, 0.14], 0.02);
      trim.box([x, y + 1, z + 0.08], [0.72, 0.09, 0.1], 0.02);
    }
  kit.stand(m, [[0, 0, 0]], false);
  // Ivy up the corners.
  const ivy = new Model();
  const soup = ivy.soup(kit.leaf([look.hedge[0] * 0.8, look.hedge[1] * 0.8, look.hedge[2] * 0.8], {}, "twigs")); // prettier-ignore
  for (let i = 0; i < 260; i++) {
    const t = r();
    const s = r() < 0.5 ? -1 : 1;
    card(soup, [s * (wide - r(0, 1.7) * (1 - t * 0.7)), top + t * high, z + 0.12 + r(0, 0.12)], [r(-0.4, 0.4), 0.3, 1], [r(-0.6, 0.6), 1, 0], 0.7, 0.6, "beech"); // prettier-ignore
  }
  kit.stand(ivy, [[0, 0, 0]], false);
  lamps.push({ x: 0, y: top + 3, z: z + 3.5, colour: look.lamp, gain: 34, range: 16 });
  await breathe();
  if (name === "lawn") party(kit, hx, hz, lamps);
}
const PAPER = [0xff5a3a, 0xffb03a, 0x3fc7b0, 0xff6f9f, 0x7f8cff] as const;
/** Strings of paper lanterns on both sides, a tent, and the guests: gnomes in their best. */
function party(kit: Kit, hx: number, hz: number, lamps: Lamp[]): void {
  const m = new Model();
  const wood = m.round(kit.of("plank", 0xd8c8a8));
  const wire = m.flat(kit.plain(0x20201c, 0.8));
  for (const s of [-1, 1]) {
    const x = s * (hx + 2.2);
    for (let i = 0; i < 4; i++) {
      const [z0, z1] = [-hz + ((hz * 2) / 4) * i, -hz + ((hz * 2) / 4) * (i + 1)];
      wood.pipe(
        [
          [x, 0, z0],
          [x, 3.1, z0],
        ],
        0.06,
        7,
      );
      const line = Array.from({ length: 9 }, (_, k): V3 => [
        x,
        3 - Math.sin((Math.PI * k) / 8) * 0.55,
        z0 + ((z1 - z0) * k) / 8,
      ]);
      wire.pipe(line, 0.014, 4);
      for (let k = 1; k < 8; k++) {
        const colour = PAPER[(k + i) % PAPER.length]!;
        const p = line[k]!;
        egg(m.round(kit.material({ baseColor: rgb(colour, 0.5), roughness: 0.9, emissive: rgb(colour, 1.7) })), [p[0], p[1] - 0.2, p[2]], [0.16, 0.17, 0.16], 10, 6); // prettier-ignore
      }
      lamps.push({ x, y: 2.6, z: (z0 + z1) / 2, colour: rgb([0xffa050, 0xff8060, 0x80c8b0, 0xffa050][i]!), gain: 12, range: 8 }); // prettier-ignore
    }
  }
  // The tent, striped.
  const [tx, tz] = [-hx * 0.55, -hz - 5.2];
  const red = m.flat(kit.of("cloth", 0xc83a3a));
  const white = m.flat(kit.of("cloth", 0xf4ecdc));
  for (let k = 0; k < 16; k++) {
    const [a, b] = [(k / 16) * 6.283, ((k + 1) / 16) * 6.283];
    const p = (t: number, q: number, y: number): V3 => [
      tx + Math.cos(t) * q,
      y,
      tz + Math.sin(t) * q * 0.8,
    ];
    const cloth = k % 2 ? red : white;
    const out: V3 = [Math.cos((a + b) / 2), 0.4, Math.sin((a + b) / 2)];
    cloth.face([p(a, 2.4, 2.1), p(b, 2.4, 2.1), p(b, 0.02, 4), p(a, 0.02, 4)], out);
    cloth.face([p(a, 2.45, 1.75), p(b, 2.45, 1.75), p(b, 2.4, 2.1), p(a, 2.4, 2.1)], out);
    if (k % 4 === 0) wood.pipe([p(a, 2.3, 0), p(a, 2.3, 2.1)], 0.05, 6);
  }
  kit.stand(m, [[0, 0, 0]], false);
  const r = luck(12);
  for (const [i, coat] of [0x3a6ea8, 0xa8486a, 0x4a8a5a, 0xc09040].entries()) {
    const g = new Model();
    guest(kit, g, coat, PAPER[i]!);
    const at: number[][] = [];
    for (let k = 0; k < 6; k++) {
      const side = k % 3;
      const x = side === 0 ? r(-0.2, 1) * hx : (side === 1 ? 1 : -1) * (hx + r(0.9, 1.9));
      const z = side === 0 ? -hz - r(1, 2.4) : r(-0.9, 0.9) * hz;
      at.push([x, 0, z, Math.atan2(-x, -z) + r(-0.5, 0.5), 0, 0, r(0.95, 1.15)]);
    }
    kit.stand(g, at);
  }
}
function guest(kit: Kit, m: Model, coat: number, hat: number): void {
  gnome(kit, m, coat, hat, 0);
}
/** A gnome from the coat up; `y`: where it sits. Looks to +z. */
export function gnome(kit: Kit, m: Model, coat: number, hat: number, y: number): void {
  const body = m.round(kit.of("cloth", coat));
  body.lathe([[0.02, 0.27], [0.12, 0.3], [0.4, 0.23], [0.52, 0.13], [0.56, 0.001]].map(([a, b]) => [y + a!, b!] as const), 14, [0, 0, 0], "y"); // prettier-ignore
  m.flat(kit.plain(0x2a1a10, 0.5)).lathe(
    [
      [y + 0.17, 0.302],
      [y + 0.24, 0.29],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  // A little light of their own: a face has to be readable by the moon alone.
  const skin = m.round(kit.plain(0xe8a07c, 0.75, { emissive: rgb(0xe8a07c, 0.05) }));
  egg(skin, [0, y + 0.68, 0.02], [0.18, 0.19, 0.17], 14, 10);
  egg(skin, [0, y + 0.655, 0.21], [0.058, 0.052, 0.062], 9, 7);
  const cheek = m.round(kit.plain(0xd8644c, 0.8, { emissive: rgb(0xd8644c, 0.04) }));
  const eye = m.round(kit.plain(0x120c0a, 0.15));
  // Beard, moustache and brows; no whiter than wool, or the lamps burn them out.
  const beard = m.round(kit.of("cloth", 0xcfc6b4, { emissive: rgb(0xcfc6b4, 0.03) }));
  egg(beard, [0, y + 0.47, 0.13], [0.16, 0.19, 0.1], 12, 8);
  egg(beard, [0, y + 0.56, 0.05], [0.195, 0.09, 0.15], 12, 7);
  for (const s of [-1, 1]) {
    egg(cheek, [s * 0.105, y + 0.655, 0.145], [0.04, 0.032, 0.03], 8, 6);
    egg(eye, [s * 0.068, y + 0.722, 0.172], [0.024, 0.032, 0.02], 8, 6);
    beard.pipe([[s * 0.015, y + 0.605, 0.225], [s * 0.08, y + 0.6, 0.215], [s * 0.15, y + 0.63, 0.15]], 0.026, 6); // prettier-ignore
    beard.pipe([[s * 0.03, y + 0.772, 0.183], [s * 0.07, y + 0.784, 0.175], [s * 0.11, y + 0.765, 0.145]], 0.014, 5); // prettier-ignore
  }
  // Its brim stands above the brows, pushed back a little.
  const felt = m.round(kit.of("cloth", hat, { emissive: rgb(hat, 0.07) }, 1.15));
  felt.lathe([[0.79, 0.2], [0.805, 0.232], [0.835, 0.215], [1.04, 0.125], [1.26, 0.045], [1.36, 0.001]].map(([a, b]) => [y + a!, b!] as const), 16, [0, 0, -0.02], "y"); // prettier-ignore
  for (const s of [-1, 1]) {
    body.pipe(
      [
        [s * 0.2, y + 0.42, 0],
        [s * 0.27, y + 0.3, 0.14],
        [s * 0.17, y + 0.27, 0.32],
      ],
      0.065,
      7,
    );
    egg(skin, [s * 0.16, y + 0.27, 0.36], [0.055, 0.055, 0.055], 7, 5);
  }
}
export type { Mesher };
