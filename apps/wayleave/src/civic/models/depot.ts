/** The two depots: trams in brick from 1905 under four round gables, buses under sheet metal from 1970. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, turned } from "../kit/model";
import { bench, bicycles, circle, figure, gate, rect, vehicle } from "../kit/parts";
import { picture, sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { darkness, pane } from "./care-parts";
import { ball, spline } from "./leisure";
import { archWindow } from "./power-parts";

// ---- Trams ----

/** Face of the tram hall, the middles of its four gates and the height where the round gables begin. */
const FRONT = -4;
const BAYS = [-16.5, -7.5, 1.5, 10.5] as const;
const [WEST, EAST, REAR, EAVES] = [-21, 15, 18, 8.6];
const MIDDLE = (WEST + EAST) / 2;
const OPEN = { wide: 5.6, spring: 4.6, top: 7.4 };
const TABLE: V3 = [21.8, 0, -9];

/** Half a ring over a bay, from +x to -x. */
const crown = (x: number, r: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = (i / n) * Math.PI;
    return [x + Math.cos(a) * r, EAVES + Math.sin(a) * r];
  });

function front(kit: Kit): void {
  // The wall is one drawing: along the foot round every gate, then back over the gables.
  const outline: P2[] = [[WEST, 0]];
  for (const x of BAYS)
    outline.push(...arch(x, 0, OPEN.wide, OPEN.spring, OPEN.top, 6).toReversed());
  outline.push([EAST, 0]);
  for (const x of BAYS.toReversed()) outline.push(...crown(x, 4.5, 14));
  kit.near("brick").plate(outline, [], [0, 0, FRONT], [1, 0, 0], [0, 1, 0], 0.5);
  for (const x of BAYS) {
    kit.far("brick").facing(
      [[x - 4.5, 0] as P2, [x + 4.5, 0] as P2, ...crown(x, 4.5, 4)].map(([u, y]): V3 => [
        u,
        y,
        FRONT - 0.2,
      ]),
      [0, 0, -1],
    );
    kit.far("sheetGreen").facing(
      arch(x, 0, OPEN.wide, OPEN.spring, OPEN.top, 3).map(([u, y]): V3 => [u, y, FRONT - 0.26]),
      [0, 0, -1],
    );
    // Stone round the arch, a fanlight in iron, a keystone.
    const fan = arch(x, OPEN.spring + 0.2, OPEN.wide, OPEN.spring + 0.2, OPEN.top, 8);
    kit.near("glassWarm").facing(
      fan.map(([u, y]): V3 => [u, y, FRONT + 0.05]),
      [0, 0, -1],
    );
    const ring = arch(x, OPEN.spring, OPEN.wide + 1, OPEN.spring, OPEN.top + 0.55, 8).slice(1, -1);
    kit.near("stone").bars(
      ring.map(([u, y]): V3 => [u, y - 0.04, FRONT - 0.3]),
      0.2,
      0.5,
    );
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      kit
        .near("steelDark")
        .bar(
          [x, OPEN.spring + 0.2, FRONT - 0.02],
          [x + Math.cos(a) * 2.75, OPEN.spring + 0.2 + Math.sin(a) * 2.6, FRONT - 0.02],
          0.09,
        );
    }
    kit.near("steelDark").box([x, OPEN.spring + 0.1, FRONT - 0.1], [OPEN.wide, 0.24, 0.2]);
    kit.near("stone").box([x, OPEN.top + 0.4, FRONT - 0.45], [0.6, 0.95, 0.3]);
    // Coping of the gable.
    kit.near("stone").bars(
      crown(x, 4.5, 14).map(([u, y]): V3 => [u, y, FRONT]),
      0.8,
      0.26,
    );
    for (const s of [-1, 1])
      kit.near("stoneGrey").box([x + s * 2.95, 0.5, FRONT - 0.35], [0.5, 1, 0.4], false);
  }
  // Piers with caps and balls between the gables.
  for (let i = 0; i <= 4; i++) {
    const x = WEST + i * 9;
    const px = Math.min(EAST - 0.5, Math.max(WEST + 0.5, x));
    kit.near("brick").box([px, 4.7, FRONT - 0.35], [1.1, 9.4, 0.45], false);
    kit.near("stone").box([px, 9.5, FRONT - 0.3], [1.4, 0.3, 0.8]);
    kit.near("teal").box([px, 8.4, FRONT - 0.4], [1.2, 0.55, 0.6]);
    ball(kit.near("stone"), [px, 10, FRONT - 0.3], [0.36, 0.36, 0.36], 8, 4);
  }
  for (const x of [BAYS[0], BAYS[3]]) {
    const at = (r: number, a: number): V3 => [
      x + Math.cos(a) * r,
      10.4 + Math.sin(a) * r,
      FRONT - 0.3,
    ];
    const round = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
    kit.near("glassWarm").facing(
      round.map((a) => at(1.25, a)),
      [0, 0, -1],
    );
    kit.near("stone").bars(
      [...round, 0].map((a) => at(1.35, a)),
      0.26,
      0.26,
    );
    for (const a of [0, Math.PI / 2])
      kit.fine("stone").bar(at(1.3, a), at(1.3, a + Math.PI), 0.1, 0.1);
  }
  kit.far("teal").facing(
    [
      [WEST, 8.1, FRONT - 0.3],
      [EAST, 8.1, FRONT - 0.3],
      [EAST, 8.7, FRONT - 0.3],
      [WEST, 8.7, FRONT - 0.3],
    ],
    [0, 0, -1],
  );
  // The name in the middle, a clock turret over it.
  kit.near("stone").box([MIDDLE, 9.5, FRONT - 0.5], [9.4, 2.3, 0.3]);
  sign(kit.near("sign"), "tram-depot", [MIDDLE, 9.5, FRONT - 0.67], 8.4, 2.05);
  kit.both("brick").box([MIDDLE, 12.6, FRONT + 0.2], [3, 4, 1.6]);
  kit.near("stone").box([MIDDLE, 14.75, FRONT + 0.2], [3.5, 0.3, 2.1]);
  sign(kit.near("sign"), "dial", [MIDDLE, 12.8, FRONT - 0.62], 2.3, 2.3);
  kit.near("black").box([MIDDLE, 13.2, FRONT - 0.68], [0.1, 0.85, 0.04]);
  kit.near("black").box([MIDDLE - 0.3, 12.8, FRONT - 0.68], [0.6, 0.12, 0.04]);
  kit.both("copper").lathe(
    [MIDDLE, 14.9, FRONT + 0.2],
    [
      [0, 2.1],
      [0.5, 1.7],
      [2.4, 0.04],
    ],
    4,
  );
  kit.near("gold").lathe(
    [MIDDLE, 17.3, FRONT + 0.2],
    [
      [0, 0.05],
      [0.2, 0.2],
      [0.4, 0.03],
      [1.1, 0.02],
    ],
    6,
  );
}

function hall(kit: Kit): void {
  darkness(kit, [WEST + 0.35, EAST - 0.35], [FRONT + 0.3, 14], 7.8, 4);
  for (const x of [WEST, EAST]) {
    const out = Math.sign(x - MIDDLE);
    for (const level of ["near", "far"] as const)
      kit[level]("brick").facing(
        [
          [x, 0, FRONT],
          [x, 0, REAR],
          [x, EAVES, REAR],
          [x, EAVES, FRONT],
        ],
        [out, 0, 0],
      );
    kit.near("teal").box([x + out * 0.06, 8.2, (FRONT + REAR) / 2], [0.14, 0.5, REAR - FRONT]);
    kit
      .near("stone")
      .box([x + out * 0.12, 8.6, (FRONT + REAR) / 2], [0.3, 0.3, REAR - FRONT + 0.4]);
    const yaw = out > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const z = FRONT + 3 + i * 5.4;
      archWindow(kit, [x, 2, z], 2.2, 4.6, yaw, i % 2 === 0);
      kit.near("brick").box([x + out * 0.2, 4, z + 2.7], [0.4, 8, 0.8], false);
    }
  }
  for (const x of BAYS) {
    // Barrel roofs of slate with a glazed ridge.
    for (const [level, n] of [
      ["near", 10],
      ["far", 4],
    ] as const) {
      kit[level]("slate").grid([
        crown(x, 4.4, n).map(([u, y]): V3 => [u, y - 0.15, FRONT + 0.1]),
        crown(x, 4.4, n).map(([u, y]): V3 => [u, y - 0.15, REAR]),
      ]);
      kit[level]("brick").facing(
        crown(x, 4.5, n).map(([u, y]): V3 => [u, y, REAR]),
        [0, 0, 1],
      );
    }
    kit.near("copper").box([x, EAVES + 4.35, 7.5], [1.8, 0.55, 17]);
    kit.near("glassWarm").box([x, EAVES + 4.35, 7.5], [1.86, 0.25, 16]);
    kit.near("zinc").box([x + 4.5, EAVES + 0.1, 7], [0.4, 0.2, REAR - FRONT - 0.3]);
    for (const level of ["near", "far"] as const)
      kit[level]("brick").facing(
        [
          [x - 4.5, 0, REAR],
          [x + 4.5, 0, REAR],
          [x + 4.5, EAVES, REAR],
          [x - 4.5, EAVES, REAR],
        ],
        [0, 0, 1],
      );
    pane(kit, { at: [x, 2.5, REAR], yaw: Math.PI }, 2.2, 3.4, { round: true });
  }
}

const roof = (z: number, w: number): V3[] =>
  Array.from({ length: 7 }, (_, i): V3 => {
    const a = (i / 6) * Math.PI;
    return [Math.cos(a) * w, 3.27 + Math.sin(a) * w * 0.35, z];
  });
/** A tram of 12 m along z, its middle on the ground; `home`: somebody has moved in. */
function tram(
  kit: Kit,
  at: V3,
  yaw: number,
  paint: StuffName,
  { home = false, far = true } = {},
): void {
  kit.at(at, yaw, (k) => {
    const s = k.near(paint);
    s.box([0, 1.25, 0], [2.4, 1.3, 11]);
    for (const e of [-1, 1]) {
      // Rounded ends with the lamp.
      k.near(paint).walls(
        [
          [-1.2, e * 5.5],
          [1.2, e * 5.5],
          [0.7, e * 6.2],
          [-0.7, e * 6.2],
        ],
        { from: 0.6, to: 1.9, bottom: true },
      );
      k.near("glass").walls(
        [
          [-1.15, e * 5.4],
          [1.15, e * 5.4],
          [0.65, e * 6.05],
          [-0.65, e * 6.05],
        ],
        { from: 1.9, to: 2.95, top: false },
      );
      k.near("lampWarm").box([0, 1.35, e * 6.24], [0.36, 0.36, 0.08]);
      k.near("steelDark").box([0, 0.45, e * 3.6], [2, 0.5, 2.2]);
      for (const w of [-0.6, 0.6])
        k.fine("steelDark").pipe(
          [
            [-0.85, 0.36, e * 3.6 + w],
            [0.85, 0.36, e * 3.6 + w],
          ],
          0.36,
          8,
        );
    }
    k.near("glassWarm").box([0, 2.42, 0], [2.3, 1.05, 10.9], false);
    for (let i = 0; i <= 7; i++)
      k.near("plaster").box([0, 2.42, -5.45 + i * 1.557], [2.4, 1.05, 0.22], false);
    k.near("plaster").box([0, 3.1, 0], [2.42, 0.34, 11.1]);
    k.near("teal").box([0, 1.95, 0], [2.46, 0.14, 11.04]);
    k.near("zinc").grid([roof(-6.15, 0.7), roof(-5.4, 1.24), roof(5.4, 1.24), roof(6.15, 0.7)]);
    k.near("zinc").facing(roof(-6.15, 0.7), [0, 0, -1]);
    k.near("zinc").facing(roof(6.15, 0.7), [0, 0, 1]);
    if (far) {
      k.far(paint).box([0, 1.25, 0], [2.4, 1.5, 12], false);
      k.far("plaster").box([0, 2.75, 0], [2.4, 1.5, 11.6], false);
    }
    if (!home) {
      k.near("lineDark").line(
        [
          [0, 3.7, 1],
          [0, 5.9, -2.6],
        ],
        0.04,
      );
      return;
    }
    // Flower boxes, curtains, a stove pipe and a door with a mat.
    for (const x of [-1, 1])
      for (let i = 0; i < 6; i++) {
        if (x < 0 && i === 3) continue;
        const z = -3.9 + i * 1.557;
        k.near("wood").box([x * 1.32, 1.85, z], [0.26, 0.24, 1.15]);
        for (let f = 0; f < 4; f++) {
          ball(k.fine("hedge"), [x * 1.34, 2.04, z - 0.4 + f * 0.27], [0.16, 0.14, 0.16], 5, 2);
          k.fine((["red", "yellow", "white", "orange"] as const)[(f + i) % 4]!).box(
            [x * 1.38, 2.17, z - 0.4 + f * 0.27],
            [0.11, 0.11, 0.11],
          );
        }
        for (const c of [-0.55, 0.55]) k.near("red").box([x * 1.17, 2.5, z + c], [0.03, 0.9, 0.24]);
      }
    k.near("steelDark").pipe(
      [
        [0.5, 3.5, 3.5],
        [0.5, 4.6, 3.5],
      ],
      0.14,
      8,
    );
    k.near("steelDark").lathe(
      [0.5, 4.6, 3.5],
      [
        [0, 0.34],
        [0.3, 0.02],
      ],
      8,
    );
    k.near("red").box([-1.24, 1.65, -0.7], [0.05, 2, 0.9]);
    k.near("wood").box([-1.6, 0.3, -0.7], [0.8, 0.14, 1.2]);
    k.fine("rust").box([-1.65, 0.39, -0.7], [0.5, 0.04, 0.8]);
  });
}

/** Two rails along a path on the ground. */
function rails(kit: Kit, path: readonly P2[], wide = 0.72): void {
  for (const s of [-wide, wide]) {
    const side = path.map((p, i): V3 => {
      const a = path[Math.max(0, i - 1)]!;
      const b = path[Math.min(path.length - 1, i + 1)]!;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] + ((b[1] - a[1]) / long) * s, 0.07, p[1] - ((b[0] - a[0]) / long) * s];
    });
    kit.near("steelDark").bars(side, 0.14, 0.08);
  }
}

function tramYard(kit: Kit): void {
  const mouth: P2 = [MIDDLE, -19];
  for (const x of BAYS) {
    rails(kit, spline([mouth, [MIDDLE + (x - MIDDLE) * 0.25, -16], [x, -9], [x, FRONT - 0.2]], 5));
    kit.near("lineDark").line(
      [
        [x, 5.9, FRONT - 0.3],
        [x, 5.9, -11],
        [MIDDLE, 5.9, -18],
      ],
      0.02,
    );
  }
  rails(kit, spline([mouth, [6, -16.5], [12, -11.5], [TABLE[0] - 4.6, TABLE[2]]], 5));
  rails(kit, spline([mouth, [-13, -18], [-23, -15.5], [-24.5, -11], [-24.5, 7]], 5));
  rails(kit, [
    [TABLE[0], TABLE[2] + 4.6],
    [TABLE[0], 17],
  ]);
  // Buffers.
  for (const [x, z] of [
    [-24.5, 7.4],
    [TABLE[0], 17.4],
  ] as const) {
    kit.near("steelRed").box([x, 0.7, z], [2.2, 0.35, 0.3]);
    for (const s of [-0.72, 0.72])
      kit.near("steelDark").box([x + s, 0.35, z], [0.2, 0.7, 0.3], false);
  }
  // Masts and the wires they hold.
  for (const [x, z] of [
    [-26.5, -18.5],
    [14, -18.5],
    [-19.5, -12],
    [15, -13],
  ] as const) {
    kit.near("steelGreen").box([x, 3.4, z], [0.24, 6.8, 0.24], false);
    kit.far("steelGreen").box([x, 3.4, z], [0.3, 6.8, 0.3], false);
    kit.near("teal").box([x, 1, z], [0.34, 0.6, 0.34]);
  }
  for (const [a, b] of [
    [
      [-26.5, 6.5, -18.5],
      [14, 6.5, -18.5],
    ],
    [
      [-19.5, 6.4, -12],
      [15, 6.4, -13],
    ],
    [
      [-19.5, 6.4, -12],
      [-26.5, 6.5, -18.5],
    ],
  ] as const)
    kit.near("lineDark").line([a, b], 0.025);
  kit.near("lineDark").line(
    [
      [-24.5, 5.9, 7],
      [-24.5, 5.9, -11],
      [-19.5, 6.4, -12],
    ],
    0.02,
  );
  // The turntable's pit.
  const [tx, , tz] = TABLE;
  kit.near("stoneGrey").lathe(
    TABLE,
    [
      [0, 5],
      [0.2, 5],
      [0.2, 4.6],
      [0.03, 4.55],
    ],
    28,
  );
  kit.near("black").flat(circle(tx, tz, 4.56, 28), 0.05);
  kit.far("stoneGrey").flat(circle(tx, tz, 4.8, 8), 0.1);
  tram(kit, [-24.5, 0, -2], 0, "teal");
  tram(kit, [TABLE[0], 0, 9], 0, "sheetRed", { home: true });
  tramHome(kit);
  gateHouse(kit);
  // Inside, behind the gates.
  tram(kit, [BAYS[0], 0, 4], 0, "teal", { far: false });
  tram(kit, [BAYS[2], 0, 5], 0, "teal", { far: false });
  tram(kit, [BAYS[3], 0, 3], 0, "sheetRed", { far: false });
  post(kit, [-27, 0, -12]);
  post(kit, [26.5, 0, -18]);
  post(kit, [17, 0, -2]);
}

/** A yard lamp with nothing to show from far. */
function post(kit: Kit, [x, y, z]: V3, high = 4.4): void {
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

/** What one needs who lives in a tram. */
function tramHome(kit: Kit): void {
  const x = TABLE[0];
  for (const z of [2.6, 16]) kit.near("woodGrey").box([x + 4.6, 1.2, z], [0.14, 2.4, 0.14], false);
  kit.near("lineWhite").line(
    [
      [x + 4.6, 2.35, 2.6],
      [x + 4.6, 2.1, 9],
      [x + 4.6, 2.35, 16],
    ],
    0.02,
  );
  (["white", "blue", "red", "white", "yellow", "teal"] as const).forEach((c, i) => {
    const z = 4.4 + i * 1.8;
    const y = 2.12 + Math.abs(z - 9) * 0.03;
    kit.fine(c).box([x + 4.6, y - 0.4, z], [0.04, 0.75 - (i % 2) * 0.25, 0.7]);
  });
  // A chair, a table with a pot, a letter box and a cat on the step.
  const [cx, cz] = [x - 3.4, 11];
  kit.fine("white").box([cx, 0.7, cz], [0.9, 0.06, 0.9]);
  kit.fine("steelDark").box([cx, 0.35, cz], [0.1, 0.7, 0.1], false);
  kit.fine("teal").lathe(
    [cx, 0.73, cz],
    [
      [0, 0.12],
      [0.2, 0.17],
      [0.32, 0.08],
    ],
    8,
  );
  kit.fine("red").box([cx, 0.45, cz + 1.1], [0.6, 0.08, 0.6]);
  kit.fine("red").box([cx, 0.85, cz + 1.4], [0.6, 0.7, 0.08]);
  kit.near("yellow").box([x - 2.4, 1.1, 5.6], [0.34, 0.4, 0.5]);
  kit.fine("woodGrey").box([x - 2.4, 0.45, 5.6], [0.1, 0.9, 0.1], false);
  ball(kit.fine("black"), [x - 1.6, 0.55, 8.1], [0.22, 0.18, 0.34], 7, 3);
  ball(kit.fine("black"), [x - 1.6, 0.78, 7.82], [0.15, 0.14, 0.14], 6, 3);
  for (const s of [-0.08, 0.08])
    kit.fine("black").box([x - 1.6 + s, 0.94, 7.82], [0.06, 0.1, 0.04]);
}

/** The inspector's little house in the corner at the back. */
function gateHouse(kit: Kit): void {
  const house = rect(-24.6, 14, 5.6, 7);
  kit.near("brick").walls(house, { from: 0, to: 3.8, top: false });
  kit.far("brick").walls(house, { from: 0, to: 3.8, top: false });
  kit.near("teal").walls(rect(-24.6, 14, 5.72, 7.12), { from: 3.1, to: 3.45, top: false });
  kit.both("slate").walls(rect(-24.6, 14, 6.4, 7.8), {
    from: 3.8,
    to: 6.2,
    into: rect(-24.6, 14, 0.2, 3),
    top: true,
  });
  pane(kit, { at: [-25.8, 1, 10.5] }, 1.2, 1.7);
  pane(kit, { at: [-23.6, 0, 10.5] }, 1.1, 2.4, { glass: "teal", round: true });
  for (const z of [12.4, 15.6]) pane(kit, { at: [-21.8, 1, z], yaw: -Math.PI / 2 }, 1.1, 1.7);
}

const turntable: Moving = {
  build(kit) {
    const [x, , z] = TABLE;
    kit.near("steelDark").lathe(
      TABLE,
      [
        [0.04, 4.45],
        [0.16, 4.45],
        [0.16, 0.02],
      ],
      28,
    );
    kit.far("steelDark").flat(circle(x, z, 4.45, 8), 0.14);
    for (let i = -8; i <= 8; i += 1)
      kit.fine("wood").box([x + i * 0.5, 0.18, z], [0.36, 0.03, 2.4]);
    for (const s of [-0.72, 0.72]) kit.near("steel").box([x, 0.24, z + s], [8.8, 0.09, 0.14]);
    railingBar(kit, x, z);
    // A works wagon with a ladder for the wires.
    kit.near("steelYellow").box([x, 0.85, z], [3.2, 0.9, 1.9]);
    kit.near("steelDark").box([x, 0.42, z], [2.6, 0.3, 1.5]);
    for (const dx of [-0.6, 0.6])
      for (const dz of [-0.6, 0.6])
        kit.near("steelYellow").box([x + dx, 2.6, z + dz], [0.14, 2.6, 0.14], false);
    kit.near("steelYellow").box([x, 3.95, z], [1.7, 0.14, 1.7]);
    kit.fine("lineYellow").line(
      [
        [x - 0.6, 3.9, z - 0.6],
        [x + 0.6, 2.4, z - 0.6],
        [x - 0.6, 1.3, z - 0.6],
      ],
      0.04,
    );
  },
  move(m, now) {
    turned(m, "y", (now.time * 0.12 + now.seed * 6.28) % 6.2832, TABLE);
  },
};
/** The handle to push it round by. */
function railingBar(kit: Kit, x: number, z: number): void {
  for (const s of [-1, 1]) {
    kit.near("steelRed").box([x + s * 4.1, 0.65, z + 1.6], [0.14, 1, 0.14], false);
    kit.near("steelRed").box([x + s * 4.1, 1.15, z + 1.6], [0.6, 0.12, 0.12]);
  }
}

export const tramDepot: Model = {
  item: "tram-depot",
  high: 18.5,
  ground: "paved",
  yard: [
    { kind: "rail", ring: rect(TABLE[0], 8, 3.4, 20) },
    { kind: "grass", ring: rect(25.6, 10, 4.4, 18) },
    { kind: "rail", ring: rect(-24.5, -2, 3.2, 19) },
  ],
  trees: [
    [25.5, -1],
    [-26, 4],
    [25.8, 17.5],
  ],
  build(kit) {
    front(kit);
    hall(kit);
    tramYard(kit);
  },
  moving: [
    ...BAYS.map((x) => gate([x, 0, FRONT + 0.12], OPEN.wide, OPEN.spring, "sheetGreen")),
    turntable,
  ],
  gates: BAYS.map((x) => ({ at: [x, FRONT] as P2, way: [0, -1] as P2 })),
  smoke: [{ at: [TABLE[0] + 0.5, 5, 12.5], kind: "smoke", rate: 0.8, up: 0.8 }],
  lamps: [
    { at: [-12, 6, -8], range: 22, color: [38, 28, 17] },
    { at: [6, 6, -8], range: 22, color: [38, 28, 17] },
    { at: [18, 3, 9], range: 10, color: [28, 16, 8] },
  ],
};

// ---- Buses ----

const FACE = -4;
const DOORS = [-18.75, -10.25, -1.75, 6.75] as const;
const [LEFT, RIGHT, END, WALL] = [-23, 11, 18, 7];
const DOOR = { wide: 5.8, high: 4.8 };
/** The stop where they all come at once. */
const LANE = 19.5;

/** A bus of 11 m along z, looking to -z. */
function bus(kit: Kit, at: V3, paint: StuffName, far = true): void {
  kit.at(at, 0, (k) => {
    k.near(paint).box([0, 1.1, 0], [2.5, 1.3, 11]);
    k.near("plasterWhite").box([0, 3.05, 0], [2.5, 0.4, 11], false);
    // From far: its colour below and a pale lid.
    if (far) {
      k.far(paint).box([0, 1.4, 0], [2.5, 2.4, 11], false);
      k.far("plasterWhite").flat(rect(0, 0, 2.5, 11), 3.25);
    }
    k.near("glass").box([0, 2.3, 0], [2.42, 1.1, 10.9], false);
    for (let i = 0; i <= 6; i++)
      k.near(paint).box([0, 2.3, -4.9 + i * 1.73], [2.5, 1.1, 0.18], false);
    k.near(paint).box([0, 2.3, 5.2], [2.5, 1.1, 0.6], false);
    k.near("teal").box([0, 1.55, 0], [2.54, 0.2, 11.04]);
    k.near("sheetWhite").box([0, 3.42, 1], [1.8, 0.36, 4]);
    k.near("black").box([0, 2.98, -5.52], [1.9, 0.34, 0.04]);
    k.near("lampWarm").box([0, 2.98, -5.55], [1.3, 0.18, 0.03]);
    k.near("steelDark").box([0, 0.55, -5.56], [2.5, 0.35, 0.14]);
    for (const x of [-1, 1]) {
      k.near("lampWhite").box([x * 0.85, 0.95, -5.52], [0.38, 0.2, 0.05]);
      k.near("lampRed").box([x * 1, 1.2, 5.52], [0.22, 0.4, 0.05]);
      k.fine("steelDark").bar([x * 1.25, 2.7, -5.3], [x * 1.55, 2.4, -5.75], 0.07);
      k.fine("black").box([x * 1.56, 2.2, -5.78], [0.16, 0.45, 0.1]);
      for (const z of [-3.5, 3.4]) {
        k.near("rubber").pipe(
          [
            [x * 1.02, 0.5, z],
            [x * 1.3, 0.5, z],
          ],
          0.5,
          12,
        );
        const face = circle(0, 0, 0.48, 12).map(([y, w]): V3 => [x * 1.3, 0.5 + y, z + w]);
        k.near("rubber").facing(face, [x, 0, 0]);
        k.fine("chrome").facing(
          face.map(([, y, w]): V3 => [x * 1.31, 0.5 + (y - 0.5) * 0.5, z + (w - z) * 0.5]),
          [x, 0, 0],
        );
      }
    }
    // Doors on the side of the kerb.
    for (const z of [-4.3, 0.9]) {
      k.near("steelDark").box([1.27, 1.6, z], [0.04, 2.35, 1.3]);
      k.fine("glassWarm").box([1.3, 1.9, z], [0.02, 1.4, 0.45]);
    }
  });
}

function sawHall(kit: Kit): void {
  darkness(kit, [LEFT + 0.35, RIGHT - 0.35], [FACE + 0.3, 11], 6, 4);
  // The front: piers between the gates, a beam above them.
  const edges = [LEFT, ...DOORS.flatMap((x) => [x - DOOR.wide / 2, x + DOOR.wide / 2]), RIGHT];
  for (let i = 0; i < edges.length; i += 2) {
    const [a, b] = [edges[i]!, edges[i + 1]!];
    kit.near("sheetWhite").box([(a + b) / 2, DOOR.high / 2, FACE], [b - a, DOOR.high, 0.5], false);
    for (const s of [0.55, 1.25])
      kit
        .near(s < 1 ? "steelYellow" : "black")
        .box([(a + b) / 2, s, FACE - 0.27], [Math.min(b - a, 0.9), 0.7, 0.04]);
  }
  for (const level of ["near", "far"] as const)
    kit[level]("sheetWhite").box(
      [(LEFT + RIGHT) / 2, (DOOR.high + WALL) / 2, FACE],
      [RIGHT - LEFT, WALL - DOOR.high, 0.5],
    );
  kit.far("sheetWhite").facing(
    [
      [LEFT, 0, FACE],
      [RIGHT, 0, FACE],
      [RIGHT, DOOR.high, FACE],
      [LEFT, DOOR.high, FACE],
    ],
    [0, 0, -1],
  );
  for (const x of DOORS) {
    kit.far("sheetBlue").facing(
      [
        [x - DOOR.wide / 2, 0, FACE - 0.06],
        [x + DOOR.wide / 2, 0, FACE - 0.06],
        [x + DOOR.wide / 2, DOOR.high, FACE - 0.06],
        [x - DOOR.wide / 2, DOOR.high, FACE - 0.06],
      ],
      [0, 0, -1],
    );
    kit.near("steelDark").box([x, DOOR.high + 0.14, FACE - 0.32], [DOOR.wide + 0.3, 0.28, 0.24]);
    kit.near("lampWhite").box([x, DOOR.high + 0.45, FACE - 0.34], [0.8, 0.16, 0.14]);
  }
  kit
    .both("teal")
    .box([(LEFT + RIGHT) / 2, WALL - 0.16, FACE - 0.1], [RIGHT - LEFT + 0.2, 0.34, 0.44]);
  sign(kit.near("sign"), "bus-depot", [(LEFT + RIGHT) / 2, 5.98, FACE - 0.34], 7, 1.5);
  // Numbers of the bays, painted as stripes: one, two, three, four.
  DOORS.forEach((x, i) => {
    for (let k = 0; k <= i; k++)
      kit.near("teal").box([x + 2 - k * 0.32, 5.8, FACE - 0.28], [0.18, 0.8, 0.04]);
  });
  // Side and back walls, with a strip of windows.
  for (const level of ["near", "far"] as const) {
    const s = kit[level]("sheet");
    for (const [x, out] of [
      [LEFT, -1],
      [RIGHT, 1],
    ] as const)
      s.facing(
        [
          [x, 0, FACE],
          [x, 0, END],
          [x, WALL, END],
          [x, WALL, FACE],
        ],
        [out, 0, 0],
      );
    s.facing(
      [
        [LEFT, 0, END],
        [RIGHT, 0, END],
        [RIGHT, WALL, END],
        [LEFT, WALL, END],
      ],
      [0, 0, 1],
    );
  }
  for (let z = FACE + 2.8; z < END; z += 5.5)
    for (const [x, out] of [
      [LEFT, -1],
      [RIGHT, 1],
    ] as const) {
      kit.near("glassWarm").box([x + out * 0.04, 5.2, z], [0.06, 1.1, 3.6]);
      kit.near("steelDark").box([x + out * 0.1, 3.5, z + 2.7], [0.2, 7, 0.24], false);
    }
  for (let x = LEFT + 4; x < RIGHT; x += 6.5)
    kit.near("glassWarm").box([x, 4.6, END + 0.04], [3.6, 1.2, 0.06]);
  // Four teeth: glass to the street, the sheet falling away behind.
  const n = 4;
  const deep = (END - FACE) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [FACE + i * deep, FACE + (i + 1) * deep];
    const top = WALL + 2.8;
    for (const level of ["near", "far"] as const) {
      kit[level]("zinc").facing(
        [
          [LEFT, top, a],
          [RIGHT, top, a],
          [RIGHT, WALL, b],
          [LEFT, WALL, b],
        ],
        [0, 1, 1],
      );
      kit[level](level === "near" ? "glassWarm" : "glass").facing(
        [
          [LEFT, WALL, a],
          [RIGHT, WALL, a],
          [RIGHT, top, a],
          [LEFT, top, a],
        ],
        [0, 0, -1],
      );
      for (const [x, out] of [
        [LEFT, -1],
        [RIGHT, 1],
      ] as const)
        kit[level]("sheet").facing(
          [
            [x, WALL, a],
            [x, WALL, b],
            [x, top, a],
          ],
          [out, 0, 0],
        );
    }
    kit
      .near("sheetWhite")
      .box([(LEFT + RIGHT) / 2, top + 0.05, a + 0.05], [RIGHT - LEFT + 0.3, 0.24, 0.4]);
    for (let x = LEFT; x <= RIGHT + 0.1; x += (RIGHT - LEFT) / 12)
      kit.near("steelDark").box([x, WALL + 1.4, a - 0.05], [0.12, 2.8, 0.08], false);
  }
  // A small chimney and a vent or two.
  for (const [x, z] of [
    [-20, 14],
    [7, 9],
  ] as const) {
    kit.near("zinc").lathe(
      [x, 7.4, z],
      [
        [0, 0.34],
        [3, 0.34],
        [3, 0.62],
        [3.4, 0.05],
      ],
      9,
    );
  }
}

function office(kit: Kit): void {
  const [x, z, w, d] = [13.8, 1, 5, 9.6] as const;
  const house = rect(x, z, w, d);
  kit.near("concreteDark").walls(rect(x, z, w + 0.2, d + 0.2), { from: 0, to: 0.6 });
  kit.near("slabFront").walls(house, { from: 0.6, to: 7.2, top: false });
  kit.far("slabFront").walls(house, { from: 0, to: 7.2, top: false });
  kit.both("gravel").flat(house, 7.2);
  kit.near("concrete").walls(rect(x, z, w + 0.5, d + 0.5), { from: 6.9, to: 7.6 });
  kit.near("teal").walls(rect(x, z, w + 0.16, d + 0.16), { from: 3.55, to: 3.95, top: false });
  kit.near("glassWarm").box([x - 0.8, 1.4, z - d / 2 - 0.04], [1.1, 2.3, 0.06]);
  kit.near("concrete").box([x - 0.8, 2.75, z - d / 2 - 0.5], [2, 0.16, 1]);
  picture(kit.near("picture"), "bus", [
    [x + 1.9, 2.5, z - d / 2 - 0.08],
    [x + 1.9, 1, z - d / 2 - 0.08],
    [x + 0.4, 1, z - d / 2 - 0.08],
    [x + 0.4, 2.5, z - d / 2 - 0.08],
  ]);
  // The radio to the buses.
  kit.near("lineGrey").line(
    [
      [x + 1, 7.2, z + 3],
      [x + 1, 11.6, z + 3],
    ],
    0.06,
  );
  kit.fine("lineRed").lamp([x + 1, 11.7, z + 3], 0.18);
  kit.near("sheetWhite").box([x - 0.6, 7.8, z - 1], [1.8, 1, 1.4], false);
}

function pumps(kit: Kit): void {
  const [x, z] = [13.8, -13];
  for (const dx of [-2, 2]) kit.near("steelWhite").box([x + dx, 2.6, z], [0.3, 5.2, 0.3], false);
  for (const level of ["near", "far"] as const) {
    kit[level]("sheetWhite").box([x, 5.4, z], [5.4, 0.5, 7]);
    kit[level]("teal").box([x, 5.4, z], [5.5, 0.22, 7.1]);
  }
  kit.near("lampWhite").box([x, 5.12, z], [1.6, 0.06, 3]);
  kit.near("concrete").box([x, 0.12, z], [1.4, 0.24, 4.4], false);
  for (const dz of [-1.2, 1.2]) {
    kit.near("steelRed").box([x, 1.1, z + dz], [0.8, 1.7, 0.6], false);
    kit.near("white").box([x, 2.15, z + dz], [0.86, 0.4, 0.66]);
    for (const s of [-1, 1]) {
      kit.fine("glassWhite").box([x + s * 0.41, 1.55, z + dz], [0.02, 0.4, 0.4]);
      kit.fine("lineDark").line(
        [
          [x + s * 0.42, 1.3, z + dz + 0.2],
          [x + s * 0.75, 0.5, z + dz + 0.3],
          [x + s * 0.5, 1.05, z + dz - 0.2],
        ],
        0.035,
      );
    }
  }
}

const BRUSHES: readonly V3[] = [
  [12.6, 0.3, 13],
  [15.4, 0.3, 13],
];
/** A brush of bristles in rows around an upright axle. */
const brush = ([x, y, z]: V3, way: number): Moving => ({
  build(kit) {
    kit.near("steelDark").box([x, y + 2, z], [0.14, 4, 0.14], false);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      for (const [from, to, stuff] of [
        [0.2, 1.4, "blue"],
        [1.4, 2.6, "white"],
        [2.6, 3.8, "blue"],
      ] as const)
        kit
          .near(stuff)
          .bar(
            [x, y + (from + to) / 2, z],
            [x + Math.cos(a) * 0.85, y + (from + to) / 2, z + Math.sin(a) * 0.85],
            0.14,
            to - from - 0.08,
            true,
          );
    }
  },
  move(m, now) {
    turned(m, "y", (now.time * 2.6 * way) % 6.2832, [x, y, z]);
  },
});

function washPortal(kit: Kit): void {
  for (const level of ["near", "far"] as const) {
    for (const x of [11.6, 16.4]) kit[level]("steelBlue").box([x, 2.5, 13], [0.4, 5, 1], false);
    kit[level]("steelBlue").box([14, 5.1, 13], [5.3, 0.5, 1.1]);
  }
  sign(kit.near("sign"), "exit", [14, 5.1, 12.42], 1.6, 0.4);
  kit.fine("lampRed").box([11.6, 4.2, 12.45], [0.24, 0.24, 0.08]);
  kit.fine("lineGrey").line(
    [
      [11.6, 4.4, 13],
      [13, 4.4, 13],
      [13.2, 3.6, 13.4],
    ],
    0.04,
  );
  // Foam that has got out.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const r = 0.25 + (i % 4) * 0.09;
    ball(
      kit.fine("foam"),
      [14 + Math.cos(a) * (0.6 + (i % 5) * 0.4), 0.05, 13 + Math.sin(a) * (1 + (i % 3) * 0.8)],
      [r, r * 0.7, r],
      6,
      2,
      0,
    );
  }
}

/** Three buses at once, and one person who waited for any of them. */
function stop(kit: Kit): void {
  (["red", "red", "red"] as const).forEach((paint, i) =>
    bus(kit, [LANE, 0, -12.6 + i * 11.7], paint),
  );
  kit.near("concrete").box([22.4, 0.08, -2], [2.4, 0.16, 35], false);
  // The shelter and its sign.
  for (const z of [-15.4, -11.4])
    kit.near("steelDark").box([23.4, 1.35, z], [0.12, 2.7, 0.12], false);
  kit.near("clear").box([23.45, 1.5, -13.4], [0.06, 2, 4]);
  kit.near("teal").box([22.7, 2.78, -13.4], [2, 0.14, 4.4]);
  bench(kit, { at: [23, 0.16, -13.4], yaw: Math.PI / 2 });
  kit.near("steelDark").box([21.8, 1.5, -18.2], [0.1, 3, 0.1], false);
  picture(kit.near("picture"), "bus", [
    [22.2, 3.7, -18.2],
    [22.2, 2.9, -18.2],
    [21.4, 2.9, -18.2],
    [21.4, 3.7, -18.2],
  ]);
  figure(kit, { at: [21.7, 0.16, -14], yaw: Math.PI / 2 }, "yellow", "blue");
  kit.fine("rust").box([22.1, 0.4, -14.5], [0.4, 0.5, 0.25]);
}

function busYard(kit: Kit): void {
  // Lines on the ground, one lane to each gate, with an arrow.
  for (const x of DOORS) {
    for (const s of [-3.4, 3.4])
      for (let z = -18; z < -5; z += 3) kit.near("white").flat(rect(x + s, z, 0.16, 1.8), 0.06);
    kit.near("steelYellow").flat(rect(x, -12, 0.3, 3), 0.06);
    kit.near("steelYellow").flat(
      [
        [x - 0.8, -13.5],
        [x, -15],
        [x + 0.8, -13.5],
      ],
      0.06,
    );
  }
  for (const [x, z, n] of [
    [-22, -5.2, 4],
    [-20.8, -5.2, 2],
    [-14.5, -5.1, 3],
  ] as const)
    for (let i = 0; i < n; i++)
      kit.fine("rubber").lathe(
        [x, i * 0.34, z],
        [
          [0, 0.2],
          [0, 0.55],
          [0.3, 0.55],
          [0.3, 0.2],
        ],
        10,
      );
  for (const [x, z, stuff] of [
    [-6.4, -5, "steelBlue"],
    [-5.6, -5.2, "steelRed"],
    [2.5, -5, "steelBlue"],
  ] as const)
    kit.near(stuff).lathe(
      [x, 0, z],
      [
        [0, 0.36],
        [0.95, 0.36],
        [0.95, 0.02],
      ],
      9,
    );
  bicycles(kit, { at: [-21.2, 0, -18.6] }, 5);
  vehicle(kit, { at: [13.8, 0, 7.6 + 1.6], yaw: Math.PI / 2 }, "steelOrange", "car");
  post(kit, [-23, 0, -12], 5.5);
  post(kit, [-6, 0, -19], 5.5);
  post(kit, [10.6, 0, -19], 5.5);
}

export const busDepot: Model = {
  item: "bus-depot",
  high: 11.8,
  ground: "paved",
  yard: [
    { kind: "runway", ring: rect(-6, -12, 34, 16) },
    { kind: "parking", ring: rect(LANE, -1, 3.4, 38) },
    { kind: "water", ring: rect(14, 13, 3.6, 3) },
  ],
  trees: [
    [22.5, 18],
    [22.5, 4],
  ],
  build(kit) {
    sawHall(kit);
    office(kit);
    pumps(kit);
    washPortal(kit);
    stop(kit);
    busYard(kit);
    for (const x of [DOORS[0], DOORS[1], DOORS[3]]) bus(kit, [x, 0, 3.6], "red", false);
  },
  moving: [
    ...DOORS.map((x) => gate([x, 0, FACE + 0.12], DOOR.wide, DOOR.high, "sheetBlue")),
    brush(BRUSHES[0]!, 1),
    brush(BRUSHES[1]!, -1),
  ],
  gates: DOORS.map((x) => ({ at: [x, FACE] as P2, way: [0, -1] as P2 })),
  lamps: [
    { at: [-14, 6, -7], range: 22, color: [40, 34, 24] },
    { at: [3, 6, -7], range: 22, color: [40, 34, 24] },
    { at: [13.8, 4.6, -13], range: 14, color: [30, 30, 28] },
    { at: [22.6, 2.6, -13.4], range: 8, color: [20, 16, 10] },
  ],
};
