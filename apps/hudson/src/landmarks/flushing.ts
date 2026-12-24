/**
 * Flushing Meadows. Arthur Ashe Stadium: an octagonal bowl of blue seats under a roof of white fabric that stands on eight steel legs and
 * is open over the court; Louis Armstrong Stadium beside it. The Unisphere, 1964: a steel globe 37 m across with three orbits, on a tripod
 * in a round fountain.
 */
import earcut from "earcut";
import { reach } from "./ballparks";
import type { Kit, Model } from "./kit/model";
import { circle, type Outline, type P2, rank, type V3 } from "./kit/shape";

const up: V3 = [0, 1, 0];

/** Metres from the middle of the court, x east, z south, as the map has them. */
const ASHE: Outline = [
  [32, 71],
  [-4, 88],
  [-55, 68],
  [-87, -5],
  [-67, -56],
  [4, -88],
  [56, -68],
  [88, 4],
  [68, 56],
];
const ARMSTRONG: Outline = [
  [182, -167],
  [172, -186],
  [70, -141],
  [106, -58],
  [208, -103],
  [185, -160],
  [192, -164],
  [189, -170],
];
/** Courts outside: their middles. All lie as the one in the stadium. */
const COURTS: readonly P2[] = [
  [-112, 129],
  [-126, 81],
  [-113, 74],
  [-99, 68],
  [-86, 62],
  [-84, 116],
  [-56, 104],
  [-73, 56],
  [119, 87],
  [146, 76],
  [154, 136],
  [179, 125],
  [128, 148],
  [103, 159],
  [49, 183],
  [23, 194],
  [-15, 146],
  [-2, 205],
  [210, 78],
];
/** The court's long side, from the map: 24 degrees west of north. */
const ALONG: P2 = [-0.41, -0.912];
const ACROSS: P2 = [0.912, -0.41];
const onCourt = (s: number, f: number, y: number, at: P2 = [0, 0]): V3 => [
  at[0] + ACROSS[0] * s + ALONG[0] * f,
  y,
  at[1] + ACROSS[1] * s + ALONG[1] * f,
];

function court(kit: Kit, level: "near" | "far", at: P2, y: number): void {
  const quad = (
    stuff: "courtBlue" | "floodMarble",
    w: number,
    d: number,
    s: number,
    f: number,
    h: number,
  ) =>
    kit[level](stuff).facing(
      [
        onCourt(s - w / 2, f - d / 2, h, at),
        onCourt(s + w / 2, f - d / 2, h, at),
        onCourt(s + w / 2, f + d / 2, h, at),
        onCourt(s - w / 2, f + d / 2, h, at),
      ],
      up,
    );
  quad("courtBlue", 11, 23.8, 0, 0, y);
  if (level === "far") return;
  for (const s of [-5.4, -4.1, 4.1, 5.4]) quad("floodMarble", 0.2, 23.6, s, 0, y + 0.12);
  for (const f of [-11.8, -6.4, 6.4, 11.8]) quad("floodMarble", 8, 0.2, 0, f, y + 0.12);
  quad("floodMarble", 0.2, 12.6, 0, 0, y + 0.12);
  kit.near("lineDark").line([onCourt(-6.4, 0, y + 1, at), onCourt(6.4, 0, y + 1, at)], 0.3);
}

/** The bowl: rays from the court to the eight corners of the wall, `n` to a side. */
function bowl(kit: Kit, level: "near" | "far"): void {
  const floor: Outline = [
    [-11, -21],
    [0, -23],
    [11, -21],
    [13, 0],
    [11, 21],
    [0, 23],
    [-11, 21],
    [-13, 0],
  ].map(([s, f]): P2 => {
    const [x, , z] = onCourt(s!, f!, 0);
    return [x, z];
  });
  const n = level === "near" ? 6 : 1;
  const rim = ASHE.flatMap((a, i) => {
    const b = ASHE[(i + 1) % ASHE.length]!;
    return Array.from({ length: n }, (_, j): P2 => [
      a[0] + ((b[0] - a[0]) * j) / n,
      a[1] + ((b[1] - a[1]) * j) / n,
    ]);
  });
  const rays = rim.map((p) => {
    const long = Math.hypot(...p);
    const d: P2 = [p[0] / long, p[1] / long];
    const inner = reach(floor, [0, 0], d, false);
    return (t: number, y: number): V3 => {
      const r = inner + (long - inner) * t;
      return [d[0] * r, y, d[1] * r];
    };
  });
  kit[level]("turfDark").flat(floor, 0.4);
  rays.forEach((a, i) => {
    const b = rays[(i + 1) % rays.length]!;
    const [p, q] = [a(1, 0), b(1, 0)];
    const out: V3 = [p[0] + q[0], 0, p[2] + q[2]];
    const inward: V3 = [-out[0], 0, -out[2]];
    const strip = (
      stuff: "seatBlue" | "concrete" | "curtainDark" | "steelDark" | "brickPlain" | "floodMarble",
      from: P2,
      to: P2,
      face: V3,
    ) => kit[level](stuff).facing([a(...from), b(...from), b(...to), a(...to)], face);
    strip("steelDark", [0, -3], [0, 2.2], inward);
    strip("seatBlue", [0, 2.2], [0.4, 12], up);
    strip("floodMarble", [0.4, 12], [0.4, 13.4], inward);
    strip("curtainDark", [0.4, 13.4], [0.4, 17], inward);
    strip("concrete", [0.4, 17], [0.46, 17], up);
    strip("seatBlue", [0.46, 17], [0.95, 31], up);
    strip("concrete", [0.95, 31], [1, 31], up);
    // The wall: brick below, glass between bands.
    strip("brickPlain", [1, -3], [1, 9], out);
    strip("floodMarble", [1, 9], [1, 11], out);
    strip("curtainDark", [1, 11], [1, 27], out);
    strip("concrete", [1, 27], [1, 31], out);
    if (level === "far") return;
    for (const [t0, y0, t1, y1] of [
      [0, 2.2, 0.4, 12],
      [0.46, 17, 0.95, 31],
    ] as const) {
      if (i % 2 === 0) kit.near("concrete").bar(a(t0, y0 + 0.15), a(t1, y1 + 0.15), 0.9, 0.1);
      for (const k of [0.34, 0.67])
        kit.near("lineGrey").line(
          [a, b].map((r) => r(t0 + (t1 - t0) * k, y0 + (y1 - y0) * k + 0.15)),
          0.2,
        );
    }
    // Upright piers on the wall.
    kit.near("concrete").bar(a(1.01, -3), a(1.01, 31.5), 1.2, 1.2);
  });
}

/** The stadium's outline, made `scale` as wide. */
const ring = (scale: number, y: number): V3[] => ASHE.map(([x, z]) => [x * scale, y, z * scale]);

const low = (p: V3): V3 => [p[0], p[1] - 1.2, p[2]];

const lift = (p: V3): V3 => [p[0], p[1] + 0.2, p[2]];

function roof(kit: Kit, level: "near" | "far"): void {
  const [outer, ridge, inner] = [ring(1.09, 36), ring(0.79, 42), ring(0.54, 39.5)];
  const cloth = kit[level]("floodMarble");
  outer.forEach((a, i) => {
    const j = (i + 1) % outer.length;
    const [b, c, d, e, f] = [outer[j]!, ridge[j]!, ridge[i]!, inner[j]!, inner[i]!];
    cloth.facing([a, b, c, d], up);
    cloth.facing([d, c, e, f], up);
    // Undersides, seen through the opening.
    kit[level]("steelGrey").facing([low(a), low(b), low(c), low(d)], [0, -1, 0]);
    kit[level]("steelGrey").facing([low(d), low(c), low(e), low(f)], [0, -1, 0]);
    // The truss around both edges.
    for (const [p, q] of [
      [a, b],
      [f, e],
    ] as const) {
      kit[level]("steelWhite").bar([p[0], p[1] - 0.6, p[2]], [q[0], q[1] - 0.6, q[2]], 1, 1.6);
      if (level === "far") continue;
      const at = (t: number, y: number): V3 => [
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t + y,
        p[2] + (q[2] - p[2]) * t,
      ];
      const bays = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 7));
      for (let k = 0; k < bays; k++)
        kit
          .near("lineWhite")
          .line([at(k / bays, -1.4), at((k + 0.5) / bays, -4.6), at((k + 1) / bays, -1.4)], 0.22);
      kit.near("lineWhite").line([at(0, -4.6), at(1, -4.6)], 0.25);
      for (let k = 0; k < bays; k++)
        kit.near("lineLamp").lamp(at((k + 0.5) / bays, -1.8), 0.4, rank(k, 7));
    }
    // Ribs over the cloth.
    if (level === "near") {
      kit.near("steelWhite").bars([lift(a), lift(d), lift(f)], 0.7, 0.4);
    }
  });
  // Eight legs of steel outside the wall.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const d: P2 = [Math.cos(a), Math.sin(a)];
    const r = reach(ASHE, [0, 0], d, true);
    const at = (far: number, y: number): V3 => [d[0] * far, y, d[1] * far];
    kit[level]("steelWhite").bar(at(r * 1.09 + 3, -3), at(r * 1.09 + 1, 37), 2.4, 2.4, true);
    kit[level]("steelWhite").bar(at(r * 1.09 + 2, 24), at(r * 0.88, 37.5), 1.2);
  }
  // The two halves of the sliding roof, drawn back.
  for (const to of [-1, 1]) {
    const panel = (s: number, f: number, y: number): V3 => onCourt(s, f * to, y);
    const [a, b, c, d] = [
      panel(-30, 34, 43.4),
      panel(30, 34, 43.4),
      panel(26, 62, 43),
      panel(-26, 62, 43),
    ];
    cloth.facing([a, b, c, d], up);
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, d],
      [d, a],
    ] as const)
      kit[level]("steelWhite").bar([p[0], p[1] - 0.5, p[2]], [q[0], q[1] - 0.5, q[2]], 0.8, 0.9);
  }
}

/** Louis Armstrong Stadium, around the block of the map: louvres of terracotta under a flat roof of fabric. */
function armstrong(kit: Kit, level: "near" | "far"): void {
  const [mx, mz] = [139, -122];
  const grown = (k: number): P2[] =>
    ARMSTRONG.map(([x, z]) => [mx + (x - mx) * k, mz + (z - mz) * k]);
  kit[level]("brickPlain").walls(grown(1.02), { from: -3, to: 21.5, top: false });
  kit[level]("concrete").walls(grown(1.035), { from: 21.5, to: 23, top: false, bottom: true });
  kit[level]("concrete").flat(grown(1.035), 23);
  if (level === "near")
    for (const y of [5, 9, 13, 17])
      kit.near("brickPlain").walls(grown(1.033), { from: y, to: y + 1.2, bottom: true });
  const hall: P2[] = [
    [104, -167],
    [172, -168],
    [180, -106],
    [112, -88],
  ];
  const top = hall.map(([x, z]): P2 => [mx + (x - mx) * 0.7, mz + (z - mz) * 0.7]);
  kit[level]("floodMarble").walls(hall, { from: 23.1, to: 29, into: top });
}

export const tennisCentre: Model = {
  id: "tennis-centre",
  marks: [36],
  at: [10372, 4.5, -2209],
  build(kit) {
    for (const level of ["near", "far"] as const) {
      bowl(kit, level);
      roof(kit, level);
      armstrong(kit, level);
      court(kit, level, [0, 0], 0.6);
    }
    for (const at of COURTS) court(kit, "near", at, 0.5);
    for (const at of COURTS) court(kit, "far", at, 0.5);
  },
};

/** Longitude and latitude, roughly. */
const LANDS: readonly (readonly P2[])[] = [
  // North America
  [
    [-168, 66],
    [-156, 71],
    [-125, 70],
    [-95, 68],
    [-82, 62],
    [-94, 58],
    [-82, 52],
    [-78, 62],
    [-65, 59],
    [-56, 51],
    [-66, 45],
    [-76, 35],
    [-81, 31],
    [-80, 25],
    [-83, 30],
    [-97, 28],
    [-97, 19],
    [-87, 21],
    [-83, 10],
    [-78, 8],
    [-85, 11],
    [-105, 20],
    [-117, 33],
    [-124, 40],
    [-124, 48],
    [-135, 58],
    [-150, 61],
    [-165, 55],
    [-158, 58],
  ],
  // South America
  [
    [-78, 8],
    [-62, 11],
    [-50, 0],
    [-35, -6],
    [-39, -15],
    [-48, -26],
    [-58, -35],
    [-65, -41],
    [-68, -53],
    [-74, -50],
    [-71, -30],
    [-70, -18],
    [-81, -5],
  ],
  // Africa
  [
    [-17, 15],
    [-10, 31],
    [-6, 36],
    [10, 37],
    [20, 32],
    [33, 31],
    [43, 12],
    [51, 12],
    [40, -3],
    [40, -15],
    [33, -26],
    [20, -35],
    [12, -18],
    [9, -1],
    [9, 4],
    [-8, 4],
    [-16, 11],
  ],
  // Europe and Asia
  [
    [-10, 36],
    [-9, 43],
    [-2, 44],
    [-5, 48],
    [8, 54],
    [6, 58],
    [6, 62],
    [15, 69],
    [28, 71],
    [45, 67],
    [70, 73],
    [105, 77],
    [140, 73],
    [178, 68],
    [178, 65],
    [162, 60],
    [155, 51],
    [142, 54],
    [130, 42],
    [126, 34],
    [122, 40],
    [118, 38],
    [122, 31],
    [115, 22],
    [108, 21],
    [109, 12],
    [101, 3],
    [98, 16],
    [90, 22],
    [80, 9],
    [72, 21],
    [61, 25],
    [50, 30],
    [56, 26],
    [57, 19],
    [43, 13],
    [35, 28],
    [36, 36],
    [27, 37],
    [26, 40],
    [22, 37],
    [13, 45],
    [18, 40],
    [9, 44],
    [-2, 37],
  ],
  // Australia
  [
    [114, -22],
    [123, -17],
    [131, -12],
    [137, -12],
    [142, -11],
    [153, -26],
    [150, -37],
    [140, -38],
    [132, -32],
    [115, -34],
  ],
  // Greenland
  [
    [-52, 60],
    [-42, 61],
    [-22, 70],
    [-20, 81],
    [-40, 83],
    [-68, 79],
    [-54, 70],
  ],
  // Britain, Japan, Madagascar
  [
    [-6, 50],
    [2, 52],
    [-3, 59],
    [-6, 57],
    [-3, 54],
  ],
  [
    [130, 32],
    [140, 35],
    [142, 45],
    [138, 38],
  ],
  [
    [44, -17],
    [50, -15],
    [47, -25],
    [44, -23],
  ],
  // Antarctica
  [
    [-180, -72],
    [-90, -73],
    [-60, -66],
    [-30, -75],
    [30, -69],
    [110, -66],
    [180, -72],
    [180, -86],
    [-180, -86],
  ],
];

const R = 18.3;
const MIDDLE = 24.4;
const TILT = (23.5 * Math.PI) / 180;
/** Around the vertical first, then leaning. */
const lean = ([x, y, z]: V3): V3 => [
  x * Math.cos(TILT) + y * Math.sin(TILT),
  y * Math.cos(TILT) - x * Math.sin(TILT) + MIDDLE,
  z,
];
function globe([lon, lat]: P2, r = R): V3 {
  const [a, b] = [((lon + 60) * Math.PI) / 180, (lat * Math.PI) / 180];
  return lean([Math.cos(b) * Math.sin(a) * r, Math.sin(b) * r, Math.cos(b) * Math.cos(a) * r]);
}

const long = ([p, q]: readonly P2[]) =>
  Math.hypot((q![0] - p![0]) * Math.cos(((p![1] + q![1]) * Math.PI) / 360), q![1] - p![1]);

function lands(kit: Kit, level: "near" | "far"): void {
  const shape = kit[level]("floodSteelBright");
  const fine = level === "near" ? 11 : 60;
  const put = (a: P2, b: P2, c: P2): void => {
    const sides = [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ] as const;
    // Longest side first; degrees of longitude are short near the poles.
    const [p, q, s] = sides.toSorted((x, y) => long(y) - long(x))[0]!;
    if (long([p, q]) > fine) {
      const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      put(p, m, s);
      put(m, q, s);
      return;
    }
    for (const [r, way] of [
      [R + 0.45, 1],
      [R + 0.2, -1],
    ] as const) {
      const three = [globe(a, r), globe(b, r), globe(c, r)];
      const out: V3 = [three[0]![0] * way, (three[0]![1] - MIDDLE) * way, three[0]![2] * way];
      shape.facing(three, out);
      if (level === "far") break;
    }
  };
  for (const land of level === "near" ? LANDS : LANDS.slice(0, 6)) {
    const made = earcut(land.flat());
    for (let i = 0; i < made.length; i += 3)
      put(land[made[i]!]!, land[made[i + 1]!]!, land[made[i + 2]!]!);
  }
}

function sphere(kit: Kit, level: "near" | "far"): void {
  const near = level === "near";
  const bars = kit[level]("lineFloodSteel");
  const [meridians, parallels, steps] = near ? [18, 9, 36] : [8, 3, 12];
  for (let i = 0; i < meridians; i++)
    bars.line(
      Array.from({ length: steps / 2 + 1 }, (_, j) =>
        globe([(i / meridians) * 360, -90 + (j / steps) * 360]),
      ),
      0.22,
      rank(i, 5),
    );
  for (let i = 0; i < parallels; i++) {
    const lat = -90 + ((i + 1) / (parallels + 1)) * 180;
    bars.line(
      Array.from({ length: steps + 1 }, (_, j) => globe([(j / steps) * 360, lat])),
      lat === 0 ? 0.45 : 0.22,
    );
  }
  // Three orbits, each leaning its own way.
  for (const [dip, turn] of [
    [0.75, 0.2],
    [-0.95, 1.5],
    [0.35, 2.7],
  ] as const) {
    const orbit = Array.from({ length: (near ? 48 : 16) + 1 }, (_, j): V3 => {
      const a = (j / (near ? 48 : 16)) * Math.PI * 2;
      const [x, z] = [Math.cos(a) * 23.5, Math.sin(a) * 23.5];
      const [y, flat] = [z * Math.sin(dip), z * Math.cos(dip)];
      return [
        x * Math.cos(turn) - flat * Math.sin(turn),
        MIDDLE + y,
        x * Math.sin(turn) + flat * Math.cos(turn),
      ];
    });
    bars.line(orbit, 0.4);
    if (near) orbit.forEach((p, j) => j % 6 === 0 && kit.near("lineLamp").lamp(p, 0.35));
  }
}

function fountain(kit: Kit, level: "near" | "far"): void {
  const n = level === "near" ? 48 : 16;
  kit[level]("water").flat(circle(0, 0, 45, n), 1.3);
  // The pool's rim.
  kit[level]("concrete").lathe(
    [0, 0, 0],
    [
      [-3, 46.5],
      [1.9, 46.3],
      [1.9, 45],
      [1.3, 44.9],
    ],
    n,
  );
  // Jets in a ring around the globe.
  const jets = level === "near" ? 24 : 8;
  for (let i = 0; i < jets; i++) {
    const a = (i / jets) * Math.PI * 2;
    kit[level]("floodFall").lathe(
      [Math.cos(a) * 32, 0, Math.sin(a) * 32],
      [
        [1.3, 1.3],
        [4, 0.8],
        [8.5, 0.45],
        [9.6, 0.05],
      ],
      level === "near" ? 7 : 4,
    );
  }
}

export const unisphere: Model = {
  id: "unisphere",
  marks: [37],
  at: [10538, 4.5, -1821],
  build(kit) {
    for (const level of ["near", "far"] as const) {
      sphere(kit, level);
      lands(kit, level);
      fountain(kit, level);
      // Three legs that meet under the globe.
      const foot = globe([0, -90], R);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        kit[level]("floodSteel").bar(
          [Math.cos(a) * 9, -1, Math.sin(a) * 9],
          [foot[0], foot[1] + 0.5, foot[2]],
          1.7,
          1.7,
          true,
        );
      }
      kit[level]("concrete").walls(circle(0, 0, 12, level === "near" ? 24 : 8), {
        from: -3,
        to: 2.3,
      });
    }
    kit.solid([0, 0, 0], [0, 7, 0], 8);
    kit.solid([0, MIDDLE - R * 0.8, 0], [0, MIDDLE + R * 0.8, 0], R * 1.6);
    kit.solid([-R, MIDDLE, 0], [R, MIDDLE, 0], R * 1.2, R);
  },
};
