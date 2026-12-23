/**
 * The Stair: a small monastery of people who watch the weather, on a terrace under walls that carry two falls. The
 * solids are the simulation's; the dressing stays within 0.3 m of them where Tam walks or climbs.
 */
import type { Engine } from "@vektor/engine";
import { Place, SolidKind, type Valley } from "@vektor/longshadow-wasm";
import { add, scale, type Sim, type V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { EAST } from "../kit/east";
import { type Level, Site, type Stuff } from "../kit";
import { type Block, blocksOf, type Dress, dress, luck, timber, underground } from "../kit/ruin";
import { Stock } from "../kit/stock";
import {
  bell,
  column,
  EASTWARD,
  type Face,
  leaf,
  NORTH,
  on,
  proud,
  slates,
  SOUTH,
  stack,
  WESTWARD,
} from "./pieces";
import {
  bed,
  bench,
  butt,
  desk,
  firewood,
  hall,
  instruments,
  line,
  sandals,
  shelf,
  type Stocks,
} from "./props";
import { block, breach, buttress, corbels, crown, fallen, type Glazing, window } from "./walls";

/** Roles in crates/longshadow/src/places/stair.rs. */
const Role = {
  wall: 0,
  roof: 1,
  post: 2,
  tower: 3,
  ledge: 4,
  works: 5,
  belfry: 6,
  furniture: 7,
  paving: 8,
  cairn: 9,
} as const;

const STUFFS: Readonly<Record<string, Stuff>> = {
  ashlar: EAST["ashlar"]!,
  wood: EAST["wood"]!,
  bronze: EAST["bronze"]!,
  iron: EAST["iron"]!,
  "stair slate": {
    baseColor: [0.092, 0.102, 0.122],
    roughness: 0.6,
  },
  "stair linen": { baseColor: [0.66, 0.6, 0.48], roughness: 0.95 },
};

const DRESS: Readonly<Record<number, Dress>> = {
  [Role.wall]: { as: "masonry", stuff: "ashlar", round: 0.07, rough: 0.035, cell: 0.8 },
  [Role.tower]: { as: "masonry", stuff: "ashlar", round: 0.09, rough: 0.04, cell: 0.7 },
  [Role.ledge]: { as: "masonry", stuff: "ashlar", round: 0.16, rough: 0.09, cell: 0.9 },
  [Role.belfry]: { as: "masonry", stuff: "ashlar", round: 0.07, rough: 0.025, cell: 0.6 },
};

/** Water works and the echo frames lie further off than this from the court's middle. */
const AWAY = 90;

/** Heading of a block that only turns about the vertical. */
const heading = (b: Block): number => {
  const x = b.turn([1, 0, 0]);
  return Math.atan2(-x[2], x[0]);
};

/** How far the hall's ridge hangs, `a` across a roof `wide`. */
const sagging = (a: number, wide: number): number =>
  0.32 * Math.sin(Math.PI * Math.min(1, Math.max(0, a / wide + 0.5))) ** 2;

/** Rafters and battens, and slates over them, with patches gone. */
function roof(cover: Stock, wood: Stock, b: Block, seed: number): void {
  const [w, h, d] = b.half;
  const ahead = b.turn([0, 0, -1]);
  const up = ahead[1] > 0 ? ahead : scale(ahead, -1);
  const along = b.turn([1, 0, 0]);
  const top = b.turn([0, h, 0]);
  const eave = add(add(b.at, top), scale(up, -d));
  const wide = 2 * w + 0.1;
  // Only the steep roof of the hall has a ridge that can sag.
  const sags = up[1] > 0.5 && w > 6;
  const sag = (a: number): number => (sags ? sagging(a, wide) : 0);
  const patches = Array.from({ length: Math.ceil(wide / 5) }, (_, i) => ({
    a: (luck(seed, i, 1) - 0.5) * (wide - 2),
    t: 0.2 + 0.7 * luck(seed, i, 2),
    r: 0.55 + 0.9 * luck(seed, i, 3),
  }));
  const gone = (a: number, t: number): boolean =>
    patches.some(
      (p, i) =>
        Math.hypot(a - p.a, (t - p.t) * 2 * d) < p.r * (0.7 + 0.6 * luck(a, t, i)) ||
        luck(seed, a, t) < 0.004,
    );
  cover.stand([0, 0, 0], 0);
  slates(cover, eave, scale(up, 2 * d), along, wide, seed, { sag, gone });

  wood.stand([0, 0, 0], 0);
  const normal = scale(top, 1 / h);
  const at = (a: number, t: number, below: number): V3 => {
    const p = add(add(eave, scale(along, a)), add(scale(up, 2 * d * t), scale(normal, -below)));
    return [p[0], p[1] - sag(a) * t, p[2]];
  };
  const n = Math.max(2, Math.round((2 * w) / 0.9));
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * (2 * w - 0.3);
    wood.beam(at(a, 0.01, 0.17), at(a, 0.96, 0.17), 0.12, 0.15, 1.5, 0.012, normal);
  }
  const rows = Math.round((2 * d) / 0.36);
  const parts = Math.max(1, Math.round((2 * w) / 1.8));
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < parts; i++) {
      const from = (i / parts - 0.5) * 2 * w;
      wood.beam(
        at(from, (r + 0.5) / rows, 0.065),
        at(from + (2 * w) / parts, (r + 0.5) / rows, 0.065),
        0.09,
        0.05,
        1.5,
        0,
        normal,
      );
    }
}

/** Treads across a ramp, on two strings. */
function ladder(wood: Stock, b: Block): void {
  const [w, h, d] = b.half;
  wood.stand([0, 0, 0], 0);
  const at = (x: number, y: number, z: number): V3 => add(b.at, b.turn([x, y, z]));
  const n = Math.round((2 * d) / 0.26);
  for (let i = 0; i < n; i++) {
    const z = -d + ((i + 0.5) / n) * 2 * d;
    wood.beam(
      at(-w, h - 0.04, z),
      at(w, h - 0.04, z),
      (2 * d) / n - 0.025,
      0.07,
      1.5,
      0.012,
      b.turn([0, 1, 0]),
    );
  }
  for (const x of [-w + 0.07, w - 0.07])
    wood.beam(at(x, -h, -d), at(x, -h, d), 0.1, 0.22, 1.5, 0.012, b.turn([0, 1, 0]));
}

/** Long and short stones up the four corners of a shaft from `from` to `to`. */
function quoins(stone: Stock, at: V3, half: number, from: number, to: number): void {
  for (let y = from, i = 0; y < to - 0.3; y += 0.46, i++)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const long = (i + (sx + sz) / 2) % 2 === 0;
        const [wide, deep] = long ? [0.85, 0.45] : [0.45, 0.85];
        stone.box(
          add(at, [sx * (half - wide / 2 + 0.07), y + 0.23, sz * (half - deep / 2 + 0.07)]),
          [wide, 0.43, deep],
          3,
          0.035,
        );
      }
}

/** A band of single stones along a wall. */
function band(stone: Stock, at: V3, face: Face, long: number, high: number, deep: number): void {
  const n = Math.max(1, Math.round(long / 1.1));
  for (let i = 0; i < n; i++)
    block(stone, at, face, long * ((i + 0.5) / n - 0.5), 0, long / n - 0.015, high, deep, 0.035);
}

/** Single facing stones standing out of a big wall here and there: it was laid by hand, over years. */
function rough(stone: Stock, at: V3, face: Face, long: number, low: number, high: number): void {
  const count = Math.round((long * (high - low)) / 3.2);
  for (let i = 0; i < count; i++) {
    const a = (luck(long, i) - 0.5) * (long - 1);
    const course = Math.floor(luck(high, i, 1) * ((high - low) / 0.5));
    proud(
      stone,
      at,
      face,
      a,
      low + 0.25 + course * 0.5,
      0.5 + 0.7 * luck(i, long, 2),
      0.45,
      0.07 + 0.12 * luck(i, high, 3),
      0.05,
    );
  }
}

/** Height of the land under a point of the world. */
type Ground = (x: number, z: number) => number;

const groundOf =
  ({ side, spacing, heights }: Valley): Ground =>
  (x, z) => {
    const middle = (side - 1) / 2;
    const [u, v] = [x / spacing + middle, z / spacing + middle];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const h = (a: number, b: number): number => heights[(j + b) * side + i + a]!;
    const near = h(0, 0) + (h(1, 0) - h(0, 0)) * (u - i);
    const next = h(0, 1) + (h(1, 1) - h(0, 1)) * (u - i);
    return near + (next - near) * (v - j);
  };

/** Stones that came down, along the foot of a wall: most of them small and close to it. */
function scree(
  stone: Stock,
  o: V3,
  ground: Ground,
  at: V3,
  face: Face,
  long: number,
  seed: number,
): void {
  const count = Math.round(long * 1.4);
  for (let i = 0; i < count; i++) {
    const size = 0.11 + 0.36 * luck(seed, i) ** 3;
    const p = on(at, face, (luck(seed, i, 1) - 0.5) * long, 0, 0.1 + 1.6 * luck(seed, i, 2) ** 2);
    const y = ground(o[0] + p[0], o[2] + p[2]) - o[1];
    // Not where the land lies far from the foot the wall was built for.
    if (Math.abs(y - at[1]) < 2.5) fallen(stone, [p[0], y + size * 0.2, p[2]], size, seed + i);
  }
}

/** The stocks of one window, standing in the court's coordinates. */
function glazing(site: Site, o: V3): Glazing {
  return {
    stone: site.stock("ashlar", "both").stand(o, 0),
    small: site.stock("ashlar").stand(o, 0),
    dark: site.stock("iron", "both").stand(o, 0),
    wood: site.stock("wood", "both").stand(o, 0),
  };
}

/** Windows where the builders meant a row: none of them quite where or as the next, and some gone. */
function windows(
  glass: Glazing,
  panes: readonly (readonly [V3, Face])[],
  wide: number,
  high: number,
): void {
  for (const [at, face] of panes) {
    const seed = at[0] * 3.1 + at[1] * 17.3 + at[2] * 5.7;
    if (luck(seed, 1) < 0.08) continue;
    const moved = on(at, face, 0.7 * (luck(seed, 2) - 0.5), 0.45 * (luck(seed, 3) - 0.5), 0);
    window(
      glass,
      moved,
      face,
      wide * (0.8 + 0.55 * luck(seed, 4)),
      high * (0.75 + 0.45 * luck(seed, 5)),
      seed,
    );
  }
}

/** The covered walk, the outer walls, the hall. In the court's own coordinates. */
function house(site: Site, o: V3, ground: Ground): void {
  const stone = site.stock("ashlar").stand(o, 0);
  const big = site.stock("ashlar", "both").stand(o, 0);
  const iron = site.stock("iron", "both").stand(o, 0);
  const wood = site.stock("wood", "both").stand(o, 0);
  const cover = site.stock("stair slate", "both").stand(o, 0);

  // The beam the lean-to roofs rest on, over the columns.
  wood.box([0, 3.0, 6.22], [18.6, 0.24, 0.3], 2);
  wood.box([9.22, 3.0, -0.5], [0.3, 0.24, 9.6], 2);

  // What is left of the parapets on the outer walls, and the course under them.
  crown(big, [-12, 4.1, 9.45], [-1.8, 4.1, 9.45], 0.55, 1.25, 3);
  crown(big, [-1.8, 4.1, 9.45], [1.8, 4.1, 9.45], 0.55, 0.8, 4);
  crown(big, [1.8, 4.1, 9.45], [12.6, 4.1, 9.45], 0.55, 1.25, 5);
  crown(big, [12.3, 4.1, -9], [12.3, 4.1, 9.2], 0.55, 1.25, 6);
  corbels(big, [-6.9, 0, 9.7], SOUTH, 10.2, 3.9, 0.36);
  corbels(big, [7.2, 0, 9.7], SOUTH, 10.8, 3.9, 0.36);
  corbels(big, [12.6, 0, 0.35], EASTWARD, 18.7, 3.9, 0.36);
  // A plinth at their foot, and buttresses.
  for (const [at, face, long] of [
    [[-6.9, 0.2, 9.7], SOUTH, 10.2],
    [[7.2, 0.2, 9.7], SOUTH, 10.8],
    [[12.6, 0.2, 0.35], EASTWARD, 18.7],
    [[-21, 0.3, 0.85], WESTWARD, 17.7],
    [[-16.5, 0.3, -8], NORTH, 9],
    [[-16.5, 0.3, 9.7], SOUTH, 9],
  ] as const)
    band(big, at, face, long, 0.55, 0.18);
  for (const x of [-11.5, -4.2, 4.4, 11.9]) buttress(big, [x, -1, 9.7], SOUTH, 4.6, 0.8);
  for (const z of [-8.6, -4.5, 3.4, 8.8]) buttress(big, [12.6, -1, z], EASTWARD, 4.6, 0.8);
  for (const z of [-7.4, -2.8, 2.6, 9.0]) buttress(big, [-21, -1.5, z], WESTWARD, 5.8, 0.9);
  for (const x of [-20.5, -12.5]) {
    buttress(big, [x, -1.5, -8], NORTH, 6, 0.8);
    buttress(big, [x, -1.5, 9.7], SOUTH, 6, 0.8);
  }
  // Courses on the hall, above the reach of anyone.
  band(big, [-21, 3.0, 0.85], WESTWARD, 17.7, 0.2, 0.2);
  for (const [z, face] of [
    [-8, NORTH],
    [9.7, SOUTH],
  ] as const)
    corbels(big, [-16.5, 0, z], face, 9, 5.25, 0.4);

  scree(big, o, ground, [-6.9, 0, 9.7], SOUTH, 10.2, 11);
  scree(big, o, ground, [7.2, 0, 9.7], SOUTH, 10.8, 12);
  scree(big, o, ground, [12.6, 0, 0.35], EASTWARD, 18.7, 13);
  scree(big, o, ground, [-21, 0, 0.85], WESTWARD, 17.7, 14);
  scree(big, o, ground, [-16.5, 0, -8], NORTH, 9, 15);
  scree(big, o, ground, [-16.5, 0, 9.7], SOUTH, 9, 16);

  // The gate: dressed jambs, an arch, and both leaves folded back inside.
  for (const s of [-1, 1]) {
    for (const face of [SOUTH, NORTH]) {
      const z = face === SOUTH ? 9.7 : 9.0;
      for (let i = 0; i < 6; i++)
        proud(
          stone,
          [s * 1.98, 0, z],
          face,
          0,
          0.24 + i * 0.45,
          i % 2 ? 0.36 : 0.62,
          0.43,
          0.14,
          0.03,
        );
      for (let i = 0; i < 5; i++) {
        const a = (t: number): V3 => [
          s * 2.05 * Math.cos(t),
          2.55 + 1.0 * Math.sin(t),
          z + face.out[2] * 0.06,
        ];
        big.beam(a((i / 5) * 1.57), a(((i + 0.94) / 5) * 1.57), 0.28, 0.4, 3, 0.04, face.out);
      }
    }
    leaf(wood, iron, [s * 3.05, 0.1, 9.0], NORTH, 1.65, 2.6);
  }

  // Windows on every outer wall.
  const glass = glazing(site, o);
  const panes: readonly [V3, Face][] = [
    ...[-9.5, -6, 5, 8.5].map((x): [V3, Face] => [[x, 2.1, 9.7], SOUTH]),
    ...[-6.5, -2.5, 1.5, 5.5].map((z): [V3, Face] => [[12.6, 2.2, z], EASTWARD]),
    ...[-5.5, -0.8, 1.6, 6.5].flatMap((z): [V3, Face][] => [
      [[-21, 1.7, z], WESTWARD],
      [[-21, 4.2, z + 1.1], WESTWARD],
    ]),
    ...[-19, -16.5, -14].flatMap((x): [V3, Face][] => [
      [[x, 2.0, -8], NORTH],
      [[x, 2.0, 9.7], SOUTH],
    ]),
    ...[-17.7, -15.3].flatMap((x): [V3, Face][] => [
      [[x, 4.0, -8], NORTH],
      [[x, 4.0, 9.7], SOUTH],
    ]),
    ...[-5, -2.4, 4.2, 6.8].map((z): [V3, Face] => [[-12, 2.0, z], EASTWARD]),
    ...[-4, 4].map((z): [V3, Face] => [[-20.2, 2.3, z], EASTWARD]),
  ];
  windows(glass, panes, 0.75, 1.2);
  windows(
    glass,
    [-6, 5.5].map((x): [V3, Face] => [[x, 1.8, 9.0], NORTH]),
    0.5,
    0.7,
  );
  for (const [z, face] of [
    [-8, NORTH],
    [9.7, SOUTH],
  ] as const)
    window(glass, [-16.5, 7.4, z], face, 0.55, 0.8, z);

  breach(glass, [-21, 4.1, -3.9], WESTWARD, 2.2, 1.9, 55);
  // The hall's door, standing open against the wall.
  for (const [x, face] of [
    [-12, EASTWARD],
    [-12.8, WESTWARD],
  ] as const) {
    for (const z of [0.1, 1.9])
      for (let i = 0; i < 5; i++)
        proud(stone, [x, 0, z], face, 0, 0.35 + i * 0.46, 0.26, 0.44, 0.12, 0.03);
    proud(stone, [x, 0, 1], face, 0, 2.66, 2.2, 0.32, 0.18, 0.04);
  }
  leaf(wood, iron, [-12, 0.1, -0.75], EASTWARD, 1.45, 2.35);

  // Gables: weatherboards between the stepped stones and the roof, some of them lost.
  for (const z of [-7.6, 9.3])
    for (let x = -4.6, i = 0; x <= 4.6; x += 0.3, i++) {
      const top = 4.75 + 5.75 * (1 - Math.abs(x) / 5.1) - 0.3 * luck(i, z);
      const foot = Math.abs(x) < 1.3 ? 8.8 : Math.abs(x) < 2.8 ? 7 : 5.2;
      if (top - foot > 0.25 && luck(z, i) > 0.1)
        wood.box([-16.5 + x, (foot + top) / 2, z], [0.28, top - foot, 0.07], 1.5);
    }
  // Broken stones on the steps of the gables.
  for (const z of [-7.6, 9.3]) {
    crown(big, [-19.3, 7, z], [-17.8, 7, z], 0.8, 0.5, z);
    crown(big, [-15.2, 7, z], [-13.7, 7, z], 0.8, 0.5, z + 1);
    crown(big, [-17.8, 8.8, z], [-15.2, 8.8, z], 0.8, 0.5, z + 2);
  }
  // Ridge stones along the sagging ridge, a few gone, and a finial at each end.
  for (let z = -8.5, i = 0; z < 10.2; z += 0.62, i++) {
    if (luck(i, 8) < 0.12) continue;
    const y = 10.66 + 0.04 * luck(i) - sagging(z - 0.85, 18.8);
    const next = 10.66 + 0.04 * luck(i) - sagging(z - 0.27, 18.8);
    for (const s of [-1, 1])
      cover.beam(
        [-16.5 + s * 0.3, y - 0.22, z],
        [-16.5 + s * 0.3, next - 0.22, z + 0.58],
        0.09,
        0.62,
        2,
        0.02,
        [s * 0.65, 0.76, 0],
      );
    cover.beam([-16.5, y + 0.07, z], [-16.5, next + 0.07, z + 0.58], 0.2, 0.16, 2, 0.05);
  }
  for (const z of [-8.55, 10.25]) {
    big.lathe(
      [-16.5, 10.7, z],
      [
        [0, 0.2],
        [0.15, 0.1],
        [0.45, 0.07],
        [0.6, 0.18],
        [0.78, 0.01],
      ],
      10,
      1,
    );
  }
}

/** Columns of the covered walk. */
function columns(site: Site, posts: readonly Block[]): void {
  for (const b of posts) {
    const foot: V3 = [b.at[0], b.at[1] - b.half[1], b.at[2]];
    column(site.stock("ashlar").stand([0, 0, 0], 0), foot, 2 * b.half[1]);
  }
}

function tower(site: Site, o: V3, ground: Ground): void {
  const at = add(o, [-9, 0, -14.5]);
  const stone = site.stock("ashlar").stand(at, 0);
  const big = site.stock("ashlar", "both").stand(at, 0);
  const iron = site.stock("iron", "both").stand(at, 0);
  const wood = site.stock("wood", "both").stand(at, 0);
  quoins(stone, [0, 0, 0], 2.9, 0, 17.3);
  const faces: readonly Face[] = [SOUTH, NORTH, EASTWARD, WESTWARD];
  for (const face of faces) {
    const mid = scale(face.out, 2.9);
    for (const y of [6.1, 11.8]) band(big, add(mid, [0, y, 0]), face, 6, 0.24, 0.24);
    band(big, add(mid, [0, 0.3, 0]), face, face === SOUTH ? 0 : 6, 0.6, 0.2);
    // The cornice under the platform, on brackets.
    corbels(big, mid, face, 6.3, 17.5, 0.44);
    scree(big, at, ground, mid, face, face === SOUTH ? 0 : 6, 20 + face.out[0] * 3 + face.out[2]);
  }
  for (const x of [-2.2, 2.2]) buttress(big, [x, -1, -2.9], NORTH, 9, 0.9);
  for (const z of [-2.2, 2.2]) {
    buttress(big, [-2.9, -1, z], WESTWARD, 9, 0.9);
    buttress(big, [2.9, -1, z], EASTWARD, 9, 0.9);
  }
  // The open half of the top has lost its parapet in places; the rail on the far side too.
  crown(big, [-2.9, 17.5, 2.5], [2.9, 17.5, 2.5], 0.75, 1.3, 31);
  crown(big, [-2.5, 17.5, 0.7], [-2.5, 17.5, 2.1], 0.75, 1.3, 32);
  crown(big, [2.5, 17.5, 0.7], [2.5, 17.5, 2.1], 0.75, 1.3, 33);
  crown(big, [-3.2, 18.8, -3.05], [3.2, 18.8, -3.05], 0.35, 0.5, 34);
  const panes: readonly [Face, number, number][] = [
    [SOUTH, -0.9, 4.4],
    [SOUTH, 0.9, 8.9],
    [SOUTH, -0.3, 14.4],
    [NORTH, 0.6, 4],
    [NORTH, -0.5, 9],
    [NORTH, 0, 14.5],
    [EASTWARD, 0.4, 3.2],
    [EASTWARD, -0.9, 9],
    [EASTWARD, 0.6, 14.6],
    [WESTWARD, -0.6, 8],
    [WESTWARD, 0.3, 14.6],
  ];
  const glass = glazing(site, at);
  for (const [i, [face, a, y]] of panes.entries())
    window(
      glass,
      on(scale(face.out, 2.9), face, a, y, 0),
      face,
      i % 3 ? 0.45 : 0.62,
      i % 2 ? 1.0 : 1.35,
      i,
    );
  // The wide door: a timber frame, and one leaf left open against the pier.
  for (const x of [-1.98, 1.98]) wood.box([x, 1.2, 2.93], [0.22, 2.4, 0.22], 1.5, 0.03);
  wood.box([0, 2.47, 2.93], [4.5, 0.26, 0.24], 1.5, 0.03);
  for (let i = 0; i < 9; i++)
    proud(stone, [0, 2.82, 2.9], SOUTH, -2 + i * 0.5, 0, 0.47, 0.4, 0.14 + 0.03 * (i % 2), 0.04);
  leaf(wood, iron, [-2.5, 0, 2.9], SOUTH, 0.8, 2.35);
}

/** The walls that carry the falls: broken parapets, corbel tables, buttresses, windows, lips the water left by. */
function terraces(site: Site, o: V3, ground: Ground): void {
  const stone = site.stock("ashlar").stand(o, 0);
  const big = site.stock("ashlar", "both").stand(o, 0);
  const iron = site.stock("iron", "both").stand(o, 0);
  // Under each walking level a table on corbels, half way down a plain course.
  for (const [at, face, long] of [
    [[-4.1, 10.5, -27], SOUTH, 1],
    [[5.5, 10.5, -27], SOUTH, 6],
    [[13.6, 10.5, -27], SOUTH, 6.6],
    [[-1, 22, -33], SOUTH, 5.8],
    [[14.6, 22, -33], SOUTH, 4.6],
    [[-6, 10.5, -33.5], WESTWARD, 13],
    [[17, 10.5, -33.5], EASTWARD, 13],
    [[-4, 22, -38.5], WESTWARD, 11],
    [[17, 22, -38.5], EASTWARD, 11],
  ] as const)
    corbels(big, at, face, long, at[1] - 0.05);
  for (const [at, face, long] of [
    [[5.5, 5.0, -27], SOUTH, 23],
    [[6.5, 16.2, -33], SOUTH, 21],
    [[-6, 5.0, -33.5], WESTWARD, 13],
    [[17, 5.0, -33.5], EASTWARD, 13],
  ] as const)
    band(big, at, face, long, 0.3, 0.26);
  // Parapets: low where one walks behind them, ragged toward the cliff.
  for (const [from, to, y, most, thick] of [
    [[-4.6, -27.3], [-1.9, -27.3], 10.5, 0.5, 0.5],
    [[3.9, -27.3], [5, -27.3], 10.5, 0.5, 0.5],
    [[6, -27.3], [8.6, -27.3], 10.5, 0.5, 0.5],
    [[10, -27.3], [17, -27.3], 10.5, 0.5, 0.5],
    [[-4, -33.3], [6, -33.3], 22, 0.55, 0.5],
    [[12, -33.3], [17, -33.3], 22, 0.55, 0.5],
    [[-5.3, -27], [-5.3, -24.8], 11.4, 0.9, 1],
    [[9.3, -27], [9.3, -24.8], 11.4, 0.9, 1],
    [[-5.7, -40], [-5.7, -27], 10.5, 0.6, 0.55],
    [[16.7, -33], [16.7, -27], 10.5, 0.6, 0.55],
    [[-3.7, -44], [-3.7, -33], 22, 1.1, 0.55],
    [[16.7, -44], [16.7, -33], 22, 1.1, 0.55],
    [[-4, -43.7], [17, -43.7], 22, 1.4, 0.6],
  ] as const)
    crown(big, [from[0], y, from[1]], [to[0], y, to[1]], thick, most, from[0] * 2 + from[1] + y);
  // Buttresses that lean the walls against the fall of the slope.
  for (const x of [-3.9, 7.2, 13.4, 16.4]) buttress(big, [x, -1, -27], SOUTH, 11.2, 1.15);
  for (const x of [-3.3, 4.6, 12.9, 16.4]) buttress(big, [x, 10.5, -33], SOUTH, 10.8, 1.1);
  for (const z of [-39, -34, -28.5]) {
    buttress(big, [-6, -1, z], WESTWARD, 11, 1);
    buttress(big, [17, -1, z], EASTWARD, 11, 1);
  }
  for (const z of [-42.5, -37.5]) {
    buttress(big, [-4, 10.5, z], WESTWARD, 10.8, 0.9);
    buttress(big, [17, 10.5, z], EASTWARD, 10.8, 0.9);
  }
  rough(stone, [5.5, 0, -27], SOUTH, 23, 0, 10);
  rough(stone, [6.5, 0, -33], SOUTH, 21, 11, 21.5);
  rough(stone, [-6, 0, -33.5], WESTWARD, 13, 0, 10);
  rough(stone, [17, 0, -33.5], EASTWARD, 13, 0, 10);
  rough(stone, [-4, 0, -38.5], WESTWARD, 11, 11, 21.5);
  rough(stone, [17, 0, -38.5], EASTWARD, 11, 11, 21.5);
  scree(big, o, ground, [-6, 0, -33.5], WESTWARD, 13, 41);
  scree(big, o, ground, [17, 0, -33.5], EASTWARD, 13, 42);
  const glass = glazing(site, o);
  windows(
    glass,
    (
      [
        [-2.9, 7.7],
        [5, 2.6],
        [8.2, 7.2],
        [11.8, 3.2],
        [15, 7.8],
        [11.6, 7.4],
        [15.1, 2.2],
      ] as const
    ).map(([x, y]): [V3, Face] => [[x, y, -27], SOUTH]),
    1.05,
    1.75,
  );
  windows(
    glass,
    (
      [
        [-1.6, 13.4],
        [1.8, 13.9],
        [14.6, 13],
        [-1, 19],
        [2.8, 18.4],
        [14.6, 18.8],
      ] as const
    ).map(([x, y]): [V3, Face] => [[x, y, -33], SOUTH]),
    0.95,
    1.6,
  );
  for (const [face, x, y] of [
    [WESTWARD, -6, 7.5],
    [EASTWARD, 17, 7.5],
    [WESTWARD, -4, 18],
    [EASTWARD, 17, 18],
  ] as const)
    windows(
      glass,
      [-36.5, -31.5, -41].slice(0, y > 10 ? 3 : 2).map((z): [V3, Face] => [[x, y, z], face]),
      0.8,
      1.45,
    );
  breach(glass, [13.4, 8.3, -27], SOUTH, 2.4, 2.6, 51);
  breach(glass, [3.6, 20.3, -33], SOUTH, 2.8, 2.4, 52);
  breach(glass, [-6, 8.2, -30], WESTWARD, 2.6, 3, 53);
  breach(glass, [17, 19, -36], EASTWARD, 2.2, 2.8, 54);
  // Fallen stone and rubble at the foot of the walls, where the water would have thrown it.
  for (let i = 0; i < 46; i++) {
    const x = -5.6 + 22.2 * luck(i, 3);
    const size = 0.16 + 0.4 * luck(i, 5) ** 2;
    stack(stone, [x, 0, -27 + 0.04 + 0.1 * luck(i, 7)], size * 1.7, size, 0.3, i);
  }
  for (let i = 0; i < 60; i++) {
    const size = 0.1 + 0.3 * luck(i, 13) ** 3;
    const x = -5.6 + 22.2 * luck(i, 11);
    fallen(big, [x, 0.1 + size * 0.2, -26.7 + 1.8 * luck(i, 12) ** 2], size, 100 + i);
  }
  // Where each fall leaves the stone: a dark mouth, a lip, two carved jaws.
  for (const [x, y, z] of [
    [1, 10.5, -27],
    [9, 22, -33],
  ] as const) {
    proud(iron, [x, y - 0.55, z], SOUTH, 0, 0, 4.6, 0.8, 0.05, 0);
    band(big, [x, y - 0.02, z], SOUTH, 5.6, 0.2, 0.3);
    for (let i = 0; i <= 8; i++) {
      const a = -2.6 + i * 0.65;
      block(big, [x, y - 1.15, z], SOUTH, a, 0, 0.36, 0.32, 0.24, 0.08);
    }
    for (const s of [-1, 1]) {
      block(big, [x + s * 2.85, y - 0.5, z], SOUTH, 0, 0, 0.5, 0.9, 0.34, 0.12);
      for (let i = 0; i < 10; i++)
        block(
          big,
          [x + s * 2.85, y - 1.3 - i * 0.95, z],
          SOUTH,
          0,
          0,
          i % 2 ? 0.34 : 0.55,
          0.9,
          0.18,
          0.06,
        );
    }
  }
}

/** The gallery's bell and its caps, on the upper terrace. */
function belfry(site: Site, o: V3): void {
  const stone = site.stock("ashlar").stand(o, 0);
  const wood = site.stock("wood", "both").stand(o, 0);
  const iron = site.stock("iron", "both").stand(o, 0);
  for (const x of [6.4, 11.6])
    for (const [y, wide] of [
      [22.2, 1.3],
      [26.3, 1.14],
      [27.35, 1.36],
    ] as const)
      stone.box([x, y, -39], [wide, 0.26, wide], 3, 0.05);
  // A small pitched cap over the lintel.
  const cover = site.stock("stair slate", "both").stand(o, 0);
  for (const s of [-1, 1])
    slates(cover, [9, 28.55, -39 + s * 1.05], [0, 0.75, -s * 1.05], [1, 0, 0], 7.8, 70 + s);
  stone.box([9, 29.32, -39], [8, 0.16, 0.24], 3, 0.05);
  // The bell hangs from an oak beam between the pillars.
  wood.box([9, 25.55, -39], [4.4, 0.34, 0.36], 1.5, 0.05);
  bell(site.stock("bronze", "both").stand(o, 0), iron, [9, 23.55, -39], 0.8);
  for (const x of [-0.22, 0.22]) iron.box([9 + x, 25.25, -39], [0.07, 0.75, 0.42], 1, 0.01);
}

/** Two piles of stones under a slab, and a small bell. */
function echo(site: Site, blocks: readonly Block[]): void {
  for (const b of blocks) {
    const [w, h, d] = b.half;
    const yaw = heading(b);
    const stone = site.stock("ashlar").stand(b.at, yaw);
    stack(stone, [0, -h, 0], 2 * w, 2 * h, 2 * d, b.index);
    if (w < 0.8) continue;
    // The slab on top: a few stones left there by those who passed, and the bell below.
    stack(stone, [0, h, 0], 0.5, 0.5, 0.4, b.index + 3);
    const wood = site.stock("wood", "both").stand(b.at, yaw);
    wood.box([0, -h - 0.06, 0], [1.1, 0.09, 0.09], 1);
    const iron = site.stock("iron", "both").stand(b.at, yaw);
    iron.beam([0, -h - 0.06, 0], [0, -0.62, 0], 0.025, 0.025, 1);
    bell(site.stock("bronze", "both").stand(b.at, yaw), iron, [0, -1.05, 0], 0.25);
  }
}

/**
 * What is seen from far off: the solid, drawn smaller. The engine does not yet leave out either level by distance, so
 * the far one has to hide inside the near one.
 */
function inside(stock: Stock, b: Block): void {
  const [w, h, d] = b.half.map((v) => v - Math.min(0.14, 0.7 * v)) as [number, number, number];
  timber(stock, b, [w, h, d], [0, 0, 0], 1, 0);
}

function nearOnly(site: Site): Site {
  const unseen = new Stock();
  return {
    stock: (name: string, level: Level): Stock =>
      level === "far" ? unseen : site.stock(name, level),
  } as unknown as Site;
}

/** For `dress`: one mesh for every distance, so that no second one is made. */
function flat(site: Site): Site {
  const unseen = new Stock();
  return {
    stock: (name: string, level: Level): Stock =>
      level === "far" ? unseen : site.stock(name, "both"),
  } as unknown as Site;
}

/** Sluice, channel and weir: far down the valley, simple and always drawn. */
function works(site: Site, blocks: readonly Block[], hide: (p: V3) => boolean): void {
  dress(
    flat(site),
    blocks.filter((b) => b.role === Role.wall || b.role === Role.ledge),
    DRESS,
    hide,
  );
  const wood = site.stock("wood", "both");
  for (const b of blocks) {
    if (b.role === Role.works) timber(wood, b, b.half, [0, 0, 0], 1.5);
    // Its roof is of wooden shingles.
    if (b.role === Role.roof) roof(wood, wood, b, b.index);
  }
}

export function createStair(engine: Engine, sim: Sim, valley: Valley): Part {
  const all = blocksOf(sim.solids, Place.stair);
  // The court's floor is the first paving: the middle of the place, at its level.
  const court = all.find((b) => b.role === Role.paving)!;
  const o: V3 = [court.at[0], court.at[1] + 0.45, court.at[2]];
  const hide = underground(valley);
  const away = (b: Block): boolean => Math.hypot(b.at[0] - o[0], b.at[2] - o[2]) > AWAY;
  const here = all.filter((b) => !away(b));
  const of = (role: number): Block[] => here.filter((b) => b.role === role);
  const site = new Site(engine, add(o, [0, 8, -10]), STUFFS, 140);

  const walls = here.filter(
    (b) => b.role === Role.wall || b.role === Role.ledge || b.role === Role.belfry,
  );
  const shaft = of(Role.tower).filter((b) => b.made === SolidKind.stone);
  // Only near meshes of `dress`: its far ones would reach out of them.
  dress(nearOnly(site), [...walls, ...shaft], DRESS, hide);
  for (const b of [...walls, ...shaft, ...of(Role.post)]) inside(site.stock("ashlar", "far"), b);
  // The floors are flat enough to be drawn one way at any distance.
  const floors: Readonly<Record<number, Dress>> = {
    [Role.paving]: { as: "masonry", stuff: "ashlar", round: 0.03, rough: 0.008, cell: 1.2 },
  };
  dress(flat(site), of(Role.paving), floors, hide);
  for (const b of of(Role.tower))
    if (b.made === SolidKind.wood) ladder(site.stock("wood", "both"), b);
  for (const [i, b] of of(Role.roof).entries())
    roof(site.stock("stair slate", "both"), site.stock("wood", "both"), b, i + 1);
  columns(site, of(Role.post));
  const ground = groundOf(valley);
  house(site, o, ground);
  tower(site, o, ground);
  terraces(site, o, ground);
  belfry(site, o);
  echo(site, of(Role.cairn));
  works(site, all.filter(away), hide);

  const stocks: Stocks = {
    wood: site.stock("wood", "both").stand(o, 0),
    linen: site.stock("stair linen", "both").stand(o, 0),
    iron: site.stock("iron", "both").stand(o, 0),
    bronze: site.stock("bronze", "both").stand(o, 0),
    dark: site.stock("stair slate", "both").stand(o, 0),
  };
  desk(stocks, [-19, 0.1, -1]);
  shelf(stocks, [-14.4, 0.1, 5.9]);
  bed(stocks, [-18.7, 0.1, 7.4]);
  sandals(stocks, [-12, 0.1, 2.3]);
  hall(stocks);
  bench(stocks, [-6.8, 0.1, 9], 2.4);
  bench(stocks, [7, 0.1, 9], 2.8);
  butt(stocks, [11.84, 0.1, -7.6]);
  butt(stocks, [11.84, 0.1, 8.55]);
  firewood(stocks, [12, 0.1, 6], 3.6);
  line(stocks, [-11.8, 2.3, 8.7], [-8, 2.3, 8.7], 0.12, 4, 0.7, 1.0);
  instruments(stocks, [-9, 17.9, -14.5]);
  // Flags from the tower to the hall's gable and across to the falls' wall.
  line(stocks, [-11.6, 18.9, -13.2], [-16.5, 11.4, -8.4], 1.4, 17, 0.3, 0.4);
  line(stocks, [-6.3, 18.9, -15], [5.5, 11.5, -26.8], 1.8, 24, 0.3, 0.4);

  site.finish();
  return { update() {} };
}
