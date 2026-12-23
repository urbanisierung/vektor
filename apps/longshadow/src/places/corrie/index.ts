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
import { materialOf, type Piece, piecesOf, Site, Stock } from "../kit";
import { drawHouse } from "../kit/house";
import { createMoving } from "../kit/moving";
import { drawProp } from "../kit/props";
import { jobFor, type Luck } from "../kit/props-wood";
import { STUFFS } from "../kit/stuffs";
import { thingMatrix } from "../matrix";
import { bend, blob, card, compass, foliage, type Profile, revolve, TAU, tube } from "./shapes";
import { leaf, THINGS } from "./things";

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
} as const;
const Prop = { bunk: 0, mug: 1, tools: 2, bench: 3, plate: 4 } as const;
const LEAF = 31;
const SMOKE = 35;

/** How far the giant is drawn in all its detail. */
const NEAR = 190;
/** West of south to north of west: there the afternoon has bleached the bark. */
const PALE: readonly [number, number] = [200, 320];
/** Inside of the hollow foot, and where its storeys end. */
const ROOM = 1.75;
const HOLLOW = 10.4;

/** Where a piece's triangles go: its own space, by material. */
type Of = (material: string, level?: "near" | "far" | "both") => Stock;

/** The bark between two bearings: grey, or bleached by where it looks. */
function skin(of: Of, profile: Profile, from = 0, to = 360): void {
  const [first, last] = PALE;
  for (const turn of [-360, 0, 360])
    for (const [a, b, name] of [
      [first, last, "barkPale"],
      [last - 360, first, "bark"],
    ] as const) {
      const [lo, hi] = [Math.max(from, a + turn), Math.min(to, b + turn)];
      if (hi > lo) revolve(of(name), profile, lo, hi, 0.055);
    }
}

/** A flat ring between two radii, facing up or down. */
function ledge(stock: Stock, y: number, inner: number, outer: number, up = true): void {
  const a: Profile = [
    [y, inner],
    [y, outer],
  ];
  revolve(stock, up ? a : a.toReversed(), 0, 360, 0);
}

/** A way through the trunk: its sides, and what is over it. `half`: half its width in metres. */
function passage(of: Of, az: number, half: number, out: number, high: number, sill: boolean): void {
  const wood = of("barkPale");
  const angle = (r: number): number => (Math.asin(half / r) * 180) / Math.PI;
  const at = (side: number, r: number, y: number): V3 => compass(az + side * angle(r), r, y);
  const uv = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  const [inner, outer] = [ROOM, out * 1.02];
  for (const side of [-1, 1]) {
    const jamb = [
      at(side, inner, 0),
      at(side, outer, 0),
      at(side, outer, high),
      at(side, inner, high),
    ];
    wood.face(side < 0 ? jamb : jamb.toReversed(), uv);
  }
  const lintel = [at(-1, inner, high), at(-1, outer, high), at(1, outer, high), at(1, inner, high)];
  wood.face(lintel, uv);
  if (sill) {
    const floor = [at(-1, inner, 0), at(1, inner, 0), at(1, outer, 0), at(-1, outer, 0)];
    wood.face(floor, uv);
  }
}

/** A storey of the giant. `opening` 1: the way in, 2: the knothole, 3: the top one. */
function bole(of: Of, { size: [r, h], style }: Piece, bottom: number): void {
  const opening = style >> 4;
  const roomy = bottom < HOLLOW - 0.5;
  // The swelling under the knothole bulges like an old pollard's neck.
  const swelling = r > 4;
  const outer: Profile = swelling
    ? [
        [h, r],
        [h * 0.62, r * 1.02],
        [h * 0.28, r * 0.93],
        [0, r * 0.76],
      ]
    : [
        [h, r],
        [h * 0.66, r * 0.99],
        [h * 0.33, r],
        [bottom < 0.5 ? -1 : 0, r * (bottom < 0.5 ? 1.12 : 1)],
      ];
  if (opening === 1 || opening === 2) {
    const [az, half, high] = opening === 1 ? [90, 0.8, 2.4] : [45, 0.72, h];
    const cut = (radius: number): number => (Math.asin(half / radius) * 180) / Math.PI;
    const under: Profile = [
      [high, r],
      [outer.at(-1)![0], outer.at(-1)![1]],
    ];
    skin(of, under, az + cut(r), az + 360 - cut(r));
    if (high < h - 0.1)
      skin(of, [
        [h, r],
        [high, r],
      ]);
    const inside = of("planks");
    revolve(
      inside,
      [
        [0, ROOM],
        [high, ROOM],
      ],
      az + cut(ROOM),
      az + 360 - cut(ROOM),
      0.015,
    );
    if (high < h - 0.1)
      revolve(
        inside,
        [
          [high, ROOM],
          [h, ROOM],
        ],
        0,
        360,
        0.015,
      );
    passage(of, az, half, r, high, opening === 2);
  } else {
    skin(of, outer);
    if (roomy)
      revolve(
        of("planks"),
        [
          [0, ROOM],
          [h, ROOM],
        ],
        0,
        360,
        0.015,
      );
  }
  if (swelling) {
    ledge(of("thatchMoss"), h, ROOM, r * 1.03);
    ledge(of("bark"), 0, ROOM, r * 0.79, false);
  }
  // The ceiling of the room, and the floor where the trunk forks.
  if (opening === 2) ledge(of("planks"), h, 0, ROOM * 1.05, false);
  if (opening === 3) {
    ledge(of("planks"), h, 0, r * 1.05);
    ledge(of("thatchMoss"), h + 0.01, r * 0.55, r * 0.9);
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

/** Bracket fungus all round: tan and flat on top, where one can stand, pale under. */
function shelf(of: Of, { size: [r, thick, trunk] }: Piece, luck: Luck): void {
  const fans = Math.round(r * 2);
  const turn = luck() * TAU;
  scalloped(
    of("thatch"),
    [
      [0, trunk * 0.9, 0],
      [0.01, r * 0.7, 0.4],
      [0, r * 0.93, 1],
    ],
    fans,
    turn,
  );
  scalloped(
    of("barkPale"),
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
      of(i % 3 ? "thatch" : "barkPale"),
      compass(az, out, -thick - 0.08 - 0.15 * luck()),
      [0.45, 0.09, 0.45],
      luck,
      8,
      3,
    );
  }
  revolve(
    of("thatchMoss"),
    [
      [0.012, trunk],
      [0.012, r * 0.72],
    ],
    20,
    170,
    0.09,
  );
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
  tube(of("bark", "both"), path, (t) => (wide / 2) * (1.18 - 0.32 * t), 11, thick / wide);
  const moss = path.map(([x, y, z]): V3 => [x, y + thick * 0.14, z]);
  tube(of("thatchMoss"), moss, (t) => (wide / 2) * (0.82 - 0.3 * t), 9, (thick / wide) * 0.85);
  const tip = path.at(-1)!;
  foliage(of("leafDeep"), of("leaf"), [tip[0] + 0.7, tip[1] + 0.2, tip[2]], 1.1, 40, luck);
}

/** Outer radius of the giant by height, as its storeys are drawn. */
function girth(y: number): number {
  if (y < 6.4) return 3.5 * (1 + 0.12 * Math.max(0, 1 - y / 2));
  if (y < 8) return 4.5;
  if (y < 10.4) return 3.2;
  if (y < 16.3) return 3;
  return y < 19.2 ? 2.4 : 2.2;
}

/** Ribs, burls and moss on the giant's bark, so that it reads as a tree and not as a tower. */
function hide(of: Of, luck: Luck): void {
  const bark = of("bark");
  // Never across the doorway or the knothole, which look east and north-east.
  for (const [az, from, to] of [
    [8, -0.3, 6.2],
    [138, -0.3, 6.2],
    [172, -0.3, 14],
    [215, -0.3, 6.2],
    [256, 8.2, 25.6],
    [292, -0.3, 15.5],
    [330, 8.2, 25.6],
    [120, 10.5, 25.6],
    [20, 10.5, 22],
    [228, 16.5, 25.6],
  ] as const) {
    const path = Array.from({ length: 15 }, (_, i): V3 => {
      const y = from + ((to - from) * i) / 14;
      return compass(az + 9 * Math.sin(y * 0.33 + az) + 3 * (luck() - 0.5), girth(y) - 0.04, y);
    });
    tube(bark, path, (t) => 0.3 - 0.14 * t + 0.06 * Math.sin(t * 21 + az), 7);
  }
  for (let i = 0; i < 46; i++) {
    const y = 0.6 + luck() * 24;
    const az = 120 + luck() * 250;
    const size = 0.14 + luck() * 0.26;
    blob(bark, compass(az, girth(y), y), [size, size * 1.3, size], luck, 7, 4);
  }
  // Moss where the morning would come: the afternoon never reaches it.
  for (let i = 0; i < 150; i++) {
    const y = i < 50 ? luck() * 2.5 : 2.5 + luck() * 22;
    const az = 25 + luck() * 130;
    if (az > 70 && az < 110 && y < 2.8) continue;
    if (az > 30 && az < 60 && y > 7.6 && y < 10) continue;
    const size = 0.18 + luck() * 0.3;
    const at = compass(az, girth(y) - size * 0.62, y);
    blob(of("thatchMoss"), at, [size, size * 1.9, size], luck, 9, 5);
  }
}

/** The great limbs and the heads of leaves on them: what is seen from a kilometre off. */
function crown(of: Of, { size: [out, high] }: Piece, luck: Luck): void {
  const bark = of("bark", "both");
  const stem: V3 = [-1, 32, 0.7];
  tube(bark, bend([-0.6, 24.5, 0.4], stem, 4, 0, luck, 0.2), (t) => 1.6 - 0.4 * t, 12);
  tube(bark, bend(stem, [0.4, high - 7, -0.5], 6, 0, luck, 0.5), (t) => 1.2 - 0.9 * t, 10);
  // Where they leave the trunk, where they end. The east side keeps clear of the dead limb and the bell.
  const limbs: readonly (readonly [from: number, az: number, far: number, to: number])[] = [
    [24, 250, 14, 34],
    [24.5, 325, 13, 36],
    [27, 190, 13.5, 37],
    [29, 20, 13, 36],
    [32, 130, 11, 40],
    [33, 290, 10, 42],
    [34, 60, 9, 42],
  ];
  const heads: V3[] = [];
  for (const [from, az, far, to] of limbs) {
    const a: V3 = compass(az, 1.3, from);
    const end = compass(az, far, to);
    const elbow = compass(az + 14 * (luck() - 0.5), far * 0.5, from + (to - from) * 0.75);
    const path = [
      ...bend(a, elbow, 4, -0.5, luck, 0.6),
      ...bend(elbow, end, 4, -0.4, luck, 0.7).slice(1),
    ];
    tube(bark, path, (t) => 0.75 - 0.62 * t, 9);
    for (const at of [elbow, end]) {
      const tip: V3 = [
        at[0] + 3 * (luck() - 0.5),
        at[1] + 2.5 + 2 * luck(),
        at[2] + 3 * (luck() - 0.5),
      ];
      tube(bark, bend(at, tip, 3, 0, luck, 0.5), (t) => 0.28 - 0.22 * t, 6);
      heads.push(tip);
    }
    heads.push(end);
  }
  // A dome of heads over them all.
  for (let i = 0; i < 150; i++) {
    const t = (i + 0.5) / 150;
    const a = i * 2.39996;
    const lat = Math.asin(1 - t * 1.3);
    const k = 0.8 + 0.3 * luck();
    // East of the trunk hang the bell and the dead limb: the leaves stay above them.
    const floor = Math.sin(a) > 0.6 ? 33 : 28.5;
    heads.push([
      Math.sin(a) * Math.cos(lat) * out * 0.9 * k,
      Math.max(floor + 2 * luck(), 34 + Math.sin(lat) * (high - 37) * k),
      -Math.cos(a) * Math.cos(lat) * out * 0.9 * k,
    ]);
  }
  for (const [i, at] of heads.entries()) {
    const r = 2.6 + 1.6 * luck();
    foliage(of("leafDeep"), of("leaf"), at, r, 90, luck, 0.36, 1.25);
    if (i % 2 === 0) blob(of("leaf", "far"), at, [r * 1.3, r * 0.95, r * 1.3], luck, 7, 4);
    else blob(of("leafDeep", "far"), at, [r * 1.2, r * 0.9, r * 1.2], luck, 7, 4);
  }
}

/** A root that leaves the foot like a buttress. */
function buttress(of: Of, { size: [w, h, long] }: Piece, luck: Luck): void {
  const path: V3[] = [
    [0, h, -2.6],
    [0.1, h * 0.55, -3.7],
    [(luck() - 0.5) * 0.7, 0.75, -(long - 0.6)],
    [(luck() - 0.5) * 1.5, 0.15, -long - 0.6],
    [(luck() - 0.5) * 2.5, -0.35, -long - 2.2],
  ];
  tube(of("bark", "both"), path, (t) => w * (0.8 - 0.65 * t), 9);
  tube(
    of("thatchMoss"),
    path.slice(1).map(([x, y, z]): V3 => [x, y + 0.1, z]),
    (t) => w * (0.56 - 0.47 * t),
    7,
  );
}

/** A broken trunk, a young beech (1), or the dead one with the platform (2). */
function snag(of: Of, { size: [r, h], style }: Piece, luck: Luck): void {
  const what = style >> 4;
  const bark = of(what === 1 ? "bark" : "barkPale", "both");
  const path = bend([0, -0.6, 0], [0, h, 0], 7, 0, luck, what === 1 ? 0.14 : 0.08);
  tube(bark, path, (t) => r * (1.18 - (what === 1 ? 0.75 : 0.3) * t), 10);
  if (what === 1) {
    for (let i = 0; i < 7; i++) {
      const at = compass(i * 77, 1.1 + 1.2 * luck(), h - 2.6 + i * 0.5);
      tube(bark, bend([0, h - 4 + i * 0.4, 0], at, 3, 0, luck, 0.2), (t) => 0.12 - 0.1 * t, 5);
      foliage(of("leafDeep"), of("leaf"), at, 1.15 + 0.4 * luck(), 45, luck);
    }
    return;
  }
  // Splinters where it broke, and the stubs of boughs.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const from: V3 = [Math.cos(a) * r * 0.6, h - 0.2, Math.sin(a) * r * 0.6];
    tube(
      bark,
      [from, [from[0] * 1.1, h + 0.25 + luck() * 0.9, from[2] * 1.1]],
      (t) => 0.14 - 0.13 * t,
      4,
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
  skin(of, [
    [top, r * 0.86],
    [bottom + (top - bottom) * 0.3, r * 0.95],
    [bottom, r * 1.3],
  ]);
  const cut = of("planks");
  ledge(cut, top, 0, r * 0.9);
  for (let i = 0; i < 5; i++) {
    const az = i * 72 + luck() * 40;
    tube(
      of("bark"),
      [
        compass(az, r * 0.8, bottom + 0.35),
        compass(az, r * 1.5, bottom + 0.1),
        compass(az, r * 2.2, bottom - 0.2),
      ],
      (t) => 0.17 - 0.12 * t,
      6,
    );
  }
  revolve(
    of("thatchMoss"),
    [
      [top + 0.012, r * 0.3],
      [top + 0.012, r * 0.8],
    ],
    30,
    170,
    0.08,
  );
}

/** The hollow trunk in the gully: the floor hangs over what is left below, the rest stands above. */
function hollow(of: Of, { size: [w, deep] }: Piece, luck: Luck): void {
  const r = w / 2;
  tube(
    of("bark", "both"),
    bend([0, -deep - 0.5, 0], [0, -0.3, 0], 5, 0, luck, 0.1),
    (t) => 0.75 - 0.2 * t + 0.5 * t ** 6,
    11,
  );
  ledge(of("planks"), 0, 0, r * 1.02);
  revolve(
    of("barkPale"),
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
  skin(
    of,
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
  skin(of, [
    [4.6, r * 0.8],
    [3.6, r * 0.95],
    [2.6, r],
  ]);
  ledge(of("planks"), 2.62, 0, r * 0.98, false);
  for (let i = 0; i < 9; i++) {
    const from = compass(i * 40 + luck() * 20, r * 0.72, 4.45);
    tube(of("barkPale"), [from, [from[0], 4.9 + luck() * 1.6, from[2]]], (t) => 0.2 - 0.19 * t, 4);
  }
}

/** Boards by the bell, hung on two ropes from the great limb. */
function platform(of: Of, { size: [w, high] }: Piece, luck: Luck): void {
  const [boards, timber, line] = [of("planks"), of("timber"), of("thatch")];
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

/** An earth clamp over stacked wood: turf, vent holes, and in one of them a gap with the glow behind. */
function kiln(of: Of, { style }: Piece, luck: Luck): void {
  const gap = style >> 4 === 1;
  const profile: Profile = [
    [2.66, 0.22],
    [2.6, 1.25],
    [2.05, 1.62],
    [1.45, 2.05],
    [1.3, 2.34],
    [0.5, 2.46],
    [-0.1, 2.68],
  ];
  const earth = of("floor");
  if (gap) {
    revolve(earth, profile.slice(0, 4), 0, 360, 0.02);
    revolve(earth, profile.slice(3), 288, 288 + 320, 0.02);
    revolve(
      of("ember"),
      [
        [1.35, 1.7],
        [0, 1.95],
      ],
      244,
      292,
      0.05,
    );
    for (let i = 0; i < 9; i++) {
      const az = 250 + luck() * 36;
      tube(
        of("iron"),
        [compass(az, 2.5, 0.05 + luck() * 0.5), compass(az + 9, 1.8, 0.2 + luck() * 0.8)],
        () => 0.09,
        5,
      );
    }
  } else revolve(earth, profile.slice(3), 0, 360, 0.02);
  if (!gap) revolve(earth, profile.slice(0, 4), 0, 360, 0.02);
  ledge(of("iron"), 2.67, 0, 0.24);
  for (let i = 0; i < 22; i++) {
    const az = luck() * 360;
    if (gap && az > 235 && az < 305) continue;
    const [y, r] = i % 2 ? [1.38, 2.2] : [2.56, 0.7 + 0.5 * luck()];
    blob(of(i % 3 ? "thatchMoss" : "thatch"), compass(az, r, y), [0.42, 0.14, 0.42], luck, 7, 3);
  }
  // Smoke holes round the shoulder, and the ends of the wood at the foot.
  for (let i = 0; i < 8; i++)
    blob(of("iron"), compass(i * 45 + 20, 2.12, 1.55), [0.1, 0.1, 0.1], luck, 6, 3);
  for (let i = 0; i < 26; i++) {
    const az = (i / 26) * 360;
    if (gap && az > 240 && az < 296) continue;
    tube(
      of("timber"),
      [compass(az, 2.3, 0.12), compass(az + 3, 2.82 + 0.15 * luck(), 0.1)],
      () => 0.1,
      6,
    );
  }
}

/** What is left of the third: a black ring, stakes and ash. */
function ashRing(of: Of, { size: [w] }: Piece, luck: Luck): void {
  const r = w / 2;
  ledge(of("iron"), 0.03, 0, r * 0.9);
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
    tube(of(i % 5 ? "iron" : "barkPale"), [at, to], () => 0.035 + 0.04 * luck(), 5);
  }
}

/** A rail of the slide: a peeled trunk, with sleepers under it. */
function rail(of: Of, { size: [long, thick], style }: Piece, luck: Luck): void {
  const slope = Math.tan((style - 8000) / 1000);
  const half = long / 2;
  tube(
    of("barkPale"),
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
      of(worn ? "barkPale" : "planks").box(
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

/** Ferns, mushrooms and moss stones round the giant's foot and along the clearing's edge. */
function undergrowth(of: Of, luck: Luck): void {
  for (let i = 0; i < 70; i++) {
    const az = luck() * 360;
    // Not in the doorway.
    if (az > 70 && az < 110) continue;
    const at = compass(az, 4.6 + luck() * 6, 0);
    if (i % 7 === 0)
      blob(of("thatchMoss"), at, [0.5 + luck() * 0.5, 0.3, 0.5 + luck() * 0.5], luck, 8, 4);
    else
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU + luck();
        const out: V3 = [Math.cos(a) * 0.34, 0.14, Math.sin(a) * 0.34];
        card(
          of(k % 3 ? "leafDeep" : "leaf"),
          [at[0] + out[0], 0.22 + 0.1 * luck(), at[2] + out[2]],
          out,
          [-out[2] * 0.3, 0, out[0] * 0.3],
        );
      }
  }
}

/** The leaves: one mesh for all of them, since they are all the same leaf. */
function createLeaves(engine: Engine, sim: Sim, valley: Valley): () => void {
  const leaves: number[] = [];
  for (let i = 0; i * HELD_STRIDE < valley.held.length && i < MAX_HELD; i++)
    if (valley.held[i * HELD_STRIDE + 8] === LEAF) leaves.push(i);
  const transforms = engine.createTransforms(leaves.length);
  const matrices = new Float32Array(leaves.length * 16);
  const instances = Uint32Array.from(leaves, (_, i) => i);
  const { blade, veins } = leaf();
  for (const [stock, name] of [
    [blade, "leafStep"],
    [veins, "thatch"],
  ] as const)
    engine.addBatch({
      mesh: engine.addMesh(stock.build()),
      material: materialOf(engine, name, STUFFS),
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

export function createCorrie(engine: Engine, sim: Sim, valley: Valley): Part {
  const pieces = piecesOf(valley, Place.corrieWood);
  const owns = pieces.filter((p) => p.kind === PartKind.own);
  const tree = owns.find((p) => (p.style & 15) === Own.crown)!;
  const giant = {
    site: new Site(engine, [tree.at[0], tree.at[1] + 20, tree.at[2]], STUFFS, NEAR),
    foot: tree.at[1],
  };
  const ground = new Site(engine, [-545, tree.at[1], -475], STUFFS, 140);
  for (const piece of pieces) {
    if (piece.kind === PartKind.house) drawHouse(ground, piece);
    else if (piece.kind !== PartKind.own) drawProp(ground, piece);
    if (piece.kind !== PartKind.own) continue;
    const what = piece.style & 15;
    // What belongs to the giant counts its distance from the giant.
    const great = Math.hypot(piece.at[0] - tree.at[0], piece.at[2] - tree.at[2]) < 25;
    const site = great ? giant.site : ground;
    const of: Of = (name, level) => site.stock(name, level).stand(piece.at, piece.yaw);
    const { luck } = jobFor(site, piece);
    if (what === Own.bole) {
      bole(of, piece, piece.at[1] - giant.foot);
      // Its shape from afar.
      const [r, h] = piece.size;
      revolve(
        of("bark", "far"),
        [
          [h, r],
          [0, r],
        ],
        0,
        360,
        0.05,
        4,
      );
    } else if (what === Own.shelf) {
      shelf(of, piece, luck);
      const [r, thick] = piece.size;
      if (great)
        revolve(
          of("barkPale", "far"),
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
    } else if (what === Own.crown) {
      crown(of, piece, luck);
      hide(of, luck);
      undergrowth(of, luck);
    } else {
      const draw = {
        [Own.bough]: bough,
        [Own.buttress]: buttress,
        [Own.snag]: snag,
        [Own.stump]: stump,
        [Own.hollow]: hollow,
        [Own.platform]: platform,
        [Own.kiln]: kiln,
        [Own.ashRing]: ashRing,
        [Own.rail]: rail,
        [Own.prop]: prop,
      }[what];
      draw?.(of, piece, luck);
    }
  }
  giant.site.finish();
  ground.finish();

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
