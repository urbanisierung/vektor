/**
 * The Sagrada Família as it stands since 2026: eight bell towers in two rows of four, the four evangelists around the tower of Jesus,
 * Mary over the apse. The front to the south-east with its four towers is still to come. Axes: -z the nave, -x Nativity, +x Passion.
 */
import type { V3 } from "@vektor/shell";
import { placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { between } from "../kit/parts";
import { arch, circle, type Outline, type P2, rect, type Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { figure, spire } from "../venice/parts";

const TURN = Math.PI * 2;
const OLD = "gaudiOld";
const STONE = "gaudi";
const NEW = "gaudiNew";

/** Metres above the ground and radius, from the bottom up. */
interface Round {
  at: P2;
  profile: readonly P2[];
  stuff: StuffName;
  sides: number;
  /** Rows of dark openings: from, to, metres between them, so many around, their size. */
  slits?: {
    from: number;
    to: number;
    step: number;
    n: number;
    size: P2;
    climb?: number;
    point?: boolean;
  };
  /** Ribs from top to bottom. */
  ribs?: number;
}
const radius = (profile: readonly P2[], y: number): number => between(profile, y);

function round(kit: Kit, t: Round): void {
  const [x, z] = t.at;
  kit.near(t.stuff).lathe([x, 0, z], t.profile, t.sides);
  kit.far(t.stuff).lathe(
    [x, 0, z],
    t.profile.filter((_, i) => i % 2 === 0 || i === t.profile.length - 1),
    7,
  );
  const s = t.slits;
  if (s)
    for (let y = s.from, row = 0; y < s.to; y += s.step, row++)
      for (let i = 0; i < s.n; i++) {
        const turn = ((i + (s.climb ?? 0) * row) / s.n) * TURN;
        const [low, high] = [radius(t.profile, y), radius(t.profile, y + s.size[1])];
        const w = (s.size[0] / 2) * Math.min(1, low / radius(t.profile, s.from));
        placed(kit.near("black"), [x, 0, z], turn, (shape) =>
          shape.facing(
            s.point
              ? [
                  [-w, y, -low - 0.07],
                  [w, y, -low - 0.07],
                  [0, y + s.size[1], -high - 0.07],
                ]
              : [
                  [-w, y, -low - 0.07],
                  [w, y, -low - 0.07],
                  [w, y + s.size[1], -high - 0.07],
                  [-w, y + s.size[1], -high - 0.07],
                ],
            [0, 0, -1],
          ),
        );
      }
  if (t.ribs)
    for (let i = 0; i < t.ribs; i++) {
      const a = ((i + 0.5) / t.ribs) * TURN;
      kit.near(t.stuff).bars(
        t.profile.map(([y, r]): V3 => [
          x + Math.cos(a) * (r + 0.08),
          y,
          z + Math.sin(a) * (r + 0.08),
        ]),
        0.42,
        0.42,
      );
    }
}

/** Upright bell towers like termite hills, louvred from top to bottom, with a bishop's staff of coloured glass on each. */
function belfry(
  kit: Kit,
  at: P2,
  top: number,
  stuff: StuffName,
  colour: StuffName,
  shield: StuffName,
): void {
  const body = top - 22;
  const profile: P2[] = [
    [-5, 5],
    [22, 5],
    [40, 4.85],
    [body * 0.66, 4.5],
    [body * 0.8, 3.9],
    [body * 0.92, 3],
    [body, 2.1],
  ];
  round(kit, {
    at,
    profile,
    stuff,
    sides: 16,
    ribs: 12,
    slits: { from: 34, to: body - 3, step: 3.1, n: 12, size: [1.05, 2.3] },
  });
  const [x, z] = at;
  // The pinnacle: a bent stem, a four-cornered shield with white balls around its edge.
  kit.both(colour).lathe(
    [x, body, z],
    [
      [0, 2.2],
      [2, 1.25],
      [6, 1.05],
      [9, 1.5],
      [12, 1],
      [14, 1.2],
    ],
    8,
  );
  kit.near("mosaic").lathe(
    [x, body + 6.4, z],
    [
      [0, 1],
      [0.8, 1.7],
      [1.6, 1],
    ],
    8,
  );
  placed(kit.both(shield), [x, 0, z], Math.PI / 2, (s) =>
    s.plate(
      [
        [0, body + 13],
        [2.5, body + 16],
        [2.5, body + 19],
        [0, top],
        [-2.5, body + 19],
        [-2.5, body + 16],
      ],
      [circle(0, body + 17.4, 0.9, 8)],
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      0.8,
    ),
  );
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TURN;
    ball(kit.near("white"), [x, body + 17.4 + Math.sin(a) * 3.2, z + Math.cos(a) * 2.7], 0.45);
  }
}

const ball = (s: Shape, [x, y, z]: V3, r: number, sides = 6): void =>
  void s.lathe(
    [x, y - r, z],
    [
      [0, 0.02],
      [r * 0.4, r * 0.8],
      [r, r],
      [r * 1.6, r * 0.8],
      [r * 2, 0.02],
    ],
    sides,
  );

/** The six in the middle: eight-sided shafts between strong ribs, rows of three-cornered windows, a head of white and coloured tiles. */
function great(kit: Kit, at: P2, foot: number, top: number, r: number, n: number): void {
  const high = top - foot;
  const profile: P2[] = [
    [foot - 24, r * 1.04],
    [foot, r],
    [foot + high * 0.3, r * 0.97],
    [foot + high * 0.55, r * 0.86],
    [foot + high * 0.75, r * 0.68],
    [foot + high * 0.9, r * 0.47],
    [top, r * 0.3],
  ];
  round(kit, {
    at,
    profile,
    stuff: NEW,
    sides: n * 2,
    ribs: n,
    slits: {
      from: foot + 2,
      to: top - 7,
      step: high / 15,
      n,
      size: [(r * TURN * 0.6) / n, high / 18.5],
      point: true,
    },
  });
  // Horizontal courses that tie the ribs.
  for (let i = 1; i < 6; i++) {
    const y = foot + (high * i) / 6;
    const q = radius(profile, y);
    kit.near(NEW).lathe(
      [at[0], y, at[1]],
      [
        [0, q],
        [0.1, q + 0.45],
        [0.7, q + 0.45],
        [0.8, q],
      ],
      n * 2,
    );
  }
}

function evangelist(kit: Kit, at: P2, i: number): void {
  great(kit, at, 62, 117, 5.2, 8);
  const [x, z] = at;
  kit.both("white").lathe(
    [x, 116, z],
    [
      [0, 1.7],
      [3, 2],
      [7, 1.3],
      [10, 1.6],
    ],
    8,
  );
  // Man, lion, bull and eagle, all with wings.
  figure(kit.both("white"), [x, 125.5, z], 9.5);
  for (const k of [-1, 1])
    placed(kit.both("white"), [x, 0, z], ((i * 2 + 1) * Math.PI) / 4, (s) => {
      const wing: V3[] = [
        [k * 0.6, 129, 0.4],
        [k * 3.6, 130.6, 1],
        [k * 3.2, 135, 1.4],
        [k * 1, 132, 0.6],
      ];
      s.facing(wing, [0, 0, 1]);
      s.facing(wing, [0, 0, -1]);
    });
  for (let j = 0; j < 4; j++) {
    const a = (j / 4) * TURN + 0.4;
    ball(
      kit.near(j % 2 ? "mosaic" : "red"),
      [x + Math.cos(a) * 2, 119.5, z + Math.sin(a) * 2],
      0.8,
    );
  }
}

/** 142 metres of stone, then a cross with four arms of white glazed stone and glass. */
function jesus(kit: Kit): void {
  great(kit, [0, 0], 60, 143, 8.2, 12);
  kit.both("white").lathe(
    [0, 141, 0],
    [
      [0, 3],
      [3, 3.6],
      [6, 2.4],
      [11.5, 2.2],
    ],
    12,
  );
  const y = 163.5;
  const white = kit.both("white");
  for (const [a, b] of [
    [
      [0, y - 9, 0],
      [0, 172.5, 0],
    ],
    [
      [-6.75, y, 0],
      [6.75, y, 0],
    ],
    [
      [0, y, -6.75],
      [0, y, 6.75],
    ],
  ] as [V3, V3][]) {
    white.bar(a, b, 3, 3, true);
    // Wider at every end.
    for (const [p, q] of [
      [a, b],
      [b, a],
    ] as const) {
      if (p[1] < y - 1) continue;
      const t = [0, 1, 2].map((k) => (q[k]! - p[k]!) / Math.hypot(...q.map((c, m) => c - p[m]!)));
      const inner = p.map((c, k) => c + t[k]! * 1.8) as unknown as V3;
      kit.near("white").bar(p, inner, 4.1, 4.1, true);
      kit
        .near("mosaic")
        .bar(inner, inner.map((c, k) => c + t[k]! * 0.35) as unknown as V3, 3.7, 3.7, true);
    }
  }
  for (let i = 0; i < 4; i++)
    placed(kit.near("glass"), [0, y, 0], (i * TURN) / 4, (s) => {
      for (const x of [-3.4, 3.4]) s.box([x, 0, -1.45], [2.2, 1.5, 0.2]);
      s.box([0, 4, -1.45], [1.5, 2.4, 0.2]);
      s.box([0, -4, -1.45], [1.5, 3, 0.2]);
    });
}

/** The star of twelve points on the tower of Mary, lit since 2021. */
function mary(kit: Kit, at: P2): void {
  great(kit, at, 56, 122, 6.6, 10);
  const [x, z] = at;
  kit.both("white").lathe(
    [x, 120.5, z],
    [
      [0, 2.1],
      [4, 2.4],
      [8, 0.9],
      [11, 0.5],
    ],
    10,
  );
  kit.near("glassBlue").lathe(
    [x, 122, z],
    [
      [0, 2.5],
      [2.4, 2.55],
      [2.5, 2.2],
    ],
    10,
  );
  const y = 134.2;
  for (let i = 0; i < 12; i++) {
    const [up, turn] = [Math.asin(((i % 3) - 1) * 0.75), (i / 12) * TURN * 5];
    const n: V3 = [Math.cos(up) * Math.cos(turn), Math.sin(up), Math.cos(up) * Math.sin(turn)];
    const p: V3 = [x + n[0] * 1.1, y + n[1] * 1.1, z + n[2] * 1.1];
    spike(kit.both("lampWhite"), p, [x + n[0] * 3.8, y + n[1] * 3.8, z + n[2] * 3.8], 0.95);
  }
  ball(kit.both("lampWhite"), [x, y, z], 1.5);
}
function spike(s: Shape, a: V3, b: V3, r: number): void {
  const side: V3 =
    Math.abs(b[1] - a[1]) > Math.hypot(b[0] - a[0], b[2] - a[2]) ? [1, 0, 0] : [0, 1, 0];
  const d = [0, 1, 2].map((k) => b[k]! - a[k]!) as unknown as V3;
  const u: V3 = [
    d[1] * side[2] - d[2] * side[1],
    d[2] * side[0] - d[0] * side[2],
    d[0] * side[1] - d[1] * side[0],
  ];
  const l = Math.hypot(...u);
  const v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const m = Math.hypot(...v);
  const ring = [0, 1, 2, 3].map((k): V3 => {
    const [c, e] = [Math.cos((k * Math.PI) / 2) * r, Math.sin((k * Math.PI) / 2) * r];
    return [0, 1, 2].map((j) => a[j]! + (u[j]! / l) * c + (v[j]! / m) * e) as unknown as V3;
  });
  ring.forEach((p, k) => {
    const q = ring[(k + 1) % 4]!;
    s.facing([p, q, b], [p[0] + q[0] - 2 * a[0], p[1] + q[1] - 2 * a[1], p[2] + q[2] - 2 * a[2]]);
  });
}

/** One bay of a wall: a great pointed window with a rose in it, a steep gable over it and a basket of fruit on top. Looks to -z. */
function gable(
  kit: Kit,
  at: V3,
  yaw: number,
  w: number,
  high: number,
  stuff: StuffName,
  fruit: number,
): void {
  const peak = high + w * 0.95;
  placed(kit.near(stuff), at, yaw, (s) => {
    s.plate(
      [
        [-w / 2, high - 1],
        [w / 2, high - 1],
        [0, peak],
      ],
      [circle(0, high + w * 0.24, w * 0.12, 7)],
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
      0.9,
    );
    s.box([-w / 2, high * 0.5, -0.5], [1.1, high, 1.9]);
  });
  placed(kit.near(stuff), at, yaw, (s) => spire(s, [-w / 2, high - 0.5, -0.4], 0.75, 6.5, 6));
  placed(kit.near("black"), at, yaw, (s) => {
    const flat = (o: Outline) =>
      s.facing(
        o.map(([x, y]): V3 => [x, y, -0.55]),
        [0, 0, -1],
      );
    flat(arch(0, high * 0.12, w * 0.6, high * 0.52, high * 0.68, 4));
    flat(circle(0, high * 0.83, w * 0.21, 10));
  });
  const colours: StuffName[] = ["red", "mosaic", "jade", "floodOrange"];
  placed(kit.near(colours[fruit % 4]!), at, yaw, (s) => ball(s, [0, peak + 0.7, 0], 1.05));
}

/** Three naves in steps under stone roofs. It runs along z from `from` to `to`. */
function naves(
  kit: Kit,
  yaw: number,
  from: number,
  to: number,
  stuff: StuffName,
  wide: number,
): void {
  const [mid, long] = [(from + to) / 2, to - from];
  for (const level of ["near", "far"] as const) {
    placed(kit[level](stuff), [0, 0, 0], yaw, (s) => {
      s.walls(rect(0, mid, wide * 2, long), { from: -5, to: 31 });
      s.walls(rect(0, mid, 17, long), { from: 31, to: 48, top: false });
    });
    placed(kit[level]("floodStoneMid"), [0, 0, 0], yaw, (s) => {
      for (const k of [-1, 1])
        s.facing(
          [
            [k * wide, 31, from],
            [k * wide, 31, to],
            [k * 8.5, 40, to],
            [k * 8.5, 40, from],
          ],
          [k * 9, 12, 0],
        );
      s.walls(rect(0, mid, 17, long), { from: 48, to: 60, into: rect(0, mid, 1, long - 5) });
    });
  }
  const n = Math.round(long / 7.5);
  for (let i = 0; i < n; i++) {
    const z = from + ((i + 0.5) * long) / n;
    for (const k of [-1, 1]) {
      const p = (x: number, y: number): V3 => {
        const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
        return [c * k * x + s * z, y, c * z - s * k * x];
      };
      const turn = yaw - (k * Math.PI) / 2;
      gable(kit, p(wide + 0.2, 0), turn, long / n, 31, stuff, i + (k > 0 ? 2 : 0));
      gable(kit, p(8.7, 38), turn, long / n, 11, stuff, i + 1);
    }
  }
  // Pointed caps in a row on the ridge.
  placed(kit.near(stuff), [0, 0, 0], yaw, (s) => {
    for (let i = 0; i < n; i++) spire(s, [0, 56, from + ((i + 0.5) * long) / n], 3, 10, 6);
  });
}

/** The oldest front, dripping with carved leaves, beasts and people; a green cypress full of white doves in the middle. */
function nativity(kit: Kit): void {
  const x = -38.5;
  for (const [z, top] of [
    [-16.5, 98.5],
    [-5.6, 107],
    [5.6, 107],
    [16.5, 98.5],
  ] as const)
    belfry(kit, [x, z], top, OLD, "mosaic", "red");
  kit.both(OLD).walls(rect(x + 2, 0, 7, 34), { from: -5, to: 38 });
  // Three portals in caves, the middle one highest: pointed hoods one behind the other.
  for (const [z, w, high] of [
    [0, 11, 46],
    [-11.2, 8.6, 33],
    [11.2, 8.6, 33],
  ] as const) {
    const hood = (out: number, f: number): V3[][] => {
      const outline = arch(0, -2, w * f, high * 0.3 * f, high * f, 7);
      return [
        outline.map(([u, y]): V3 => [x - 2 - out, y, z + u]),
        outline.map(([u, y]): V3 => [x - 6, y, z + u]),
      ];
    };
    for (const [out, f] of [
      [4, 1],
      [5.6, 0.86],
      [6.8, 0.72],
    ] as const) {
      const [a, b] = hood(out, f) as [V3[], V3[]];
      for (let i = 1; i < a.length; i++)
        kit
          .near(OLD)
          .facing(
            [a[i - 1]!, a[i]!, b[i]!, b[i - 1]!],
            [
              0,
              (a[i - 1]![1] + a[i]![1]) / 2 > high * 0.2 ? 1 : 0.1,
              (a[i - 1]![2] + a[i]![2]) / 2 - z,
            ],
          );
      kit.near(out > 6 ? "black" : OLD).facing(a, [-1, 0, 0]);
    }
    // What hangs and grows on the hoods.
    const edge = arch(0, 0, w * 1.02, high * 0.32, high, 9);
    edge.forEach(([u, y], i) => {
      if (y < 4) return;
      const r = 0.9 + (i % 3) * 0.35;
      ball(kit.near(i % 4 ? OLD : STONE), [x - 5.6 - (i % 2) * 0.8, y, z + u], r, 5);
      spire(kit.near(OLD), [x - 5.2, y - 0.4, z + u], r * 0.7, 3 + (i % 3) * 1.4, 5);
    });
    for (let i = 0; i < 6; i++)
      figure(
        kit.near(STONE),
        [x - 9.2, 9 + (i % 3) * 5, z + ((i % 2) - 0.5) * w * (0.4 - (i % 3) * 0.08)],
        3.2,
      );
    for (const k of [-1, 1])
      kit.near(OLD).bar([x - 8, 0, z + k * w * 0.42], [x - 8, 13, z + k * w * 0.42], 1.1);
  }
  kit.both("jade").lathe(
    [x - 2.5, 45, 0],
    [
      [0, 1.4],
      [2, 2.7],
      [6, 2.2],
      [12, 1.1],
      [16, 0.1],
    ],
    9,
  );
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const y = 47 + i;
    const r = 2.6 - i * 0.17;
    kit.near("white").box([x - 2.5 + Math.cos(a) * r, y, Math.sin(a) * r], [0.9, 0.5, 0.5]);
  }
  // Bridge between the two tall ones.
  kit.near(OLD).bar([x, 58, -5], [x, 58, 5], 2.4, 1.6);
}

const down = ([p, q, r]: V3): V3 => [p, q - 1.7, r];
/** The front of bare bones: slanting trunks carry a porch, a row of ribs carries the gable over it. */
function passion(kit: Kit): void {
  const x = 40;
  for (const [z, top] of [
    [-14.5, 102],
    [-3.6, 112],
    [7.6, 112],
    [18.5, 102],
  ] as const)
    belfry(kit, [x, z], top, STONE, "white", "mosaic");
  const mid = 2;
  kit.both(NEW).walls(rect(x - 2, mid, 7, 34), { from: -5, to: 40 });
  const front = x + 14;
  // The porch's roof, folded like a tent.
  for (const level of ["near", "far"] as const) {
    const s = kit[level](NEW);
    const [a, b]: [V3[], V3[]] = [
      [
        [front, 18, mid - 20],
        [front, 24, mid],
        [front, 18, mid + 20],
      ],
      [
        [x + 1, 24, mid - 19],
        [x + 1, 32, mid],
        [x + 1, 24, mid + 19],
      ],
    ];
    for (let i = 1; i < 3; i++) {
      s.facing([a[i - 1]!, a[i]!, b[i]!, b[i - 1]!], [0.3, 1, 0]);
      s.facing([a[i - 1]!, a[i]!, b[i]!, b[i - 1]!].map(down), [0, -1, 0]);
      s.facing([a[i - 1]!, a[i]!, down(a[i]!), down(a[i - 1]!)], [1, 0, 0]);
    }
    // The upper gable.
    s.bar([front - 5, 33, mid - 21], [front - 5, 45, mid], 3, 1.6, true);
    s.bar([front - 5, 33, mid + 21], [front - 5, 45, mid], 3, 1.6, true);
  }
  for (const [i, z] of [-15.5, -9.6, -4, 4, 9.6, 15.5].entries()) {
    const lean = (z / 15.5) * 4;
    kit
      .both(NEW)
      .bar(
        [front + 4.5, -3, mid + z + lean],
        [front - 1.5, 17.5 + (4 - Math.abs(z) / 4) * 1.2, mid + z],
        2.2,
        2.2,
      );
    kit.near(NEW).box([front + 4.5, 0, mid + z + lean], [3.4, 1.6, 3.4 + (i % 2) * 0.2]);
  }
  for (let i = 0; i < 18; i++) {
    const t = (i - 8.5) / 8.5;
    const z = mid + t * 18.5;
    const low = 24 + (1 - Math.abs(t)) * 6;
    kit
      .near(NEW)
      .bar([front - 6, low - 2, z], [front - 5, 33.6 + (1 - Math.abs(t)) * 10.4, z], 0.75);
  }
  kit.near("black").facing(
    [
      [x + 1.6, 0, mid - 9],
      [x + 1.6, 0, mid + 9],
      [x + 1.6, 16, mid + 6],
      [x + 1.6, 16, mid - 6],
    ],
    [1, 0, 0],
  );
  kit.near(STONE).box([x + 4, 13, mid], [0.6, 9, 0.6]);
  // The golden figure on the bridge between the inner towers.
  kit.near(NEW).bar([x, 60, -3], [x, 60, 7], 2.4, 1.6);
  figure(kit.near("gold"), [x + 0.8, 60.6, mid], 5);
}

/** Seven chapels around the end of the church, a crown of steep gables with ears of corn on them. */
function apse(kit: Kit): void {
  const z = 20;
  const half: P2 = [-0.16, Math.PI + 0.16];
  kit.both(STONE).lathe(
    [0, -5, z],
    [
      [0, 23],
      [35, 23],
    ],
    14,
    half,
  );
  kit.both("floodStoneMid").lathe(
    [0, 30, z],
    [
      [0, 23],
      [9, 13],
    ],
    14,
    half,
  );
  kit.both(NEW).lathe(
    [0, 34, z],
    [
      [0, 13],
      [15, 12.5],
      [24, 6],
    ],
    14,
    half,
  );
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    gable(kit, [c * 23.1, 0, z + s * 23.1], -a - Math.PI / 2, 7.9, 29, i % 2 ? STONE : OLD, i);
    spire(kit.near(OLD), [c * 24, 30, z + s * 24], 1, 13, 6);
    gable(kit, [c * 13, 36, z + s * 13], -a - Math.PI / 2, 4.5, 11, NEW, i + 1);
  }
}

/** The sacristy: a square house of two floors under a stone dome like an artichoke. */
function sacristy(kit: Kit, x: number, z: number): void {
  kit.both(NEW).walls(rect(x, z, 18, 18), { from: -5, to: 20 });
  const o = circle(x, z, 9.5, 12);
  kit.both(NEW).walls(o, { from: 20, to: 29, into: circle(x, z, 8.6, 12) });
  kit
    .both(NEW)
    .walls(circle(x, z, 8.6, 12), { from: 29, to: 38, into: circle(x, z, 4.6, 12), top: false });
  kit.both(NEW).walls(circle(x, z, 4.6, 12), { from: 38, to: 45, into: circle(x, z, 0.5, 12) });
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TURN;
    const at: V3 = [x + Math.cos(a) * 8.9, 0, z + Math.sin(a) * 8.9];
    placed(kit.near("black"), at, -a - Math.PI / 2, (s) =>
      s.facing(
        arch(0, 21, 2, 25, 27.5, 3).map(([u, y]): V3 => [u, y, -0.25]),
        [0, 0, -1],
      ),
    );
  }
  ball(kit.near("mosaic"), [x, 46, z], 1);
}

const sagrada: Model = {
  id: "sagrada-familia",
  marks: [1],
  at: [12878.1, 47, 5709.3],
  bearing: 135,
  far: 1800,
  build(kit) {
    naves(kit, 0, -53, -10, STONE, 22.5);
    naves(kit, Math.PI / 2, -36, 36, STONE, 15);
    apse(kit);
    nativity(kit);
    passion(kit);
    sacristy(kit, 31, 40);
    for (const [i, [x, z]] of (
      [
        [-12, -12],
        [12, -12],
        [12, 12],
        [-12, 12],
      ] as P2[]
    ).entries())
      evangelist(kit, [x, z], i);
    // The stump that carries the six.
    kit.both(NEW).walls(rect(0, 0, 32, 32), { from: 31, to: 58, into: rect(0, 0, 25, 25) });
    jesus(kit);
    mary(kit, [0, 24]);
    // The end wall where the last front will stand, and its building site.
    kit.near("concrete").walls(rect(0, -54.5, 46, 3), { from: -5, to: 26 });
    kit.near("black").facing(
      circle(0, 38, 4.6, 14).map(([u, y]): V3 => [u, y, -53.2]),
      [0, 0, -1],
    );
    kit.near("concrete").walls(rect(0, -60, 50, 9), { from: -5, to: 4.5 });
    kit.solid([0, 0, -52], [0, 0, 44], 46, 90);
    kit.solid([-42, 0, 0], [44, 0, 0], 40, 76);
    kit.solid([0, 45, 0], [0, 118, 0], 34);
    kit.solid([0, 118, 0], [0, 172, 0], 13);
    kit.solid([0, 40, 24], [0, 137, 24], 12);
    for (const x of [-38.5, 40]) kit.solid([x, 40, -20], [x, 40, 21], 11, 130);
  },
};

export const SAGRADA: readonly Model[] = [sagrada];
