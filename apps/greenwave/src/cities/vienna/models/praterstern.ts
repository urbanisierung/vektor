/**
 * What one sees from the finish: the station as a long hall of glass under a floating roof, the admiral's column with its bronze bows,
 * and behind the great wheel the lights of the fun fair. The numbers are metres from `at`, x to the east, z to the south.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, type V3 } from "@vektor/shell/shape";
import { figure } from "./north-parts";

const [AT_X, AT_Z] = [3000, -1600] as const;
const TAU = Math.PI * 2;
/** Corners of the map's hall on the square, seen from the course, x and z of the city. */
const HALL: readonly P2[] = [
  [2910.9, -1731],
  [2921.6, -1637],
  [2960, -1641.4],
];
export const COLUMN = [2968, -1604] as const;

/** Panes from floor to roof between slim posts, before the walls of the map's hall. */
function station(kit: Kit): void {
  const [glow, steel] = [kit.both("roomWarm"), kit.near("steelDark")];
  for (let i = 1; i < HALL.length; i++) {
    const [a, b] = [HALL[i - 1]!, HALL[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    // Away from the hall, which lies to the left of the way.
    const [ox, oz] = [-uz, ux];
    const on = (s: number, y: number, out: number): V3 => [
      a[0] + ux * s + ox * out - AT_X,
      y,
      a[1] + uz * s + oz * out - AT_Z,
    ];
    glow.bar(on(0.5, 4.6, 0.12), on(long - 0.5, 4.6, 0.12), 0.1, 8, true);
    const bays = Math.round(long / 2.6);
    for (let k = 0; k <= bays; k++) {
      const s = (k / bays) * long;
      const [p, q] = [on(s, 0.2, 0.3), on(s, 9.4, 0.3)];
      steel.box([p[0], (p[1] + q[1]) / 2, p[2]], [0.16, 9.2, 0.16], false);
      // Every third one stands farther out and carries the roof.
      if (k % 3 === 0) {
        const foot = on(s, 0, 5);
        kit.near("steelPale").lathe(
          foot,
          [
            [0, 0.24],
            [10.2, 0.2],
          ],
          8,
        );
        kit
          .near("lampWhite")
          .bar(on(s + 0.6, 10.26, 0.8), on(s + 0.6, 10.26, 5.6), 0.14, 0.06, true);
      }
    }
    for (const y of [3.1, 6.2, 8.7]) steel.bar(on(0, y, 0.3), on(long, y, 0.3), 0.1, 0.14);
    // The roof reaches over the pavement.
    kit.both("floodTile").bar(on(-6, 10.6, 1.5), on(long + 6, 10.6, 1.5), 11, 0.5, true);
    kit.both("floodWhite").bar(on(-6, 10.55, 7.05), on(long + 6, 10.55, 7.05), 0.14, 0.72, true);
  }
  // The clock over the corner.
  const [x, z] = [HALL[1]![0] - AT_X - 3, HALL[1]![1] - AT_Z + 3];
  kit.both("steelDark").box([x, 6.6, z], [0.3, 13.2, 0.3]);
  for (const [dx, dz] of [
    [0, 0.36],
    [-0.36, 0],
  ] as const) {
    const u: V3 = dx ? [0, 0, 1] : [1, 0, 0];
    const at: V3 = [x + dx, 14.2, z + dz];
    kit.near("lampWhite").plate(circle(0, 0, 1.25, 20), [], at, u, [0, 1, 0], 0.08);
    const hand = (turn: number, long: number): void => {
      const [c, s] = [Math.sin(turn) * long, Math.cos(turn) * long];
      const out: V3 = [Math.sign(dx) * 0.08, 0, Math.sign(dz) * 0.08];
      const from: V3 = [at[0] + out[0], at[1], at[2] + out[2]];
      kit
        .near("black")
        .bar(from, [from[0] + u[0] * c, from[1] + s, from[2] + u[2] * c], 0.08, 0.12, true);
    };
    hand(TAU * 0.27, 0.65);
    hand(TAU * 0.2, 1);
  }
  kit.both("steelDark").box([x, 14.2, z], [0.62, 2.7, 0.62]);
}

/** A column of marble, 1886: six bows of ships in bronze on its shaft, the admiral on top. */
function column(kit: Kit): void {
  const at: V3 = [COLUMN[0] - AT_X, 0, COLUMN[1] - AT_Z];
  const up = (y: number, dx = 0, dz = 0): V3 => [at[0] + dx, y, at[2] + dz];
  kit.both("floodRingDim").lathe(
    at,
    [
      [0, 7],
      [0.35, 7],
      [0.35, 6],
      [0.7, 6],
      [0.7, 5],
      [1.05, 5],
      [1.05, 0],
    ],
    24,
  );
  kit.both("floodRing").box(up(3.4), [3.6, 4.8, 3.6]);
  kit.both("floodRingPale").box(up(5.95), [4.3, 0.4, 4.3]);
  kit.both("floodRingMarble").lathe(
    at,
    [
      [6.1, 1.6],
      [6.6, 1.55],
      [6.9, 1.15],
      [18.2, 0.92],
      [18.4, 1.1],
      [19.1, 1.55],
      [19.6, 1.6],
      [19.6, 0],
    ],
    20,
  );
  for (const y of [8.4, 11.6, 14.8])
    for (const s of [-1, 1]) {
      // A bow: two planks that meet in the ram, a beak over it.
      const prow = kit.near("bronze");
      for (const d of [-0.62, 0.62])
        prow.bar(up(y, d, s * 0.8), up(y + 0.15, 0, s * 3.1), 0.16, 1, true);
      prow.bar(up(y + 0.75, 0, s * 0.8), up(y + 1.35, 0, s * 3.5), 0.4, 0.24, true);
      kit.near("bronze").bar(up(y - 0.4, 0, s * 1), up(y - 0.35, 0, s * 3.9), 0.3, 0.3, true);
    }
  // Bronze horses of the sea at the foot, as heavy lumps with raised heads.
  for (const s of [-1, 1]) {
    kit.near("bronze").bar(up(1.7, s * 2, 0), up(2.4, s * 4.2, 0), 1, 1.2, true);
    kit.near("bronze").bar(up(2.4, s * 3.8, 0), up(4.1, s * 4.6, 0), 0.6, 0.8, true);
  }
  figure(kit, up(19.6), 3.6, "bronze", 9);
  kit.far("bronze").box(up(21.3), [1, 3.4, 1]);
}

const BULBS = ["lineLampWarm", "lineLampRed", "lineLampBlue", "lineLampGreen", "lineLamp"] as const;

/** A mast with a crown of seats on chains, up in the air. */
function swings(kit: Kit): void {
  const [x, z, high] = [350, 186, 92];
  const mast = kit.both("lineDark");
  const r = 1.6;
  const corner = (k: number, y: number, out = 0): V3 => {
    const a = (k / 4) * TAU + TAU / 8;
    return [x + Math.cos(a) * (r + out), y, z + Math.sin(a) * (r + out)];
  };
  for (let k = 0; k < 4; k++) {
    mast.line([corner(k, 0), corner(k, high)], 0.1);
    for (let y = 0; y < high; y += 4)
      kit.near("lineDark").line([corner(k, y), corner(k + 1, y + 4)], 0.05, 2.2);
    for (let y = 3; y < high; y += 3)
      kit.both(BULBS[Math.floor(y / 15) % 5]!).lamp(corner(k, y, 0.7), 0.5, 3);
  }
  const crown = 70;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const rim: V3 = [x + c * 6, crown, z + s * 6];
    mast.line([[x + c * 1.6, crown + 3, z + s * 1.6], rim], 0.06, 5);
    kit.both("lineLampWarm").lamp(rim, 0.5, 2);
    // It turns: the chains lean out.
    const seat: V3 = [x + c * 11, crown - 8, z + s * 11];
    kit.near("lineDark").line([rim, seat], 0.03, 3.4);
    kit.near("floodRed").box(seat, [0.9, 0.9, 0.9]);
  }
  for (let i = 0; i < 8; i++) kit.both("lineLampRed").lamp([x, high + 1 + i * 0.4, z], 0.45);
}

/** Hills and a loop of track on posts, a bulb on every tie. */
function coaster(kit: Kit): void {
  const n = 150;
  const path = Array.from({ length: n + 1 }, (_, i): V3 => {
    const a = (i / n) * TAU;
    return [
      262 + Math.cos(a) * 62 + Math.cos(a * 3) * 7,
      19 + Math.sin(a * 4 + 1) * 9 + Math.sin(a * 7) * 4,
      142 + Math.sin(a) * 30 + Math.sin(a * 2) * 10,
    ];
  });
  kit.both("steelRed").pipe(path, 0.24, 4);
  path.forEach((p, i) => {
    if (i === n) return;
    const bulb = i % 10 < 5 ? "lineLampWarm" : "lineLamp";
    kit.near(bulb).lamp([p[0], p[1] + 0.5, p[2]], 0.3, 2.6);
    if (i % 4 === 0) kit.far(bulb).lamp([p[0], p[1] + 0.5, p[2]], 0.4, 8);
    if (i % 5 === 0) kit.near("lineDark").line([[p[0], 0, p[2]], p], 0.12, 13);
  });
}

/** A smaller wheel with bulbs of every colour, and round tents. */
function flower(kit: Kit): void {
  const [x, y, z, r] = [226, 17, 122, 14];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    for (let k = 1; k <= 9; k++)
      kit
        .both(BULBS[(i + (k > 6 ? 1 : 0)) % 5]!)
        .lamp(
          [
            x + Math.sin(a) * r * 0.25 * (k / 9),
            y + Math.sin(a) * r * (k / 9),
            z + Math.cos(a) * r * (k / 9),
          ],
          0.16,
          1.5,
        );
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    kit
      .both(BULBS[i % 5]!)
      .lamp([x + Math.sin(a) * r * 0.25, y + Math.sin(a) * r, z + Math.cos(a) * r], 0.2, 1.9);
  }
  for (const s of [-1, 1]) kit.both("steelWhite").bar([x, 0, z + s * 7], [x, y, z], 0.4, 0.4, true);
  for (const [tx, tz, tr, stuff] of [
    [178, 100, 8, "floodOchre"],
    [206, 78, 6.5, "floodRing"],
    [160, 128, 7, "floodRing"],
    [216, 150, 9, "steelRed"],
  ] as const) {
    kit.both(stuff).lathe(
      [tx, 0, tz],
      [
        [4, tr],
        [4.4, tr * 0.95],
        [7.4, tr * 0.3],
        [9.6, 0],
      ],
      16,
    );
    kit.both("roomWarm").lathe(
      [tx, 0, tz],
      [
        [0.4, tr * 0.75],
        [4, tr * 0.75],
      ],
      12,
    );
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      kit.both(BULBS[i % 5]!).lamp([tx + Math.cos(a) * tr, 4, tz + Math.sin(a) * tr], 0.16, 2);
    }
  }
}

export const praterstern: Model = {
  id: "praterstern",
  at: [AT_X, 4.1, AT_Z],
  far: 900,
  build(kit) {
    station(kit);
    column(kit);
    swings(kit);
    coaster(kit);
    flower(kit);
  },
};
