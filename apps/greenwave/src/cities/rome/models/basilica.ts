/**
 * St Peter's: Maderno's front at the end of the Via della Conciliazione, the body of the church behind it as the
 * map has it, the two small domes and the great one.
 */
import { Kit, type Model } from "@vektor/hudson/landmarks/model";
import { arch, type P2, rect, type V3 } from "@vektor/shell/shape";
import { balustrade, group, opening } from "../../paris/models/parts";

type Stuff = Parameters<Kit["near"]>[0];
const TURN = Math.PI * 2;
/** Behind the front, metres: the axis of the great dome. */
const DOME = 136.5;
/** The dome stands so much higher than the map's ground would let one see. */
const LIFT = 4;
/** And is so much larger: it is the one thing that all of Rome knows. */
const GROWN = 1.12;
/** The walls of the church, from the map: x to the south, z from the front to the west. */
const BODY: readonly P2[] = [
  [-38.5, 18.5],
  [38.5, 18.5],
  [38.5, 36.5],
  [38.5, 57.5],
  [48.5, 57.5],
  [49.5, 72.5],
  [51.5, 74.5],
  [53.5, 93.5],
  [52.5, 102.5],
  [57.5, 107.5],
  [63.5, 118.5],
  [74.5, 124.5],
  [78.5, 134.5],
  [78.5, 139.5],
  [73.5, 148.5],
  [63.5, 153.5],
  [57.5, 168.5],
  [53.5, 177.5],
  [54.5, 190.5],
  [33.5, 190.5],
  [20.5, 202.5],
  [9.5, 214.5],
  [2.5, 217.5],
  [-4.5, 216.5],
  [-11.5, 213.5],
  [-21.5, 203.5],
  [-31.5, 193.5],
  [-41.5, 191.5],
  [-54.5, 195.5],
  [-54.5, 178.5],
  [-55.5, 169.5],
  [-62.5, 159.5],
  [-73.5, 149.5],
  [-78.5, 139.5],
  [-74.5, 126.5],
  [-61.5, 117.5],
  [-54.5, 105.5],
  [-50.5, 95.5],
  [-53.5, 85.5],
  [-48.5, 84.5],
  [-49.5, 62.5],
  [-38.5, 61.5],
];

/** A flat panel on the front, facing the square. */
function panel(
  kit: Kit,
  stuff: Stuff,
  x: number,
  y: number,
  w: number,
  h: number,
  z: number,
): void {
  kit.near(stuff).face([
    [x + w / 2, y, z],
    [x - w / 2, y, z],
    [x - w / 2, y + h, z],
    [x + w / 2, y + h, z],
  ]);
}
/** A moulding along the front. */
function ledge(
  kit: Kit,
  stuff: Stuff,
  x: number,
  y: number,
  w: number,
  h: number,
  out: number,
): void {
  kit.near(stuff).box([x, y + h / 2, (1 - out) / 2], [w, h, out + 1]);
}
function pediment(kit: Kit, x: number, y: number, w: number, h: number, round: boolean): void {
  const stone = kit.near("floodStone");
  const points: P2[] = round
    ? Array.from({ length: 7 }, (_, i): P2 => {
        const u = i / 3 - 1;
        return [x + (u * w) / 2, y + h * (1 - u * u)];
      })
    : [
        [x - w / 2, y],
        [x, y + h],
        [x + w / 2, y],
      ];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    stone.bar([a[0], a[1], -0.45], [b[0], b[1], -0.45], 0.9, 0.35);
  }
  stone.bar([x - w / 2 - 0.2, y, -0.45], [x + w / 2 + 0.2, y, -0.45], 0.9, 0.35, true);
}

/** Ground floor: [middle, width, top, round]. */
const DOORS = [
  [0, 7, 12.5, false],
  [10, 4.6, 11.5, true],
  [18.25, 4.6, 9.5, false],
  [27.25, 4.8, 12, true],
  [36.6, 3.8, 9.5, false],
  [49.2, 8, 15, true],
] as const;
/** Loggia: [middle, width, foot, top]. */
const LOGGIA = [
  [0, 5.6, 16.5, 26],
  [10, 4, 17, 25],
  [18.25, 4.2, 17, 25],
  [27.25, 4, 17, 25],
  [36.6, 3.6, 17, 24.5],
  [49.2, 5, 19, 26],
] as const;
const ATTIC = [0, 10, 18.25, 27.25, 36.6] as const;
/** Each on both sides of the axis. */
const both = <T extends readonly [number, ...(number | boolean)[]]>(list: readonly T[]): T[] =>
  list.flatMap((o) => (o[0] ? [o, [-o[0], ...o.slice(1)] as unknown as T] : [o]));

/** A giant column, half in the wall, with its shadow beside it. */
function column(kit: Kit, x: number, z: number): void {
  kit.near("floodStone").box([x, 1.3, z], [3.9, 2.6, 3.4]);
  kit.near("floodStone").lathe(
    [x, 2.6, z],
    [
      [0, 1.95],
      [0.5, 1.9],
      [1, 1.52],
      [9, 1.55],
      [22.6, 1.32],
      [22.8, 1.45],
    ],
    14,
  );
  // The capital: rows of leaves, one brighter than the other.
  kit.near("floodStoneMid").lathe(
    [x, 25.4, z],
    [
      [0, 1.4],
      [0.9, 1.75],
    ],
    14,
  );
  kit.near("floodStone").lathe(
    [x, 25.4, z],
    [
      [0.9, 1.55],
      [2.1, 2.05],
    ],
    14,
  );
  kit.near("floodCream").box([x, 27.75, z], [4.2, 0.5, 4.2]);
  panel(kit, "floodStoneDim", x + 2.25, 2.6, 0.9, 24.6, -0.02);
}

function front(kit: Kit): void {
  const wall: P2[] = rect(0, 22, 115, 44);
  const holes: P2[][] = [
    ...both(DOORS).map(([x, w, top, round]) =>
      round
        ? opening(x, 0, w, top, 5)
        : arch(x, 0, w, top, top, 1)
            .filter((_, i) => i < 2)
            .concat([
              [x - w / 2, top],
              [x - w / 2, 0],
            ]),
    ),
    ...both(LOGGIA).map(([x, w, foot, top]) => [
      [x - w / 2, foot] as P2,
      [x + w / 2, foot] as P2,
      [x + w / 2, top] as P2,
      [x - w / 2, top] as P2,
    ]),
    ...ATTIC.flatMap((x) => (x ? [x, -x] : [x])).map((x) => rect(x, 38.4, 3.2, 5.4)),
  ];
  kit.near("floodCream").plate(wall, holes, [0, 0, 1], [1, 0, 0], [0, 1, 0], 2);
  // The base under it, in the shade.
  kit.near("floodStoneMid").box([0, -5, 1], [115, 10, 2]);
  // Behind the openings: the dark of the portico, lit from within at the doors.
  kit.near("floodStoneDim").face([
    [57, -8, 3.6],
    [-57, -8, 3.6],
    [-57, 43, 3.6],
    [57, 43, 3.6],
  ]);
  for (const [x, w, top] of both(DOORS)) {
    panel(kit, "archGlow", x, 0, w * 0.62, top * 0.66, 3.5);
    // A lintel on two small columns in front of the light.
    for (const s of [-1, 1])
      kit.near("floodStoneMid").box([x + s * w * 0.36, top * 0.34, 2.6], [0.55, top * 0.68, 0.55]);
    kit.near("floodStoneMid").box([x, top * 0.69, 2.6], [w, 0.6, 0.7]);
  }
  for (const [x, w, foot, top] of both(LOGGIA)) {
    const lit = Math.abs(x) === 18.25 || Math.abs(x) === 36.6;
    panel(
      kit,
      lit ? "warmWindow" : "floodStoneDim",
      x,
      foot + 0.4,
      w * 0.6,
      (top - foot) * 0.72,
      2.6,
    );
    const stone = kit.near("floodStone");
    for (const s of [-1, 1])
      stone.box([x + s * (w / 2 + 0.25), (foot + top) / 2, -0.25], [0.5, top - foot, 0.5]);
    pediment(kit, x, top + 0.35, w + 1.3, x ? 1.3 : 1.7, x !== 0 && Math.abs(x) % 9 > 3);
    // The balcony.
    kit.near("floodStone").box([x, foot - 0.25, -0.6], [w + 1.6, 0.5, 1.6]);
    kit.near("floodStoneDim").box([x, foot - 0.85, -0.3], [w + 0.8, 0.7, 0.7]);
    kit.near("floodStone").box([x, foot + 1.35, -1.25], [w + 1.4, 0.22, 0.25]);
    for (let i = 0; i <= 6; i++)
      kit
        .near("floodStone")
        .box([x + (i / 6 - 0.5) * (w + 1.1), foot + 0.65, -1.25], [0.22, 1.3, 0.22]);
  }
  for (const x of ATTIC.flatMap((v) => (v ? [v, -v] : [v]))) {
    panel(kit, "floodStoneDim", x, 35.7, 3.2, 5.4, 2.2);
    ledge(kit, "floodStone", x, 41.1, 4.4, 0.45, 0.5);
    ledge(kit, "floodStone", x, 35.2, 4.2, 0.45, 0.5);
    for (const s of [-1, 1]) ledge(kit, "floodStone", x + s * 1.85, 35.6, 0.45, 5.5, 0.25);
  }
  for (const s of [-1, 1]) {
    for (const x of [6, 14]) column(kit, s * x, -1.5);
    for (const x of [22.5, 32]) column(kit, s * x, -0.4);
    // Flat pilasters at the ends.
    for (const x of [41.4, 56]) {
      kit.near("floodStone").box([s * x, 14.8, -0.3], [2.8, 25, 0.7]);
      kit.near("floodStoneMid").box([s * x, 26.3, -0.45], [3.1, 1.6, 1]);
      kit.near("floodCream").box([s * x, 27.6, -0.55], [3.6, 0.9, 1.2]);
      panel(kit, "floodStoneDim", s * x + 1.9, 2, 0.8, 24, -0.02);
    }
    ledge(kit, "floodStone", s * 49.2, 0, 11, 0.01, 0.1);
  }
  // The plinth between the doors, and a dark band under the loggia.
  ledge(kit, "floodStoneMid", 0, 13.8, 88, 0.5, 0.3);

  // The entablature, coming forward in the middle.
  for (const [x, w, out] of [
    [0, 31.5, 3],
    [24.5, 17.5, 1.6],
    [-24.5, 17.5, 1.6],
    [45.5, 24.5, 0.6],
    [-45.5, 24.5, 0.6],
  ] as const) {
    ledge(kit, "floodStone", x, 28, w, 1.3, out);
    ledge(kit, "floodCream", x, 29.3, w, 2.3, out - 0.25);
    ledge(kit, "floodStoneDim", x, 31.6, w, 0.6, out);
    ledge(kit, "floodStone", x, 32.2, w + 0.8, 1.1, out + 1);
    // Teeth under the cornice.
    for (let i = 0; i < w - 0.6; i += 1.1)
      kit.near("floodStone").box([x - w / 2 + 0.6 + i, 31.85, -out - 0.25], [0.5, 0.5, 0.5]);
  }
  // The long inscription, as one sees it: a row of dark strokes.
  for (let i = 0; i < 96; i++) {
    const x = (i - 47.5) * 0.68;
    if (i % 9 === 8) continue;
    const forward = Math.abs(x) < 15.75 ? 3 : 1.6;
    panel(kit, "floodStoneDim", x, 29.8, i % 3 ? 0.36 : 0.22, 1.3, -(forward - 0.25) - 0.03);
  }
  // The pediment over the four middle columns.
  kit.both("floodStoneMid").plate(
    [
      [-16, 33.3],
      [16, 33.3],
      [0, 40.6],
    ],
    [],
    [0, 0, -1.2],
    [1, 0, 0],
    [0, 1, 0],
    2.6,
  );
  for (const s of [-1, 1]) {
    kit.near("floodStone").bar([s * 16.4, 33.6, -2.9], [0, 41, -2.9], 1.6, 0.9, true);
    kit.near("floodStoneDim").bar([s * 15, 33.7, -2.55], [0, 40, -2.55], 0.2, 0.5);
  }
  group(kit, [0, 34, -2.9], [7, 3.2, 0.4], 3, "floodStone");

  // Attic: pilasters over the columns, a cornice, the balustrade and its statues.
  for (const s of [-1, 1])
    for (const x of [6, 14, 22.5, 32, 41.4, 56]) {
      ledge(kit, "floodStone", s * x, 33.3, 2.4, 9.2, 0.35);
      ledge(kit, "floodStone", s * x, 42, 3, 0.6, 0.6);
    }
  ledge(kit, "floodStoneMid", 0, 42.5, 115, 0.6, 0.4);
  kit.both("floodStone").box([0, 43.75, 0.2], [116, 1.3, 2.8]);
  balustrade(kit, [-41.5, 44.4, -0.6], [41.5, 44.4, -0.6], "floodStone");
  kit.far("floodStone").box([0, 45.2, -0.4], [83, 1.6, 0.5]);
  for (let i = -6; i <= 6; i++) {
    kit.near("floodStone").box([i * 6.2, 45.3, -0.6], [1.8, 1.8, 1.4]);
    group(kit, [i * 6.2, 46.2, -0.6], [2.3, i ? 5.6 : 6.6, 1], 1, "floodStone");
  }
  // The two clocks.
  for (const s of [-1, 1]) {
    const x = s * 49.2;
    kit.both("floodStone").box([x, 48, 0.3], [8.4, 7.2, 1.6]);
    kit.near("floodStoneMid").box([x, 45, -0.4], [11, 1.2, 1.8]);
    const disc = (r: number): P2[] =>
      Array.from({ length: 16 }, (_, i): P2 => [
        x + Math.cos((i / 16) * TURN) * r,
        48.6 + Math.sin((i / 16) * TURN) * r,
      ]);
    kit.near("floodStoneDim").plate(disc(3), [], [0, 0, -0.55], [1, 0, 0], [0, 1, 0], 0.2);
    kit.near("floodWhite").plate(disc(2.4), [], [0, 0, -0.7], [1, 0, 0], [0, 1, 0], 0.2);
    kit.near("floodStoneDim").bar([x, 48.6, -0.85], [x + s * 1.1, 49.7, -0.85], 0.25, 0.25, true);
    kit.near("floodStoneDim").bar([x, 48.6, -0.85], [x, 50.6, -0.85], 0.18, 0.18, true);
    kit.near("floodStone").box([x, 51.9, -0.1], [9.6, 0.7, 2.2]);
    pediment(kit, x, 52.3, 7, 2.2, true);
    for (const w of [-1, 1]) {
      kit
        .near("floodStone")
        .bar([x + w * 6.8, 44.6, -0.3], [x + w * 4.2, 49.5, -0.3], 0.8, 0.9, true);
      group(kit, [x + w * 5.4, 44.6, -0.9], [1.6, 4.2, 0.8], 1, "floodStone");
    }
    group(kit, [x, 54.2, 0], [1.6, 2.8, 0.8], 1, "floodStone");
  }
  // The block behind the front, and the sides of the two archways beyond the church.
  kit.both("floodStoneMid").walls(rect(0, 11.4, 114.6, 14.4), { from: -10, to: 43.6, top: false });
  kit.both("floodLeadDim").flat(rect(0, 10.4, 114.6, 17), 43.7);
  // Steps down to the square.
  for (let i = 0; i < 7; i++)
    kit
      .near(i % 2 ? "floodStoneMid" : "floodStoneDim")
      .box([0, -i * 0.7 - 5.35, -(2 + i * 2.3) / 2], [70 + i * 3, 10, 2 + i * 2.3], false);
}

function body(kit: Kit): void {
  kit.both("floodStoneMid").walls(BODY, { from: -10, to: 43, top: false });
  kit.both("floodLeadDim").flat(BODY, 43);
  BODY.forEach((a, i) => {
    const b = BODY[(i + 1) % BODY.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const [stuff, y, w, h] of [
      ["floodStone", 31, 1.6, 1.2],
      ["floodStone", 43, 1.2, 1],
      ["floodStoneDim", 29.8, 1, 1.2],
    ] as const)
      kit.near(stuff).bar([a[0], y, a[1]], [b[0], y, b[1]], w, h);
    // Giant pilasters and windows between them.
    const count = Math.floor(long / 8);
    for (let k = 0; k < count; k++) {
      const at = (t: number, y: number): V3 => [
        a[0] + (b[0] - a[0]) * t,
        y,
        a[1] + (b[1] - a[1]) * t,
      ];
      const t = (k + 0.5) / count;
      kit.near("floodStone").bar(at((k + 0.05) / count, 0), at((k + 0.05) / count, 30), 1.6, 1.6);
      for (const [foot, top] of [
        [8, 16],
        [20, 25],
        [34.5, 39],
      ] as const)
        kit.near("floodBrickDim").bar(at(t, foot), at(t, top), 2.2, 2.2, true);
    }
  });
  // The raised roofs of nave, arms and choir, ridged.
  const roof = (x0: number, z0: number, x1: number, z1: number, alongX: boolean): void => {
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    kit
      .both("floodStoneDim")
      .walls(rect(mx, mz, x1 - x0, z1 - z0), { from: 43, to: 49, top: false });
    const gable = kit.both("floodLeadDim");
    const lit = kit.both("floodLead");
    if (alongX) {
      lit.facing(
        [
          [x0, 49, z0],
          [x1, 49, z0],
          [x1, 54, mz],
          [x0, 54, mz],
        ],
        [0, 1, -0.5],
      );
      gable.facing(
        [
          [x0, 49, z1],
          [x1, 49, z1],
          [x1, 54, mz],
          [x0, 54, mz],
        ],
        [0, 1, 0.5],
      );
      for (const x of [x0, x1])
        kit.both("floodStoneMid").facing(
          [
            [x, 49, z0],
            [x, 49, z1],
            [x, 54, mz],
          ],
          [x - mx, 0, 0],
        );
    } else {
      for (const x of [x0, x1])
        gable.facing(
          [
            [x, 49, z0],
            [x, 49, z1],
            [mx, 54, z1],
            [mx, 54, z0],
          ],
          [x - mx, 3, 0],
        );
      for (const z of [z0, z1])
        kit.both("floodStoneMid").facing(
          [
            [x0, 49, z],
            [x1, 49, z],
            [mx, 54, z],
          ],
          [0, 0, z - mz],
        );
    }
  };
  roof(-17, 16, 17, 112, false);
  roof(-70, DOME - 16, -24, DOME + 16, true);
  roof(24, DOME - 16, 70, DOME + 16, true);
  roof(-17, DOME + 24, 17, DOME + 66, false);
}

const polar = (cx: number, cz: number, r: number, a: number, y: number): V3 => [
  cx + Math.cos(a) * r,
  y,
  cz + Math.sin(a) * r,
];
/** How much an angle looks towards the square. */
const facingSquare = (a: number): number => -Math.sin(a);
function drumRing(
  kit: Kit,
  stuff: Stuff,
  cx: number,
  cz: number,
  r: number,
  from: number,
  to: number,
  sides = 32,
): void {
  kit.both(stuff).lathe(
    [cx, 0, cz],
    [
      [from, r - 1],
      [from, r],
      [to, r],
      [to, r - 1],
    ],
    sides,
  );
}

/** One of the two small domes in front. */
function cupola(kit: Kit, cx: number, cz: number): void {
  kit.both("floodStoneDim").lathe(
    [cx, 0, cz],
    [
      [43 - LIFT / 2, 8.4],
      [58, 8.4],
    ],
    16,
  );
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / 8) * TURN;
    for (const s of [-0.13, 0.13])
      kit
        .near("floodStone")
        .bar(polar(cx, cz, 9.2, a + s, 48), polar(cx, cz, 9.2, a + s, 56.5), 0.9, 0.9);
    kit.near("floodStone").bar(polar(cx, cz, 8, a, 57), polar(cx, cz, 10.2, a, 57), 3.6, 1.2, true);
    kit
      .near("archGlow")
      .bar(
        polar(cx, cz, 8.3, a + TURN / 16, 49.5),
        polar(cx, cz, 8.3, a + TURN / 16, 54),
        1.6,
        0.5,
        true,
      );
  }
  drumRing(kit, "floodStoneMid", cx, cz, 10, 46.5, 48, 16);
  drumRing(kit, "floodStone", cx, cz, 9.8, 57.5, 59, 16);
  const shape: P2[] = Array.from({ length: 7 }, (_, i): P2 => {
    const a = (i / 6) * 1.2;
    return [59 + Math.sin(a) * 11, -2 + Math.cos(a) * 11];
  });
  for (let i = 0; i < 16; i++) {
    const [a, b] = [(i / 16) * TURN, ((i + 1) / 16) * TURN];
    kit
      .both(facingSquare((a + b) / 2) > 0.1 ? "floodLead" : "floodLeadDim")
      .lathe([cx, 0, cz], shape, 2, [a, b]);
    if (i % 2)
      for (let k = 1; k < shape.length; k++) {
        const [p, q] = [shape[k - 1]!, shape[k]!];
        kit
          .near("floodStoneMid")
          .bar(polar(cx, cz, p[1] + 0.15, a, p[0]), polar(cx, cz, q[1] + 0.15, a, q[0]), 0.6, 0.4);
      }
  }
  kit.near("archGlow").lathe(
    [cx, 0, cz],
    [
      [69, 1.7],
      [73, 1.7],
    ],
    8,
  );
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TURN;
    kit.near("floodStone").bar(polar(cx, cz, 2.4, a, 69), polar(cx, cz, 2.4, a, 73.2), 0.5);
  }
  drumRing(kit, "floodStone", cx, cz, 4.4, 68.6, 69.6, 12);
  kit.both("floodStone").lathe(
    [cx, 0, cz],
    [
      [73, 3],
      [74, 2.8],
      [77, 0.6],
      [78, 1],
      [79, 0],
    ],
    8,
  );
}

/** The great dome: a ring of double columns round its drum, sixteen ribs, the lantern and the ball. */
function dome(kit: Kit): void {
  const [cx, cz] = [0, DOME];
  const n = 16;
  const bay = TURN / n;
  const first = -Math.PI / 2;
  const at = (r: number, a: number, y: number): V3 => polar(cx, cz, r, a, y);
  // The foot, plain and wide.
  kit.both("floodStoneMid").lathe(
    [cx, 0, cz],
    [
      [43 - LIFT, 31],
      [53, 31],
    ],
    32,
  );
  drumRing(kit, "floodStone", cx, cz, 32, 52.6, 54.2);
  drumRing(kit, "floodStone", cx, cz, 32, 42.6, 44);
  kit.both("floodLeadDim").lathe(
    [cx, 0, cz],
    [
      [54.2, 32],
      [54.6, 24],
    ],
    32,
  );
  // The wall of the drum, a shade darker than what stands before it.
  kit.both("floodStoneMid").lathe(
    [cx, 0, cz],
    [
      [54, 25],
      [69, 25],
    ],
    64,
  );
  for (let i = 0; i < n; i++) {
    const a = first + i * bay;
    const b = a + bay / 2;
    // A window with its gable between two buttresses.
    const u: V3 = [-Math.sin(a), 0, Math.cos(a)];
    const quad = (stuff: Stuff, r: number, w: number, lo: number, hi: number): void => {
      const c = at(r, a, 0);
      const p = (s: number, y: number): V3 => [c[0] + u[0] * s, y, c[2] + u[2] * s];
      kit
        .near(stuff)
        .facing(
          [p(-w / 2, lo), p(w / 2, lo), p(w / 2, hi), p(-w / 2, hi)],
          [c[0] - cx, 0, c[2] - cz],
        );
    };
    quad("floodStone", 25.15, 4.4, 56.2, 65);
    quad(i % 4 === 2 ? "warmWindow" : "floodStoneDim", 25.25, 3, 57, 63.6);
    const gable = (s: number, y: number): V3 => {
      const c = at(25.6, a, y);
      return [c[0] + u[0] * s, y, c[2] + u[2] * s];
    };
    for (const s of [-1, 1])
      kit.near("floodStone").bar(gable(s * 2.7, 65.4), gable(0, i % 2 ? 67.3 : 66.9), 0.7, 0.5);
    kit.near("floodStone").bar(gable(-2.7, 65.4), gable(2.7, 65.4), 0.8, 0.5, true);
    // The buttress: a pier, two columns before it, its own piece of the cornice.
    kit.near("floodStoneDim").bar(at(24.8, b, 61), at(28, b, 61), 2.4, 14, true);
    for (const s of [-1, 1]) {
      const turn = b + (s * 1.45) / 29.4;
      kit.near("floodStone").lathe(
        at(29.4, turn, 54.2),
        [
          [0, 1.15],
          [0.9, 1.05],
          [1.1, 0.8],
          [10.4, 0.68],
          [11.3, 1.15],
          [11.8, 1.15],
        ],
        10,
      );
    }
    kit.near("floodStone").bar(at(24.8, b, 67), at(30.6, b, 67), 4.8, 2, true);
    kit.near("floodStoneMid").bar(at(24.8, b, 68.4), at(30, b, 68.4), 4, 0.9, true);
    kit.near("floodStone").bar(at(24.8, b, 69.6), at(28.6, b, 69.6), 3.2, 1.4, true);
    kit.far("floodStone").bar(at(29.4, b, 54), at(29.4, b, 69), 3.6, 2, true);
    // The attic over it: panels with garlands.
    kit.near("floodStoneDim").bar(at(24.6, a, 72.1), at(25, a, 72.1), 5.6, 2.2, true);
    kit.near("floodStone").bar(at(25.2, a - 0.09, 72.9), at(25.2, a, 71.7), 0.35, 0.5);
    kit.near("floodStone").bar(at(25.2, a, 71.7), at(25.2, a + 0.09, 72.9), 0.35, 0.5);
    kit.near("floodStone").bar(at(23, b, 72), at(25.6, b, 72), 2.6, 4, true);
  }
  drumRing(kit, "floodStone", cx, cz, 26.2, 68.8, 70, 64);
  kit.both("floodStoneMid").lathe(
    [cx, 0, cz],
    [
      [70, 24.5],
      [74, 24.5],
    ],
    64,
  );
  drumRing(kit, "floodStone", cx, cz, 26, 73.6, 75, 64);

  // The shell: pointed, taller than half a ball.
  const profile: P2[] = Array.from({ length: 13 }, (_, i): P2 => {
    const a = (i / 12) * 1.13;
    return [75 + Math.sin(a) * 29, -5 + Math.cos(a) * 29.2];
  });
  const lower = profile.slice(0, 10);
  const upper = profile.slice(9);
  for (let i = 0; i < n; i++) {
    const a = first + i * bay - bay / 2;
    const lit = facingSquare(a + bay / 2);
    // Lit from below: the fronts bright, the flanks and the top a step darker, a shadow beside every rib.
    for (const [from, to, edge] of [
      [0, 0.22, true],
      [0.22, 0.78, false],
      [0.78, 1, true],
    ] as const) {
      const arc: P2 = [a + from * bay, a + to * bay];
      const main: Stuff = edge || lit < 0.25 ? "floodLeadDim" : "floodLead";
      kit.both(main).lathe([cx, 0, cz], lower, edge ? 1 : 3, arc);
      kit
        .both(edge || lit < 0.75 ? "floodLeadDim" : "floodLead")
        .lathe([cx, 0, cz], upper, edge ? 1 : 3, arc);
    }
    // The rib.
    const rib: Stuff = facingSquare(a) > -0.2 ? "floodStone" : "floodStoneMid";
    for (let k = 1; k < profile.length; k++) {
      const [p, q] = [profile[k - 1]!, profile[k]!];
      const wide = 1.9 - (k / profile.length) * 1.1;
      kit.both(rib).bar(at(p[1] + 0.35, a, p[0]), at(q[1] + 0.35, a, q[0]), wide, 0.9);
    }
    // Three rows of little windows, smaller as they go up.
    const m = a + bay / 2;
    for (const [k, w, h] of [
      [2, 2, 2.4],
      [5, 1.6, 1.9],
      [8, 1.1, 1.4],
    ] as const) {
      const [y, r] = profile[k]!;
      kit.near("floodStoneMid").bar(at(r - 0.6, m, y), at(r + 0.8, m, y), w, h, true);
      kit
        .near("floodStoneDim")
        .bar(at(r + 0.6, m, y - 0.1), at(r + 0.9, m, y - 0.1), w * 0.55, h * 0.6, true);
      kit
        .near("floodStone")
        .bar(at(r - 0.6, m, y + h * 0.65), at(r + 1.1, m, y + h * 0.65), w * 1.25, 0.35, true);
    }
  }

  // The lantern.
  const [top, neck] = profile.at(-1)!;
  drumRing(kit, "floodStone", cx, cz, neck + 1.4, top - 0.5, top + 1, 32);
  kit.near("floodStone").lathe(
    [cx, 0, cz],
    [
      [top + 2.4, neck + 1.1],
      [top + 2.7, neck + 1.1],
    ],
    32,
  );
  for (let i = 0; i < 32; i++)
    kit.near("floodStone").box(at(neck + 1.1, (i / 32) * TURN, top + 1.7), [0.35, 1.4, 0.35]);
  const y = top + 1;
  kit.both("archGlow").lathe(
    [cx, 0, cz],
    [
      [y, 3.6],
      [y + 8, 3.6],
    ],
    16,
  );
  for (let i = 0; i < n; i++) {
    const a = first + (i + 0.5) * bay;
    kit.near("floodStone").bar(at(3.5, a, y + 3.8), at(5.6, a, y + 3.8), 0.75, 7.6, true);
    kit.near("floodStone").bar(at(5, a, y + 9.2), at(6, a, y + 11), 0.6, 0.6, true);
    if (i % 2) kit.far("floodStone").bar(at(4.6, a, y), at(4.6, a, y + 8), 1.4, 1.4);
  }
  drumRing(kit, "floodStone", cx, cz, 6.2, y + 7.6, y + 9, 32);
  kit.both("floodLead").lathe(
    [cx, 0, cz],
    [
      [y + 9, 5],
      [y + 10.4, 3.1],
      [y + 12.4, 1.7],
      [y + 15.4, 0.9],
      [y + 15.8, 1.3],
      [y + 16.2, 0.5],
    ],
    16,
  );
  // The ball and its point.
  kit.both("floodGold").lathe(
    [cx, y + 16.2, cz],
    [
      [0, 0.4],
      [0.6, 1.4],
      [1.6, 1.8],
      [2.6, 1.4],
      [3.2, 0.3],
      [5.4, 0],
    ],
    12,
  );
}

/** The same from far away: the walls, the front with its stripes, the dome with its ribs. */
function beyond(kit: Kit): void {
  kit.far("floodStoneMid").walls(BODY, { from: -10, to: 43, top: false });
  kit.far("floodLeadDim").flat(BODY, 43);
  for (const x of [6, 14, 22.5, 32, 41.4, 56])
    for (const s of [-1, 1]) kit.far("floodStone").box([s * x, 15, -0.5], [3, 26, 1]);
  kit.far("floodCream").box([0, 17, 1.2], [115, 54, 2]);
  kit.far("floodStone").box([0, 30.6, -0.2], [116, 5, 2.2]);
  kit.far("floodStone").box([0, 45, 0], [116, 2.6, 2]);
  for (const x of [-37, 37])
    kit.far("floodLead").lathe(
      [x, 0, 100],
      [
        [43, 9],
        [63, 9],
        [73, 6],
        [84, 0],
      ],
      8,
    );
  const c: V3 = [0, 44 + (LIFT - 44) * GROWN, DOME];
  const far = (r: number, y: number): P2 => [y * GROWN, r * GROWN];
  kit.far("floodStoneMid").lathe(c, [far(29, 43 - LIFT), far(26, 75)], 16);
  kit.far("floodLead").lathe(c, [far(24.2, 75), far(21, 88), far(15, 96), far(8, 101)], 16);
  kit
    .far("floodStone")
    .lathe(c, [far(6, 101), far(5, 112), far(1.5, 116), far(1.8, 120), far(0, 123)], 8);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TURN - Math.PI / 2 - TURN / 32;
    const p = (r: number, y: number): V3 => polar(0, DOME, r * GROWN, a, c[1] + y * GROWN);
    kit.far("floodStone").bars([p(24.8, 75), p(21.6, 88), p(15.6, 96), p(8.4, 101)], 1.6, 0.9);
    kit.far("floodStone").bar(p(29.4, 54), p(29.4, 70), 3.8, 2.2);
  }
}

/** What is built with `kit.both` here is only for near by, so many metres higher. */
function lifted(kit: Kit, high: number): Kit {
  const near = (stuff: Stuff) => kit.near(stuff).place([0, high, 0]);
  return { near, both: near, far: (stuff: Stuff) => kit.far(stuff) } as Kit;
}

/** What `build` makes, so much larger about the foot of the drum: its proportions against the front. */
function grown(kit: Kit, by: number, build: (made: Kit) => void): void {
  const made = new Kit();
  build(made);
  const middle = [0, 44, DOME];
  for (const { stuff, vertices, indices } of made.pieces()) {
    for (let i = 0; i < vertices.length; i += 8)
      for (let k = 0; k < 3; k++)
        vertices[i + k] = middle[k]! + (vertices[i + k]! - middle[k]!) * by;
    kit.near(stuff).part({ vertices, indices }, () => true);
  }
}

export const BASILICA: Model = {
  id: "st-peters",
  marks: [11],
  // The wall of the front; the ground before it.
  at: [-2069.5, 34, -684.5],
  bearing: 90,
  far: 1500,
  build(kit) {
    const close = lifted(kit, 0);
    front(close);
    body(close);
    for (const x of [-37, 37]) cupola(lifted(kit, 5), x, 100);
    grown(close, GROWN, (made) => dome(lifted(made, LIFT)));
    // Every shape back to where it was, for whoever builds on.
    lifted(kit, 0);
    beyond(kit);
  },
};
