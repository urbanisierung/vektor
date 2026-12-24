/** What the city throws away: the yard where it is sorted and half of it saved, and the hill where the rest used to go. */
import type { P2, Shape, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import {
  bench,
  bush,
  circle,
  door,
  figure,
  lampPost,
  pitched,
  railing,
  rect,
  vehicle,
} from "../kit/parts";
import { picture, sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { ball, chance, flowers, sitter } from "./leisure";
import { archWindow } from "./power-parts";

const ORIGIN: V3 = [0, 0, 0];

/** A lumpy cone of stuff, `r` wide and `high`. */
function heap(
  shape: Shape,
  [x, y, z]: V3,
  r: number,
  high: number,
  seed: number,
  sides = 14,
): void {
  const rows = [
    [0, 1],
    [0.4, 0.74],
    [0.75, 0.42],
    [1, 0.02],
  ].map(([h, q], row) =>
    Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = (-(i % sides) / sides) * Math.PI * 2;
      const n = row === 3 ? 1 : 0.84 + 0.32 * chance(i % sides, seed + row);
      return [
        x + Math.cos(a) * r * q! * n,
        y + h! * high * (row === 0 ? 1 : n),
        z + Math.sin(a) * r * q! * n,
      ];
    }),
  );
  shape.grid(rows);
}
/** Small things lying about on such a heap, turned every way. */
function bits(
  kit: Kit,
  [x, y, z]: V3,
  r: number,
  high: number,
  n: number,
  seed: number,
  colours: readonly StuffName[],
  size: V3,
): void {
  for (let i = 0; i < n; i++) {
    const a = chance(i, seed) * Math.PI * 2;
    const q = Math.sqrt(chance(i, seed + 1));
    const px = x + Math.cos(a) * r * q;
    const pz = z + Math.sin(a) * r * q;
    const py = y + high * (1 - q) * 0.95 + size[1] * 0.3;
    const turn = chance(i, seed + 2) * 3.1;
    const [c, s] = [Math.cos(turn) * size[0] * 0.5, Math.sin(turn) * size[0] * 0.5];
    kit
      .fine(colours[i % colours.length]!)
      .bar(
        [px - c, py, pz - s],
        [px + c, py + (chance(i, seed + 3) - 0.5) * size[1] * 2, pz + s],
        size[2],
        size[1],
        true,
      );
  }
}

// The recycling yard.

/** The bays under the timber roof: middle x, what lies there, the colour of its board. */
const BAYS = [
  [-18, "steelGreen", ["green", "clear", "glassWhite", "steelGreen"]],
  [-10, "plasterWhite", ["white", "plaster", "blue", "white"]],
  [-2, "rust", ["rust", "chrome", "steelDark", "red"]],
  [6, "wood", ["wood", "woodGrey", "wood", "yellow"]],
] as const;
const CRANE: V3 = [-6, 0, -0.5];
const DAIS: V3 = [-9, 0, -11];
/** The crane is built pointing to +z: its boom ends over the bays. */
const TIP: V3 = [CRANE[0], 8.4, CRANE[2] + 8.2];

export const recyclingYard: Model = {
  item: "recycling-yard",
  high: 12,
  ground: "paved",
  yard: [
    { kind: "grass", ring: rect(-16.5, -14, 14, 11) },
    { kind: "parking", ring: rect(6, -14, 9, 11) },
    { kind: "grass", ring: rect(0, 19.2, 47, 1.4) },
  ],
  trees: [
    [-22.4, -17.5],
    [-22.4, -3],
    [22.4, -17.5],
    [-12.5, -18],
  ],
  build(kit) {
    shed(kit);
    bays(kit);
    bales(kit);
    skips(kit);
    ramp(kit);
    weighbridge(kit);
    lodge(kit);
    throne(kit);
    gnomes(kit);
    craneBase(kit);
    banks(kit);
    forklift(kit);
    recyclingFence(kit);
  },
  moving: [jib(), grab(), barrier()],
  lamps: [
    { at: [-6, 6, 11], range: 18, color: [34, 26, 16] },
    { at: [8, 5, -12], range: 15, color: [30, 22, 13] },
  ],
};

function shed(kit: Kit): void {
  const [x0, x1, z0, z1] = [-22.6, 10.6, 9.5, 18.4];
  for (let i = 0; i <= 4; i++) {
    const x = x0 + 0.5 + (i * (x1 - x0 - 1)) / 4;
    for (const z of [z0 + 0.4, z1 - 0.4]) {
      kit.near("wood").box([x, 3.4, z], [0.42, 6.8, 0.42], false);
      kit.near("concrete").box([x, 0.3, z], [0.7, 0.6, 0.7], false);
    }
    kit.near("wood").bar([x, 6.6, z0], [x, 6.6, z1], 0.26, 0.4, true);
    kit.near("wood").bar([x, 6.6, z0 + 0.4], [x, 8.6, (z0 + z1) / 2], 0.22, 0.3);
    kit.near("wood").bar([x, 6.6, z1 - 0.4], [x, 8.6, (z0 + z1) / 2], 0.22, 0.3);
    // Braces.
    for (const s of [-1, 1])
      if (x + s * 1.6 > x0 && x + s * 1.6 < x1)
        kit.fine("wood").bar([x, 5.2, z0 + 0.4], [x + s * 1.5, 6.7, z0 + 0.4], 0.18);
  }
  kit.both("wood").box([(x0 + x1) / 2, 6.75, z0 + 0.3], [x1 - x0, 0.4, 0.34]);
  pitched(kit, [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0], {
    from: 6.9,
    high: 2.4,
    roof: "sheetGreen",
    wall: "wood",
    over: 0.7,
  });
  // Panels on the sunny side are none here: on the front slope instead.
  for (let i = 0; i < 6; i++) {
    const x = x0 + 2.2 + i * 5.2;
    picture(kit.near("picture"), "solars", [
      [x + 4.2, 8.98, 13.1],
      [x + 4.2, 7.55, 10.3],
      [x, 7.55, 10.3],
      [x, 8.98, 13.1],
    ]);
  }
  kit.near("teal").box([(x0 + x1) / 2, 6.45, z0 - 0.05], [x1 - x0, 0.3, 0.12]);
  for (const x of [-14, -2]) kit.near("lampWarm").box([x, 6.3, 13], [1.4, 0.14, 0.5]);
}

function bays(kit: Kit): void {
  const [z0, z1] = [6, 17.6];
  for (let i = 0; i <= BAYS.length; i++) {
    const x = -22 + i * 8;
    // Walls of big concrete blocks, their joints showing.
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 6; k++) {
        if (row === 2 && k === 0) continue;
        const z = z0 + 1 + k * 1.93;
        kit.near("concrete").box([x, 0.45 + row * 0.9, z], [0.8, 0.86, 1.86], false);
      }
    kit.far("concrete").box([x, 1.35, (z0 + z1) / 2], [0.8, 2.7, z1 - z0], false);
  }
  for (const level of ["near", "far"] as const)
    kit[level]("concreteDark").box([-6, 1.6, z1 + 0.3], [33, 3.2, 0.6], false);
  BAYS.forEach(([x, stuff, colours], i) => {
    const at: V3 = [x, 0, 11.5];
    heap(kit.near(stuff), at, 3.5, 3.2 - (i % 2) * 0.4, i + 3);
    heap(kit.near(stuff), [x + 1.2, 0, 15], 2.5, 3.6, i + 9, 10);
    heap(kit.far(stuff), [x, 0, 12.4], 3.6, 3.2, i + 3, 4);
    bits(kit, at, 3.3, 3.1 - (i % 2) * 0.4, 70, i * 7 + 1, colours, [
      i === 3 ? 1.5 : 0.5,
      0.14,
      i === 3 ? 0.14 : 0.36,
    ]);
    // A board that says which is which, with a spot of its colour.
    kit.near("white").box([x, 3.6, z1 + 0.1], [2.6, 1.5, 0.12]);
    sign(kit.near("picture"), "loop", [x - 0.6, 3.6, z1], 1.1, 1.1);
    ball(kit.near(colours[0]!), [x + 0.65, 3.6, z1 - 0.02], [0.42, 0.42, 0.08], 10, 4);
  });
}

/** Cubes of pressed rubbish, stacked and strapped. */
function bales(kit: Kit): void {
  const colours = ["plaster", "steel", "blue", "plasterWhite", "rust"] as const;
  let k = 0;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 4 - row; i++)
      for (let j = 0; j < 2; j++) {
        const x = -21.6 + j * 1.55;
        const z = -5 + i * 1.6 + row * 0.8;
        const y = 0.6 + row * 1.2;
        const stuff = colours[k++ % colours.length]!;
        kit.near(stuff).box([x, y, z], [1.45, 1.16, 1.5], false);
        for (const dz of [-0.4, 0.4])
          kit.fine("steelDark").box([x, y, z + dz], [1.49, 1.2, 0.06], false);
      }
  kit.far("steel").box([-20.8, 1.2, -2.6], [3, 2.4, 6], false);
}

/** Open skips in a row below the ramp, each with its own kind. */
function skips(kit: Kit): void {
  const loads = [
    ["steelRed", "wood"],
    ["steelBlue", "rust"],
    ["steelYellow", "hedge"],
    ["steelGreen", "white"],
  ] as const;
  loads.forEach(([paint, load], i) => {
    const z = -4.4 + i * 4.2;
    const s = kit.near(paint);
    for (const dz of [-1.6, 1.6]) s.box([13.6, 0.9, z + dz], [3.6, 1.5, 0.14], false);
    for (const dx of [-1.8, 1.8]) s.box([13.6 + dx, 0.9, z], [0.14, 1.5, 3.2], false);
    kit.near(load).flat(rect(13.6, z, 3.5, 3.1), 1.25);
    kit.far(paint).walls(rect(13.6, z, 3.6, 3.3), { from: 0, to: 1.6, top: false });
    kit.far(load).flat(rect(13.6, z, 3.6, 3.3), 1.3);
    heap(kit.near(load), [13.6, 1.2, z], 1.4, 0.8, i + 21, 9);
    for (const dx of [-1.2, 1.2]) kit.fine("steelDark").box([13.6 + dx, 0.12, z], [0.3, 0.24, 3]);
    bits(kit, [13.6, 1.25, z], 1.4, 0.8, 16, i + 40, [load, "woodGrey"], [0.7, 0.1, 0.16]);
  });
}

/** Cars drive up and drop things down into the skips. */
function ramp(kit: Kit): void {
  const [x0, x1, high] = [15.8, 21, 1.8];
  const x = (x0 + x1) / 2;
  for (const level of ["near", "far"] as const) {
    const s = kit[level]("concrete");
    s.box([x, high / 2, 2], [x1 - x0, high, 17], false);
    for (const [from, to] of [
      [-14.5, -6.5],
      [18.5, 10.5],
    ] as const) {
      s.facing(
        [
          [x0, 0.05, from],
          [x1, 0.05, from],
          [x1, high, to],
          [x0, high, to],
        ],
        [0, 1, 0],
      );
      for (const [px, out] of [
        [x0, -1],
        [x1, 1],
      ] as const)
        s.facing(
          [
            [px, 0, from],
            [px, 0, to],
            [px, high, to],
          ],
          [out, 0, 0],
        );
    }
  }
  railing(
    kit,
    [
      [x1 - 0.1, 0, -14.5],
      [x1 - 0.1, high, -6.5],
      [x1 - 0.1, high, 10.5],
      [x1 - 0.1, 0, 18.5],
    ],
    1.05,
    "lineGrey",
  );
  kit.near("steelYellow").box([x0 + 0.15, high + 0.15, 2], [0.3, 0.3, 17]);
  vehicle(kit, { at: [18.2, high, -1], yaw: Math.PI }, "red");
  vehicle(kit, { at: [18.4, high, 6], yaw: Math.PI }, "white");
  figure(kit, { at: [16.6, high, 0.4], yaw: Math.PI / 2 }, "green", "blue");
  kit.fine("wood").box([16.7, high + 1.1, 0.9], [0.8, 0.7, 0.1]);
}

function weighbridge(kit: Kit): void {
  kit.near("steelDark").box([1.5, 0.08, -11], [3.6, 0.14, 9]);
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      kit.fine(i % 2 ? "yellow" : "black").box([1.5 + s * 1.95, 0.14, -15 + i], [0.24, 0.26, 1]);
  const booth = rect(6, -11, 2.8, 2.8);
  kit.near("sheetWhite").walls(booth, { from: 0, to: 1.1, top: false });
  kit.near("glassWarm").walls(booth, { from: 1.1, to: 2.4, top: false });
  kit.near("teal").walls(booth, { from: 2.4, to: 2.8, top: false });
  kit.far("sheetWhite").walls(booth, { from: 0, to: 2.8, top: false });
  kit.both("steelDark").box([6, 2.9, -11], [3.6, 0.2, 3.6]);
  for (const [x, z] of booth) kit.fine("white").box([x, 1.75, z], [0.14, 1.3, 0.14]);
  // The way in, under the city's own words.
  for (const x of [-3, 6.5]) {
    kit.near("brick").box([x, 2.4, -19], [0.9, 4.8, 0.9], false);
    kit.near("stone").box([x, 4.95, -19], [1.15, 0.3, 1.15]);
    ball(kit.near("teal"), [x, 5.5, -19], [0.45, 0.45, 0.45], 10, 5);
  }
  kit.both("steelDark").box([1.75, 4.7, -19], [8.6, 1.5, 0.24]);
  sign(kit.near("sign"), "recycling", [1.75, 4.7, -19.16], 8, 1.3);
}

/** The arm of the barrier: up when somebody comes. */
function barrier(): Moving {
  const at: V3 = [4.4, 1.1, -13.4];
  return {
    build(kit) {
      for (let i = 0; i < 8; i++)
        kit
          .near(i % 2 ? "white" : "red")
          .box([at[0] - 0.4 - i * 0.7, at[1], at[2]], [0.7, 0.16, 0.12]);
      kit.near("steelDark").box([at[0] + 0.3, at[1], at[2]], [0.5, 0.4, 0.3]);
    },
    move(m, now) {
      const up = Math.max(0, Math.min(1, Math.sin(now.time * 0.45 + now.seed * 7) * 2));
      turned(m, "z", -1.35 * up, at);
    },
  };
}

/** The warden's house: the lodge of 1900 that was here before the yard. */
function lodge(kit: Kit): void {
  const [x, z, w, d] = [-19, -12.5, 6.4, 6];
  const front = z - d / 2;
  kit.near("stone").walls(rect(x, z, w + 0.3, d + 0.3), { from: 0, to: 0.7 });
  kit.near("brick").walls(rect(x, z, w, d), { from: 0.7, to: 4.4, top: false });
  kit.far("brick").walls(rect(x, z, w, d), { from: 0, to: 4.4, top: false });
  kit.near("teal").walls(rect(x, z, w + 0.14, d + 0.14), { from: 3.5, to: 3.9, top: false });
  pitched(kit, [x, z, w, d], { from: 4.4, high: 3, roof: "slate", over: 0.5 });
  door(kit, { at: [x + 1.4, 0, front - 0.1] }, { wide: 1.2, high: 2.3, steps: 1, leaf: "teal" });
  archWindow(kit, [x - 1.5, 1.2, front], 1.4, 2.1);
  archWindow(kit, [x + w / 2, 1.2, z], 1.4, 2.1, -Math.PI / 2, false);
  kit.near("brick").box([x - 1.8, 7.4, z], [0.7, 2, 0.7]);
  kit.near("stone").box([x - 1.8, 8.5, z], [0.9, 0.18, 0.9]);
}

/** An old armchair, looking to -z. */
function armchair(kit: Kit, at: V3, yaw: number, cloth: StuffName): void {
  kit.at(at, yaw, (k) => {
    const s = k.near(cloth);
    s.box([0, 0.42, 0], [1, 0.34, 0.95]);
    s.box([0, 1, 0.42], [1, 1, 0.26]);
    for (const x of [-0.56, 0.56]) {
      s.box([x, 0.66, 0.02], [0.22, 0.46, 1]);
      k.fine(cloth).pipe(
        [
          [x, 0.9, -0.48],
          [x, 0.9, 0.52],
        ],
        0.14,
        7,
      );
      for (const dz of [-0.36, 0.36]) k.fine("wood").box([x * 0.8, 0.12, dz], [0.1, 0.26, 0.1]);
    }
    k.fine("plaster").box([0, 0.64, -0.06], [0.78, 0.12, 0.7]);
  });
}
/** The throne: three armchairs make the stairs, one more the seat, and on it the warden, who has seen everything. */
function throne(kit: Kit): void {
  const [x, , z] = DAIS;
  for (let i = 0; i < 2; i++)
    kit
      .near("woodGrey")
      .box([x, 0.12 + i * 0.24, z + 0.3], [4.4 - i * 1.2, 0.24, 3 - i * 0.6], false);
  kit.near("red").flat(rect(x, z - 1.9, 1.3, 2.4), 0.07);
  armchair(kit, [x - 1.35, 0.26, z + 0.2], 0.35, "green");
  armchair(kit, [x + 1.35, 0.26, z + 0.2], -0.35, "orange");
  armchair(kit, [x, 0.48, z + 0.7], 0, "red");
  armchair(kit, [x, 1.66, z + 0.95], 0, "red");
  sitter(kit, [x, 2.32, z + 0.9], 0, "orange", "blue");
  // Crown of a colander, sceptre of a mop.
  kit.fine("gold").lathe(
    [x, 3.27, z + 0.9],
    [
      [0, 0.15],
      [0.16, 0.19],
    ],
    8,
  );
  for (const [a, b] of circle(x, z + 0.9, 0.18, 5))
    kit.fine("gold").box([a, 3.5, b], [0.05, 0.16, 0.05]);
  kit.fine("wood").bar([x + 0.55, 1.6, z + 0.6], [x + 0.55, 3.8, z + 0.6], 0.07);
  ball(kit.fine("plaster"), [x + 0.55, 3.9, z + 0.6], [0.2, 0.16, 0.2], 7, 3);
}

/** Saved from the skip, one after the other, and by now a people. */
function gnomes(kit: Kit): void {
  const [x, z] = [-14.6, -14.6];
  kit.near("earth").lathe(
    [x, 0, z],
    [
      [0, 2.3],
      [0.3, 1.9],
      [0.5, 0.01],
    ],
    14,
  );
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const q = 2 * Math.sqrt((i + 0.4) / 26);
    const [px, pz] = [x + Math.cos(a) * q, z + Math.sin(a) * q];
    const y = 0.5 * (1 - q / 2.3);
    const hat = (["red", "red", "blue", "red", "green", "yellow"] as const)[i % 6]!;
    const coat = (["blue", "green", "orange"] as const)[i % 3]!;
    kit.fine(coat).lathe(
      [px, y, pz],
      [
        [0, 0.17],
        [0.3, 0.11],
      ],
      6,
    );
    ball(kit.fine("plaster"), [px, y + 0.38, pz], [0.09, 0.09, 0.09], 5, 2);
    ball(kit.fine("white"), [px, y + 0.32, pz - 0.07], [0.08, 0.09, 0.05], 4, 2);
    kit.near(hat).lathe(
      [px, y + 0.43, pz],
      [
        [0, 0.12],
        [0.32, 0.01],
      ],
      6,
    );
  }
}

function craneBase(kit: Kit): void {
  const [x, , z] = CRANE;
  for (const s of [-1.3, 1.3]) kit.near("steelDark").box([x, 0.45, z + s], [4.2, 0.9, 0.8], false);
  kit.near("steelYellow").box([x, 1.3, z], [2.2, 0.9, 2.2]);
  kit.far("steelDark").box([x, 0.9, z], [4, 1.8, 3.2], false);
  for (const s of [-1.3, 1.3])
    for (const dx of [-1.5, -0.5, 0.5, 1.5])
      kit.fine("rubber").pipe(
        [
          [x + dx, 0.45, z + s - 0.45],
          [x + dx, 0.45, z + s + 0.45],
        ],
        0.4,
        8,
      );
}
/** Where the crane points: it swings between the bays and the skips. */
const swing = (time: number, seed: number): number => 0.75 * Math.sin(time * 0.23 + seed * 6.28);
function jib(): Moving {
  const [x, , z] = CRANE;
  return {
    build(kit) {
      kit.near("steelYellow").box([x, 2.6, z - 0.5], [2.4, 1.7, 3], false);
      kit.far("steelYellow").box([x, 2.6, z - 0.5], [2.4, 1.7, 3], false);
      kit.near("steelDark").box([x, 2.4, z - 2.3], [2.4, 1.4, 0.7]);
      // The cab, high up, so that the driver looks into the bays.
      kit.near("steelDark").box([x - 0.8, 4.3, z + 0.2], [0.3, 1.8, 0.3]);
      kit.near("glassWarm").box([x - 0.9, 5.6, z + 0.5], [1.3, 1.3, 1.4]);
      kit.near("steelYellow").box([x - 0.9, 6.35, z + 0.5], [1.5, 0.2, 1.6]);
      const elbow: V3 = [x, 10.4, z + 3.6];
      kit.near("steelYellow").bar([x, 3.2, z + 0.7], elbow, 0.5, 0.7, true);
      kit.near("steelYellow").bar(elbow, TIP, 0.36, 0.46, true);
      kit.far("steelYellow").bar([x, 3.2, z + 0.7], elbow, 0.5, 0.7);
      kit.far("steelYellow").bar(elbow, TIP, 0.4, 0.5);
      kit.near("chrome").bar([x, 2.6, z + 1.4], [x, 7.2, z + 2.3], 0.22);
    },
    move(m, now) {
      turned(m, "y", swing(now.time, now.seed), CRANE);
    },
  };
}
/** The grab on its cable goes down, bites, and comes up again. */
function grab(): Moving {
  const [x, y, z] = TIP;
  return {
    build(kit) {
      const s = kit.near("steelDark");
      // Long enough to stay under the tip when it is down.
      kit.near("lineDark").line(
        [
          [x, y - 3.2, z],
          [x, y - 0.1, z],
        ],
        0.04,
      );
      s.box([x, y - 3.3, z], [0.8, 0.4, 0.8]);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const knee: V3 = [x + c * 0.95, y - 3.9, z + d * 0.95];
        s.bar([x + c * 0.3, y - 3.45, z + d * 0.3], knee, 0.16);
        s.bar(knee, [x + c * 0.35, y - 4.7, z + d * 0.35], 0.12);
      }
      for (let i = 0; i < 7; i++)
        kit
          .near((["rust", "chrome", "red", "blue"] as const)[i % 4]!)
          .box(
            [
              x + (chance(i) - 0.5) * 0.7,
              y - 4.25 + chance(i, 2) * 0.4,
              z + (chance(i, 3) - 0.5) * 0.7,
            ],
            [0.5, 0.18, 0.36],
          );
    },
    move(m, now) {
      turned(m, "y", swing(now.time, now.seed), CRANE);
      // It dips at the two ends of the swing only; the cable stays in the boom.
      const s = Math.abs(Math.sin(now.time * 0.23 + now.seed * 6.28));
      moved(m, 0, -1.6 * Math.max(0, (s - 0.8) / 0.2), 0);
    },
  };
}

function recyclingFence(kit: Kit): void {
  railing(
    kit,
    [
      [-3.5, 0, -19.5],
      [-23.6, 0, -19.5],
      [-23.6, 0, 19.7],
      [23.6, 0, 19.7],
      [23.6, 0, -19.5],
      [7, 0, -19.5],
    ],
    1.8,
    "lineTeal",
    2.4,
  );
  for (const x of [-22, -19, -16, -13, -10, -7, 10, 13, 16]) bush(kit, [x, 0, -18.8], 0.55);
  lampPost(kit, [-4, 0, -16]);
  lampPost(kit, [9, 0, -16]);
  lampPost(kit, [11, 0, 5]);
  bench(kit, { at: [-12.5, 0, -9], yaw: -0.4 });
  // Fridges waiting in line, and a bathtub with flowers.
  for (let i = 0; i < 6; i++) {
    const x = 9.6 + i * 1.25;
    kit.near(i === 3 ? "teal" : "white").box([x, 0.95, -17.2], [1.05, 1.9, 0.9], false);
    kit.fine("chrome").box([x - 0.35, 1.2, -17.7], [0.07, 0.6, 0.07]);
  }
  kit.near("white").walls(rect(-6.5, -16.5, 2.4, 1.1), { from: 0.25, to: 0.9, top: false });
  kit.near("earth").flat(rect(-6.5, -16.5, 2.3, 1), 0.8);
  flowers(
    kit,
    [
      [-7.4, -16.5],
      [-5.6, -16.5],
    ],
    0.6,
  );
  figure(kit, { at: [8.2, 0, -11], yaw: Math.PI / 2 }, "yellow", "black");
}

/** The bottle banks by the gate, green, brown and clear, and pallets for whatever comes next. */
function banks(kit: Kit): void {
  for (const [i, stuff] of (["green", "rust", "white"] as const).entries()) {
    const [x, z] = [10.8 + i * 0.1, -11.6 + i * 2.6];
    kit.near(stuff).lathe(
      [x, 0, z],
      [
        [0, 1.05],
        [1, 1.15],
        [1.7, 0.85],
        [2.05, 0.3],
        [2.15, 0.01],
      ],
      14,
    );
    kit.near("black").box([x - 1.08, 1.25, z], [0.12, 0.3, 0.45]);
    kit.fine("steelDark").box([x, 2.3, z], [0.2, 0.3, 0.2]);
  }
  for (const [x, z, n] of [
    [-20.6, 3, 6],
    [-18.8, 2.6, 4],
  ] as const)
    for (let i = 0; i < n; i++) {
      kit.near("wood").box([x, 0.2 + i * 0.26, z + (i % 2) * 0.1], [1.4, 0.1, 1.2]);
      for (const dx of [-0.6, 0, 0.6])
        kit.fine("woodGrey").box([x + dx, 0.1 + i * 0.26, z + (i % 2) * 0.1], [0.16, 0.14, 1.2]);
    }
  // Old televisions, all looking at the throne.
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-3 + (i % 3) * 0.9 + (i > 5 ? 0.4 : 0), -7.4 + Math.floor(i / 3) * 0.2];
    const y = 0.35 + Math.floor(i / 3) * 0.66;
    if (i === 8) continue;
    kit.near(i % 2 ? "woodGrey" : "steelDark").box([x, y, z], [0.8, 0.62, 0.6]);
    kit.fine("glass").box([x - 0.31, y, z], [0.04, 0.44, 0.44]);
  }
}
function forklift(kit: Kit): void {
  kit.at([-15, 0, -1.4], 1.9, (k) => {
    k.near("steelOrange").box([0, 0.85, 0.3], [1.3, 0.9, 1.9]);
    for (const x of [-0.6, 0.6]) {
      for (const z of [-0.45, 0.95]) k.fine("steelDark").box([x, 1.95, z], [0.08, 1.4, 0.08]);
      k.near("steelDark").box([x * 0.75, 1.5, -0.85], [0.12, 2.8, 0.12], false);
      k.near("steelDark").box([x * 0.55, 0.3, -1.5], [0.16, 0.08, 1.3]);
      for (const z of [-0.4, 0.9])
        k.near("rubber").pipe(
          [
            [x * 0.95, 0.36, z],
            [x * 1.25, 0.36, z],
          ],
          0.36,
          8,
        );
    }
    k.near("steelDark").box([0, 2.7, 0.25], [1.35, 0.1, 1.6]);
    k.near("blue").box([0, 0.85, -1.5], [1.2, 0.9, 1]);
    figure(k, { at: [0, 0.7, 0.4] }, "yellow", "black");
  });
}

// The landfill.

const MID: P2 = [7, 1];
const [AX, AZ] = [31, 17.5];
/** The terraces: how far out as a part of the whole, and how high. */
const TERRACES: readonly P2[] = [
  [1, 0],
  [0.89, 3.4],
  [0.81, 3.5],
  [0.7, 6.8],
  [0.62, 6.9],
  [0.51, 10.2],
  [0.43, 10.3],
  [0.33, 13.4],
  [0.27, 14],
].map(([q, y]): P2 => [q!, y! * 1.2]);
const TOP = 16.8;
const lumpy = (a: number): number => 1 + 0.035 * Math.sin(a * 5 + 1) + 0.025 * Math.sin(a * 11);
const onHill = (a: number, q: number, y: number): V3 => [
  MID[0] + Math.cos(a) * AX * q * lumpy(a),
  y,
  MID[1] + Math.sin(a) * AZ * q * lumpy(a),
];
/** The earth is still open where x runs low. */
const open = (a: number): boolean => Math.cos(a) < -0.12;
const FLARE: V3 = [-33, 0, 13];

export const landfill: Model = {
  item: "landfill",
  high: 22,
  ground: "heath",
  yard: [
    { kind: "sand", ring: rect(-31.5, -5, 16, 28) },
    { kind: "paved", ring: rect(-31, -16.5, 17, 6) },
  ],
  trees: [
    [-37.5, 4],
    [-37.5, 17],
    [-27, 17.5],
    [37.5, -16.5],
    [37.5, 17],
    [-21, 18],
  ],
  build(kit) {
    hill(kit);
    road(kit);
    litter(kit);
    nature(kit);
    summitRest(kit);
    gas(kit);
    entrance(kit);
  },
  moving: [dozer(), compactor(), flame(), ...[0, 1, 2].map(gulls)],
  smoke: [{ at: [FLARE[0], 10.6, FLARE[2]], kind: "smoke", rate: 1, up: 2 }],
  lamps: [
    { at: [14.5, TOP + 2.6, 1], range: 12, color: [34, 22, 10] },
    { at: [-28, 5, -14], range: 16, color: [30, 24, 16] },
  ],
};

/** Smooth and uneven, as tipped and rolled earth lies: grass on the finished half, open on the other, tracks on its ledges. */
function hill(kit: Kit): void {
  const span = Math.acos(-0.12);
  const uneven = (a: number, r: number): number =>
    0.3 * Math.sin(a * 13 + r * 2.1) +
    0.22 * Math.sin(a * 31 - r * 3.7) +
    0.16 * Math.sin(a * 57 + r * 5);
  const side = (level: "near" | "far", stuff: StuffName, from: number, to: number, n: number) => {
    const cuts = level === "near" ? 3 : 1;
    const profile = level === "near" ? TERRACES : TERRACES.filter((_, i) => i % 2 === 0);
    const rows = profile.flatMap(([q, y], t) => {
      const next = profile[t + 1];
      return Array.from({ length: next ? cuts : 1 }, (_, c) => {
        const f = c / cuts;
        const [r, h] = next ? [q + (next[0] - q) * f, y + (next[1] - y) * f] : [q, y];
        return Array.from({ length: n + 1 }, (_e, i): V3 => {
          const a = from + ((to - from) * i) / n;
          // Never at the seam, the foot and the top.
          const free = level === "near" && t > 0 && next && i > 0 && i < n;
          return onHill(
            a,
            r + (free ? uneven(a, t * 3 + c) * 0.012 : 0),
            h + (free ? uneven(a + 2, t * 3 + c) * 0.5 : 0),
          );
        });
      });
    });
    kit[level](stuff).grid(rows.toReversed());
    const top = rows.at(-1)!;
    for (let i = 0; i < n; i++)
      kit[level](stuff).facing([top[i]!, top[i + 1]!, [MID[0], TOP + 0.05, MID[1]]], [0, 1, 0]);
  };
  for (const [level, n] of [
    ["near", 32],
    ["far", 7],
  ] as const) {
    side(level, "grass", -span, span, n);
    side(level, "earth", span, Math.PI * 2 - span, n);
  }
}

/** Where the bank below the road's outer edge `q` meets the ground, going out from its inner edge `p`. */
const bankFoot = (p: V3, q: V3): V3 => [
  q[0] + (q[0] - p[0]) * 0.5,
  Math.max(0, q[1] - 1.7),
  q[2] + (q[2] - p[2]) * 0.5,
];

/** The haul road winds up the front, from the yard on the left to the summit. */
const ROAD_FROM = (195 * Math.PI) / 180;
const ROAD_TO = (385 * Math.PI) / 180;
function roadAt(t: number): [V3, V3] {
  const a = ROAD_FROM + (ROAD_TO - ROAD_FROM) * t;
  const y = 0.15 + TOP * t;
  // How far out the hill's skin is at this height, so that the road lies on it.
  const i = Math.max(
    1,
    TERRACES.findIndex(([, h]) => h >= y - 0.15),
  );
  const [[qa, ya], [qb, yb]] = [TERRACES[i - 1]!, TERRACES[i]!];
  const q = qa + ((qb - qa) * (y - 0.15 - ya)) / (yb - ya);
  const inner = onHill(a, q - 0.012, y);
  const edge = onHill(a, q, y);
  const out: V3 = [edge[0] + Math.cos(a) * 1.9, edge[1], edge[2] + Math.sin(a) * 1.9];
  return [inner, out];
}
function road(kit: Kit): void {
  for (const [level, n] of [
    ["near", 44],
    ["far", 9],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const [a, b] = roadAt(i / n);
      const [c, d] = roadAt((i + 1) / n);
      kit[level]("sand").facing([a, b, d, c], [0, 1, 0]);
      // The bank under its outer edge.
      kit[level]("earth").facing(
        [b, d, bankFoot(c, d), bankFoot(a, b)],
        [b[0] - MID[0], 4, b[2] - MID[1]],
      );
    }
  }
  for (let i = 1; i < 30; i++) {
    const [, p] = roadAt(i / 30);
    kit.fine("white").box([p[0], p[1] + 0.35, p[2]], [0.18, 0.7, 0.18]);
    kit.fine("red").box([p[0], p[1] + 0.62, p[2]], [0.2, 0.14, 0.2]);
  }
}

/** The height and place of the hill's skin at an angle, `u` from the foot to the top. */
function skin(a: number, u: number): V3 {
  const f = u * (TERRACES.length - 1);
  const i = Math.min(TERRACES.length - 2, Math.floor(f));
  const [[qa, ya], [qb, yb]] = [TERRACES[i]!, TERRACES[i + 1]!];
  const t = f - i;
  return onHill(a, qa + (qb - qa) * t, ya + (yb - ya) * t);
}

/** On the open side everything can still be told apart. */
function litter(kit: Kit): void {
  const colours = ["white", "blue", "red", "plaster", "white", "green", "yellow", "rust"] as const;
  for (let i = 0; i < 520; i++) {
    const a = Math.PI * (0.55 + chance(i, 1) * 0.9);
    if (!open(a)) continue;
    const [x, y, z] = skin(a, chance(i, 2));
    const turn = chance(i, 3) * 3.1;
    const long = 0.3 + chance(i, 4) * 0.7;
    const level = i % 5 === 0 ? "near" : "fine";
    kit[level](colours[i % colours.length]!).bar(
      [x - Math.cos(turn) * long * 0.5, y + 0.12, z - Math.sin(turn) * long * 0.5],
      [
        x + Math.cos(turn) * long * 0.5,
        y + 0.12 + chance(i, 5) * 0.4,
        z + Math.sin(turn) * long * 0.5,
      ],
      0.4,
      0.22,
      true,
    );
  }
  // Black bags, and tyres in a pile at the foot.
  for (let i = 0; i < 24; i++) {
    const [x, y, z] = skin(Math.PI * (0.66 + chance(i, 7) * 0.68), chance(i, 8) * 0.9);
    ball(kit.near("rubber"), [x, y + 0.25, z], [0.55, 0.45, 0.55], 6, 3);
  }
  for (let i = 0; i < 14; i++) {
    const [x, z] = [-36.5 + (i % 3) * 1.1, -4 + Math.floor(i / 6) * 0.6 + (i % 2) * 0.5];
    const y = 0.18 + Math.floor(i / 6) * 0.34;
    kit.near("rubber").pipe(
      Array.from({ length: 9 }, (_, k): V3 => {
        const a = (k / 8) * Math.PI * 2;
        return [x + Math.cos(a) * 0.45, y, z + Math.sin(a) * 0.45];
      }),
      0.17,
      5,
    );
  }
}

/** The finished half: bushes, young trees, and a plea. */
function nature(kit: Kit): void {
  for (let i = 0; i < 46; i++) {
    const a = -0.42 * Math.PI + chance(i, 11) * 0.92 * Math.PI;
    const band = i % 4;
    const [x, y, z] = skin(a, (band * 2 + 1.5 + chance(i, 12) * 0.2) / 8);
    bush(kit, [x, y - 0.25, z], 0.45 + chance(i, 13) * 0.5);
  }
  // Young firs on the upper terraces.
  for (let i = 0; i < 16; i++) {
    const a = -0.3 * Math.PI + (i / 16) * 0.75 * Math.PI;
    const [x, y, z] = skin(a, (i % 2 ? 4 : 6) / 8 - 0.03);
    for (const [from, r] of [
      [0.2, 0.8],
      [1, 0.55],
    ] as const)
      for (const level of i % 4 === 0 ? (["near", "far"] as const) : (["near"] as const))
        kit[level]("hedge").lathe(
          [x, y - 0.1, z],
          [
            [from, r],
            [from + 1.3, 0.02],
          ],
          level === "far" ? 4 : 7,
        );
  }
  const [x, y, z] = skin(-0.22 * Math.PI, 0.6 / 8);
  for (const dx of [-1.8, 1.8])
    kit.near("woodGrey").box([x + dx, y + 0.8, z - 0.4], [0.16, 2, 0.1]);
  kit.near("woodGrey").box([x, y + 1.6, z - 0.46], [4.6, 1.25, 0.1]);
  sign(kit.near("sign"), "grass", [x, y + 1.6, z - 0.53], 4.4, 1.1);
  // Sheep have found it, too.
  for (const [a, u, yaw] of [
    [0.1, 2.5, 1],
    [0.35, 0.6, -0.6],
    [-0.1, 4.5, 2.2],
  ] as const) {
    const at = skin(a * Math.PI, u / 8);
    kit.at([at[0], at[1], at[2]], yaw, (k) => {
      ball(k.near("white"), [0, 0.75, 0], [0.42, 0.42, 0.62], 8, 4);
      ball(k.near("black"), [0, 0.95, -0.68], [0.18, 0.2, 0.24], 6, 3);
      for (const lx of [-0.2, 0.2])
        for (const lz of [-0.3, 0.3]) k.fine("black").box([lx, 0.22, lz], [0.09, 0.5, 0.09]);
    });
  }
}

/** On the summit, for the view: a sofa, a standard lamp, a rug, a little table. Somebody carried them all up. */
function summitRest(kit: Kit): void {
  const [x, z] = [13, 1.4];
  kit.near("red").flat(rect(x, z - 0.4, 4.6, 3.2), TOP + 0.1);
  kit.fine("yellow").flat(rect(x, z - 0.4, 3.8, 2.4), TOP + 0.13);
  kit.at([x, TOP + 0.05, z], -0.3, (k) => {
    const s = k.near("teal");
    s.box([0, 0.48, 0], [2.6, 0.46, 1.1]);
    s.box([0, 1.1, 0.5], [2.6, 0.95, 0.3]);
    for (const dx of [-1.45, 1.45]) {
      s.box([dx, 0.72, 0.05], [0.32, 0.62, 1.2]);
      k.near("teal").pipe(
        [
          [dx, 1.05, -0.55],
          [dx, 1.05, 0.62],
        ],
        0.2,
        8,
      );
    }
    for (const dx of [-0.62, 0.62]) k.fine("plaster").box([dx, 0.77, -0.05], [1.2, 0.14, 0.9]);
    k.fine("orange").box([-0.95, 1.05, 0.25], [0.55, 0.5, 0.2]);
    sitter(k, [0.45, 0.85, 0.05], 0, "blue", "black");
  });
  // The lamp, plugged into nothing at all.
  const [lx, lz] = [x + 2.5, z + 0.3];
  kit.near("lineDark").line(
    [
      [lx, TOP, lz],
      [lx, TOP + 2.5, lz],
    ],
    0.06,
  );
  kit.near("lampWarm").lathe(
    [lx, TOP + 2.2, lz],
    [
      [0, 0.62],
      [0.65, 0.3],
      [0.66, 0.01],
    ],
    12,
  );
  kit.fine("steelDark").lathe(
    [lx, TOP, lz],
    [
      [0, 0.4],
      [0.12, 0.05],
    ],
    8,
  );
  kit.fine("wood").box([x - 2.2, TOP + 0.55, z - 0.7], [0.8, 0.08, 0.8]);
  kit.fine("wood").box([x - 2.2, TOP + 0.25, z - 0.7], [0.1, 0.5, 0.1]);
  kit.fine("white").box([x - 2.2, TOP + 0.72, z - 0.7], [0.18, 0.24, 0.18]);
}

/** What rots gives gas: wells on the grass, a pipe along the foot, and the flame that uses up the rest. */
function gas(kit: Kit): void {
  const path: V3[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = 0.55 * Math.PI - (i / 8) * 0.3 * Math.PI;
    const p = skin(a, 2 / 8);
    path.push([p[0], p[1] + 0.25, p[2]]);
    if (i % 2) continue;
    kit.near("white").box([p[0], p[1] + 0.6, p[2]], [0.3, 1.2, 0.3], false);
    kit.near("teal").box([p[0], p[1] + 1.3, p[2]], [0.55, 0.25, 0.55]);
  }
  kit.near("steelGreen").pipe(path, 0.16, 6);
  const [x, , z] = FLARE;
  const first = skin(0.55 * Math.PI, 2 / 8);
  kit.near("steelGreen").pipe(
    [
      [first[0], first[1] + 0.25, first[2]],
      [first[0] - 8, 0.3, 18.6],
      [x, 0.3, 17],
      [x, 0.3, z],
    ],
    0.16,
    6,
  );
  kit.near("concrete").box([x, 0.4, z], [2.4, 0.8, 2.4], false);
  for (const level of ["near", "far"] as const) {
    kit[level]("steel").lathe(
      [x, 0.8, z],
      [
        [0, 0.45],
        [7, 0.4],
      ],
      level === "near" ? 16 : 6,
    );
    kit[level]("teal").lathe(
      [x, 6, z],
      [
        [0, 0.52],
        [0.7, 0.52],
      ],
      level === "near" ? 16 : 6,
    );
    kit[level]("steelDark").lathe(
      [x, 7.8, z],
      [
        [0, 0.55],
        [1.1, 0.75],
      ],
      level === "near" ? 16 : 6,
    );
  }
  railing(
    kit,
    [...circle(x, z, 2.2, 10), circle(x, z, 2.2, 10)[0]!].map(([a, b]): V3 => [a, 0, b]),
    1.2,
    "lineDark",
  );
}
function flame(): Moving {
  const [x, , z] = FLARE;
  const foot = 8.8;
  return {
    build(kit) {
      kit.near("fire").lathe(
        [x, foot, z],
        [
          [0, 0.4],
          [0.5, 0.55],
          [1.2, 0.3],
          [2, 0.01],
        ],
        8,
      );
    },
    move(m, now) {
      const t = now.time * 9 + now.seed * 20;
      turned(m, "y", t * 0.3, FLARE);
      m[5] = 1 + 0.25 * Math.sin(t) + 0.15 * Math.sin(t * 2.3);
      m[13] = foot * (1 - m[5]!);
    },
  };
}

/** A crawler tractor with a blade, at the origin, looking to -z. */
function crawler(kit: Kit, paint: StuffName): void {
  for (const x of [-1.15, 1.15]) {
    kit.near("steelDark").box([x, 0.5, 0], [0.55, 0.9, 3.6], false);
    for (let i = 0; i < 5; i++)
      kit.fine("rubber").pipe(
        [
          [x - 0.34, 0.45, -1.4 + i * 0.7],
          [x + 0.34, 0.45, -1.4 + i * 0.7],
        ],
        0.36,
        8,
      );
  }
  kit.near(paint).box([0, 1.25, -0.5], [1.7, 0.9, 2.4]);
  kit.near("glassWarm").box([0, 2.3, 0.8], [1.5, 1.3, 1.4]);
  kit.near(paint).box([0, 3.05, 0.8], [1.7, 0.2, 1.6]);
  for (const x of [-0.75, 0.75])
    for (const z of [0.12, 1.48]) kit.near(paint).box([x, 2.3, z], [0.12, 1.4, 0.12]);
  kit.near("steelDark").box([0.6, 2.3, -1.2], [0.2, 1.3, 0.2]);
  kit.near(paint).bar([0, 0.3, -2.65], [0, 1.6, -2.6], 3.4, 0.22, true);
  for (const x of [-1.2, 1.2]) kit.near("steelDark").bar([x, 0.8, -1.2], [x, 0.8, -2.55], 0.2);
}
/** To and fro over the summit. */
function dozer(): Moving {
  return {
    build(kit) {
      crawler(kit, "steelYellow");
    },
    move(m, now) {
      const t = now.time * 0.35 + now.seed * 6;
      turned(m, "y", Math.PI / 2, ORIGIN);
      moved(m, 1.6 + 2.8 * Math.sin(t), TOP + 0.05, -0.4);
    },
  };
}
/** The one with the spiked wheels, pressing down what came today. */
function compactor(): Moving {
  return {
    build(kit) {
      kit.near("steelOrange").box([0, 1.7, 0], [2.2, 1.1, 3.6]);
      kit.far("steelOrange").box([0, 1.5, 0], [3, 2.4, 4], false);
      kit.near("glassWarm").box([0, 2.9, 0.6], [1.7, 1.2, 1.5]);
      kit.near("steelOrange").box([0, 3.6, 0.6], [1.9, 0.2, 1.7]);
      for (const x of [-1.35, 1.35])
        for (const z of [-1.3, 1.3]) {
          kit.near("steelDark").pipe(
            [
              [x - 0.35, 0.9, z],
              [x + 0.35, 0.9, z],
            ],
            0.75,
            10,
          );
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            kit
              .fine("chrome")
              .box([x, 0.9 + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8], [0.6, 0.14, 0.14]);
          }
        }
      kit.near("steelOrange").bar([0, 0.3, -2.7], [0, 1.4, -2.65], 3.2, 0.2, true);
    },
    move(m, now) {
      turned(m, "y", 0, ORIGIN);
      moved(m, -30.5, 0, -2 + 6 * Math.sin(now.time * 0.28 + now.seed * 4));
    },
  };
}
/** Gulls, three flocks, each on its own round. */
function gulls(k: number): Moving {
  const centre: V3 = [[-10, 0, 0] as V3, [14, 0, 3] as V3, [-24, 0, -3] as V3][k]!;
  const high = [15, 20, 9][k]!;
  return {
    build(kit) {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.3 + k;
        const r = 4 + chance(i, k) * 5;
        const [x, y, z] = [
          centre[0] + Math.cos(a) * r,
          high + chance(i, k + 3) * 3,
          centre[2] + Math.sin(a) * r,
        ];
        // It flies along the round: the wings stand across it.
        const [wx, wz] = [Math.cos(a) * 0.85, Math.sin(a) * 0.85];
        const [fx, fz] = [-Math.sin(a) * 0.3, Math.cos(a) * 0.3];
        for (const s of [-1, 1]) {
          const wing: V3[] = [
            [x + fx, y, z + fz],
            [x + s * wx, y + 0.3, z + s * wz],
            [x - fx * 0.6, y, z - fz * 0.6],
          ];
          kit.near("white").facing(wing, [0, 1, 0]);
          kit.near("white").facing(wing, [0, -1, 0]);
        }
        ball(kit.near("white"), [x, y - 0.05, z], [0.14, 0.12, 0.14], 5, 2);
        kit.fine("orange").box([x + fx * 1.2, y, z + fz * 1.2], [0.08, 0.06, 0.08]);
      }
    },
    move(m, now) {
      turned(m, "y", -now.time * (0.22 + k * 0.07) - now.seed * 6, centre);
      moved(m, 0, Math.sin(now.time * 0.8 + k * 2) * 0.8, 0);
    },
  };
}

function entrance(kit: Kit): void {
  // The hut by the gate, the weighbridge, the lorries.
  const hut = rect(-35, -15.5, 5, 3.6);
  kit.near("sheetWhite").walls(hut, { from: 0, to: 3, top: false });
  kit.far("sheetWhite").walls(hut, { from: 0, to: 3, top: false });
  kit.near("teal").walls(rect(-35, -15.5, 5.12, 3.72), { from: 2.4, to: 2.85, top: false });
  kit.both("sheetRed").box([-35, 3.15, -15.5], [5.8, 0.3, 4.4]);
  kit.near("glassWarm").box([-36, 1.7, -17.35], [1.8, 1.1, 0.1]);
  kit.near("steelDark").box([-33.6, 1.1, -17.35], [1, 2.2, 0.1], false);
  kit.near("steelDark").box([-27.5, 0.08, -15.5], [7, 0.14, 3.4]);
  vehicle(kit, { at: [-27.5, 0.12, -15.5], yaw: Math.PI / 2 }, "green", "truck", "yellow");
  figure(kit, { at: [-32, 0, -17.6], yaw: 0.3 }, "orange", "black");
  // The fence, and on the lee side the high net that catches what flies.
  railing(
    kit,
    [
      [-26, 0, -19.6],
      [39.6, 0, -19.6],
      [39.6, 0, 19.6],
      [-39.6, 0, 19.6],
      [-39.6, 0, -19.6],
      [-31, 0, -19.6],
    ],
    1.8,
    "lineGrey",
    3,
  );
  for (let i = 0; i <= 8; i++) {
    const z = -12 + i * 3.5;
    kit.near("lineGrey").line(
      [
        [-39.4, 0, z],
        [-39.4, 4.5, z],
      ],
      0.07,
    );
    if (i < 8) {
      for (const y of [2, 3, 4.4])
        kit.near("lineDark").line(
          [
            [-39.4, y, z],
            [-39.4, y, z + 3.5],
          ],
          0.015,
        );
      kit
        .fine(i % 2 ? "white" : "blue")
        .box([-39.3, 2.4 + chance(i, 6) * 1.8, z + 1 + chance(i, 7)], [0.06, 0.4, 0.55]);
    }
  }
  for (const x of [-31, -26]) {
    kit.near("concrete").box([x, 1.2, -19.4], [0.6, 2.4, 0.6], false);
    kit.near("teal").box([x, 2.5, -19.4], [0.8, 0.2, 0.8]);
  }
  lampPost(kit, [-25, 0, -17], 5);
  for (const [x, z] of [
    [-20, -17.6],
    [30, -17],
    [35, 8],
    [-36, 9],
  ] as const)
    bush(kit, [x, 0, z], 1);
}
