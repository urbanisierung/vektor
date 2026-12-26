/** The harbour: a ship at the quay, two red cranes over both, old warehouse, lighthouse, and one very large duck. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import { circle, flag, grown, mast, pitched, railing, rect, ring, vehicle } from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { band, pane } from "./care-parts";
import { ball } from "./leisure";
import { archWindow } from "./power-parts";

/** The water begins here. */
const QUAY = 4;
const CRANES = [-7, 15] as const;
/** Where a crane's box stands ashore and aboard: z, and the height of its underside. */
const ASHORE: P2 = [-7.4, 5.25];
const ABOARD: P2 = [10.5, 7.25];
const CARRY = 16.5;
const TROLLEY = 26.6;
const ROUND = 36;
const PAINTS: readonly StuffName[] = [
  "sheetRed",
  "sheetBlue",
  "sheetGreen",
  "steelOrange",
  "sheetWhite",
  "steelYellow",
  "rust",
];

/** A box of 6 m along x with its doors and ribs; the middle of its underside. */
function crate(kit: Kit, [x, y, z]: V3, paint: StuffName): void {
  kit.near(paint).box([x, y + 1.3, z], [6, 2.58, 2.36], false);
  for (const s of [-1, 1]) {
    kit.fine("steelDark").box([x + s * 3.01, y + 1.3, z], [0.04, 2.4, 0.07]);
    kit.fine("white").box([x + s * 2.95, y + 2.5, z], [0.14, 0.14, 2.4]);
    kit.fine("white").box([x, y + 2.52, z + s * 1.19], [6.02, 0.1, 0.03]);
  }
}
/** Boxes on top of each other; from far one block in the colour on top. */
function stack(kit: Kit, [x, y, z]: V3, high: number, seed: number): void {
  for (let i = 0; i < high; i++) crate(kit, [x, y + i * 2.6, z], PAINTS[(seed + i * 3) % 7]!);
}
function farBlock(kit: Kit, [x, y, z]: V3, w: number, h: number, d: number, p: StuffName): void {
  kit.far(p).box([x, y + h / 2, z], [w, h, d], false);
}

const HULL: readonly P2[] = [
  [-27, 6],
  [17, 6],
  [24, 7.6],
  [29.5, 10.5],
  [24, 13.4],
  [17, 15],
  [-27, 15],
  [-29, 13],
  [-29, 8],
];

function ship(kit: Kit): void {
  for (const level of ["near", "far"] as const) {
    if (level === "near") kit.near("steelRed").walls(HULL, { from: 0.02, to: 1.2, top: false });
    kit[level]("steelBlue").walls(HULL, { from: level === "near" ? 1.2 : 0, to: 4.6, top: false });
    kit[level]("concreteDark").flat(HULL, 4.6);
  }
  kit.near("white").walls(HULL, { from: 4.2, to: 4.45, top: false });
  // The forecastle stands higher.
  const bow: P2[] = [
    [19, 6.5],
    [24, 7.6],
    [29.5, 10.5],
    [24, 13.4],
    [19, 14.5],
  ];
  kit.near("steelBlue").walls(bow, { from: 4.6, to: 6, top: false });
  kit.near("concreteDark").flat(bow, 6);
  mast(kit, [26, 6, 10.5], 6);
  railing(
    kit,
    ring(
      [
        [-27, 6.3],
        [17, 6.3],
        [17, 14.7],
        [-27, 14.7],
      ],
      4.6,
    ),
    1,
    "lineWhite",
    2.2,
  );
  // Anchor, ports and name plate.
  for (const x of [-22, -18, -14]) kit.fine("glassWarm").box([x, 3.2, 5.96], [0.6, 0.6, 0.05]);
  kit.near("steelDark").box([21, 3.2, 6.8], [0.3, 1.8, 0.3]);
  kit.near("steelDark").box([21, 2.4, 6.75], [1.5, 0.3, 0.3]);
  // The house aft, with its bridge and funnel.
  for (const level of ["near", "far"] as const) {
    kit[level]("white").box([-23.4, 9.4, 10.5], [5.8, 9.6, 7.4], false);
    kit[level]("teal").box([-25, 15.4, 10.5], [2.2, 2.6, 2.4], false);
  }
  kit.near("white").box([-23.2, 13.2, 10.5], [6, 2, 8.8]);
  for (const y of [6.3, 8.6, 10.9])
    for (const z of [6.98, 14.02])
      for (let x = -25.6; x <= -21; x += 1.45)
        kit.near("glassWarm").box([x, y, z], [0.8, 0.9, 0.05]);
  kit.near("glassWarm").box([-23.2, 13.4, 10.5], [6.06, 0.8, 8.86], false);
  kit.near("black").box([-25, 16.95, 10.5], [2.3, 0.5, 2.5]);
  kit.near("white").box([-25, 15.7, 10.5], [2.26, 0.35, 2.46]);
  mast(kit, [-21.6, 14.2, 10.5], 4.5);
  kit.near("orange").box([-27.4, 5.7, 10.5], [2.4, 1.3, 4], true);
  // Deck cargo: three rows, gaps where the cranes set down.
  farBlock(kit, [-15, 4.6, 10.5], 6, 5.2, 7.6, "sheetRed");
  farBlock(kit, [5.4, 4.6, 10.5], 25, 4, 7.6, "sheetGreen");
  const bays = [-15, -7, -0.5, 6, 15] as const;
  const high = [
    [2, 1, 2],
    [2, 1, 1],
    [1, 2, 2],
    [2, 2, 1],
    [1, 1, 1],
  ] as const;
  bays.forEach((x, i) => {
    [7.9, ABOARD[0], 13.1].forEach((z, k) => stack(kit, [x, 4.62, z], high[i]![k]!, i * 2 + k * 3));
  });
}

function quay(kit: Kit): void {
  kit.near("concrete").box([0, 0.22, QUAY - 0.25], [95.8, 0.44, 0.9], false);
  for (let x = -45; x <= 36; x += 4.5) {
    kit.fine("rubber").box([x, 0.24, QUAY + 0.28], [1, 0.42, 0.18]);
    kit.near("steelDark").lathe(
      [x + 2, 0.44, QUAY - 0.25],
      [
        [0, 0.24],
        [0.45, 0.17],
        [0.55, 0.32],
        [0.72, 0.02],
      ],
      8,
    );
  }
  for (let x = -46; x <= 38; x += 3) kit.near("yellow").flat(rect(x, QUAY - 1.2, 1.6, 0.22), 0.06);
  // The cranes' rails.
  for (const z of [-4.6, 2.2]) kit.near("steelDark").box([4, 0.09, z], [56, 0.14, 0.16], false);
  // Mooring lines.
  for (const [a, b] of [
    [
      [-28, 4.4, 7],
      [-34, 0.9, QUAY - 0.3],
    ],
    [
      [27, 5.6, 9.3],
      [33.5, 0.9, QUAY - 0.3],
    ],
  ] as const)
    kit.near("lineDark").line([a, b], 0.06);
  // Cargo ashore.
  for (const [x, z, n, s] of [
    [-13.6, -7.4, 1, 2],
    [-7, -7.4, 2, 5],
    [-7, -11, 3, 0],
    [-0.4, -7.4, 3, 1],
    [-0.4, -11, 2, 4],
    [8.4, -7.4, 1, 6],
    [8.4, -11, 2, 3],
    [15, -7.4, 2, 0],
    [15, -11, 1, 1],
    [-13.6, -11, 2, 6],
  ] as const)
    stack(kit, [x, 0.05, z], n, s);
  farBlock(kit, [-7, 0, -9.2], 19, 5.6, 6, "steelOrange");
  farBlock(kit, [11.7, 0, -9.2], 12.6, 4, 6, "sheetRed");
}

/** The portal crane at `x`: legs on the quay, the boom out over the ship. */
function crane(kit: Kit, x: number): void {
  const s = kit.near("steelRed");
  for (const dx of [-5, 5]) {
    for (const z of [-4.6, 2.2]) {
      s.box([x + dx, 12, z], [0.9, 24, 0.9], false);
      kit.far("steelRed").bar([x + dx, 0, z], [x + dx, 28.4, z], 0.9, 0.9);
    }
    s.box([x + dx, 23.4, -1.2], [1, 1.3, 7.8]);
  }
  for (const z of [-4.6, 2.2]) s.box([x, 23.4, z], [11, 1.3, 1]);
  for (const dx of [-1.9, 1.9]) s.box([x + dx, 27.8, 3], [0.8, 1.3, 30]);
  s.bar([x, 38, -1.2], [x, 28.4, 17.6], 0.35, 0.35);
  s.bar([x, 38, -1.2], [x, 28.4, -11.6], 0.35, 0.35);
  for (const z of [-4.6, 2.2]) s.bar([x, 24, z], [x, 38, -1.2], 0.7, 0.7);
  // From far: one girder and the mast above it.
  kit.far("steelRed").box([x, 27.8, 3], [4.6, 1.3, 30], false);
  kit.far("steelRed").bar([x, 24, -1.2], [x, 38, -1.2], 1, 1);
  const red = kit.near("steelRed");
  for (const dx of [-5, 5]) {
    for (const z of [-4.6, 2.2]) {
      kit.near("steelDark").box([x + dx, 0.75, z], [2.6, 0.9, 1.1]);
      for (const w of [-0.8, 0.8])
        kit.near("black").box([x + dx + w, 0.35, z], [0.6, 0.6, 0.7], false);
    }
    red.bar([x + dx, 2, -4.6], [x + dx, 12, 2.2], 0.35);
    red.bar([x + dx, 12, 2.2], [x + dx, 22.5, -4.6], 0.35);
    kit.near("white").box([x + dx, 3.6, 2.2], [0.94, 0.5, 0.94]);
    kit.near("white").box([x + dx, 4.6, 2.2], [0.94, 0.5, 0.94]);
    for (const z of [-4.2, 1.8])
      red.box([x + Math.sign(dx) * 1.9, 25.6, z], [0.6, 3.2, 0.6], false);
    red.box([x + dx * 0.69, 24.2, -1.2], [3.6, 0.5, 0.6]);
  }
  for (const z of [-11.6, 17.7]) red.box([x, 27.8, z], [4.6, 0.9, 0.6]);
  for (const dx of [-2.4, 2.4])
    railing(
      kit,
      [
        [x + dx, 28.45, -12],
        [x + dx, 28.45, 18],
      ],
      1.05,
      "lineGrey",
      2.5,
    );
  // Machinery and counterweight, with the city's stripe.
  kit.near("sheetWhite").box([x, 30, -8.8], [4.4, 3, 5.4], false);
  kit.far("sheetWhite").box([x, 30, -8.8], [4.4, 3, 5.4], false);
  kit.near("teal").box([x, 30.6, -8.8], [4.46, 0.6, 5.46]);
  kit.near("concreteDark").box([x, 26.6, -10.4], [4.4, 1.2, 2.6]);
  for (const dx of [-1.2, 0.4]) kit.near("glassWarm").box([x + dx, 30, -11.54], [0.9, 0.8, 0.06]);
  kit.near("lineLampRed").lamp([x, 38.6, -1.2], 0.35);
  kit.fine("lineYellow").line(
    [
      [x + 5.5, 0, -5.2],
      [x + 5.5, 23, -5.2],
    ],
    0.05,
  );
  for (let y = 0.6; y < 23; y += 0.5)
    kit.fine("lineYellow").line(
      [
        [x + 4.9, y, -5.15],
        [x + 5.5, y, -5.15],
      ],
      0.025,
    );
}

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
/** How far along a box is: 0 ashore, 1 aboard; and how high its underside. Up, over, down, wait, and the same back. */
function way(time: number, seed: number): { z: number; y: number } {
  const p = (time + seed * ROUND) % ROUND;
  const back = p >= ROUND / 2;
  const q = p % (ROUND / 2);
  const over = smooth((q - 5) / 7);
  const t = back ? 1 - over : over;
  const low = back ? ABOARD[1] : ASHORE[1];
  const end = back ? ASHORE[1] : ABOARD[1];
  WAY.z = ASHORE[0] + (ABOARD[0] - ASHORE[0]) * t;
  WAY.y = low + (CARRY - low) * smooth((q - 2) / 3.5) - (CARRY - end) * smooth((q - 11.5) / 3.5);
  return WAY;
}
const WAY = { z: 0, y: 0 };

/** Trolley and cab, the cables that pay out, and the box that hangs on them. */
function hoist(x: number, lag: number, paint: StuffName): Moving[] {
  const hang = ASHORE[1] + 3.1;
  return [
    {
      build(kit) {
        kit.near("steelDark").box([x, TROLLEY + 0.3, ASHORE[0]], [4.2, 0.7, 2.2]);
        kit.near("white").box([x + 1.5, TROLLEY - 1, ASHORE[0] + 0.4], [1.6, 1.8, 1.8]);
        kit.near("glassWarm").box([x + 1.5, TROLLEY - 1.1, ASHORE[0] + 0.4], [1.65, 0.9, 1.85]);
      },
      move(m, now) {
        moved(m, 0, 0, way(now.time, now.seed + lag).z - ASHORE[0]);
      },
    },
    {
      build(kit) {
        for (const dx of [-2.2, 0.2])
          for (const dz of [-0.8, 0.8])
            kit.near("lineDark").line(
              [
                [x + dx, hang, ASHORE[0] + dz],
                [x + dx, TROLLEY, ASHORE[0] + dz],
              ],
              0.05,
            );
      },
      move(m, now) {
        const { y, z } = way(now.time, now.seed + lag);
        const s = (TROLLEY - y - 3.1) / (TROLLEY - hang);
        m[5] = s;
        m[13] = TROLLEY * (1 - s);
        m[14] = z - ASHORE[0];
      },
    },
    {
      build(kit) {
        crate(kit, [x, ASHORE[1], ASHORE[0]], paint);
        kit.near("steelYellow").box([x, ASHORE[1] + 2.85, ASHORE[0]], [6.1, 0.35, 2.4]);
        kit.near("steelYellow").box([x - 1, ASHORE[1] + 3.1, ASHORE[0]], [2.8, 0.3, 1.9]);
      },
      move(m, now) {
        const { y, z } = way(now.time, now.seed + lag);
        moved(m, 0, y - ASHORE[1], z - ASHORE[0]);
      },
    },
  ];
}

function warehouse(kit: Kit): void {
  const [x, z, w, d] = [-33, -12.5, 26, 11] as const;
  const house = rect(x, z, w, d);
  kit.near("stoneGrey").walls(rect(x, z, w + 0.3, d + 0.3), { from: 0, to: 0.9 });
  kit.near("brick").walls(house, { from: 0.9, to: 9, top: false });
  kit.far("brick").walls(house, { from: 0, to: 9, top: false });
  stripe(kit, house, 4.6, 5, "teal");
  stripe(kit, house, 8.5, 8.95, "stone");
  pitched(kit, [x, z, w, d], { from: 9, high: 4.6, roof: "slate", over: 0.6 });
  const front = z - d / 2;
  for (let i = 0; i <= 5; i++) {
    const px = x - w / 2 + i * (w / 5);
    kit.near("brickDark").box([px, 4.3, front - 0.15], [0.7, 8.6, 0.3], false);
  }
  for (let i = 0; i < 5; i++) {
    const cx = x - w / 2 + (i + 0.5) * (w / 5);
    archWindow(kit, [cx, 5.6, front], 1.7, 2.6, 0, i % 2 === 0);
    if (i % 2 === 0) {
      const hole = arch(cx, 0.1, 2.8, 2.7, 4.1, 5);
      kit.near("teal").facing(
        hole.map(([u, y]): V3 => [u, y, front - 0.06]),
        [0, 0, -1],
      );
      kit
        .near("stone")
        .plate(
          arch(cx, 0.1, 3.4, 2.7, 4.45, 5),
          [hole],
          [0, 0, front - 0.14],
          [1, 0, 0],
          [0, 1, 0],
          0.2,
        );
      kit.fine("steelDark").box([cx, 1.8, front - 0.1], [0.08, 3.4, 0.05]);
    } else archWindow(kit, [cx, 1.3, front], 1.7, 2.7, 0, false);
    pane(kit, { at: [cx, 5.6, z + d / 2], yaw: Math.PI }, 1.5, 2.2);
    pane(kit, { at: [cx, 1.3, z + d / 2], yaw: Math.PI }, 1.5, 2.2);
  }
  // The gable towards the sea, with the loft door, the beam and a sack on the rope.
  for (const s of [-1, 1]) {
    const gx = x + (s * w) / 2;
    const yaw = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (const dz of [-2.6, 2.6]) {
      pane(kit, { at: [gx, 1.3, z + dz], yaw }, 1.4, 2.4, { round: true });
      pane(kit, { at: [gx, 5.6, z + dz], yaw }, 1.4, 2.2, { round: true });
    }
    pane(kit, { at: [gx, 9.4, z], yaw }, 1.3, 1.7, { round: true });
  }
  kit.near("wood").box([x + w / 2 + 0.8, 11.8, z], [1.6, 0.25, 0.25]);
  kit.near("lineDark").line(
    [
      [x + w / 2 + 1.4, 11.7, z],
      [x + w / 2 + 1.4, 7.4, z],
    ],
    0.03,
  );
  ball(kit.near("woodGrey"), [x + w / 2 + 1.4, 6.9, z], [0.5, 0.6, 0.5], 7, 3);
  for (const cx of [-41, -30, -23]) {
    kit.near("brickDark").box([cx, 13.2, z + 1.5], [0.9, 2.6, 0.9]);
    kit.near("stone").box([cx, 14.6, z + 1.5], [1.2, 0.2, 1.2]);
  }
  // Barrels and crates by the door.
  for (const [bx, bz] of [
    [-44.6, -19],
    [-43.6, -19.1],
    [-44.1, -18.4],
    [-24, -19],
  ] as const)
    kit.fine("wood").lathe(
      [bx, 0, bz],
      [
        [0, 0.36],
        [0.5, 0.46],
        [1, 0.36],
        [1.02, 0.02],
      ],
      9,
    );
}

/** A thin band round a house, near only. */
function stripe(kit: Kit, house: readonly P2[], from: number, to: number, stuff: StuffName): void {
  kit.near(stuff).walls(grown(house, 0.14), { from, to, top: true, bottom: true });
}
/** A yard lamp with nothing to show from far. */
function post(kit: Kit, [x, y, z]: V3, high: number): void {
  kit.near("lineDark").line(
    [
      [x, y, z],
      [x, y + high, z],
    ],
    0.07,
    0,
    5,
  );
  kit.near("lampWarm").box([x, y + high + 0.15, z], [0.5, 0.34, 0.5]);
}
function office(kit: Kit): void {
  const [x, z, w, d] = [29, -13, 12, 8] as const;
  const house = rect(x, z, w, d);
  kit.near("stoneGrey").walls(rect(x, z, w + 0.3, d + 0.3), { from: 0, to: 0.8 });
  kit.near("plasterFrontWhite").walls(house, { from: 0.8, to: 7.8, top: false });
  kit.far("plasterFrontWhite").walls(house, { from: 0, to: 7.8, top: false });
  band(kit, house, 4.1, 4.45, "teal", 0.1);
  stripe(kit, house, 7.4, 7.9, "stone");
  pitched(kit, [x, z, w, d], { from: 7.9, high: 3, over: 0.5, hip: 3, roof: "copper" });
  // A lookout on the roof.
  kit.near("white").box([x, 10.9, z], [3, 1.4, 3], false);
  kit.near("copper").lathe(
    [x, 13.3, z],
    [
      [0, 2.4],
      [1.6, 0.05],
    ],
    8,
  );
  kit.near("glassWarm").box([x, 12.4, z], [2.8, 1.6, 2.8], false);
  for (const [dx, dz] of [
    [-1.45, -1.45],
    [1.45, -1.45],
    [-1.45, 1.45],
    [1.45, 1.45],
  ] as const)
    kit.near("white").box([x + dx, 12.4, z + dz], [0.2, 1.8, 0.2], false);
  const f = z - d / 2;
  kit.near("glassWarm").box([x, 1.55, f - 0.06], [1.6, 2.7, 0.08]);
  kit.near("stone").box([x, 3.05, f - 0.2], [2.4, 0.3, 0.5]);
  kit.near("stoneGrey").box([x, 0.1, f - 0.6], [2.6, 0.2, 1.1], false);
  sign(kit.near("sign"), "harbour", [x, 3.65, f - 0.2], 4.4, 1.1);
  for (const dx of [-4.5, 4.5]) post(kit, [x + dx, 0, f - 1.6], 3.6);
}

/** On its own stub of stone at the corner. */
const LIGHT: V3 = [43, 0, 13.5];
const r = (y: number): number => 2.7 - ((y - 1.5) / 15) * 1;
function lighthouse(kit: Kit): void {
  const [x, , z] = LIGHT;
  kit.near("stoneGrey").walls(circle(x, z, 4.4, 20), { from: 0.02, to: 1.5 });
  kit.far("stoneGrey").walls(circle(x, z, 4.4, 6), { from: 0, to: 1.5 });
  kit.near("concrete").box([x, 0.7, (QUAY + z) / 2 - 1.5], [2.2, 1.4, z - QUAY - 4], false);
  const bands: readonly [number, number, StuffName][] = [
    [1.5, 4.5, "white"],
    [4.5, 7.5, "red"],
    [7.5, 10.5, "white"],
    [10.5, 13.5, "red"],
    [13.5, 16.5, "white"],
  ];
  for (const [a, b, stuff] of bands) {
    const wall: P2[] = [
      [a, r(a)],
      [b, r(b)],
    ];
    kit.near(stuff).lathe([x, 0, z], wall, 20);
    if (stuff === "red")
      kit.far(stuff).lathe(
        [x, 0, z],
        wall.map(([h, q]): P2 => [h, q + 0.08]),
        4,
      );
  }
  kit.far("white").lathe(
    [x, 0, z],
    [
      [1.5, r(1.5)],
      [16.5, r(16.5)],
    ],
    4,
  );
  kit.near("teal").lathe(
    [x, 0, z],
    [
      [15.6, r(15.6) + 0.08],
      [16.2, r(16.2) + 0.08],
    ],
    20,
  );
  for (const y of [5.6, 11.6])
    pane(kit, { at: [x, y, z - r(y) + 0.02] }, 0.7, 1.1, { round: true });
  pane(kit, { at: [x, 1.5, z - 2.68] }, 1.1, 2.2, { glass: "teal", round: true });
  kit.near("steelDark").lathe(
    [x, 16.5, z],
    [
      [0, 1.7],
      [0, 2.7],
      [0.3, 2.7],
      [0.3, 1.5],
    ],
    20,
  );
  railing(kit, ring(circle(x, z, 2.6, 16), 16.8), 1.05, "lineDark", 1);
  kit.near("clear").walls(circle(x, z, 1.5, 12), { from: 16.8, to: 19, top: false });
  for (const [px, pz] of circle(x, z, 1.5, 6))
    kit.near("steelDark").box([px, 17.9, pz], [0.12, 2.2, 0.12], false);
  kit.far("lampWarm").walls(circle(x, z, 1.4, 4), { from: 16.5, to: 19, top: false });
  for (const level of ["near", "far"] as const)
    kit[level]("steelRed").lathe(
      [x, 19, z],
      [
        [0, 1.95],
        [0.25, 1.85],
        [1.4, 0.9],
        [1.9, 0.02],
      ],
      level === "near" ? 16 : 4,
    );
  mast(kit, [x, 20.8, z], 1.4);
}
const lantern: Moving = {
  build(kit) {
    const [x, , z] = LIGHT;
    kit.near("steelDark").box([x, 17.2, z], [0.5, 0.8, 0.5]);
    for (const s of [-1, 1]) {
      kit.near("lampWarm").box([x + s * 0.55, 17.9, z], [0.5, 0.8, 0.8]);
      kit.near("lineLampWarm").lamp([x + s * 0.95, 17.9, z], 0.3);
    }
  },
  move(m, now) {
    turned(m, "y", now.time * 0.9 + now.seed * 6, LIGHT);
  },
};

/** A bath duck as big as a tug. Nobody at the office will speak of it. */
const DUCK: V3 = [-39, 0, 12];
const duck: Moving = {
  build(kit) {
    const [x, , z] = DUCK;
    for (const level of ["near", "far"] as const) {
      const fine = level === "near";
      const [n, rows] = fine ? [16, 8] : [4, 2];
      ball(kit[level]("steelYellow"), [x, 1.6, z + 0.6], [3.4, 2.6, 4.2], n, rows, -0.55);
      ball(kit[level]("steelYellow"), [x, 5.3, z - 1.6], [2.1, 2.1, 2.1], n, rows);
      kit[level]("orange").box([x, 4.8, z - 3.9], [1.7, 0.6, 1.3]);
    }
    // Tail, wings, eyes with a light in each.
    ball(kit.near("steelYellow"), [x, 3.3, z + 4.2], [1.3, 1.4, 1.2], 8, 4);
    for (const s of [-1, 1]) {
      ball(kit.near("steelYellow"), [x + s * 3, 2.4, z + 1], [0.8, 1.2, 2.4], 10, 5);
      ball(kit.near("black"), [x + s * 0.95, 5.9, z - 3.3], [0.34, 0.45, 0.25], 8, 4);
      kit.fine("white").box([x + s * 0.95 - 0.08, 6.08, z - 3.56], [0.14, 0.14, 0.04]);
    }
    ball(kit.near("orange"), [x, 4.55, z - 3.7], [0.75, 0.3, 0.9], 10, 4);
  },
  move(m, now) {
    const t = now.time * 0.9 + now.seed * 5;
    turned(m, "z", 0.045 * Math.sin(t), DUCK);
    moved(m, 0, 0.18 * Math.sin(t * 1.7) - 0.1, 0);
  },
};

function yardThings(kit: Kit): void {
  vehicle(kit, { at: [4, 0, -16], yaw: Math.PI / 2 }, "teal", "truck");
  vehicle(kit, { at: [15, 0, -16.5], yaw: -Math.PI / 2 }, "white", "van");
  vehicle(kit, { at: [40, 0, -8], yaw: 0.3 }, "red", "car");
  // A forklift with a pallet on its fork.
  const [x, z] = [23, -2.5];
  kit.near("steelYellow").box([x, 0.9, z], [2.2, 1, 1.4]);
  kit.near("black").box([x + 0.7, 1.8, z], [0.8, 0.9, 1.2], false);
  kit.near("steelDark").box([x + 0.4, 2.7, z], [1.6, 0.1, 1.4]);
  for (const s of [-0.6, 0.6]) {
    kit.near("steelDark").box([x - 1.2, 1.5, z + s], [0.14, 2.8, 0.14], false);
    kit.near("steelDark").box([x + 1, 2.1, z + s], [0.1, 1.2, 0.1], false);
    kit.near("steelDark").box([x - 1.9, 0.4, z + s * 0.6], [1.3, 0.1, 0.16]);
    for (const dx of [-0.7, 0.7])
      kit.near("rubber").box([x + dx, 0.4, z + s * 1.2], [0.7, 0.7, 0.3]);
  }
  kit.near("wood").box([x - 1.95, 0.9, z], [1.2, 0.9, 1.2]);
  // Coils of rope, nets and a rowing boat upside down.
  for (const [cx, cz] of [
    [-20, 1],
    [27, 0.5],
    [-42, 0],
  ] as const)
    for (let i = 0; i < 3; i++)
      kit.fine("woodGrey").lathe(
        [cx, 0.05 + i * 0.12, cz],
        [
          [0, 0.7 - i * 0.08],
          [0.12, 0.62 - i * 0.08],
          [0.12, 0.38],
        ],
        10,
      );
  ball(kit.near("teal"), [-34, 0, -1.5], [2.4, 0.9, 1], 12, 4, 0);
  kit.fine("white").box([-34, 0.9, -1.5], [3.4, 0.08, 0.14]);
  mast(kit, [38, 0, -15], 11);
  for (const lx of [-20, 4, 34]) post(kit, [lx, 0, 1], 4.6);
}

export const harbour: Model = {
  item: "harbour",
  high: 39,
  ground: "paved",
  yard: [
    { kind: "water", ring: rect(0, (QUAY + 20) / 2, 96, 20 - QUAY) },
    { kind: "pier", ring: rect(0, 0, 96, 8) },
    { kind: "parking", ring: rect(9, -16.5, 22, 6) },
    { kind: "grass", ring: rect(42, -16, 9, 6) },
  ],
  trees: [
    [45, -16],
    [42, -18],
    [-18, -17.5],
  ],
  build(kit) {
    quay(kit);
    ship(kit);
    for (const x of CRANES) crane(kit, x);
    warehouse(kit);
    office(kit);
    lighthouse(kit);
    yardThings(kit);
  },
  moving: [
    ...hoist(CRANES[0], 0, "sheetRed"),
    ...hoist(CRANES[1], 0.37, "sheetGreen"),
    lantern,
    duck,
    flag([38, 10.8, -15], "teal", "white", 1.1),
  ],
  lamps: [
    { at: [-7, 20, 0], range: 34, color: [70, 56, 38] },
    { at: [15, 20, 0], range: 34, color: [70, 56, 38] },
    { at: [29, 3.6, -19], range: 14, color: [30, 21, 12] },
    { at: [43, 18, 13.5], range: 30, color: [50, 36, 18] },
  ],
};
