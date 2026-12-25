/** The arts: the theatre with its curved front, and the museum with its new white piece. */
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Model, type Moving, turned } from "../kit/model";
import { bench, circle, column, door, figure, hedge, lampPost, rect, vehicle } from "../kit/parts";
import { sign, type SignName } from "../kit/signs";
import {
  balustrade,
  bays,
  body,
  cornice,
  dentils,
  faces,
  mansard,
  on,
  pediment,
  pilaster,
  plinth,
  urn,
  window,
} from "./classic";
import { ball, oval } from "./leisure";

const TRIM = "plasterWhite";

// The theatre: the middle of its round front, and its radius.
const C = -3;
const FRONT = 13;
/** The middle of its dome. */
const DOME = 4.4;
/** Points on the half circle that bulges to the road, from -x to +x, `from`..`to` of it. */
const arc = (r: number, n = 14, from = 0, to = 1): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = Math.PI * (1 + from + ((to - from) * i) / n);
    return [Math.cos(a) * r, C + Math.sin(a) * r];
  });
/** `make` on the tangent at `t` (0..1) of the circle of radius `r`, looking outwards. */
const around = (kit: Kit, r: number, t: number, y: number, make: (k: Kit) => void): void => {
  const a = Math.PI * (1 + t);
  const [x, z] = [Math.cos(a), Math.sin(a)];
  kit.at([x * r, y, C + z * r], Math.atan2(-x, -z), make);
};

const theatre: Model = {
  item: "theatre",
  high: 29,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(0, -12, 47, 16) },
    { kind: "paved", ring: rect(21.5, 4, 4.5, 16) },
  ],
  trees: [
    [-21.5, 16],
    [-21.5, 6],
    [21.5, 16],
    [-15, 17],
    [15, 17],
  ],
  build(kit) {
    foyer(kit);
    house(kit);
    flyTower(kit);
    theatreYard(kit);
  },
  moving: [
    // Three sets of bulbs that take turns round the canopy.
    ...[0, 1, 2].map((group): Moving => ({
      build(kit) {
        for (let i = group; i < 33; i += 3)
          around(kit, 14.62, 0.26 + (i / 32) * 0.48, 4.32, (k) =>
            k.near("lampWarm").box([0, 0, 0], [0.22, 0.22, 0.14]),
          );
      },
      move(m, now) {
        if (Math.floor(now.time * 5 + now.seed * 3) % 3 === group) return;
        // Dark: drawn back into the fascia.
        m[13] = -0.001;
        m[14] = 0.16;
      },
    })),
    {
      build(kit) {
        // The searchlight's beam, leaning out from the roof of the fly tower.
        const rows = [0, 1].map((end) =>
          Array.from({ length: 9 }, (_, i): V3 => {
            const a = (i / 8) * Math.PI * 2;
            const r = end ? 2.4 : 0.35;
            return [
              Math.cos(a) * r + end * 12,
              27.6 + end * 26 + Math.sin(a) * r * 0.4,
              13.5 + Math.sin(a) * r,
            ];
          }),
        );
        kit.near("clear").grid(rows);
        kit.near("clear").grid(rows.map((r) => r.toReversed()));
      },
      move(m, now) {
        turned(m, "y", now.time * 0.5 + now.seed * 6, [0, 0, 13.5]);
        if (now.lamps < 0.5) m[0] = m[2] = m[5] = m[8] = m[10] = m[12] = m[14] = 0;
      },
    },
  ],
  lamps: [
    { at: [-6, 3.4, -18], range: 17, color: [40, 24, 12] },
    { at: [6, 3.4, -18], range: 17, color: [40, 24, 12] },
    { at: [17.5, 3, -6], range: 9, color: [20, 16, 10] },
  ],
};

/** The half drum: glass doors below, a colonnade above, a balustrade on top. */
function foyer(kit: Kit): void {
  // Below: lit glass set back, stone piers in front of it.
  kit.near("glassWarm").walls(arc(11.8), { from: 0.3, to: 4.4, top: false });
  kit.near("stoneGrey").walls(arc(FRONT + 0.4), { from: 0, to: 0.3 });
  kit.far("glass").walls(arc(12.2, 8), { from: 0, to: 4.4, top: false });
  for (let i = 0; i <= 10; i++) {
    const t = 0.02 + (i / 10) * 0.96;
    around(kit, 12.3, t, 0, (k) => {
      k.near("stone").walls(rect(0, 0, 0.95, 1), { from: 0.3, to: 4.4, top: false });
      k.near(TRIM).box([0, 0.55, 0], [1.15, 0.5, 1.2]);
    });
  }
  for (let i = 0; i < 30; i++)
    around(kit, 11.82, (i + 0.5) / 30, 0, (k) => {
      k.fine("bronze").box([0, 2.3, 0], [0.07, 4, 0.06], false);
    });
  const posters: readonly SignName[] = ["circus", "art", "masks", "art", "circus", "masks"];
  [0.11, 0.21, 0.31, 0.69, 0.79, 0.89].forEach((t, i) =>
    around(kit, 12.15, t, 0, (k) => {
      k.near("gold").box([0, 2.1, 0.06], [1.75, 2.15, 0.1]);
      sign(k.near("sign"), posters[i]!, [0, 2.1, -0.02], 1.55, 1.95);
    }),
  );
  kit.near("teal").walls(arc(FRONT), { from: 4.4, to: 5.1, top: false });
  kit.far("teal").walls(arc(FRONT, 6), { from: 4.4, to: 5.1, top: false });
  kit.near(TRIM).flat(arc(FRONT), 5.1);
  kit.near(TRIM).flat(arc(FRONT), 4.4, false);
  // Above: windows between white columns.
  body(kit, arc(10.9), 5.1, 11.8, "brick", "brickFront");
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    around(kit, 10.93, t, 0, (k) => window(k, 0, 5.8, 1.7, 4.8, "arch", TRIM));
  }
  for (let i = 0; i <= 9; i++) {
    const t = 0.012 + (i / 9) * 0.976;
    const a = Math.PI * (1 + t);
    const [x, z] = [Math.cos(a) * 12.25, C + Math.sin(a) * 12.25];
    kit.near(TRIM).box([x, 5.27, z], [1.1, 0.34, 1.1], false);
    kit.near(TRIM).lathe(
      [x, 5.1, z],
      [
        [0.34, 0.52],
        [0.5, 0.4],
        [2.7, 0.4],
        [6.15, 0.33],
        [6.35, 0.5],
      ],
      10,
    );
    kit.near(TRIM).box([x, 11.6, z], [1.1, 0.4, 1.1]);
    if (i % 3 === 0) kit.far(TRIM).walls(rect(x, z, 0.8, 0.8), { from: 5.1, to: 11.8, top: false });
  }
  kit.near(TRIM).flat(arc(12.75), 11.8, false);
  kit.near(TRIM).walls(arc(12.75), { from: 11.8, to: 13.1, top: false });
  kit.near(TRIM).walls(arc(13.1), { from: 13.1, to: 13.45, top: false });
  kit.near(TRIM).flat(arc(13.1), 13.1, false);
  kit.far(TRIM).walls(arc(12.9, 6), { from: 11.8, to: 13.45, top: false });
  kit.both("zinc").flat(arc(13.1, 8), 13.45);
  balustrade(kit, arc(12.6, 10), 13.45, TRIM);
  for (const [x, z] of arc(12.6, 5)) urn(kit, [x, 14.55, z], 1.3, TRIM);
  // Behind the columns' feet and on the frieze, the name.
  sign(kit.near("sign"), "theatre", [0, 12.45, C - 12.88], 5.6, 1.15);
  canopy(kit);
}

/** A curved canopy over the doors, with what is on tonight standing on it. */
function canopy(kit: Kit): void {
  const [out, back] = [arc(14.55, 12, 0.25, 0.75), arc(12, 12, 0.25, 0.75)];
  const ring = [...out, ...back.toReversed()];
  kit.near("teal").walls(ring, { from: 4.05, to: 4.62, top: false });
  kit.near("zinc").flat(ring, 4.62);
  kit.far("teal").walls(arc(14.5, 4, 0.25, 0.75), { from: 4.05, to: 4.62, top: false });
  kit
    .near("lampWarm")
    .flat(arc(13.7, 12, 0.3, 0.7).concat(arc(13.3, 12, 0.3, 0.7).toReversed()), 4.04, false);
  kit.near("teal").flat(ring, 4.05, false);
  kit.near("lineYellow").line(
    out.map(([x, z]): V3 => [x, 4.66, z]),
    0.06,
  );
  const z = C - 14.3;
  kit.near("steelDark").box([0, 5.35, z + 0.1], [6.4, 1.45, 0.12]);
  sign(kit.near("sign"), "tonight", [0, 5.35, z + 0.02], 6, 1.25);
}

/** The auditorium under its dome, the two stair wings, and the mask that looks down the street. */
function house(kit: Kit): void {
  const all = rect(0, 3.2, 26, 12.4);
  body(kit, all, 0, 15, "brick", "brickFront");
  cornice(kit, all, 14.4, 0.6, 0.8, TRIM);
  kit.near("teal").walls(rect(0, 3.2, 26.14, 12.54), { from: 13.6, to: 14.4, top: false });
  kit.both("zinc").flat(all, 15.2);
  for (const x of [-16.5, 16.5]) wing(kit, x);
  // The gable piece that carries the mask.
  const z = -3.25;
  const crest: P2[] = [
    [-5, 14.9],
    [5, 14.9],
    [5, 18.2],
    ...arch(0, 18.2, 7.4, 18.4, 21.2, 6).slice(1, -1),
    [-5, 18.2],
  ];
  kit.near("brick").plate(crest, [], [0, 0, z + 0.4], [1, 0, 0], [0, 1, 0], 0.6);
  kit.far("brick").facing(
    [
      [-5, 14.9, z],
      [5, 14.9, z],
      [5, 18, z],
      [0, 21.2, z],
      [-5, 18, z],
    ],
    [0, 0, -1],
  );
  kit.near(TRIM).bars(
    crest.slice(1).map(([x, y]): V3 => [x, y + 0.1, z + 0.4]),
    0.8,
    0.28,
  );
  mask(kit, [0, 18.3, z]);
  for (const x of [-4.7, 4.7]) urn(kit, [x, 18.3, z + 0.4], 1.5, "gold");
  // The dome.
  const dome: V3 = [0, 15.2, DOME];
  kit.near("stone").walls(circle(0, DOME, 6.6, 12), { from: 15.2, to: 18.2, top: false });
  kit.far("stone").walls(circle(0, DOME, 6.8, 8), { from: 15.2, to: 18.2, top: false });
  for (const [x, cz] of circle(0, DOME, 6.8, 12))
    kit.near(TRIM).box([x, 16.7, cz], [0.55, 3, 0.55]);
  kit.near(TRIM).lathe(
    dome,
    [
      [3, 6.6],
      [3, 7.2],
      [3.45, 7.3],
      [3.5, 6.4],
    ],
    24,
  );
  const shell: P2[] = [
    [3.4, 6.5],
    [4.6, 6.25],
    [6, 5.45],
    [7.3, 4.1],
    [8.2, 2.5],
    [8.6, 1.2],
  ];
  kit.near("copper").lathe(dome, shell, 24);
  kit.far("copper").lathe(
    dome,
    [
      [3, 6.8],
      [6, 5.4],
      [8.6, 1.2],
      [10.6, 0.1],
    ],
    8,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.near("gold").bars(
      shell.map(([y, r]): V3 => [
        Math.cos(a) * (r + 0.02),
        15.2 + y,
        DOME + Math.sin(a) * (r + 0.02),
      ]),
      0.14,
      0.1,
    );
  }
  kit.near("glassWarm").lathe(
    dome,
    [
      [8.6, 1.1],
      [10, 1.1],
    ],
    8,
  );
  for (const [x, cz] of circle(0, DOME, 1.15, 8))
    kit.near(TRIM).box([x, 24.5, cz], [0.18, 1.5, 0.18]);
  kit.near("copper").lathe(
    dome,
    [
      [10, 1.4],
      [10.5, 1],
      [11.2, 0.25],
    ],
    10,
  );
  kit.near("gold").lathe(
    dome,
    [
      [11.2, 0.2],
      [11.6, 0.4],
      [12, 0.1],
      [13, 0.03],
    ],
    8,
  );
}

/** One eye of the mask, smiling. */
const eye = (cx: number): P2[] => [
  [cx - 0.5, 0.45],
  [cx, 0.3],
  [cx + 0.5, 0.45],
  [cx + 0.3, 0.85],
  [cx, 0.95],
  [cx - 0.3, 0.85],
];

/** A golden face of comedy, 4 m high. */
function mask(kit: Kit, [x, y, z]: V3): void {
  const face = oval(0, 0, 1.75, 2.15, 18).map(([a, b]): P2 => [a * (b < 0 ? 1 + b * 0.12 : 1), b]);
  const mouth: P2[] = [
    [-1.05, -0.45],
    [-0.5, -0.65],
    [0, -0.7],
    [0.5, -0.65],
    [1.05, -0.45],
    [0.7, -1.2],
    [0, -1.55],
    [-0.7, -1.2],
  ];
  kit
    .near("gold")
    .plate(face, [eye(-0.7), eye(0.7), mouth], [x, y, z - 0.25], [1, 0, 0], [0, 1, 0], 0.5);
  kit.far("gold").facing(
    oval(x, y, 1.75, 2.15, 7).map(([a, b]): V3 => [a, b, z - 0.4]),
    [0, 0, -1],
  );
  kit.near("black").box([x, y - 0.2, z + 0.05], [2.6, 2.7, 0.08]);
  kit.near("gold").pipe(
    [
      [x, y + 0.45, z - 0.5],
      [x, y - 0.25, z - 0.82],
      [x, y - 0.36, z - 0.5],
    ],
    0.17,
    6,
  );
  // Laurel, leaf by leaf.
  for (let i = 0; i < 17; i++) {
    const a = 0.35 + (i / 16) * (Math.PI - 0.7);
    const [u, v] = [x + Math.cos(a) * 1.85, y + Math.sin(a) * 2.25];
    kit
      .near("green")
      .bar(
        [u, v, z - 0.45],
        [u - Math.sin(a + 0.6) * 0.7, v + Math.cos(a + 0.6) * 0.7, z - 0.55],
        0.3,
        0.12,
        true,
      );
  }
}

/** A stair wing at the side: two storeys of tall windows, a balustrade round its flat roof. */
function wing(kit: Kit, x: number): void {
  const out = rect(x, 4.5, 7, 15);
  body(kit, out, 0, 10.4, "brick", "brickFront");
  const [front, back, left, right] = faces(x, 4.5, 7, 15);
  const outer = x < 0 ? left : right;
  const stage = x > 0;
  for (const face of [front, back, outer]) {
    const n = face === outer ? 4 : 2;
    on(kit, face, (k) => {
      for (const u of bays(face.long, n)) {
        // The stage door takes the place of one window.
        if (!(stage && face === front && u > 0)) window(k, u, 1.3, 1.4, 2.7, "arch", TRIM);
        window(k, u, 5.4, 1.5, 3, "bow", TRIM);
      }
      for (const u of [-face.long / 2 + 0.4, face.long / 2 - 0.4])
        pilaster(k, u, 0.3, 9.3, 0.65, TRIM);
    });
  }
  kit.near("stoneGrey").walls(rect(x, 4.5, 7.2, 15.2), { from: 0, to: 0.5, top: false });
  kit.near("teal").walls(rect(x, 4.5, 7.14, 15.14), { from: 9.3, to: 9.9, top: false });
  cornice(kit, out, 9.9, 0.45, 0.6, TRIM);
  dentils(kit, front, 9.9, 0.9, TRIM);
  kit.both("zinc").flat(out, 10.55);
  balustrade(
    kit,
    x < 0
      ? [
          [x + 3.5, -2.9],
          [x - 3.4, -2.9],
          [x - 3.4, 11.9],
          [x + 3.5, 11.9],
        ]
      : [
          [x - 3.5, -2.9],
          [x + 3.4, -2.9],
          [x + 3.4, 11.9],
          [x - 3.5, 11.9],
        ],
    10.55,
    TRIM,
  );
}

function flyTower(kit: Kit): void {
  const out = rect(0, 13.5, 17, 9);
  body(kit, out, 0, 23, "brick", "brickFront");
  const [, back, left, right] = faces(0, 13.5, 17, 9);
  for (const face of [back, left, right])
    on(kit, face, (k) => {
      const n = face === back ? 5 : 3;
      for (let i = 0; i <= n; i++)
        pilaster(k, (i / n - 0.5) * (face.long - 0.8), 15.6, 22.4, 0.7, TRIM);
      for (const u of bays(face.long - 0.8, n)) window(k, u, 17.2, 1.1, 3.6, "arch", TRIM);
    });
  on(kit, back, (k) => {
    for (const u of bays(16, 5)) {
      window(k, u, 2, 1.4, 2.6, "flat", TRIM);
      window(k, u, 7, 1.4, 2.8, "arch", TRIM);
      window(k, u, 12, 1.4, 2.4, "gable", TRIM);
    }
  });
  cornice(kit, out, 10.6, 0.3, 0.45, TRIM);
  kit.near("teal").walls(rect(0, 13.5, 17.14, 9.14), { from: 22.2, to: 23, top: false });
  cornice(kit, out, 23, 0.6, 0.8, TRIM);
  mansard(kit, [0, 13.5, 17.6, 9.6], 23.8, 3.4, 2.6, "slate", "copper");
  kit.near("steelDark").lathe(
    [0, 27.2, 13.5],
    [
      [0, 0.8],
      [0.3, 0.6],
      [0.9, 0.6],
      [1, 0.2],
    ],
    8,
  );
  kit.near("lampWhite").box([0.3, 27.9, 13.5], [0.7, 0.5, 0.5]);
}

/** Forecourt, and at the stage door poor Yorick with his coffee. */
function theatreYard(kit: Kit): void {
  door(kit, { at: [18.25, 0, -3] }, { wide: 1.3, high: 2.5, steps: 1, trim: TRIM, leaf: "teal" });
  const [x, z] = [16.2, -4.4];
  kit.near("wood").box([x, 0.45, z], [1.2, 0.9, 0.8], false);
  ball(kit.near("plasterWhite"), [x - 0.18, 1.22, z], [0.27, 0.25, 0.28], 10, 5);
  kit.near("plasterWhite").box([x - 0.18, 0.99, z - 0.07], [0.3, 0.16, 0.3]);
  for (const s of [-0.1, 0.1])
    kit.fine("black").box([x - 0.18 + s, 1.21, z - 0.27], [0.11, 0.11, 0.05]);
  kit.fine("black").box([x - 0.18, 1.09, z - 0.27], [0.06, 0.08, 0.05]);
  for (let i = -2; i <= 2; i++)
    kit.fine("black").box([x - 0.18 + i * 0.05, 0.99, z - 0.225], [0.012, 0.1, 0.02]);
  kit.near("red").lathe(
    [x + 0.33, 0.9, z - 0.1],
    [
      [0, 0.1],
      [0.28, 0.14],
      [0.28, 0.11],
      [0.24, 0.01],
    ],
    10,
  );
  kit.fine("lineRed").line(
    [
      [x + 0.45, 1.12, z - 0.1],
      [x + 0.55, 1.07, z - 0.1],
      [x + 0.45, 0.98, z - 0.1],
    ],
    0.02,
  );
  for (const px of [-19, -13.5, 13.5]) {
    lampPost(kit, [px, 0, -15], 4);
  }
  bench(kit, { at: [-18, 0, -10] });
  vehicle(kit, { at: [-19.5, 0, -17.8], yaw: Math.PI / 2 }, "yellow", "car", "lampWarm");
  for (const s of [-1, 1]) hedge(kit, [s * 23.3, -4], [s * 23.3, 19], 1.1);
  hedge(kit, [-22.5, 19.3], [22.5, 19.3], 1.1);
  // A queue's posts and red rope before the doors.
  for (const s of [-1, 1]) {
    const posts = [-19.4, -18.2, -17].map((pz): V3 => [s * 3.2, 0, pz]);
    for (const [px, , pz] of posts) kit.fine("gold").bar([px, 0, pz], [px, 1, pz], 0.09);
    kit.fine("lineRed").line(
      posts.map(([px, , pz]): V3 => [px, 0.92, pz]),
      0.045,
    );
  }
  figure(kit, { at: [4.1, 0, -18], yaw: -1.2 }, "black");
  figure(kit, { at: [5, 0, -18.3], yaw: 1.6 }, "red");
}

// The museum: the old wing's middle, and the new one's window.
const OLD = -12;
/** The cantilever: x from and to, its front at foot and head, floor and roof. */
const NEW = { x0: 4.5, x1: 25.5, low: -13.6, high: -16.4, y0: 7.2, y1: 16, back: 9 };
/** Where the slanted front is at height y. */
const sawn = (y: number): number =>
  NEW.low + ((y - NEW.y0) / (NEW.y1 - NEW.y0)) * (NEW.high - NEW.low);

const museum: Model = {
  item: "museum",
  high: 21.5,
  ground: "grass",
  yard: [
    { kind: "paved", ring: rect(OLD, -12, 30, 15) },
    { kind: "sand", ring: rect(15, -8, 23, 23) },
    { kind: "paved", ring: rect(15, 15, 23, 8) },
  ],
  trees: [
    [-25, -15],
    [-24, 17],
    [-12, 17.5],
    [1, 17],
    [26, 16],
  ],
  build(kit) {
    oldWing(kit);
    newWing(kit);
    skeleton(kit);
    court(kit);
  },
  moving: [
    // The mobile on its mast: the wind turns it.
    {
      build(kit) {
        const y = 4.4;
        kit.near("chrome").bar([14.4, y, -9], [19.8, y + 0.5, -9], 0.1);
        kit.near("chrome").bar([17.1, y + 0.25, -10.8], [17.1, y - 0.1, -7.2], 0.08);
        for (const [x, dy, z, r, stuff] of [
          [14.4, -0.7, -9, 0.75, "red"],
          [19.8, -0.2, -9, 0.5, "yellow"],
          [17.1, -0.9, -10.8, 0.45, "blue"],
          [17.1, -1.2, -7.2, 0.6, "teal"],
        ] as const) {
          kit.fine("lineDark").line(
            [
              [x, y + dy + r, z],
              [x, y - dy * 0.1, z],
            ],
            0.015,
          );
          const disc = circle(x, y + dy, r, 14).map(([a, b]): V3 => [a, b, z]);
          kit.near(stuff).facing(disc, [0, 0, -1]);
          kit.near(stuff).facing(disc, [0, 0, 1]);
        }
      },
      move: (m, now) =>
        turned(m, "y", now.time * (0.15 + now.wind * 0.04) + now.seed * 6, [17.1, 0, -9]),
    },
    // The dog, very pleased.
    {
      build(kit) {
        kit.near("rust").pipe(
          [
            [1.9, 0.62, -15.6],
            [2.3, 0.85, -15.6],
            [2.42, 1.15, -15.6],
          ],
          0.07,
          5,
        );
      },
      move: (m, now) =>
        turned(m, "x", 0.6 * Math.sin(now.time * 9 + now.seed * 9), [2, 0.62, -15.6]),
    },
  ],
  lamps: [
    { at: [OLD, 3.4, -11], range: 17, color: [34, 23, 13] },
    { at: [15, 6.5, -10], range: 14, color: [30, 26, 20] },
  ],
};

function oldWing(kit: Kit): void {
  const all = rect(OLD, 4, 28, 17);
  plinth(kit, [OLD, 4, 28.4, 17.8], 1.1);
  body(kit, all, 1.1, 12.4, "stone", "brickFrontPale");
  const [front, back, left, right] = faces(OLD, 4, 28, 17);
  for (const face of [front, back, left, right]) {
    const n = face === front || face === back ? 7 : 4;
    on(kit, face, (k) => {
      bays(face.long, n).forEach((u, i) => {
        // The portico hides the middle of the front; the new wing the right side.
        if (face === front && Math.abs(u) < 6) return;
        window(k, u, 2.2, 1.6, 3.1, "arch", TRIM);
        window(k, u, 7.3, 1.6, 3.2, i % 2 ? "gable" : "bow", TRIM);
      });
      for (let i = 0; i <= n; i++)
        pilaster(k, (i / n - 0.5) * (face.long - 0.7), 1.1, 11.6, 0.65, TRIM);
    });
    dentils(kit, face, 12, 1.1, TRIM);
  }
  cornice(kit, all, 6.1, 0.25, 0.4, TRIM);
  kit.near("teal").walls(rect(OLD, 4, 28.14, 17.14), { from: 11, to: 11.7, top: false });
  cornice(kit, all, 12, 0.65, 0.75, TRIM);
  balustrade(
    kit,
    [
      [OLD - 13.8, -4.4],
      [OLD + 13.8, -4.4],
      [OLD + 13.8, 12.4],
      [OLD - 13.8, 12.4],
      [OLD - 13.8, -4.4],
    ],
    12.75,
    TRIM,
  );
  kit.both("zinc").flat(all, 12.75);
  mansard(kit, [OLD, 4, 25, 14], 12.75, 3.6, 3, "slate", "copper");
  // A small copper dome, for the light over the great stair.
  const at: V3 = [OLD, 16.4, 4];
  kit.both("stone").walls(circle(OLD, 4, 3.2, 8, Math.PI / 8), { from: 16.4, to: 18, top: false });
  for (const [x, z] of circle(OLD, 4, 3.05, 8))
    kit.near("glassWarm").box([x, 17.2, z], [0.6, 1.1, 0.6]);
  kit.near(TRIM).lathe(
    at,
    [
      [1.6, 3.2],
      [1.6, 3.6],
      [1.9, 3.6],
      [1.95, 3],
    ],
    16,
  );
  kit.both("copper").lathe(
    at,
    [
      [1.9, 3.1],
      [2.8, 2.7],
      [3.6, 1.8],
      [4, 0.6],
      [4.2, 0.05],
    ],
    12,
  );
  kit.near("gold").lathe(
    at,
    [
      [4.1, 0.12],
      [4.5, 0.3],
      [4.9, 0.05],
    ],
    8,
  );
  portico(kit);
}

function portico(kit: Kit): void {
  kit.near("stoneGrey").box([OLD, 0.55, -6.4], [11.6, 1.1, 3.8], false);
  for (let i = 0; i < 6; i++)
    kit
      .near("stoneGrey")
      .box([OLD, (i + 0.5) * 0.183, -8.3 - (5 - i) * 0.34 - 0.17], [11.6, 0.183, 0.34], false);
  for (const x of [-4.8, -1.7, 1.7, 4.8]) column(kit, [OLD + x, 1.1, -7.3], 9.7, 0.55, TRIM);
  kit.both("stone").box([OLD, 11.4, -6.4], [11.4, 1.2, 3], true);
  kit.near("teal").box([OLD, 11.05, -7.92], [11.4, 0.18, 0.08]);
  pediment(kit, [OLD, 12, -7.6], 11.4, 3, 6, { trim: TRIM, roof: "copper" });
  sign(kit.near("sign"), "museum", [OLD, 11.55, -7.93], 4, 0.85);
  sign(kit.near("sign"), "dinosaur", [OLD, 13.1, -7.42], 1.5, 1.5);
  urn(kit, [OLD, 15.2, -7.5], 1.3, "gold");
  door(kit, { at: [OLD, 1.1, -4.5] }, { wide: 2.4, high: 3.8, steps: 0, trim: TRIM, leaf: "wood" });
  on(kit, { at: [OLD, 0, -4.5], yaw: 0, long: 12 }, (k) => {
    for (const x of [-3.4, 0, 3.4]) window(k, x, 7.3, 1.7, 3.1, "arch", TRIM);
    for (const x of [-3.4, 3.4]) window(k, x, 2.2, 1.6, 3.1, "arch", TRIM);
  });
  for (const x of [-7.8, 7.8]) {
    kit.near("stone").box([OLD + x, 0.6, -9], [1.6, 1.2, 1.6], false);
    urn(kit, [OLD + x, 1.2, -9], 2.2, TRIM);
    lampPost(kit, [OLD + x, 0, -13], 4);
  }
}

/** The white box that hangs over the court, sawn off at the front, with one window as big as a house. */
function newWing(kit: Kit): void {
  const { x0, x1, y0, y1, back, low, high } = NEW;
  const s = kit.both("sheetWhite");
  for (const [x, out] of [
    [x0, -1],
    [x1, 1],
  ] as const)
    s.facing(
      [
        [x, y0, low],
        [x, y1, high],
        [x, y1, back],
        [x, y0, back],
      ],
      [out, 0, 0],
    );
  s.facing(
    [
      [x0, y0, back],
      [x1, y0, back],
      [x1, y1, back],
      [x0, y1, back],
    ],
    [0, 0, 1],
  );
  kit.both("grass").flat(rect((x0 + x1) / 2, (high + back) / 2, x1 - x0, back - high), y1);
  s.facing(
    [
      [x0, y0, low],
      [x1, y0, low],
      [x1, y0, back],
      [x0, y0, back],
    ],
    [0, -1, 0],
  );
  // The frame of the window, leaning as the cut does.
  const long = Math.hypot(y1 - y0, high - low);
  const v: V3 = [0, (y1 - y0) / long, (high - low) / long];
  const half = (x1 - x0) / 2;
  const hole: P2[] = [
    [-half + 1, 1.1],
    [half - 1, 1.1],
    [half - 1, long - 1],
    [-half + 1, long - 1],
  ];
  s.plate(
    [
      [-half, 0],
      [half, 0],
      [half, long],
      [-half, long],
    ],
    [hole],
    [(x0 + x1) / 2, y0, low],
    [1, 0, 0],
    v,
    0.35,
  );
  // Far off the window is one dark slab.
  kit.far("glass").facing(
    [
      [x0 + 1, 8.2, sawn(8.2) - 0.1],
      [x1 - 1, 8.2, sawn(8.2) - 0.1],
      [x1 - 1, 15, sawn(15) - 0.1],
      [x0 + 1, 15, sawn(15) - 0.1],
    ],
    [0, 0, -1],
  );
  // The room behind it.
  const [a, b, deep] = [x0 + 1, x1 - 1, -8.5];
  const [f, c] = [8.2, 15];
  const inside = kit.near("concreteDark");
  inside.facing(
    [
      [a, f, deep],
      [b, f, deep],
      [b, c, deep],
      [a, c, deep],
    ],
    [0, 0, -1],
  );
  for (const [x, out] of [
    [a, 1],
    [b, -1],
  ] as const)
    inside.facing(
      [
        [x, f, sawn(f)],
        [x, f, deep],
        [x, c, deep],
        [x, c, sawn(c)],
      ],
      [out, 0, 0],
    );
  inside.facing(
    [
      [a, c, sawn(c)],
      [b, c, sawn(c)],
      [b, c, deep],
      [a, c, deep],
    ],
    [0, -1, 0],
  );
  kit.near("wood").facing(
    [
      [a, f, sawn(f)],
      [b, f, sawn(f)],
      [b, f, deep],
      [a, f, deep],
    ],
    [0, 1, 0],
  );
  for (const x of [9, 15, 21]) kit.near("lampWhite").box([x, c - 0.1, -12], [2.4, 0.12, 0.4]);
  // Thin bars in the glass.
  for (const x of [a + (b - a) / 4, a + (3 * (b - a)) / 4])
    kit.fine("lineDark").line(
      [
        [x, f, sawn(f) - 0.1],
        [x, c, sawn(c) - 0.1],
      ],
      0.04,
    );
  // The city's tiles under its edge.
  for (const x of [x0 - 0.04, x1 + 0.04]) kit.both("teal").box([x, y0 + 0.35, -2], [0.08, 0.5, 21]);
  // Slit windows down the sides.
  for (const x of [x0 - 0.02, x1 + 0.02])
    for (const [z, w] of [
      [-7, 0.7],
      [-4.5, 0.7],
      [1, 3],
      [6, 0.7],
    ] as const)
      kit.near("glassWarm").box([x, 11.8, z], [0.06, 4.4, w]);
  for (const x of [8, 14]) kit.near("clear").box([x, y1 + 0.3, 0], [3.4, 0.6, 9]);
  // What it stands on: a glass hall at the back, a link to the old house.
  body(kit, rect(14, 4, 14, 10), 0, 7.2, "glassFront", "glassFront");
  kit.near("concrete").walls(rect(14, 4, 14.3, 10.3), { from: 0, to: 0.4 });
  kit.near("steelWhite").box([14, 3.6, -1.6], [5, 0.2, 1.6]);
  body(kit, rect(4.5, 7, 5, 7), 0, 6, "glassFront", "glassFront");
  kit.both("wood").box([4.5, 6.15, 7], [5.4, 0.3, 7.4]);
}

/** Old bones behind the great window: the head comes forward to see who has come. One leg is short of a shin. */
function skeleton(kit: Kit): void {
  const bone = kit.near("plasterWhite");
  const spine: V3[] = [
    [23.8, 9, -9.4],
    [22, 9.3, -10.4],
    [20.4, 10.4, -11],
    [18.6, 11.6, -11.2],
    [16, 12, -11.3],
    [13.6, 11.6, -11.6],
    [12, 12.6, -12.2],
    [11, 13.6, -13],
    [10, 13.6, -13.9],
  ];
  bone.pipe(spine, 0.2, 6);
  spine.forEach(([x, y, z], i) => {
    if (i > 1) kit.fine("plasterWhite").box([x, y + 0.3, z], [0.14, 0.4, 0.14]);
  });
  for (let i = 0; i < 6; i++) {
    const x = 18.4 - i * 0.85;
    const drop = 2 - Math.abs(i - 2.5) * 0.25;
    for (const side of [-1, 1])
      bone.pipe(
        [
          [x, 11.8, -11.25],
          [x - 0.1, 11.3, -11.25 + side * 0.9],
          [x - 0.25, 11.8 - drop, -11.25 + side * 0.8],
        ],
        0.085,
        4,
      );
  }
  // The skull: a long snout and a jaw that hangs a little.
  ball(bone, [9.8, 13.55, -14.1], [0.7, 0.55, 0.6], 8, 4);
  bone.bar([9.6, 13.4, -14.3], [8.2, 12.9, -15], 0.55, 0.45, true);
  bone.bar([9.8, 13, -14], [8.4, 12.35, -14.8], 0.4, 0.14, true);
  for (let i = 0; i < 5; i++) {
    const t = i / 5;
    kit
      .fine("plasterWhite")
      .box([9.3 - t * 1.1, 12.95 - t * 0.38, -14.5 - t * 0.55], [0.09, 0.3, 0.09]);
  }
  kit.near("black").box([9.65, 13.75, -14.68], [0.3, 0.28, 0.1]);
  const leg = (x: number, z: number, hip: number, shin: boolean): void => {
    bone.pipe(
      [
        [x, hip, -11.3],
        [x - 0.35, 10, z],
      ],
      0.2,
      6,
    );
    ball(bone, [x - 0.35, 10, z], [0.28, 0.28, 0.28], 6, 3);
    if (!shin) return;
    bone.pipe(
      [
        [x - 0.35, 10, z],
        [x - 0.1, 8.3, z],
      ],
      0.15,
      6,
    );
    bone.box([x - 0.35, 8.32, z], [0.85, 0.22, 0.5]);
  };
  leg(18, -12.4, 11.5, true);
  leg(18.4, -10, 11.5, true);
  leg(14, -10.2, 11.5, true);
  // The one that is outside.
  leg(13.6, -12.6, 11.5, false);
  bone.box([13.4, 8.32, -12.8], [0.8, 0.22, 0.5]);
}

/** Sculptures on gravel, people looking up, and a dog with something long and white. */
function court(kit: Kit): void {
  kit.near("concrete").box([17.1, 0.3, -9], [1.6, 0.6, 1.6], false);
  kit.near("chrome").bar([17.1, 0.6, -9], [17.1, 4.7, -9], 0.14);
  kit.near("concrete").box([8.5, 0.4, -9.5], [2, 0.8, 2], false);
  for (const [y, r] of [
    [1.6, 0.8],
    [2.85, 0.55],
    [3.7, 0.35],
  ] as const)
    ball(kit.near("bronze"), [8.5, y, -9.5], [r, r, r], 10, 5);
  kit.near("concrete").box([23.5, 0.25, -12], [2.6, 0.5, 1.4], false);
  kit.near("steelRed").pipe(
    Array.from({ length: 11 }, (_, i): V3 => {
      const a = (i / 10) * Math.PI * 1.5 - Math.PI / 4;
      return [23.5 + Math.cos(a) * 1.4, 1.55 + Math.sin(a) * 1.5, -12];
    }),
    0.24,
    7,
  );
  bench(kit, { at: [9, 0, -15.5], yaw: Math.PI });
  bench(kit, { at: [22, 0, -17], yaw: Math.PI });
  figure(kit, { at: [12, 0, -17.5], yaw: Math.PI }, "red", "blue");
  figure(kit, { at: [13, 0, -17.8], yaw: Math.PI - 0.3 }, "yellow");
  dog(kit, [1.4, 0, -15.6]);
  hedge(kit, [27.2, -18], [27.2, 19], 1);
  hedge(kit, [-26.5, 19.3], [26.5, 19.3], 1);
  hedge(kit, [-26.5, -19.3], [-17, -19.3], 0.8);
  hedge(kit, [-7, -19.3], [3, -19.3], 0.8);
  for (const x of [5, 27]) lampPost(kit, [x - 0.8, 0, -18], 4);
}

function dog(kit: Kit, [x, , z]: V3): void {
  const s = kit.near("rust");
  ball(s, [x, 0.55, z], [0.6, 0.3, 0.27], 8, 4);
  ball(s, [x - 0.65, 0.9, z], [0.27, 0.25, 0.23], 8, 4);
  s.box([x - 0.95, 0.82, z], [0.28, 0.16, 0.18]);
  kit.near("black").box([x - 1.1, 0.86, z], [0.08, 0.08, 0.1]);
  for (const side of [-1, 1]) {
    s.box([x - 0.58, 1.06, z + side * 0.2], [0.14, 0.34, 0.08]);
    for (const u of [-0.35, 0.35])
      kit.fine("rust").box([x + u, 0.2, z + side * 0.17], [0.12, 0.4, 0.12], false);
  }
  // The shin, crosswise in its mouth.
  const b = kit.near("plasterWhite");
  b.pipe(
    [
      [x - 1.02, 0.74, z - 0.75],
      [x - 1.02, 0.74, z + 0.75],
    ],
    0.09,
    6,
  );
  for (const end of [-0.75, 0.75])
    for (const up of [-0.09, 0.09])
      ball(b, [x - 1.02, 0.74 + up, z + end], [0.12, 0.12, 0.12], 6, 3);
}

export const artsModels: readonly Model[] = [theatre, museum];
