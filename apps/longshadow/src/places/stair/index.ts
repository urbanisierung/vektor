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
  window,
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
  "stair paving": {
    surface: "r_paving",
    baseColor: [0.7, 0.68, 0.64],
    roughness: 1,
    tiling: 1 / 3,
  },
  wood: EAST["wood"]!,
  bronze: EAST["bronze"]!,
  iron: EAST["iron"]!,
  "stair slate": {
    baseColor: [0.1, 0.115, 0.145],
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

/** Slates on the upper side of a tilted slab, boards and rafters below. */
function roof(cover: Stock, wood: Stock, b: Block, seed: number): void {
  const [w, h, d] = b.half;
  const ahead = b.turn([0, 0, -1]);
  const up = ahead[1] > 0 ? ahead : scale(ahead, -1);
  const along = b.turn([1, 0, 0]);
  const top = b.turn([0, h, 0]);
  const eave = add(add(b.at, top), scale(up, -d));
  timber(wood, b, [w - 0.04, h - 0.03, d - 0.03], [0, -0.02, 0], 1.5);
  slates(cover, eave, scale(up, 2 * d), along, 2 * w + 0.1, seed);
  const n = Math.max(2, Math.round((2 * w) / 1.1));
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * (2 * w - 0.3);
    const at = add(add(b.at, scale(along, a)), scale(top, -1.6));
    wood
      .stand([0, 0, 0], 0)
      .beam(add(at, scale(up, -d + 0.02)), add(at, scale(up, d - 0.1)), 0.14, 0.16, 1.5);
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
    proud(stone, at, face, long * ((i + 0.5) / n - 0.5), 0, long / n - 0.015, high, deep, 0.035);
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

/** The covered walk, the outer walls, the hall. In the court's own coordinates. */
function house(site: Site, o: V3): void {
  const near = (name: string): Stock => site.stock(name).stand(o, 0);
  const stone = near("ashlar");
  const iron = site.stock("iron", "both").stand(o, 0);
  const wood = site.stock("wood", "both").stand(o, 0);
  const cover = near("stair slate");

  // The beam the lean-to roofs rest on, over the columns.
  wood.box([0, 3.0, 6.22], [18.6, 0.24, 0.3], 2);
  wood.box([9.22, 3.0, -0.5], [0.3, 0.24, 9.6], 2);

  // Copings on the outer walls, a plinth at their foot.
  for (const [at, face, long] of [
    [[-6.9, 4.14, 9.7], SOUTH, 10.2],
    [[7.2, 4.14, 9.7], SOUTH, 10.8],
    [[0, 4.14, 9.7], SOUTH, 3.6],
    [[12.6, 4.14, 0.35], EASTWARD, 18.7],
    [[-6.9, 4.14, 9.0], NORTH, 10.2],
    [[7.2, 4.14, 9.0], NORTH, 10.8],
  ] as const)
    band(stone, at, face, long, 0.22, 0.2);
  for (const [at, face, long] of [
    [[-6.9, 0.2, 9.7], SOUTH, 10.2],
    [[7.2, 0.2, 9.7], SOUTH, 10.8],
    [[12.6, 0.2, 0.35], EASTWARD, 18.7],
    [[-21, 0.3, 0.85], WESTWARD, 17.7],
    [[-16.5, 0.3, -8], NORTH, 9],
    [[-16.5, 0.3, 9.7], SOUTH, 9],
  ] as const)
    band(stone, at, face, long, 0.55, 0.16);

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
        stone.beam(a((i / 5) * 1.57), a(((i + 0.94) / 5) * 1.57), 0.2, 0.36, 3, 0.04, face.out);
      }
    }
    leaf(wood, iron, [s * 3.05, 0.1, 9.0], NORTH, 1.65, 2.6);
  }

  // Windows on every outer wall.
  const panes: readonly [V3, Face][] = [
    ...[-9.5, -6, 5, 8.5].map((x): [V3, Face] => [[x, 2.1, 9.7], SOUTH]),
    ...[-6.5, -2.5, 1.5, 5.5].map((z): [V3, Face] => [[12.6, 2.2, z], EASTWARD]),
    ...[-5.5, -1.5, 2.5, 6.5].flatMap((z): [V3, Face][] => [
      [[-21, 1.9, z], WESTWARD],
      [[-21, 4.0, z], WESTWARD],
    ]),
    ...[-19, -16.5, -14].flatMap((x): [V3, Face][] => [
      [[x, 2.0, -8], NORTH],
      [[x, 2.0, 9.7], SOUTH],
    ]),
    ...[-17.7, -15.3].flatMap((x): [V3, Face][] => [
      [[x, 4.3, -8], NORTH],
      [[x, 4.3, 9.7], SOUTH],
    ]),
    ...[-5, -2.4, 4.2, 6.8].map((z): [V3, Face] => [[-12, 2.0, z], EASTWARD]),
    ...[-4, 4].map((z): [V3, Face] => [[-20.2, 2.3, z], EASTWARD]),
  ];
  for (const [at, face] of panes) window(stone, iron, at, face, 0.62, 0.95);
  for (const x of [-6, 5.5]) window(stone, iron, [x, 1.8, 9.0], NORTH, 0.5, 0.7);
  for (const [z, face] of [
    [-8, NORTH],
    [9.7, SOUTH],
  ] as const)
    window(stone, iron, [-16.5, 7.5, z], face, 0.55, 0.8);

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

  // Gables: weatherboards between the stepped stones and the roof.
  for (const z of [-7.6, 9.3])
    for (let x = -4.6; x <= 4.6; x += 0.3) {
      const top = 4.75 + 5.75 * (1 - Math.abs(x) / 5.1);
      const foot = Math.abs(x) < 1.3 ? 8.8 : Math.abs(x) < 2.8 ? 7 : 5.2;
      if (top - foot > 0.25)
        wood.box([-16.5 + x, (foot + top) / 2, z], [0.28, top - foot, 0.07], 1.5);
    }
  // Copings on the steps of the gables.
  for (const z of [-7.6, 9.3])
    for (const [x, y, long] of [
      [-2.05, 7.06, 1.5],
      [2.05, 7.06, 1.5],
      [0, 8.86, 2.6],
    ] as const)
      stone.box([-16.5 + x, y, z], [long + 0.1, 0.14, 1.0], 3, 0.03);
  // Ridge stones, one against the next, and a chimney-like finial at each end.
  for (let z = -8.5, i = 0; z < 10.2; z += 0.62, i++) {
    const y = 10.66 + 0.04 * luck(i);
    for (const s of [-1, 1])
      cover.beam(
        [-16.5 + s * 0.3, y - 0.22, z],
        [-16.5 + s * 0.3, y - 0.22, z + 0.58],
        0.09,
        0.62,
        2,
        0.02,
        [s * 0.65, 0.76, 0],
      );
    cover.box([-16.5, y + 0.07, z + 0.29], [0.2, 0.16, 0.56], 2, 0.05);
  }
  for (const z of [-8.55, 10.25]) {
    stone.lathe(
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

function tower(site: Site, o: V3): void {
  const at = add(o, [-9, 0, -14.5]);
  const stone = site.stock("ashlar").stand(at, 0);
  const iron = site.stock("iron", "both").stand(at, 0);
  const wood = site.stock("wood", "both").stand(at, 0);
  quoins(stone, [0, 0, 0], 2.9, 0, 17.3);
  const faces: readonly Face[] = [SOUTH, NORTH, EASTWARD, WESTWARD];
  for (const face of faces) {
    const mid = scale(face.out, 2.9);
    for (const y of [6.1, 11.8]) band(stone, add(mid, [0, y, 0]), face, 6, 0.24, 0.17);
    band(stone, add(mid, [0, 0.3, 0]), face, face === SOUTH ? 0 : 6, 0.6, 0.18);
    // The cornice under the platform, on small brackets.
    band(stone, add(mid, [0, 17.3, 0]), face, 6.3, 0.34, 0.3);
    for (let a = -2.6; a <= 2.7; a += 0.87)
      proud(stone, mid, face, a, 16.98, 0.2, 0.34, 0.22, 0.04);
  }
  const panes: readonly [Face, number, number][] = [
    [SOUTH, -0.9, 4.4],
    [SOUTH, 0.9, 8.9],
    [SOUTH, 0, 14.4],
    [NORTH, 0, 4],
    [NORTH, 0, 9],
    [NORTH, 0, 14.5],
    [EASTWARD, 0.4, 3.2],
    [EASTWARD, -0.4, 9],
    [EASTWARD, 0, 14.6],
    [WESTWARD, 0, 8],
    [WESTWARD, 0, 14.6],
  ];
  for (const [face, a, y] of panes)
    window(stone, iron, on(scale(face.out, 2.9), face, a, y, 0), face, 0.4, 1.05);
  // The wide door: a timber frame, and one leaf left open against the pier.
  for (const x of [-1.98, 1.98]) wood.box([x, 1.2, 2.93], [0.22, 2.4, 0.22], 1.5, 0.03);
  wood.box([0, 2.47, 2.93], [4.5, 0.26, 0.24], 1.5, 0.03);
  for (let i = 0; i < 9; i++)
    proud(stone, [0, 2.82, 2.9], SOUTH, -2 + i * 0.5, 0, 0.47, 0.4, 0.14 + 0.03 * (i % 2), 0.04);
  leaf(wood, iron, [-2.5, 0, 2.9], SOUTH, 0.8, 2.35);
}

/** The walls that carry the falls: courses, piers, blind openings, lips the water left by. */
function terraces(site: Site, o: V3): void {
  const stone = site.stock("ashlar").stand(o, 0);
  const iron = site.stock("iron", "both").stand(o, 0);
  // Courses under each walking level and half way down.
  for (const [at, face, long] of [
    [[5.5, 10.3, -27], SOUTH, 23],
    [[5.5, 5.0, -27], SOUTH, 23],
    [[6.5, 21.8, -33], SOUTH, 21],
    [[6.5, 16.2, -33], SOUTH, 21],
    [[-6, 10.3, -33.5], WESTWARD, 13],
    [[-6, 5.0, -33.5], WESTWARD, 13],
    [[17, 10.3, -33.5], EASTWARD, 13],
    [[17, 5.0, -33.5], EASTWARD, 13],
    [[-4, 21.8, -38.5], WESTWARD, 11],
    [[17, 21.8, -38.5], EASTWARD, 11],
  ] as const)
    band(stone, at, face, long, 0.34, 0.26);
  rough(stone, [5.5, 0, -27], SOUTH, 23, 0, 10);
  rough(stone, [6.5, 0, -33], SOUTH, 21, 11, 21.5);
  rough(stone, [-6, 0, -33.5], WESTWARD, 13, 0, 10);
  rough(stone, [17, 0, -33.5], EASTWARD, 13, 0, 10);
  rough(stone, [-4, 0, -38.5], WESTWARD, 11, 11, 21.5);
  rough(stone, [17, 0, -38.5], EASTWARD, 11, 11, 21.5);
  for (const [x, y] of [
    [-3.6, 7.5],
    [5.5, 2.6],
    [5.5, 7.5],
    [12, 2.6],
    [15, 7.5],
  ] as const)
    window(stone, iron, [x, y, -27], SOUTH, 0.7, 1.2);
  for (const x of [-2, 2, 14.5]) window(stone, iron, [x, 13.4, -33], SOUTH, 0.7, 1.2);
  for (const x of [-1, 3.5, 14.5]) window(stone, iron, [x, 19, -33], SOUTH, 0.6, 1.0);
  // Fallen stone and rubble at the foot of the walls, where the water would have thrown it.
  for (let i = 0; i < 46; i++) {
    const x = -5.6 + 22.2 * luck(i, 3);
    const size = 0.16 + 0.4 * luck(i, 5) ** 2;
    stack(stone, [x, 0, -27 + 0.04 + 0.1 * luck(i, 7)], size * 1.7, size, 0.3, i);
  }
  // Where each fall leaves the stone: a dark mouth, a lip, two carved jaws.
  for (const [x, y, z] of [
    [1, 10.5, -27],
    [9, 22, -33],
  ] as const) {
    proud(iron, [x, y - 0.55, z], SOUTH, 0, 0, 4.6, 0.8, 0.05, 0);
    band(stone, [x, y - 0.02, z], SOUTH, 5.6, 0.2, 0.3);
    for (let i = 0; i <= 8; i++) {
      const a = -2.6 + i * 0.65;
      proud(stone, [x, y - 1.15, z], SOUTH, a, 0, 0.36, 0.32, 0.24, 0.08);
    }
    for (const s of [-1, 1]) {
      proud(stone, [x + s * 2.85, y - 0.5, z], SOUTH, 0, 0, 0.5, 0.9, 0.3, 0.12);
      for (let i = 0; i < 10; i++)
        proud(
          stone,
          [x + s * 2.85, y - 1.3 - i * 0.95, z],
          SOUTH,
          0,
          0,
          i % 2 ? 0.34 : 0.55,
          0.9,
          0.16,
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
  const cover = site.stock("stair slate").stand(o, 0);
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
    [Role.paving]: { as: "masonry", stuff: "stair paving", round: 0.03, rough: 0.008, cell: 1.2 },
  };
  dress(flat(site), of(Role.paving), floors, hide);
  for (const b of of(Role.tower))
    if (b.made === SolidKind.wood) ladder(site.stock("wood", "both"), b);
  for (const [i, b] of of(Role.roof).entries()) {
    roof(site.stock("stair slate"), site.stock("wood", "both"), b, i + 1);
    inside(site.stock("stair slate", "far"), b);
  }
  columns(site, of(Role.post));
  house(site, o);
  tower(site, o);
  terraces(site, o);
  belfry(site, o);
  echo(site, of(Role.cairn));
  works(site, all.filter(away), hide);

  const stocks: Stocks = {
    wood: site.stock("wood", "both").stand(o, 0),
    linen: site.stock("stair linen", "both").stand(o, 0),
    iron: site.stock("iron", "both").stand(o, 0),
    bronze: site.stock("bronze", "both").stand(o, 0),
    dark: site.stock("stair slate").stand(o, 0),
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
