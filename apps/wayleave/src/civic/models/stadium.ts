/** The jewel: an oval bowl of brick from the rich years under a white roof from the good ones, full of people. */
import { arch, type Outline, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, moved, turned } from "../kit/model";
import { figure, flag, rect } from "../kit/parts";
import { picture, sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";
import { ball, bloom, chance } from "./leisure";

/** Segments around the bowl, rows of the stand. */
const N = 48;
const ROWS = 7;
/** Height of the first row's floor and from row to row; the wall behind. */
const FIRST = 1.2;
const RISE = 1.05;
const WALL = 9.8;
/** Roof: its height at the wall and at its inner edge, and how far in it reaches (0 pitch, 1 wall). */
const EAVES = 13.6;
const LIP = 12.4;
const IN = 0.5;

/** A point of the oval `u` of the way from the pitch (0) to the outer wall (1), at angle `t`; a rounded rectangle. */
function at(u: number, t: number): P2 {
  const [a, b] = [40.5 + 11.5 * u, 10.6 + 7.9 * u];
  const [c, s] = [Math.cos(t), Math.sin(t)];
  return [a * Math.sign(c) * Math.abs(c) ** (2 / 3.6), b * Math.sign(s) * Math.abs(s) ** (2 / 3.6)];
}
const angle = (i: number): number => (i / N) * Math.PI * 2;
const around = (u: number, n = N): P2[] =>
  Array.from({ length: n }, (_, i) => at(u, (i / n) * Math.PI * 2));
const v = ([x, z]: P2, y: number): V3 => [x, y, z];
const mix = (a: P2, b: P2, k: number): P2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** Sectors of six segments in the city's colour and in white; the other club has its corner. */
const paint = (i: number): StuffName =>
  i >= 1 && i <= 5 ? "red" : Math.floor(i / 4) % 3 === 1 ? "white" : "teal";
const glazed = (i: number): boolean => i >= 28 && i < 44;
/** Where the one stands who came to the wrong end. */
const LONELY: V3 = [0, FIRST + 3 * RISE, at(3.5 / ROWS, Math.PI / 2)[1]];

/** A band of the bowl from (u0, y0) to (u1, y1), facing `up` or down. */
function band(
  kit: Kit,
  stuffOf: (i: number) => StuffName,
  level: "near" | "far" | "both" | "fine",
  [u0, y0]: P2,
  [u1, y1]: P2,
  up: number,
  n = N,
): void {
  const [one, two] = [around(u0, n), around(u1, n)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const quad = [v(one[i]!, y0), v(one[j]!, y0), v(two[j]!, y1), v(two[i]!, y1)];
    // Upright bands look inwards when `up` is 1.
    const out: V3 =
      Math.abs(y1 - y0) > 0.01 && u0 === u1
        ? [-up * one[i]![0] * 0.15, 0, -up * one[i]![1]]
        : [0, up, 0];
    kit[level](stuffOf(i)).facing(quad, out);
  }
}
const all = (s: StuffName) => (): StuffName => s;

/** The stand: steps of concrete, benches in colours, seat backs, aisles. */
function stand(kit: Kit): void {
  for (let r = 0; r < ROWS; r++) {
    const [u0, u1, y] = [r / ROWS, (r + 1) / ROWS, FIRST + r * RISE];
    band(kit, all("concrete"), "near", [u0, r ? y - RISE : 0], [u0, y], 1);
    band(kit, all("concrete"), "near", [u0, y], [u1, y], 1);
    const [front, back] = [around(u0 + 0.62 / ROWS), around(u0 + 0.92 / ROWS)];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      // An aisle in the middle of every colour.
      const [a, b] = [mix(front[i]!, front[j]!, i % 4 === 2 ? 0.22 : 0), front[j]!];
      const [c, d] = [mix(back[i]!, back[j]!, i % 4 === 2 ? 0.22 : 0), back[j]!];
      const s = kit.near(paint(i));
      const inward: V3 = [-a[0] * 0.15, 0, -a[1]];
      s.facing([v(a, y), v(b, y), v(b, y + 0.42), v(a, y + 0.42)], inward);
      s.facing([v(a, y + 0.42), v(b, y + 0.42), v(d, y + 0.42), v(c, y + 0.42)], [0, 1, 0]);
      const long = Math.hypot(d[0] - c[0], d[1] - c[1]);
      const n = Math.floor(long / 1.05);
      for (let k = 0; k < n; k++) {
        const [p, q] = [mix(c, d, (k + 0.12) / n), mix(c, d, (k + 0.88) / n)];
        kit
          .fine(paint(i))
          .facing([v(p, y + 0.42), v(q, y + 0.42), v(q, y + 0.86), v(p, y + 0.86)], inward);
      }
      if (i % 4 === 2) {
        const [p, q] = [
          mix(at(u0, angle(i)), at(u0, angle(j)), 0.1),
          mix(at(u1, angle(i)), at(u1, angle(j)), 0.1),
        ];
        kit.fine("yellow").bar(v(p, y + 0.03), v(q, y + 0.03), 0.18, 0.04);
      }
    }
  }
  // Behind the last row and the parapet's inner side.
  band(kit, all("plaster"), "near", [1 - 0.04, FIRST + (ROWS - 1) * RISE], [1 - 0.04, WALL], 1);
  // The wall round the pitch carries boards.
  band(
    kit,
    (i) => (["white", "teal", "yellow", "teal", "red", "white"] as const)[i % 6]!,
    "near",
    [-0.01, 0],
    [-0.01, 1],
    1,
  );
  band(kit, all("stone"), "near", [-0.01, 1], [0.02, FIRST], 1);
  // Far: one slope in the colours of the seats.
  band(kit, (i) => paint(i * 3 + 1), "far", [0, 1.2], [1, WALL - 1], 1, 16);
}

/** The outer wall: brick with windows, pilasters, the city's band and a stone cornice. */
function wall(kit: Kit): void {
  const out = around(1);
  kit.near("stoneGrey").walls(around(1.025), { from: 0, to: 1.1, top: false });
  band(kit, all("stoneGrey"), "near", [1, 1.1], [1.025, 1.1], 1);
  kit.near("brickFront").walls(out, { from: 1.1, to: 8.7, top: false, bay: 3 });
  kit.near("teal").walls(around(1.012), { from: 8.7, to: 9.3, top: false, bottom: true });
  band(kit, all("stone"), "near", [1.012, 9.3], [1.04, 9.3], -1);
  kit.near("stone").walls(around(1.04), { from: 9.3, to: WALL + 0.2, top: false });
  band(kit, all("stone"), "near", [0.96, WALL + 0.2], [1.04, WALL + 0.2], 1);
  kit.far("brickFront").walls(around(1, 16), { from: 0, to: 8.7, top: false });
  kit.far("teal").walls(around(1.01, 16), { from: 8.7, to: WALL, top: false });
  for (let i = 0; i < N; i += 2) {
    const [x, z] = at(1.01, angle(i));
    if (Math.abs(x) < 10 && z < 0) continue;
    kit.near("brick").box([x, 4.9, z], [1, 7.6, 1], false);
    kit.near("stone").box([x, 8.55, z], [1.25, 0.35, 1.25]);
  }
}

/** A white roof on masts, hung by cables. */
function roof(kit: Kit): void {
  // Glass over the stand by the street, so that one can see in.
  band(
    kit,
    (i) => (glazed(i) ? "clear" : i % 2 ? "sheetWhite" : "steelWhite"),
    "near",
    [IN, LIP],
    [1.02, EAVES],
    1,
  );
  band(
    kit,
    (i) => (glazed(i) ? "clear" : "white"),
    "near",
    [IN, LIP - 0.2],
    [1.02, EAVES - 0.2],
    -1,
  );
  for (let i = 0; i < N; i++)
    if (glazed(i))
      kit
        .near("steelWhite")
        .bar(v(at(IN, angle(i)), LIP + 0.05), v(at(1.02, angle(i)), EAVES + 0.05), 0.2, 0.2);
  band(kit, all("teal"), "near", [IN, LIP - 0.5], [IN, LIP + 0.05], 1);
  band(kit, all("teal"), "near", [IN, LIP - 0.5], [IN, LIP + 0.05], -1);
  band(kit, all("white"), "near", [1.02, EAVES - 0.3], [1.02, EAVES + 0.05], -1);
  band(
    kit,
    (i) => (i > 9 && i < 15 ? "clear" : "sheetWhite"),
    "far",
    [IN, LIP],
    [1.02, EAVES],
    1,
    16,
  );
  band(kit, all("teal"), "far", [IN, LIP - 0.5], [IN, LIP], 1, 16);
  const cables = kit.near("lineWhite");
  for (let i = 0; i < N; i += 3) {
    const t = angle(i + 0.5);
    const foot = at(0.93, t);
    const head = at(1.02, t);
    kit.near("steelWhite").bar(v(foot, FIRST + (ROWS - 1) * RISE), v(head, 18.4), 0.34, 0.34, true);
    for (const k of [0, -1, 1])
      cables.line([v(head, 18.3), v(at(IN + (k ? 0.04 : 0), t + k * 0.085), LIP + 0.1)], 0.045);
    cables.line([v(head, 18.3), v(at(1.03, t), EAVES)], 0.045);
  }
}

/** A point of the centre circle. */
const circled = (r: number, t: number): V3 => [Math.cos(t) * r, 0.09, Math.sin(t) * r];

/** The pitch, mown in stripes, with its lines and goals. */
function pitch(kit: Kit): void {
  const [w, d] = [66, 17];
  for (let i = 0; i < 12; i++) {
    const stuff = i % 2 ? "turf" : "turfDark";
    const x = -w / 2 + (i + 0.5) * (w / 12);
    kit.near(stuff).flat(rect(x, 0, w / 12, d + 1.2), 0.05);
  }
  kit.far("turf").flat(rect(0, 0, w, d + 1.2), 0.05);
  const line = (x: number, z: number, a: number, b: number): void =>
    kit.near("white").flat(rect(x, z, a, b), 0.09);
  for (const z of [-d / 2, d / 2]) line(0, z, w - 2, 0.18);
  for (const x of [-32, 0, 32]) line(x, 0, 0.18, d);
  for (const s of [-1, 1]) {
    for (const [deep, wide] of [
      [9, 11],
      [3.5, 6],
    ] as const) {
      line(s * (32 - deep), 0, 0.18, wide);
      for (const z of [-wide / 2, wide / 2]) line(s * (32 - deep / 2), z, deep, 0.18);
    }
    const g = kit.near("lineWhite");
    const x = s * 32;
    g.line(
      [
        [x, 0, -2.4],
        [x, 2.2, -2.4],
        [x, 2.2, 2.4],
        [x, 0, 2.4],
      ],
      0.08,
    );
    for (let k = 0; k <= 8; k++) {
      const z = -2.4 + k * 0.6;
      kit.fine("lineWhite").line(
        [
          [x, 2.2, z],
          [x + s * 1.3, 1.7, z],
          [x + s * 1.6, 0, z],
        ],
        0.012,
      );
    }
    for (const y of [0.55, 1.1, 1.65])
      kit.fine("lineWhite").line(
        [
          [x + s * 1.5, y, -2.4],
          [x + s * 1.5, y, 2.4],
        ],
        0.012,
      );
  }
  for (let i = 0; i < 24; i++) {
    const [a, b] = [(i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2];
    kit
      .near("white")
      .facing([circled(4, a), circled(4, b), circled(4.18, b), circled(4.18, a)], [0, 1, 0]);
  }
  // Two teams, a referee who looks the other way.
  for (let i = 0; i < 6; i++) {
    const x = -26 + chance(i, 1) * 24;
    const z = -6.5 + chance(i, 2) * 13;
    figure(kit, { at: [x, 0, z], yaw: -Math.PI / 2 }, "teal", "white");
    figure(kit, { at: [x * -0.9 + 2, 0, -z * 0.8], yaw: Math.PI / 2 }, "red", "black");
  }
  figure(kit, { at: [30.6, 0, 0], yaw: Math.PI / 2 }, "yellow", "black");
  figure(kit, { at: [-30.6, 0, 0.5], yaw: -Math.PI / 2 }, "orange", "black");
  figure(kit, { at: [3, 0, 5], yaw: Math.PI }, "black", "black");
}

/** Floodlights at the four corners of the plot. */
function floodlights(kit: Kit): void {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [x, z] = [sx * 53.4, sz * 17.4];
      const yaw = Math.atan2(x, z * 2.2);
      kit.near("concrete").box([x, 0.4, z], [2.2, 0.8, 2.2], false);
      kit.both("steelWhite").walls(rect(x, z, 1.1, 1.1), {
        from: 0,
        to: 26,
        into: rect(x, z, 0.5, 0.5),
        top: false,
      });
      kit.at([x, 27, z], yaw, (k) => {
        k.both("steelDark").box([0, 0, 0.1], [4.6, 3, 0.4]);
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++)
            k.near("lampWhite").box([-1.65 + i * 1.1, -0.9 + j * 0.9, -0.18], [0.75, 0.6, 0.16]);
        k.far("lampWhite").box([0, 0, -0.18], [4, 2.4, 0.16]);
      });
      for (let y = 3; y < 24; y += 3)
        kit.fine("lineDark").line(
          [
            [x - 0.45, y, z - 0.45],
            [x + 0.45, y + 1.5, z - 0.45],
          ],
          0.04,
        );
    }
}

/** The front gate of 1903: three arches with turnstiles, a gable with the ball. */
function gatehouse(kit: Kit): void {
  const z = -19.1;
  const front: Outline = [
    [-9, 0],
    [9, 0],
    [9, 11.2],
    [4.5, 11.2],
    [0, 14.2],
    [-4.5, 11.2],
    [-9, 11.2],
  ];
  const holes = [-5, 0, 5].map((x) => arch(x, 0.01, 3.2, 3.4, 5.1, 6));
  kit.near("brick").plate(front, holes, [0, 0, z], [1, 0, 0], [0, 1, 0], 1.4);
  kit.far("brick").plate(front, [], [0, 0, z], [1, 0, 0], [0, 1, 0], 1.4);
  for (const s of [kit.near("teal"), kit.far("teal")]) s.box([0, 8.9, z], [18.3, 0.6, 1.6]);
  kit.near("stone").box([0, 6.3, z - 0.1], [18.4, 0.4, 1.6]);
  for (const s of [-1, 1]) {
    kit.near("stone").bar([s * 9.1, 11.3, z], [s * 4.5, 11.3, z], 1.6, 0.3, true);
    kit.near("stone").bar([s * 4.6, 11.3, z], [0, 14.35, z], 1.6, 0.3, true);
    for (const x of [2.5, 7.5]) {
      kit.near("stone").box([s * x, 3, z - 0.75], [0.7, 6, 0.2], false);
      kit.near("lampWarm").box([s * x, 4.1, z - 0.82], [0.3, 0.5, 0.14]);
    }
    kit.near("copper").lathe(
      [s * 8.4, 11.4, z],
      [
        [0, 0.8],
        [1.4, 0.45],
        [2.4, 0.04],
      ],
      8,
    );
    picture(kit.near("sign"), "football", [
      [s * 7 + 1.2, 10.9, z - 0.74],
      [s * 7 + 1.2, 9.4, z - 0.74],
      [s * 7 - 1.2, 9.4, z - 0.74],
      [s * 7 - 1.2, 10.9, z - 0.74],
    ]);
  }
  for (let i = -1; i <= 1; i++) {
    kit.near("black").box([i * 5, 2.4, z + 0.66], [3.3, 4.8, 0.05], false);
    for (const dx of [-0.7, 0.7]) {
      kit.fine("steelDark").box([i * 5 + dx, 0.55, z - 0.3], [0.16, 1.1, 0.16], false);
      for (const y of [0.55, 0.95])
        kit.fine("chrome").box([i * 5 + dx - Math.sign(dx) * 0.35, y, z - 0.3], [0.6, 0.06, 0.06]);
    }
  }
  sign(kit.near("sign"), "exit", [5, 5.75, z - 0.74], 2, 0.5);
  sign(kit.near("sign"), "coffee", [-5, 5.75, z - 0.74], 2, 0.5);
}

/** What stands in the corners the oval leaves: tickets, sausages, the team's bus. */
function corners(kit: Kit): void {
  for (const [x, roofStuff] of [
    [-49.5, "teal"],
    [47.5, "red"],
  ] as const) {
    kit.near("plasterWhite").box([x, 1.3, -18], [2.8, 2.6, 2], false);
    kit
      .near(roofStuff)
      .walls(rect(x, -18, 3.3, 2.5), { from: 2.6, to: 3.5, into: rect(x, -18, 0.3, 0.2) });
    kit.near("glassWarm").box([x, 1.65, -19.02], [1.8, 0.9, 0.05]);
    kit.near("wood").box([x, 1.1, -19.15], [2.2, 0.12, 0.35]);
    for (let i = 0; i < 4; i++)
      figure(
        kit,
        {
          at: [x + (x < 0 ? 2.2 : -2.2) + (x < 0 ? i : -i) * 0.9, 0, -18.9],
          yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2,
        },
        i % 2 ? "teal" : "white",
        "blue",
      );
  }
  // The visitors' bus, parked as far off as the plot allows.
  kit.at([48.5, 0, 17.6], Math.PI / 2, (k) => {
    k.near("red").box([0, 1.7, 0], [2.4, 2.4, 9]);
    k.far("red").box([0, 1.7, 0], [2.4, 2.4, 9], false);
    k.near("glass").box([0, 2.15, 0], [2.46, 0.8, 8.2]);
    k.near("white").box([0, 3, 0], [2.2, 0.2, 8.6]);
    for (const x of [-1.15, 1.15])
      for (const zz of [-3, 3])
        k.near("rubber").pipe(
          [
            [x - 0.15, 0.5, zz],
            [x + 0.15, 0.5, zz],
          ],
          0.5,
          8,
        );
  });
}

function build(kit: Kit): void {
  stand(kit);
  wall(kit);
  roof(kit);
  pitch(kit);
  floodlights(kit);
  gatehouse(kit);
  corners(kit);
  for (const i of [7.5, 16.5, 31.5, 40.5]) {
    const p = at(1.02, angle(i));
    kit.near("lineWhite").line([v(p, 18.3), v(p, 21.6)], 0.07);
  }
  // The score on the back roof, on two legs.
  for (const x of [-4.5, 4.5]) kit.near("steelDark").box([x, 15, 16.4], [0.3, 3.4, 0.3], false);
  for (const s of [kit.near("steelDark"), kit.far("steelDark")])
    s.box([0, 17.7, 16.5], [12.4, 3.3, 0.4]);
  sign(kit.near("sign"), "score", [0, 17.7, 16.27], 11.8, 2.95);
  // One red scarf among all the teal. Nobody sits near him; he does not do the wave.
  const [x, y, z] = LONELY;
  figure(kit, { at: [x, y + 0.45, z], yaw: 0 }, "red", "black");
  kit.near("red").box([x, y + 2.55, z], [1.7, 0.34, 0.08]);
  for (const s of [-0.8, 0.8])
    kit.fine("red").bar([x + s * 0.4, y + 1.75, z], [x + s, y + 2.5, z], 0.14);
}

/** Who sits in the sector `of` eight: a person is a coat and a head. */
function crowd(kit: Kit, of: number): void {
  for (let i = of * 6; i < of * 6 + 6; i++)
    for (let r = 0; r < ROWS; r++) {
      const u = (r + 0.7) / ROWS;
      const [a, b] = [at(u, angle(i)), at(u, angle(i + 1))];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.floor(long / 0.95);
      for (let k = i % 4 === 2 ? 1 : 0; k < n; k++) {
        const seat = i * 977 + r * 61 + k;
        if (chance(seat, 9) > 0.27) continue;
        const [x, z] = mix(a, b, (k + 0.5) / n);
        const y = FIRST + r * RISE + 0.4;
        if (Math.hypot(x - LONELY[0], z - LONELY[2]) < 4.5 && z > 0) continue;
        const pick = chance(seat, 3);
        const coat: StuffName =
          i >= 1 && i <= 5
            ? pick < 0.75
              ? "red"
              : "white"
            : pick < 0.45
              ? "teal"
              : pick < 0.75
                ? "white"
                : "yellow";
        kit
          .fine(coat)
          .walls(rect(x, z, 0.46, 0.4), { from: y, to: y + 0.66, into: rect(x, z, 0.34, 0.26) });
        bloom(kit.fine("plaster"), [x, y + 0.62, z], 0.18);
      }
    }
}
/** The wave goes round: each sector stands up in turn. */
const wave: Moving[] = Array.from({ length: 8 }, (_, s) => ({
  build: (kit: Kit) => crowd(kit, s),
  move(m, now) {
    turned(m, "y", 0, LONELY);
    const lift = Math.max(0, Math.cos(now.time * 2.1 + now.seed * 6 - (s / 8) * Math.PI * 2));
    moved(m, 0, lift ** 6 * 0.6, 0);
  },
}));

const match: Moving = {
  build(kit) {
    ball(kit.near("white"), [0, 0.35, 0], [0.35, 0.35, 0.35], 8, 4);
  },
  move(m, now) {
    const t = now.time + now.seed * 20;
    turned(m, "y", 0, LONELY);
    moved(
      m,
      19 * Math.sin(t * 0.37) + 8 * Math.sin(t * 0.91),
      Math.abs(Math.sin(t * 2.6)) * 1.2,
      5 * Math.sin(t * 0.63) + 1.5 * Math.sin(t * 1.4),
    );
  },
};

export const stadium: Model = {
  item: "stadium",
  high: 28.5,
  ground: "paved",
  yard: [{ kind: "grass", ring: around(0, 32) }],
  trees: [
    [-53, 12],
    [53, 12],
    [-47, 17.5],
    [-54, -12],
    [54, -12],
  ],
  build,
  moving: [
    ...wave,
    match,
    flag([...v(at(1.02, angle(7.5)), 21.4)], "teal", "white", 1.4),
    flag([...v(at(1.02, angle(16.5)), 21.4)], "yellow", "teal", 1.4),
    flag([...v(at(1.02, angle(31.5)), 21.4)], "white", "teal", 1.4),
    flag([...v(at(1.02, angle(40.5)), 21.4)], "teal", "yellow", 1.4),
  ],
  lamps: [
    { at: [-24, 14, 0], range: 40, color: [60, 62, 58] },
    { at: [24, 14, 0], range: 40, color: [60, 62, 58] },
    { at: [0, 5, -20], range: 14, color: [30, 21, 12] },
  ],
};
