import { runNow, type Steps } from "../../steps";
import type { Engine } from "@vektor/engine";
import {
  awake,
  HELD_STRIDE,
  MAX_HELD,
  PartKind,
  Place,
  THING_STRIDE,
  THINGS_AT,
  type Valley,
} from "@vektor/longshadow-wasm";
import type { Sim, V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { materialOf, addByHour, onlyNear, type Piece, piecesOf, Site, Stock } from "../kit";
import { drawHouse } from "../kit/house";
import { createMoving } from "../kit/moving";
import { drawProp } from "../kit/props";
import { jobFor, type Luck } from "../kit/props-wood";
import { STUFFS } from "../kit/stuffs";
import { thingMatrix } from "../matrix";
import { cordwood, fence, ferns, heightOf, kiln, litter } from "./ground";
import { bend, blob, compass, type Profile, revolve, spray, TAU, tube } from "./shapes";
import { leaf, THINGS } from "./things";
import {
  crown,
  DOOR,
  type Hung,
  KNOT,
  ledge,
  type Of,
  ROOM,
  buttressRoot,
  sprays,
  trunk as drawTrunk,
} from "./tree";

/** Mirrors `look` in crates/longshadow/src/places/corrie.rs. */
const Own = {
  bole: 1,
  shelf: 2,
  bough: 3,
  crown: 4,
  kiln: 6,
  ashRing: 7,
  stump: 8,
  rail: 9,
  snag: 10,
  hollow: 11,
  platform: 12,
  prop: 13,
  buttress: 14,
  fence: 15,
} as const;
const Prop = { bunk: 0, mug: 1, tools: 2, bench: 3, plate: 4 } as const;
const LEAF = 31;
const SMOKE = 35;

/** How far the place is drawn in all its detail. */
const NEAR = 190;
/** Where the trunk's storeys of rooms end. */
const HOLLOW = 10.4;

/** A flat ring between two radii, facing up or down. */
function ledgeRing(stock: Stock, y: number, inner: number, outer: number, up = true): void {
  const a: Profile = [
    [y, inner],
    [y, outer],
  ];
  revolve(stock, up ? a : a.toReversed(), 0, 360, 0);
}

/** A way through the trunk: its sides, and what is over it. `half`: half its width in metres. */
function passage(
  of: Of,
  az: number,
  half: number,
  [low, top]: [number, number],
  high: number,
): void {
  const wood = of("beechPale");
  const angle = (r: number): number => (Math.asin(half / r) * 180) / Math.PI;
  const at = (side: number, r: number, y: number): V3 => compass(az + side * angle(r), r, y);
  const uv = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  for (const side of [-1, 1]) {
    const jamb = [at(side, ROOM, 0), at(side, low, 0), at(side, top, high), at(side, ROOM, high)];
    wood.face(side < 0 ? jamb : jamb.toReversed(), uv);
  }
  wood.face([at(-1, ROOM, high), at(-1, top, high), at(1, top, high), at(1, ROOM, high)], uv);
  // The sill of the knothole.
  if (az === KNOT[0])
    wood.face([at(-1, ROOM, 0), at(1, ROOM, 0), at(1, low, 0), at(-1, low, 0)], uv);
}

/** Inside a storey of the giant; its bark is drawn all in one. `opening` 1: the way in, 2: the knothole, 3: the top one. */
function bole(of: Of, { size: [r, h], style }: Piece, bottom: number): void {
  const opening = style >> 4;
  const inside = of("planks");
  const wall = (from: number, to: number, a = 0, b = 360): void =>
    revolve(
      inside,
      [
        [from, ROOM],
        [to, ROOM],
      ],
      a,
      b,
      0.015,
    );
  if (opening === 1 || opening === 2) {
    const [az, half, high] = opening === 1 ? [DOOR[0], DOOR[1], DOOR[2]] : [KNOT[0], KNOT[1], h];
    const cut = (Math.asin(half / ROOM) * 180) / Math.PI;
    wall(0, high, az + cut, az + 360 - cut);
    if (high < h - 0.1) wall(high, h);
    passage(of, az, half, opening === 1 ? [3.88, 3.45] : [3.35, 3.1], high);
  } else if (bottom < HOLLOW - 0.5) wall(0, h);
  // The ceiling of the room, and the floor where the trunk forks.
  if (opening === 2) ledgeRing(of("planks"), h, 0, ROOM * 1.05, false);
  if (opening === 3) {
    ledgeRing(of("planks"), h, 0, r * 1.05);
    ledgeRing(of("moss"), h + 0.01, r * 0.55, r * 0.9);
  }
}

/** A ring from rows of height and radius, its rim scalloped into fans. `lip`: how much each row follows the fans. */
function scalloped(
  stock: Stock,
  rows: readonly (readonly [y: number, r: number, lip: number])[],
  fans: number,
  turn: number,
): void {
  const parts = 72;
  const points = rows.map(([y, r, lip]) =>
    Array.from({ length: parts + 1 }, (_, i): V3 => {
      const a = ((i % parts) / parts) * TAU;
      const fan = Math.abs(Math.sin((a * fans) / 2 + turn));
      const uneven = Math.sin(a * 2 + turn * 3);
      const k = 1 + lip * (0.2 * (fan - 0.7) + 0.06 * uneven);
      return compass((i / parts) * 360, r * k, y - lip * 0.05 * uneven);
    }),
  );
  stock.grid(points, (row, i) => [(i / parts) * 6, row * 0.3]);
}

/** Bracket fungus round a post: flat on top, where one can stand, pale under. */
function bracket(of: Of, { size: [r, thick, trunk] }: Piece, luck: Luck): void {
  const fans = Math.round(r * 2);
  const turn = luck() * TAU;
  scalloped(
    of("earth"),
    [
      [0, trunk * 0.9, 0],
      [0.01, r * 0.7, 0.4],
      [0, r * 0.93, 1],
    ],
    fans,
    turn,
  );
  scalloped(
    of("beechPale"),
    [
      [0, r * 0.93, 1],
      [-0.07, r * 1.03, 1],
      [-thick * 0.55, r * 0.95, 1],
      [-thick, r * 0.68, 0.6],
      [-thick - 0.35, trunk, 0],
    ],
    fans,
    turn,
  );
  // Younger shelves under the rim, and moss where the sun does not come.
  for (let i = 0; i < Math.round(r * 4); i++) {
    const az = luck() * 360;
    const out = r * (0.72 + 0.2 * luck());
    blob(
      of(i % 3 ? "earth" : "beechPale"),
      compass(az, out, -thick - 0.08 - 0.15 * luck()),
      [0.45, 0.09, 0.45],
      luck,
      8,
      3,
    );
  }
  revolve(
    of("moss"),
    [
      [0.012, trunk],
      [0.012, r * 0.72],
    ],
    20,
    170,
    0.09,
  );
}

/** A spray of leaves on a bough or a young tree. */
function tuft(of: Of, at: V3, radius: number, leaves: number, luck: Luck): void {
  const green = of(luck() < 0.5 ? "beechLeaf" : "beechLeafDeep");
  const out: V3 = [at[0] || 1, 0, at[2]];
  const heart: V3 = [0, at[1] - 3, 0];
  spray(of("beech"), green, { at, out, radius, leaves, heart, high: at[1] > 9 }, luck);
}

/** A great limb, its top where the box of the simulation has it. */
function bough(of: Of, { size: [long, thick, wide], style }: Piece, luck: Luck): void {
  const slope = Math.tan((style - 8000) / 1000);
  const half = long / 2;
  const path = bend(
    [-half - 0.3, -(half + 0.3) * slope, 0],
    [half + 0.4, (half + 0.4) * slope, 0],
    8,
    0,
    luck,
    0.1,
  );
  tube(of("beech", "both"), path, (t) => (wide / 2) * (1.18 - 0.32 * t), 11, thick / wide);
  const moss = path.map(([x, y, z]): V3 => [x, y + thick * 0.16, z]);
  tube(of("moss"), moss, (t) => (wide / 2) * (0.8 - 0.3 * t), 9, (thick / wide) * 0.85);
  const tip = path.at(-1)!;
  const end = (a: number, up: number, b: number): V3 => [tip[0] + a, tip[1] + up, tip[2] + b];
  for (const to of [end(1.4, 0.9, 0), end(1, 0.3, 1.2), end(0.9, 1.3, -1.1)]) {
    tube(of("beech"), bend(tip, to, 2, 0, luck, 0.2), (t) => 0.14 - 0.09 * t, 5);
    tuft(of, to, 1.1, 90, luck);
  }
}

/** A broken trunk, a young beech (1), or the dead one with the platform (2). */
function snag(of: Of, { size: [r, h], style }: Piece, luck: Luck): void {
  const what = style >> 4;
  const bark = of(what === 1 ? "beech" : "beechPale", "both");
  const path = bend([0, -0.6, 0], [0, h, 0], 7, 0, luck, what === 1 ? 0.14 : 0.08);
  tube(bark, path, (t) => r * (1.18 - (what === 1 ? 0.75 : 0.3) * t), 10);
  if (what === 1) {
    for (let i = 0; i < 7; i++) {
      const at = compass(i * 77, 1.1 + 1.2 * luck(), h - 2.6 + i * 0.5);
      tube(bark, bend([0, h - 4 + i * 0.4, 0], at, 3, 0, luck, 0.2), (t) => 0.12 - 0.1 * t, 5);
      tuft(of, at, 1.3 + 0.4 * luck(), 190, luck);
    }
    return;
  }
  // Splinters where it broke, and the stubs of boughs.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const from: V3 = [Math.cos(a) * r * 0.6, h - 0.2, Math.sin(a) * r * 0.6];
    tube(
      bark,
      [from, [from[0] * 1.1, h + 0.3 + luck() * 1.5, from[2] * 1.1]],
      (t) => 0.2 - 0.19 * t,
      3,
    );
  }
  for (let i = 0; i < 3; i++) {
    const y = h * (0.35 + 0.2 * i);
    const az = 200 + i * 130;
    tube(
      bark,
      bend(compass(az, r * 0.6, y), compass(az, r + 0.9, y + 0.6), 3, 0, luck, 0.1),
      (t) => 0.13 - 0.09 * t,
      6,
    );
  }
}

/** A stump with its roots; `deep` for one that stands out of the gully's bank. */
function stump(of: Of, { size: [r, h], style }: Piece, luck: Luck): void {
  const bank = style >> 4 === 8;
  const [bottom, top] = bank ? [-h, 0] : [-0.2, h];
  revolve(
    of("beech"),
    [
      [top, r * 0.86],
      [bottom + (top - bottom) * 0.3, r * 0.96],
      [bottom, r * 1.35],
    ],
    0,
    360,
    0.09,
  );
  ledgeRing(of("planks"), top, 0, r * 0.9);
  // What tore when it went over, along one side of the cut.
  for (let i = 0; i < 6; i++) {
    const at = compass(190 + i * 19 + luck() * 9, r * 0.82, top - 0.04);
    const up: V3 = [at[0] * 0.95, top + 0.04 + luck() * 0.16, at[2] * 0.95];
    tube(of("timber"), [at, up], (t) => 0.08 - 0.075 * t, 3);
  }
  for (let i = 0; i < 5; i++) {
    const az = i * 72 + luck() * 40;
    tube(
      of("beech"),
      [
        compass(az, r * 0.6, bottom + 0.45),
        compass(az, r * 1.5, bottom + 0.14),
        compass(az + 12, r * 2.4, bottom - 0.2),
      ],
      (t) => 0.24 - 0.19 * t,
      7,
      1.3,
    );
  }
  revolve(
    of("moss"),
    [
      [top + 0.012, r * 0.3],
      [top + 0.012, r * 0.8],
    ],
    30,
    170,
    0.08,
  );
  // And up from the ground on the same side.
  revolve(
    of("moss"),
    [
      [bottom + (top - bottom) * 0.7, r * 0.93],
      [bottom + (top - bottom) * 0.3, r * 0.985],
      [bottom + 0.1, r * 1.31],
    ],
    20,
    150,
    0.11,
  );
}

/** The hollow trunk in the gully: the floor hangs over what is left below, the rest stands above. */
function hollow(of: Of, { size: [w, deep] }: Piece, luck: Luck): void {
  const r = w / 2;
  tube(
    of("beech", "both"),
    bend([0, -deep - 0.5, 0], [0, -0.3, 0], 5, 0, luck, 0.1),
    (t) => 0.75 - 0.2 * t + 0.5 * t ** 6,
    11,
  );
  ledgeRing(of("planks"), 0, 0, r * 1.02);
  revolve(
    of("beechPale"),
    [
      [0, r],
      [-0.5, r * 0.94],
      [-1, 0.55],
    ],
    0,
    360,
    0.06,
  );
  // Open to the west, where the fallen beech arrives.
  revolve(
    of("beech"),
    [
      [2.7, r],
      [0, r],
    ],
    -40,
    220,
  );
  revolve(
    of("planks"),
    [
      [0, r - 0.3],
      [2.6, r - 0.3],
    ],
    -40,
    220,
  );
  revolve(
    of("beech"),
    [
      [4.6, r * 0.8],
      [3.6, r * 0.95],
      [2.6, r],
    ],
    0,
    360,
  );
  ledgeRing(of("planks"), 2.62, 0, r * 0.98, false);
  for (let i = 0; i < 9; i++) {
    const from = compass(i * 40 + luck() * 20, r * 0.72, 4.45);
    tube(of("beechPale"), [from, [from[0], 4.9 + luck() * 1.6, from[2]]], (t) => 0.2 - 0.19 * t, 4);
  }
}

/** Boards by the bell, hung on two ropes from the great limb. */
function platform(of: Of, { size: [w, high] }: Piece, luck: Luck): void {
  const [boards, timber, line] = [of("planks"), of("timber"), of("rope")];
  const n = 9;
  for (let i = 0; i < n; i++)
    boards.box(
      [-w / 2 + ((i + 0.5) * w) / n, -0.05 - luck() * 0.012, 0],
      [w / n - 0.012, 0.09, w - 0.04 - luck() * 0.1],
      1.6,
    );
  for (const z of [-w / 2 + 0.15, w / 2 - 0.15]) {
    timber.box([0, -0.24, z], [w + 0.1, 0.26, 0.2], 1.2, 0.02);
    for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) {
      timber.box([x, 0.45, z], [0.07, 0.95, 0.07], 1.2);
      tube(
        line,
        [
          [x, -0.2, z],
          [-1.6 + 0.3 * Math.sign(x), high, -0.2 + 0.15 * Math.sign(z)],
        ],
        () => 0.022,
        5,
      );
    }
    tube(
      line,
      bend([-w / 2 + 0.06, 0.88, z], [w / 2 - 0.06, 0.88, z], 6, 0.1, luck),
      () => 0.015,
      4,
    );
  }
}

/** What is left of the third: a black ring, stakes and ash. */
function ashRing(of: Of, { size: [w] }: Piece, luck: Luck): void {
  const r = w / 2;
  ledgeRing(of("iron"), 0.03, 0, r * 0.9);
  revolve(
    of("iron"),
    [
      [0, r * 0.8],
      [0.14, r * 0.95],
      [0, r * 1.12],
    ],
    0,
    360,
    0.08,
  );
  for (let i = 0; i < 40; i++) {
    const at = compass(luck() * 360, Math.sqrt(luck()) * r * 0.8, 0.05);
    const to: V3 = [at[0] + luck() - 0.5, 0.06 + luck() * 0.06, at[2] + luck() - 0.5];
    tube(of(i % 5 ? "iron" : "beechPale"), [at, to], () => 0.035 + 0.04 * luck(), 5);
  }
}

/** A rail of the slide: a peeled trunk, with sleepers under it. */
function rail(of: Of, { size: [long, thick], style }: Piece, luck: Luck): void {
  const slope = Math.tan((style - 8000) / 1000);
  const half = long / 2;
  tube(
    of("beechPale"),
    [
      [-half, -half * slope, 0],
      [half, half * slope, 0],
    ],
    () => thick * 0.6,
    9,
  );
  for (let x = -half + 0.5; x < half; x += 1.7)
    tube(
      of("timber"),
      [
        [x, x * slope - 0.22, -0.45],
        [x + luck() * 0.2, x * slope - 0.22, 0.45],
      ],
      () => 0.11,
      6,
    );
}

/** Small things of a burner's life. */
function prop(of: Of, piece: Piece, luck: Luck): void {
  const what = piece.style >> 4;
  const [w, h, d] = piece.size;
  const [planks, timber, iron] = [of("planks"), of("timber"), of("iron")];
  if (what === Prop.bunk) {
    planks.box([0, 0.3, 0], [w, 0.1, d], 1.6);
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05])
      for (const z of [-d / 2 + 0.05, d / 2 - 0.05])
        timber.box([x, h / 2, z], [0.09, h, 0.09], 1.2);
    // A straw sack, and a blanket thrown back as somebody left it.
    blob(of("linen"), [0, 0.42, 0], [w * 0.5, 0.1, d * 0.46], luck, 10, 4);
    blob(of("cloth"), [-w * 0.18, 0.49, 0.04], [w * 0.28, 0.08, d * 0.5], luck, 9, 4);
    blob(of("linen"), [w * 0.36, 0.52, 0], [0.2, 0.08, 0.28], luck, 8, 4);
  } else if (what === Prop.mug) {
    iron.lathe(
      [0, 0, 0],
      [
        [0, 0],
        [0, w * 0.46],
        [h, w * 0.5],
        [h, w * 0.42],
        [h * 0.3, w * 0.4],
      ],
      12,
      0.5,
    );
    tube(
      iron,
      [
        [w * 0.5, h * 0.85, 0],
        [w * 0.85, h * 0.55, 0],
        [w * 0.5, h * 0.2, 0],
      ],
      () => 0.008,
      5,
    );
  } else if (what === Prop.tools) {
    // Rake, shovel and felling axe against the wall.
    for (const [i, x] of [-0.45, 0, 0.45].entries()) {
      tube(
        timber,
        [
          [x, 0.05, -0.38],
          [x + 0.04, h, d / 2],
        ],
        () => 0.022,
        6,
      );
      if (i === 0) {
        iron.box([x, 0.1, -0.38], [0.34, 0.05, 0.05], 0.5);
        for (let k = -3; k <= 3; k++)
          iron.box([x + k * 0.05, 0.03, -0.38], [0.018, 0.09, 0.02], 0.5);
      } else if (i === 1) iron.box([x, 0.16, -0.36], [0.24, 0.3, 0.025], 0.5);
      else iron.box([x + 0.09, h - 0.14, d / 2 - 0.02], [0.2, 0.13, 0.045], 0.5);
    }
  } else if (what === Prop.bench) {
    // One end worn pale and hollow by one man; the other as it was planed.
    for (let i = 0; i < 8; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / 8;
      const worn = x < -w * 0.15;
      of(worn ? "beechPale" : "planks").box(
        [x, h - 0.05 - (worn ? 0.025 : 0), 0],
        [w / 8 + 0.005, 0.09, d],
        1.6,
        0.015,
      );
    }
    for (const x of [-w * 0.42, 0, w * 0.42])
      timber.box([x, (h - 0.09) / 2, 0], [0.16, h - 0.09, d * 0.8], 1.2, 0.03);
  } else if (what === Prop.plate) {
    timber.box([0, h / 2, 0.06], [0.1, h, 0.1], 1.2);
    of("bronze").box([0, h, 0], [w, w * 0.7, 0.035], 0.4, 0.008);
    // Lines of lettering, too small to read from here.
    for (let i = 0; i < 4; i++)
      iron.box([0, h + 0.08 - i * 0.052, -0.021], [w * (0.74 - 0.12 * (i % 2)), 0.014, 0.006], 0.5);
  }
}

/** The leaves that carry her: one mesh for all of them, since they are all the same leaf. */
function createLeaves(engine: Engine, sim: Sim, valley: Valley): () => void {
  const leaves: number[] = [];
  for (let i = 0; i * HELD_STRIDE < valley.held.length && i < MAX_HELD; i++)
    if (valley.held[i * HELD_STRIDE + 8] === LEAF) leaves.push(i);
  const transforms = engine.createTransforms(leaves.length);
  const matrices = new Float32Array(leaves.length * 16);
  const instances = Uint32Array.from(leaves, (_, i) => i);
  const { blade, veins, twig } = leaf();
  for (const [stock, name] of [
    [blade, "beechStep"],
    [veins, "beechLeafDeep"],
    [twig, "beech"],
  ] as const)
    addByHour(engine, name, STUFFS, {
      mesh: engine.addMesh(stock.build()),
      transforms,
      instances,
      far: 160,
    });
  return () => {
    for (let n = 0; n < leaves.length; n++)
      thingMatrix(matrices, n * 16, sim.floats, THINGS_AT + leaves[n]! * THING_STRIDE);
    transforms.write(matrices);
  };
}

/** The crown's leaves: four sprays, repeated. `at`: the foot of the tree. */
function createCrown(engine: Engine, at: V3, yaw: number, hung: readonly Hung[], luck: Luck): void {
  const transforms = engine.createTransforms(hung.length);
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const turn = ([x, , z]: V3): readonly [number, number] => [c * x + s * z, c * z - s * x];
  const matrices = hung.flatMap(({ at: p, out, radius }) => {
    const [x, z] = turn(p);
    // Its local -z looks along `out`.
    const [ox, oz] = turn(out);
    const k = radius / 1.6;
    return [
      -oz * k,
      0,
      ox * k,
      0,
      0,
      k,
      0,
      0,
      -ox * k,
      0,
      -oz * k,
      0,
      at[0] + x,
      at[1] + p[1],
      at[2] + z,
      1,
    ];
  });
  transforms.write(new Float32Array(matrices));
  for (const [which, { stock, dark }] of sprays(luck).entries())
    onlyNear(
      engine,
      engine.addBatch({
        mesh: engine.addMesh(stock.build()),
        material: materialOf(engine, dark ? "beechLeafDeep" : "beechLeaf", STUFFS),
        transforms,
        instances: Uint32Array.from(hung.flatMap((spot, i) => (spot.which === which ? [i] : []))),
        far: NEAR,
      }),
      at,
      NEAR,
    );
}

export const createCorrie = (engine: Engine, sim: Sim, valley: Valley): Part =>
  runNow(buildCorrie(engine, sim, valley));

export function* buildCorrie(engine: Engine, sim: Sim, valley: Valley): Steps<Part> {
  const pieces = piecesOf(valley, Place.corrieWood);
  const owns = pieces.filter((p) => p.kind === PartKind.own);
  const tree = owns.find((p) => (p.style & 15) === Own.crown)!;
  const foot = tree.at[1];
  // One site for all of it: a material is then one draw, at the tree and in the clearing alike.
  const site = new Site(engine, [-567, foot, -485], STUFFS, NEAR);
  const at =
    (where: V3, yaw: number): Of =>
    (name, level) =>
      site.stock(name, level).stand(where, yaw);
  for (const piece of pieces) {
    yield;
    const of = at(piece.at, piece.yaw);
    const { luck } = jobFor(site, piece);
    if (piece.kind === PartKind.house) drawHouse(site, piece);
    else if (piece.kind === PartKind.wood) cordwood(of, piece, luck);
    else if (piece.kind !== PartKind.own) drawProp(site, piece);
    if (piece.kind !== PartKind.own) continue;
    const what = piece.style & 15;
    if (what === Own.bole) bole(of, piece, piece.at[1] - foot);
    else if (what === Own.shelf) {
      const [r, thick] = piece.size;
      // The two great ones are burrs of the trunk itself.
      if (piece.style >> 4 === 0) {
        const y = piece.at[1] - foot;
        const stand = at([piece.at[0], foot, piece.at[2]], piece.yaw);
        ledge(stand, { full: r, thick, face: y < 18 ? 130 : 205 }, y, luck);
        revolve(
          of("beechPale", "far"),
          [
            [0, 0.5],
            [0, r],
            [-thick, r * 0.7],
          ],
          0,
          360,
          0,
          6,
        );
      } else bracket(of, piece, luck);
    } else if (what === Own.crown) {
      const [out, high] = piece.size;
      yield* drawTrunk(of);
      createCrown(engine, piece.at, piece.yaw, crown(of, out, high, luck), luck);
      ferns(of, [0, 0, 0], 60, luck);
    } else if (what === Own.buttress) buttressRoot(of, piece, luck);
    else {
      const draw = {
        [Own.bough]: bough,
        [Own.snag]: snag,
        [Own.stump]: stump,
        [Own.hollow]: hollow,
        [Own.platform]: platform,
        [Own.kiln]: kiln,
        [Own.fence]: fence,
        [Own.ashRing]: ashRing,
        [Own.rail]: rail,
        [Own.prop]: prop,
      }[what];
      draw?.(of, piece, luck);
    }
  }
  const spots = (what: number, r: number): [number, number, number][] =>
    owns.filter((p) => (p.style & 15) === what).map((p) => [p.at[0], p.at[2], r]);
  const stacks = pieces.filter((p) => p.kind === PartKind.wood);
  yield;
  litter(
    at([0, 0, 0], 0),
    heightOf(valley),
    {
      beds: [
        [tree.at[0], tree.at[2], 22],
        [-568.8, -502.7, 8],
        [-560, -488, 13],
        [-540, -470, 12],
      ],
      yards: [
        ...spots(Own.kiln, 6),
        ...spots(Own.stump, 2),
        ...stacks.map((p): [number, number, number] => [p.at[0], p.at[2], 3]),
      ],
      // From the hut past the cordwood to the kilns, down to the slide, and over to the giant.
      ways: [
        [
          [-540, -468],
          [-540, -481],
          [-546, -491],
          [-548, -502],
        ],
        [
          [-540, -468],
          [-537, -458],
          [-529, -455],
        ],
        [
          [-540, -481],
          [-555, -487],
          [-579, -496],
        ],
      ],
    },
    jobFor(site, tree).luck,
  );
  yield* site.finishing();
  yield;

  const leaves = createLeaves(engine, sim, valley);
  const moving = createMoving(engine, sim, valley, STUFFS, THINGS);
  const smoke = moving.things.filter((i) => valley.held[i * HELD_STRIDE + 8] === SMOKE);
  return {
    update(dt) {
      leaves();
      moving.update();
      for (let n = 0; n < smoke.length; n++) {
        const i = smoke[n]!;
        if (!awake(sim, i)) continue;
        // Out of the light's hold it rises again.
        const x = valley.held[i * HELD_STRIDE + 1]!;
        const y = valley.held[i * HELD_STRIDE + 2]!;
        const z = valley.held[i * HELD_STRIDE + 3]!;
        engine.effects.emit(0, x, y - 6.5, z, 0, 3.5, 0, 14 * dt);
        engine.effects.emit(0, x, y - 1, z, 0, 3, 0, 10 * dt);
      }
    },
  };
}
