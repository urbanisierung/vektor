/** For joy, in the open. The squares and playgrounds are here; the larger ones have files of their own. */
import type { P2, V3 } from "@vektor/shell/shape";
import { type Kit, type Model, moved, turned } from "../kit/model";
import { bench, bush, circle, figure, flag, hedge, lampPost, railing, rect } from "../kit/parts";
import { sign } from "../kit/signs";
import { bigPark } from "./bigpark";
import { sportsGround, swimmingPool } from "./sport";
import { stadium } from "./stadium";
import {
  ball,
  bird,
  chance,
  flowers,
  oval,
  parasol,
  ribbon,
  sitter,
  spline,
  stones,
  table,
} from "./leisure";

// --- The small park: a pond with ducks in front of a little temple of the rich years.

const POND = spline(
  [
    [-11, -1],
    [-7, -4],
    [-1, -3],
    [2, 0],
    [1, 5],
    [-4, 7],
    [-10, 5],
  ],
  5,
  true,
);
const PATH = spline(
  [
    [1.2, -11.3],
    [3, -8],
    [5, -4],
    [5, 1],
    [6, 6],
    [2, 9.3],
    [-5, 9.6],
    [-12, 8],
    [-13.6, 2],
    [-12, -5],
    [-6, -7],
    [3, -7.5],
  ],
  5,
);
const DUCKS: V3 = [-5.5, 0, 0.8];
const PAVILION: V3 = [10.5, 0, 3.5];

function pavilion(kit: Kit): void {
  const [x, , z] = PAVILION;
  const floor = circle(x, z, 3.7, 8, Math.PI / 8);
  kit.near("stone").walls(floor, { from: 0, to: 0.5 });
  kit.near("paving").flat(circle(x, z, 3.3, 8, Math.PI / 8), 0.53);
  kit.near("stoneGrey").box([x - 3.9, 0.12, z], [0.8, 0.24, 2.4], false);
  kit.far("stone").walls(floor, { from: 0, to: 0.5 });
  for (const [px, pz] of circle(x, z, 3, 8, Math.PI / 8)) {
    kit.near("white").lathe(
      [px, 0.5, pz],
      [
        [0, 0.24],
        [0.2, 0.22],
        [0.3, 0.14],
        [3, 0.11],
        [3.15, 0.22],
      ],
      8,
    );
  }
  for (const [px, pz] of circle(x, z, 3, 4, Math.PI / 8))
    kit.far("white").box([px, 2.1, pz], [0.3, 3.2, 0.3], false);
  // Frieze with the city's band, cornice, copper cap and finial.
  const eight = circle(x, z, 3.25, 8, Math.PI / 8);
  for (const s of [kit.near("teal"), kit.far("teal")])
    s.walls(eight, { from: 3.6, to: 4, top: false, bottom: true });
  kit.near("stone").walls(circle(x, z, 3.55, 8, Math.PI / 8), { from: 4, to: 4.25, bottom: true });
  kit.near("white").flat(eight, 3.62, false);
  const dome: P2[] = [
    [4.25, 3.3],
    [4.7, 3.05],
    [5.4, 2.4],
    [6, 1.4],
    [6.3, 0.45],
    [6.4, 0.3],
  ];
  kit.near("copper").lathe([x, 0, z], dome, 24);
  kit.far("copper").lathe(
    [x, 0, z],
    [
      [4, 3.4],
      [5.4, 2.4],
      [6.5, 0.05],
    ],
    8,
  );
  for (const s of [kit.near("white"), kit.far("white")])
    s.lathe(
      [x, 0, z],
      [
        [6.4, 0.45],
        [7, 0.4],
        [7.05, 0.02],
      ],
      8,
    );
  kit.near("gold").lathe(
    [x, 7, z],
    [
      [0, 0.05],
      [0.25, 0.2],
      [0.45, 0.04],
      [1, 0.02],
    ],
    8,
  );
  for (let i = 1; i < 8; i++) {
    const a = circle(x, z, 3.1, 8, Math.PI / 8)[i]!;
    const b = circle(x, z, 3.1, 8, Math.PI / 8)[(i + 1) % 8]!;
    // Open towards the steps.
    if (i !== 3 && i !== 4)
      railing(
        kit,
        [
          [a[0], 0.5, a[1]],
          [b[0], 0.5, b[1]],
        ],
        0.9,
        "lineWhite",
        0.5,
      );
  }
  bench(kit, { at: [x + 1.2, 0.5, z], yaw: Math.PI / 2 });
  sitter(kit, [x + 1.2, 0.97, z + 0.3], Math.PI / 2, "brickDark", "steelDark");
}

function smallParkBuild(kit: Kit): void {
  stones(kit, POND, 0.75, 0.42);
  // Reeds, lily pads with a bloom now and then.
  for (const [x, z] of [
    [-10.3, 0.5],
    [-9.4, 3.8],
    [0.4, 3.8],
    [-2.5, -2.4],
  ] as const)
    for (let i = 0; i < 14; i++) {
      const [u, v] = [x + Math.sin(i * 2.4) * 0.07 * i, z + Math.cos(i * 2.4) * 0.07 * i];
      kit.fine("lineGreen").line(
        [
          [u, 0, v],
          [u + 0.1, 0.7 + (i % 4) * 0.2, v],
        ],
        0.025,
      );
      if (i % 4 === 0) kit.fine("rust").box([u + 0.1, 0.75, v], [0.09, 0.28, 0.09]);
    }
  for (const [x, z] of [
    [-8, -1.8],
    [-7.2, -2.3],
    [-1.4, 3.8],
    [-2.2, 4.5],
    [-8.5, 3],
  ] as const) {
    kit.near("green").flat(circle(x, z, 0.42, 8), 0.06);
    ball(kit.fine("white"), [x + 0.1, 0.12, z], [0.16, 0.12, 0.16], 6, 2, 0);
  }
  // The ducks' own house on a little island.
  kit.near("earth").lathe(
    [-3, 0, 1.5],
    [
      [0, 1.3],
      [0.2, 1],
      [0.3, 0.02],
    ],
    10,
  );
  kit.near("wood").box([-3, 0.65, 1.5], [0.9, 0.7, 0.8], false);
  kit.near("black").box([-3, 0.55, 1.08], [0.35, 0.45, 0.02]);
  for (const s of [1, -1])
    kit.near("tiles").facing(
      [
        [-3.6, 0.95, 1.5 + s * 0.55],
        [-2.4, 0.95, 1.5 + s * 0.55],
        [-2.4, 1.4, 1.5],
        [-3.6, 1.4, 1.5],
      ],
      [0, 1, s],
    );
  for (const x of [-3.45, -2.55])
    kit.near("wood").facing(
      [
        [x, 1, 1.1],
        [x, 1, 1.9],
        [x, 1.38, 1.5],
      ],
      [x + 3, 0, 0],
    );

  pavilion(kit);

  flowers(
    kit,
    spline(
      [
        [7, -8.5],
        [8, -5],
        [11, -3],
        [14.5, -3.5],
      ],
      5,
    ),
    1.5,
  );
  flowers(
    kit,
    spline(
      [
        [7.5, 9],
        [11, 10],
        [14.5, 8],
        [14.6, 2],
      ],
      4,
    ),
    1.2,
    ["white", "red", "red"],
  );
  flowers(
    kit,
    spline(
      [
        [-14.6, -8.5],
        [-10, -9],
        [-4, -9.3],
      ],
      4,
    ),
    1.1,
    ["yellow", "orange", "white"],
  );
  flowers(
    kit,
    [
      [-1.6, -9.3],
      [-0.6, -9.5],
    ],
    1.1,
    ["blue"],
  );

  // Hedge around with two gaps, and the gate of 1896.
  for (const [a, b] of [
    [
      [-15.4, -11.3],
      [-1.6, -11.3],
    ],
    [
      [3.6, -11.3],
      [15.4, -11.3],
    ],
    [
      [-15.4, 11.3],
      [15.4, 11.3],
    ],
    [
      [-15.4, -10.9],
      [-15.4, 10.9],
    ],
    [
      [15.4, -10.9],
      [15.4, 10.9],
    ],
  ] as const)
    hedge(kit, a, b, 1.1, 0.9);
  for (const [x, z, w, d] of [
    [-8.5, -11.3, 13.8, 0.9],
    [9.5, -11.3, 11.8, 0.9],
    [0, 11.3, 30.8, 0.9],
    [-15.4, 0, 0.9, 21.8],
    [15.4, 0, 0.9, 21.8],
  ] as const)
    kit.far("hedge").box([x, 0.55, z], [w, 1.1, d], false);
  for (const x of [-1.3, 3.3]) {
    for (const s of [kit.near("brick"), kit.far("brick")])
      s.box([x, 1.2, -11.3], [0.7, 2.4, 0.7], false);
    kit.near("teal").box([x, 2.0, -11.3], [0.74, 0.2, 0.74]);
    kit.near("stone").box([x, 2.5, -11.3], [0.95, 0.2, 0.95]);
    ball(kit.near("stone"), [x, 2.85, -11.3], [0.28, 0.28, 0.28], 8, 4);
  }
  kit.near("lineDark").line(
    Array.from({ length: 13 }, (_, i): V3 => {
      const a = (i / 12) * Math.PI;
      return [1 - Math.cos(a) * 2.3, 2.6 + Math.sin(a) * 1.1, -11.3];
    }),
    0.06,
  );
  kit.near("lampWarm").box([1, 3.45, -11.3], [0.32, 0.4, 0.32]);
  kit.near("steelDark").box([1, 3.75, -11.3], [0.45, 0.12, 0.45]);

  // Signs on their posts.
  const board = (name: "ducks" | "cat", at: V3, w: number, yaw: number): void =>
    kit.at(at, yaw, (k) => {
      for (const x of [-w * 0.4, w * 0.4])
        k.fine("woodGrey").box([x, 0.5, 0.06], [0.09, 1, 0.09], false);
      k.near("wood").box([0, 1.2, 0.05], [w + 0.12, w / 4 + 0.12, 0.08]);
      sign(k.near("sign"), name, [0, 1.2, -0.01], w, w / 4);
    });
  board("ducks", [-4.5, 0, -5.4], 2.6, 0);
  board("cat", [8.6, 0, -9.6], 3, 0);
  // The cat, behind it: she reads it from the other side.
  kit.at([10.45, 0, -9.3], -0.5, (k) => {
    ball(k.fine("orange"), [0, 0.3, 0.05], [0.22, 0.32, 0.28], 8, 4);
    ball(k.fine("orange"), [0, 0.72, -0.08], [0.2, 0.18, 0.18], 8, 4);
    for (const x of [-0.11, 0.11]) {
      k.fine("orange").facing(
        [
          [x - 0.08, 0.84, -0.1],
          [x + 0.08, 0.84, -0.1],
          [x, 1.04, -0.08],
        ],
        [0, 0, -1],
      );
      k.fine("black").box([x * 0.6, 0.74, -0.26], [0.04, 0.06, 0.02]);
      k.fine("white").box([x * 0.8, 0.05, -0.22], [0.1, 0.1, 0.14]);
    }
    k.fine("orange").pipe(
      [
        [0, 0.1, 0.3],
        [0.35, 0.08, 0.35],
        [0.55, 0.25, 0.15],
        [0.5, 0.55, 0.1],
      ],
      0.06,
      5,
    );
  });

  bench(kit, { at: [6.9, 0, -1], yaw: Math.PI / 2 });
  bench(kit, { at: [-2, 0, 11], yaw: 0 });
  bench(kit, { at: [-8, 0, -8], yaw: Math.PI });
  bench(kit, { at: [-14.6, 0, 0], yaw: -Math.PI / 2 });
  // Someone feeds the ducks against the rules, a child helps.
  sitter(kit, [-7.6, 0.47, -8], Math.PI, "teal");
  figure(kit, { at: [-6, 0, -5.2], yaw: Math.PI }, "red", "blue");
  kit.at([0.9, 0, -5.2], -0.5, (k) => {
    figure(k, { at: [0, 0, 0] }, "yellow");
    k.fine("lineDark").line(
      [
        [0.25, 0.9, 0],
        [0.5, 0.05, 0.6],
      ],
      0.015,
    );
  });
  for (const [x, z] of [
    [3.6, -9.6],
    [6.6, 8.6],
    [-13, -8],
  ] as const)
    lampPost(kit, [x, 0, z], 3.6);
  for (const [x, z, r] of [
    [13.8, -9.6, 0.8],
    [-14, 9.8, 1],
    [13.8, 10, 0.7],
    [-12.6, 9.9, 0.6],
  ] as const) {
    bush(kit, [x, 0, z], r);
  }
}

/** A mother duck and her children swim round the pond; a drake by himself goes the other way. */
const duckMoves = [
  {
    build(kit: Kit) {
      const [x, , z] = DUCKS;
      const r = 2.7;
      bird(kit, [x + r, 0, z], 0, 1.5, "woodGrey", "wood");
      for (let i = 1; i <= 4; i++) {
        const a = -i * 0.27;
        // They follow, against the turning: angle grows to -z.
        bird(kit, [x + Math.cos(a) * r, 0, z - Math.sin(a) * r], a, 0.7, "yellow", "yellow");
      }
    },
    move: (m: Float32Array, now: { time: number; seed: number }) =>
      turned(m, "y", now.time * 0.22 + now.seed * 6, DUCKS),
  },
  {
    build(kit: Kit) {
      bird(kit, [DUCKS[0] - 4, 0, DUCKS[2]], 0, 1.5, "stoneGrey", "green");
      bird(kit, [DUCKS[0] - 3.9, 0, DUCKS[2] - 1.3], 0, 1.3, "rust", "rust");
    },
    move: (m: Float32Array, now: { time: number; seed: number }) =>
      turned(m, "y", -now.time * 0.15 - now.seed * 3 + 2, DUCKS),
  },
];

export const smallPark: Model = {
  item: "small-park",
  high: 8,
  ground: "grass",
  yard: [
    { kind: "paved", ring: ribbon(PATH, 2) },
    {
      kind: "paved",
      ring: ribbon(
        [
          [1, -11.3],
          [1.2, -10],
          [2.4, -8.4],
        ],
        3,
      ),
    },
    {
      kind: "paved",
      ring: ribbon(
        [
          [5, 2],
          [7, 3.5],
        ],
        1.8,
      ),
    },
    { kind: "sand", ring: oval(-4.5, 1.2, 7.4, 6, 20) },
    { kind: "water", ring: POND },
  ],
  trees: [
    [-12.5, -8.6],
    [12.5, -7.5],
    [13, 9.5],
    [6, 10],
    [-9, 10.2],
    [10, -6.8],
  ],
  build: smallParkBuild,
  moving: duckMoves,
  lamps: [
    { at: [10.5, 3.4, 3.5], range: 12, color: [28, 19, 10] },
    { at: [3.6, 3.8, -9.6], range: 11, color: [26, 18, 10] },
    { at: [6.6, 3.8, 8.6], range: 11, color: [26, 18, 10] },
  ],
};

// --- The square: a fountain of three tiers, the market, the café and the hero on his column.

const HERO: V3 = [0, 0, 12.5];

/** Flat rings and rays of red and grey stone round the fountain. */
function paving(kit: Kit): void {
  const annulus = (stuff: "pavingRed" | "stoneGrey", a: number, b: number): void => {
    kit.near(stuff).flat(circle(0, 0, b, 40), 0.06, true, [circle(0, 0, a, 40)]);
  };
  annulus("pavingRed", 6.6, 7.6);
  kit.far("pavingRed").flat(circle(0, 0, 7.6, 10), 0.06, true, [circle(0, 0, 6.6, 10)]);
  annulus("stoneGrey", 9.8, 10.2);
  annulus("pavingRed", 11.4, 11.9);
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    const p = (r: number, w: number): V3 => [
      Math.cos(t) * r - Math.sin(t) * w,
      0.09,
      Math.sin(t) * r + Math.cos(t) * w,
    ];
    kit
      .near(i % 2 ? "pavingRed" : "stoneGrey")
      .facing([p(7.6, -0.3), p(9.8, -0.1), p(9.8, 0.1), p(7.6, 0.3)], [0, 1, 0]);
  }
  // The market's and the caf\u00e9's own floors.
  kit.near("pavingRed").flat(rect(-14.4, 0.7, 6, 24), 0.06);
  kit.near("paving").flat(rect(11.4, 0.6, 11, 16), 0.05);
  // A border of the city's tiles.
  for (const [x, z, w, d] of [
    [0, -18.6, 37.2, 0.5],
    [0, 18.6, 37.2, 0.5],
    [-18.6, 0, 0.5, 36.7],
    [18.6, 0, 0.5, 36.7],
  ] as const)
    for (const s of [kit.near("teal"), kit.far("teal")]) s.flat(rect(x, z, w, d), 0.06);
}

function fountain(kit: Kit): void {
  const basin: P2[] = [
    [0, 5.6],
    [0.7, 5.6],
    [0.75, 5.85],
    [0.95, 5.85],
    [0.95, 5.1],
    [0.3, 5.05],
  ];
  kit.near("stone").lathe([0, 0, 0], basin, 24);
  kit.far("stone").lathe(
    [0, 0, 0],
    [
      [0, 5.8],
      [0.95, 5.8],
      [0.95, 5.1],
      [0.5, 5.1],
    ],
    8,
  );
  kit.near("teal").lathe(
    [0, 0, 0],
    [
      [0.3, 5.63],
      [0.55, 5.63],
    ],
    24,
  );
  kit.near("waterPool").flat(circle(0, 0, 5.15, 24), 0.62);
  kit.far("waterPool").flat(circle(0, 0, 5.15, 8), 0.62);
  // Stem, middle bowl, stem, top bowl, a fish that spouts.
  kit.near("stone").lathe(
    [0, 0, 0],
    [
      [0.3, 1.1],
      [0.9, 0.9],
      [1.1, 0.45],
      [2, 0.35],
      [2.2, 0.6],
      [2.45, 2.2],
      [2.75, 2.4],
      [2.75, 2.2],
      [2.6, 0.3],
    ],
    24,
  );
  kit.near("waterPool").flat(circle(0, 0, 2.2, 24), 2.68);
  kit.near("stone").lathe(
    [0, 0, 0],
    [
      [2.6, 0.35],
      [3.8, 0.22],
      [4, 0.5],
      [4.15, 1.15],
      [4.35, 1.25],
      [4.35, 1.1],
      [4.2, 0.2],
    ],
    20,
  );
  kit.near("waterPool").flat(circle(0, 0, 1.12, 20), 4.28);
  kit.near("bronze").lathe(
    [0, 0, 0],
    [
      [4.2, 0.3],
      [4.6, 0.14],
      [4.9, 0.3],
      [5.3, 0.22],
      [5.7, 0.04],
    ],
    10,
  );
  kit.far("stone").lathe(
    [0, 0, 0],
    [
      [0.6, 0.7],
      [2.3, 0.5],
      [2.75, 2.4],
      [4, 0.3],
      [4.3, 1.2],
      [5.6, 0.1],
    ],
    6,
  );
  // Threads of water over the rims.
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    const p = (r: number, y: number): V3 => [Math.cos(t) * r, y, Math.sin(t) * r];
    kit.near("lineWhite").line([p(1.2, 4.35), p(1.55, 4.1), p(1.8, 3.5), p(1.9, 2.72)], 0.035);
    kit.near("lineWhite").line([p(2.4, 2.75), p(2.75, 2.5), p(3.05, 1.7), p(3.15, 0.65)], 0.035);
    kit.fine("foam").flat(circle(Math.cos(t) * 3.15, Math.sin(t) * 3.15, 0.25, 6), 0.64);
  }
}

/** The column with the hero of something, who has noticed. */
function monument(kit: Kit): void {
  const [x, , z] = HERO;
  for (const [w, y0, y1] of [
    [5, 0, 0.35],
    [4, 0.35, 0.7],
    [2.6, 0.7, 3],
  ] as const)
    for (const s of w === 4 ? [kit.near("stone")] : [kit.near("stone"), kit.far("stone")])
      s.box([x, (y0 + y1) / 2, z], [w, y1 - y0, w], false);
  kit.near("teal").box([x, 2.45, z], [2.66, 0.35, 2.66]);
  kit.near("stone").box([x, 3.15, z], [3.1, 0.3, 3.1]);
  kit.near("bronze").box([x, 1.6, z - 1.32], [1.5, 0.9, 0.06]);
  kit.near("stone").lathe(
    [x, 3.3, z],
    [
      [0, 1],
      [0.4, 0.85],
      [0.6, 0.65],
      [8, 0.5],
      [8.3, 0.8],
      [8.5, 0.95],
    ],
    20,
  );
  kit.near("gold").lathe(
    [x, 6.2, z],
    [
      [0, 0.68],
      [0.25, 0.68],
    ],
    20,
  );
  kit.far("stone").lathe(
    [x, 3.3, z],
    [
      [0, 0.8],
      [8.5, 0.55],
    ],
    8,
  );
  for (const s of [kit.near("stone"), kit.far("stone")]) s.box([x, 11.95, z], [2.1, 0.35, 2.1]);
  // The hero, twice as large as he was: coat, sword arm raised, chin up.
  const b = kit.near("bronze");
  for (const dx of [-0.25, 0.25]) b.box([x + dx, 12.55, z], [0.28, 0.9, 0.34], false);
  b.lathe(
    [x, 12.9, z],
    [
      [0, 0.62],
      [0.7, 0.42],
      [1.35, 0.5],
      [1.55, 0.18],
    ],
    10,
  );
  b.bar([x + 0.45, 14.2, z], [x + 1.05, 15, z - 0.2], 0.22);
  b.bar([x + 1.05, 15, z - 0.2], [x + 1.2, 16.4, z - 0.35], 0.08, 0.08, true);
  b.bar([x - 0.45, 14.2, z], [x - 0.75, 13.3, z - 0.1], 0.22);
  ball(b, [x, 14.8, z + 0.05], [0.34, 0.38, 0.34], 10, 5);
  // Nose to the sky, two wide eyes.
  b.bar([x, 14.95, z - 0.25], [x, 15.18, z - 0.48], 0.12, 0.12, true);
  for (const dx of [-0.13, 0.13]) kit.fine("white").box([x + dx, 15.05, z - 0.26], [0.1, 0.1, 0.1]);
  kit.far("bronze").box([x, 13.7, z], [1, 2.8, 0.8]);
  // The pigeon, very much at home.
  ball(kit.near("stoneGrey"), [x, 15.34, z + 0.12], [0.24, 0.2, 0.36], 8, 4);
  ball(kit.near("steelBlue"), [x, 15.6, z - 0.12], [0.13, 0.13, 0.14], 6, 3);
  kit.fine("orange").bar([x, 15.6, z - 0.22], [x, 15.56, z - 0.38], 0.06, 0.05, true);
  // Its wings, half open for balance.
  for (const s of [-1, 1])
    kit.near("stoneGrey").facing(
      [
        [x + s * 0.2, 15.4, z],
        [x + s * 0.55, 15.55, z + 0.3],
        [x + s * 0.18, 15.34, z + 0.45],
      ],
      [0, 1, 0],
    );
}

type Cloth = "red" | "teal" | "yellow" | "blue" | "green";
/** A stall with a striped awning, crates of fruit and who sells them; it looks to -z. */
function stall(
  kit: Kit,
  at: V3,
  yaw: number,
  cloth: Cloth,
  goods: readonly Cloth[] | readonly ("red" | "orange" | "green" | "yellow")[],
): void {
  kit.at(at, yaw, (k) => {
    k.near("wood").box([0, 0.5, 0], [3.4, 1, 1.5], false);
    k.far("wood").box([0, 0.5, 0], [3.4, 1, 1.5], false);
    for (const x of [-1.75, 1.75]) {
      k.near("woodGrey").box([x, 1.25, -0.9], [0.1, 2.5, 0.1], false);
      k.near("woodGrey").box([x, 1.5, 0.95], [0.1, 3, 0.1], false);
    }
    for (let i = 0; i < 8; i++) {
      const [a, b] = [-1.95 + (i * 3.9) / 8, -1.95 + ((i + 1) * 3.9) / 8];
      const stuff = i % 2 ? "white" : cloth;
      const roof: V3[] = [
        [a, 2.45, -1.25],
        [b, 2.45, -1.25],
        [b, 3.15, 1.1],
        [a, 3.15, 1.1],
      ];
      k.near(stuff).facing(roof, [0, 1, -0.3]);
      k.near(stuff).facing(roof, [0, -1, 0.3]);
      // The scalloped hem.
      k.near(stuff).facing(
        [
          [a, 2.45, -1.26],
          [b, 2.45, -1.26],
          [(a + b) / 2, 2.1, -1.26],
        ],
        [0, 0, -1],
      );
    }
    k.far(cloth).facing(
      [
        [-1.95, 2.45, -1.25],
        [1.95, 2.45, -1.25],
        [1.95, 3.15, 1.1],
        [-1.95, 3.15, 1.1],
      ],
      [0, 1, -0.3],
    );
    goods.forEach((fruit, g) => {
      const x = -1.15 + g * 1.15;
      k.near("woodGrey").box([x, 1.1, -0.3], [0.95, 0.2, 0.8]);
      for (let i = 0; i < 9; i++)
        ball(
          k.fine(fruit),
          [x - 0.3 + (i % 3) * 0.3, 1.27, -0.55 + Math.floor(i / 3) * 0.25],
          [0.13, 0.13, 0.13],
          5,
          2,
          0,
        );
    });
    figure(k, { at: [0.6, 0, 1.3] }, cloth === "red" ? "green" : "red", "black");
  });
}

/** The café: a little house of brick with a copper hat, and its tables. */
function cafe(kit: Kit): void {
  const [x, z] = [14.2, 2];
  const house = rect(x, z, 5, 7);
  for (const s of [kit.near("brick"), kit.far("brick")])
    s.walls(house, { from: 0, to: 3.6, top: false });
  kit.near("stone").walls(rect(x, z, 5.2, 7.2), { from: 0, to: 0.6, top: false });
  for (const s of [kit.near("teal"), kit.far("teal")])
    s.walls(rect(x, z, 5.16, 7.16), { from: 3.05, to: 3.6, top: false });
  kit.near("stone").walls(rect(x, z, 5.6, 7.6), { from: 3.6, to: 3.85, bottom: true });
  for (const s of [kit.near("copper"), kit.far("copper")])
    s.walls(rect(x, z, 5.4, 7.4), { from: 3.85, to: 5.9, into: rect(x, z, 0.6, 2.8) });
  kit.near("gold").lathe(
    [x, 5.9, z],
    [
      [0, 0.12],
      [0.3, 0.25],
      [0.55, 0.04],
      [1.1, 0.02],
    ],
    8,
  );
  kit.near("brickDark").box([x + 1.3, 5.3, z + 2], [0.5, 1.6, 0.5]);
  // Windows and a door to the square (-x), an awning over them.
  for (const dz of [-2.2, 2.2]) {
    kit.near("stone").box([x - 2.52, 1.85, z + dz], [0.1, 1.9, 1.75]);
    kit.near("glassWarm").box([x - 2.56, 1.85, z + dz], [0.08, 1.65, 1.5]);
    kit.fine("white").box([x - 2.62, 1.85, z + dz], [0.04, 1.65, 0.07]);
  }
  kit.near("glassWarm").box([x - 2.54, 1.25, z], [0.08, 2.5, 1.2]);
  for (let i = 0; i < 10; i++) {
    const [a, b] = [z - 3.5 + i * 0.7, z - 3.5 + (i + 1) * 0.7];
    const stuff = i % 2 ? "white" : "red";
    const q: V3[] = [
      [x - 2.5, 3.05, a],
      [x - 2.5, 3.05, b],
      [x - 3.8, 2.6, b],
      [x - 3.8, 2.6, a],
    ];
    kit.near(stuff).facing(q, [-0.3, 1, 0]);
    kit.near(stuff).facing(q, [0.3, -1, 0]);
    kit.near(stuff).facing(
      [
        [x - 3.8, 2.6, a],
        [x - 3.8, 2.6, b],
        [x - 3.8, 2.35, (a + b) / 2],
      ],
      [-1, 0, 0],
    );
  }
  // On the street's gable end, and to the square.
  sign(kit.near("sign"), "coffee", [x, 2.6, z - 3.56], 3, 0.75);
  sign(kit.near("sign"), "coffee", [x - 2.56, 3.32, z], 2.6, 0.48, Math.PI / 2);
  for (const [dx, dz, c] of [
    [-5.6, -4.2, "yellow"],
    [-6, -0.4, "teal"],
    [-5.4, 3.6, "yellow"],
    [-2, -6.4, "teal"],
  ] as const) {
    table(kit, [x + dx, 0, z + dz], 3, dx);
    parasol(kit, [x + dx, 0, z + dz], 1.5, 2.6, c, "white");
  }
  for (const [dx, dz, a] of [
    [-5.6, -3.4, 0],
    [-6, -1.2, Math.PI],
    [-5.4, 4.4, 0],
  ] as const)
    sitter(kit, [x + dx, 0.48, z + dz], a, a ? "blue" : "green", "black");
  figure(kit, { at: [x - 3.6, 0, z + 1.4], yaw: -Math.PI / 2 }, "white", "black");
}

/** A young tree in a tub of oak with iron hoops. */
function tub(kit: Kit, x: number, z: number): void {
  kit.near("wood").lathe(
    [x, 0, z],
    [
      [0, 0.55],
      [0.85, 0.7],
      [0.85, 0.6],
      [0.7, 0.05],
    ],
    10,
  );
  kit.near("steelDark").lathe(
    [x, 0.3, z],
    [
      [0, 0.62],
      [0.1, 0.63],
    ],
    10,
  );
  bush(kit, [x, 0.7, z], 0.95, 1.1);
}

function squareBuild(kit: Kit): void {
  paving(kit);
  fountain(kit);
  monument(kit);
  stall(kit, [-14.8, 0, -8], -Math.PI / 2, "red", ["red", "orange", "green"]);
  stall(kit, [-14.8, 0, -2.2], -Math.PI / 2, "teal", ["yellow", "green", "red"]);
  stall(kit, [-14.8, 0, 3.6], -Math.PI / 2, "yellow", ["orange", "red", "yellow"]);
  stall(kit, [-14.8, 0, 9.4], -Math.PI / 2, "blue", ["green", "yellow", "orange"]);
  cafe(kit);
  for (const x of [-12, -7, 7, 12]) tub(kit, x, -16.8);
  for (const x of [-4.8, 4.8]) tub(kit, x, 16);
  // Two beds by the street with a stone rim, a tree in each (see `trees`).
  for (const x of [-10, 10]) {
    const bed = circle(x, -12.6, 2.4, 16);
    kit.near("stone").walls(bed, { from: 0, to: 0.4, top: false });
    kit.near("stone").flat(bed, 0.4, true, [circle(x, -12.6, 2.05, 16)]);
    kit.near("earth").flat(circle(x, -12.6, 2.05, 16), 0.3);
    kit.far("stone").walls(circle(x, -12.6, 2.4, 6), { from: 0, to: 0.4, top: false });
    flowers(
      kit,
      circle(x, -12.6, 1.5, 9).concat([[x + 1.5, -12.6]]),
      0.6,
      x < 0 ? ["yellow", "white"] : ["red", "orange"],
      5,
    );
  }
  for (let i = 0; i < 4; i++) {
    const t = Math.PI / 4 + (i * Math.PI) / 2;
    bench(kit, {
      at: [Math.cos(t) * 8.6, 0, Math.sin(t) * 8.6],
      yaw: Math.atan2(Math.cos(t), Math.sin(t)),
    });
    lampPost(kit, [Math.cos(t) * 11, 0, Math.sin(t) * 11], 4.6);
  }
  // Flowers at the hero's feet, a ring of bollards along the street.
  flowers(
    kit,
    spline(
      [
        [-3.4, 11],
        [-2.6, 9.6],
        [0, 9.2],
        [2.6, 9.6],
        [3.4, 11],
      ],
      3,
    ),
    0.9,
    ["red", "white"],
  );
  for (let x = -16; x <= 16; x += 2)
    if (Math.abs(x) > 3)
      kit.fine("steelDark").lathe(
        [x, 0, -19.3],
        [
          [0, 0.14],
          [0.8, 0.1],
          [0.9, 0.14],
          [1, 0.02],
        ],
        8,
      );
  figure(kit, { at: [2.2, 0, -8.6], yaw: Math.PI }, "blue", "black");
  figure(kit, { at: [-4, 0, -13], yaw: 1 }, "yellow", "black");
  figure(kit, { at: [-3.2, 0, -13.4], yaw: -2 }, "teal", "black");
  bench(kit, { at: [-10, 0, -9.4], yaw: 0 });
  bench(kit, { at: [10, 0, -9.4], yaw: 0 });
  // A board of news beside the middle of the street.
  kit.near("teal").lathe(
    [5.4, 0, -15],
    [
      [0, 0.75],
      [2.6, 0.75],
      [2.7, 0.95],
      [3.3, 0.35],
      [3.8, 0.02],
    ],
    10,
  );
  kit.far("teal").lathe(
    [5.4, 0, -15],
    [
      [0, 0.75],
      [2.7, 0.9],
      [3.8, 0.02],
    ],
    5,
  );
  sign(kit.near("sign"), "circus", [5.4, 1.6, -15.76], 1.1, 1.1);
  sign(kit.near("sign"), "football", [4.65, 1.6, -15], 1.1, 1.1, Math.PI / 2);
  figure(kit, { at: [-11.4, 0, -2.6], yaw: -Math.PI / 2 }, "orange", "blue");
  figure(kit, { at: [-11.6, 0, 4.2], yaw: -Math.PI / 2 }, "white", "black");
  // Someone points at the statue.
  figure(kit, { at: [3.6, 0, 7.4], yaw: Math.PI }, "red", "black");
  kit.fine("red").bar([3.85, 1.35, 7.4], [3.4, 2.1, 8], 0.09);
}

function pigeon(kit: Kit, at: V3, yaw: number): void {
  bird(kit, at, yaw, 0.6, "stoneGrey", "steelBlue");
}
/** Two flocks that strut in rings, and one that cannot decide whether to leave. */
const pigeons = [
  {
    build(kit: Kit) {
      for (let i = 0; i < 6; i++)
        pigeon(kit, [6.6 + chance(i) * 0.8, 0.05, -6 + i * 0.55], chance(i, 2) * 6);
    },
    move: (m: Float32Array, now: { time: number; seed: number }) =>
      turned(
        m,
        "y",
        0.16 * Math.sin(now.time * 0.7 + now.seed * 6) + 0.03 * Math.sin(now.time * 5),
        ORIGIN,
      ),
  },
  {
    build(kit: Kit) {
      for (let i = 0; i < 7; i++)
        pigeon(kit, [-8 + chance(i, 3) * 2.4, 0.05, -12 + chance(i, 4) * 3], chance(i, 5) * 6);
    },
    move(m: Float32Array, now: { time: number; seed: number }) {
      turned(m, "y", 0.12 * Math.sin(now.time * 0.5), ORIGIN);
      const up = Math.max(0, Math.sin(now.time * 0.45 + now.seed * 6) - 0.55) / 0.45;
      moved(m, up * 1.5, up * up * 4, up * 2);
    },
  },
];
const ORIGIN: V3 = [0, 0, 0];

export const square: Model = {
  item: "square",
  high: 16.4,
  ground: "paved",
  trees: [
    [-10, -12.6],
    [10, -12.6],
    [-16.5, 16.5],
    [-11, 16.5],
    [11, 16.5],
    [16.5, 16.5],
    [16.5, 11],
  ],
  build: squareBuild,
  moving: pigeons,
  lamps: [
    { at: [0, 3, -6.5], range: 14, color: [20, 22, 24] },
    { at: [10, 4, 1], range: 13, color: [30, 21, 12] },
    { at: [-12, 4, 1], range: 13, color: [28, 19, 10] },
    { at: [0, 6, 7], range: 14, color: [26, 20, 13] },
  ],
  smoke: [{ at: [0, 5.7, 0], kind: "splash", rate: 14, up: 1.6 }],
};

// --- The playground: a ship that ran aground in the sand.

type Coat = "red" | "yellow" | "blue" | "green" | "orange" | "teal";
/** A child, seat or feet at `at`, looking to -z. */
function child(kit: Kit, [x, y, z]: V3, coat: Coat): void {
  kit.fine(coat).box([x, y + 0.27, z], [0.32, 0.5, 0.24]);
  ball(kit.fine("plaster"), [x, y + 0.68, z], [0.15, 0.16, 0.15], 7, 3);
  for (const dx of [-0.09, 0.09])
    kit.fine("black").box([x + dx, y + 0.06, z - 0.22], [0.11, 0.12, 0.42]);
}

function ship(kit: Kit): void {
  const low: P2[] = [
    [-5, 3],
    [-3, 1.7],
    [4, 1.7],
    [4.4, 3],
    [4, 4.3],
    [-3, 4.3],
  ];
  const high: P2[] = [
    [-6.2, 3],
    [-3.4, 1.2],
    [4.3, 1.1],
    [5, 3],
    [4.3, 4.9],
    [-3.4, 4.8],
  ];
  for (const s of [kit.near("wood"), kit.far("wood")])
    s.walls(low, { from: 0, to: 1.7, into: high, top: false });
  kit.far("woodGrey").flat(high, 1.7);
  // Deck to the planks' inner side, rail, the city's stripe.
  kit.near("wood").flat(
    high.map(([x, z]): P2 => [x * 0.95, 3 + (z - 3) * 0.94]),
    1.55,
  );
  for (const s of [kit.near("teal"), kit.far("teal")])
    s.walls(high, { from: 1.7, to: 1.95, top: false });
  kit.near("woodGrey").walls(high, { from: 1.95, to: 2.05, top: false });
  railing(
    kit,
    [
      [-6.2, 1.95, 3],
      [-3.4, 1.95, 1.2],
      [0.8, 1.95, 1.15],
    ],
    0.65,
    "lineDark",
    0.55,
  );
  railing(
    kit,
    [
      [2.6, 1.95, 1.12],
      [4.3, 1.95, 1.1],
      [5, 1.95, 3],
      [4.3, 1.95, 4.9],
      [-3.4, 1.95, 4.8],
      [-6.2, 1.95, 3],
    ],
    0.65,
    "lineDark",
    0.55,
  );
  // Portholes to the street.
  for (const x of [-2.4, -0.6, 1.2, 3]) {
    const face = (r: number, z: number): V3[] =>
      circle(x, 0.95, r, 10).map(([a, b]): V3 => [a, b, z]);
    kit.near("bronze").facing(face(0.34, 1.34), [0, 0, -1]);
    kit.near("black").facing(face(0.23, 1.32), [0, 0, -1]);
  }
  // Stern cabin with a red roof, its window.
  for (const s of [kit.near("plasterFrontWhite"), kit.far("plasterFrontWhite")])
    s.walls(rect(3.2, 3, 2, 2.4), { from: 1.55, to: 3.5, top: false, storey: 2, bay: 1.2 });
  for (const s of [kit.near("red"), kit.far("red")])
    s.walls(rect(3.2, 3, 2.5, 2.9), {
      from: 3.5,
      to: 4.4,
      into: rect(3.2, 3, 0.2, 1.4),
      bottom: true,
    });
  // Bowsprit, mast, yards, the sail full of wind, the crow's nest.
  for (const s of [kit.near("wood"), kit.far("wood")])
    s.bar([-5.6, 1.8, 3], [-8.4, 3, 3], 0.2, 0.2, true);
  for (const s of [kit.near("wood"), kit.far("wood")]) s.box([-0.8, 5, 3], [0.26, 7, 0.26], false);
  for (const y of [3.4, 6.3]) kit.near("wood").bar([-3, y, 2.9], [1.4, y, 2.9], 0.14, 0.14, true);
  const sail = [6.2, 5.2, 4.4, 3.5].map((y, r) =>
    Array.from({ length: 9 }, (_, i): V3 => {
      const u = i / 8;
      return [-2.8 + u * 4, y, 2.75 - Math.sin(u * Math.PI) * (r === 0 || r === 3 ? 0.2 : 0.75)];
    }),
  );
  for (let i = 0; i < 8; i++) {
    const stuff = i % 2 ? "white" : "red";
    const strip = sail.map((row) => [row[i]!, row[i + 1]!]);
    for (const level of ["near", "far"] as const) {
      if (level === "far" && i % 4) continue;
      const cut = level === "far" ? sail.map((row) => [row[i]!, row[i + 4]!]) : strip;
      kit[level](level === "far" ? (i ? "white" : "red") : stuff).grid(cut);
      kit[level](level === "far" ? (i ? "white" : "red") : stuff).grid(
        cut.map((r) => r.toReversed()),
      );
    }
  }
  kit.near("woodGrey").lathe(
    [-0.8, 0, 3],
    [
      [6.6, 0.15],
      [6.7, 0.7],
      [7.25, 0.8],
      [7.25, 0.72],
      [6.75, 0.15],
    ],
    10,
  );
  child(kit, [-0.45, 6.7, 2.75], "green");
  for (const [a, b] of [
    [
      [-0.8, 8.4, 3],
      [-8.2, 3, 3],
    ],
    [
      [-0.8, 8.4, 3],
      [4.6, 2, 3],
    ],
  ] as const)
    kit.near("lineDark").line([a, b], 0.03);
  child(kit, [-3.6, 1.55, 2.6], "orange");
  child(kit, [0.2, 1.55, 4], "blue");
}

/** A knot of the net: `u` along, `v` up. */
const knot = (u: number, v: number): V3 => [-5 + u * 3.2, v * 2.1, -0.9 + v * 2.2 + u * 0.1];

/** Up by the net or the ladder, down by the slide. */
function climbs(kit: Kit): void {
  // The slide, in yellow with red cheeks.
  const run: V3[] = [
    [1.6, 1.75, 1.2],
    [1.6, 1.45, 0.4],
    [1.6, 0.55, -2],
    [1.6, 0.35, -2.9],
    [1.6, 0.35, -3.5],
  ];
  for (let i = 1; i < run.length; i++) {
    const [a, b] = [run[i - 1]!, run[i]!];
    for (const s of [kit.near("steelYellow"), kit.far("steelYellow")]) s.bar(a, b, 1, 0.08, true);
    for (const dx of [-0.53, 0.53])
      kit
        .near("red")
        .bar([a[0] + dx, a[1] + 0.16, a[2]], [b[0] + dx, b[1] + 0.16, b[2]], 0.08, 0.32, true);
  }
  kit.near("steelDark").box([1.6, 0.2, -3.2], [0.8, 0.4, 0.14], false);
  // A grown man, in a suit, on his lunch break, briefcase on his knees.
  kit.at([1.6, 1.3, -0.7], 0, (k) => {
    for (const x of [-0.16, 0.16]) {
      k.near("black").bar([x, 0, 0], [x, -0.25, -0.95], 0.24, 0.24, true);
      k.near("black").box([x, -0.33, -1.1], [0.2, 0.18, 0.34]);
    }
    k.near("steelDark").lathe(
      [0, -0.02, 0],
      [
        [0, 0.27],
        [0.5, 0.34],
        [0.8, 0.3],
        [0.9, 0.08],
      ],
      9,
    );
    k.near("white").facing(
      [
        [-0.13, 0.82, -0.31],
        [0.13, 0.82, -0.31],
        [0, 0.4, -0.34],
      ],
      [0, 0, -1],
    );
    k.near("red").bar([0, 0.82, -0.33], [0.22, 0.56, -0.48], 0.09, 0.03, true);
    ball(k.near("plaster"), [0, 1.12, -0.02], [0.2, 0.23, 0.2], 10, 4);
    ball(k.near("brickDark"), [0, 1.24, 0.03], [0.22, 0.15, 0.22], 10, 3);
    for (const x of [-1, 1])
      k.near("steelDark").bar([x * 0.32, 0.72, 0], [x * 0.75, 1.3, -0.15], 0.14, 0.14, true);
    k.near("wood").box([0, 0.2, -0.55], [0.55, 0.36, 0.18]);
    k.fine("black").box([0, 0.42, -0.55], [0.2, 0.08, 0.06]);
  });
  // Who has been waiting since twelve.
  child(kit, [2.6, 1.55, 1.8], "yellow");
  // The net from the sand up to the rail, at the bow.
  const s = kit.near("lineDark");
  for (let i = 0; i <= 6; i++) s.line([knot(i / 6, 0), knot(i / 6, 1)], 0.035);
  for (let i = 1; i <= 6; i++) s.line([knot(0, i / 6), knot(1, i / 6)], 0.035);
  child(kit, [-3.4, 0.85, -0.1], "red");
}

function playgroundBuild(kit: Kit): void {
  ship(kit);
  climbs(kit);
  // The swings' frame; what swings is below.
  for (const x of [-10, -4.6])
    for (const level of ["near", "far"] as const) {
      kit[level]("steelRed").bar([x, 0, -8.2], [x, 3.2, -7], 0.16);
      kit[level]("steelRed").bar([x, 0, -5.8], [x, 3.2, -7], 0.16);
    }
  for (const level of ["near", "far"] as const)
    kit[level]("steelYellow").bar([-10.2, 3.2, -7], [-4.4, 3.2, -7], 0.18, 0.18, true);
  // The roundabout's foot, the seesaw's.
  kit.near("steelDark").lathe(
    [7, 0, -6],
    [
      [0, 0.3],
      [0.3, 0.18],
    ],
    8,
  );
  kit.near("wood").box([8, 0.3, 5.5], [0.5, 0.6, 0.7], false);
  for (const s of [kit.near("teal"), kit.far("teal")]) s.box([8, 0.64, 5.5], [0.24, 0.14, 0.84]);
  // A sandcastle with its flag, a bucket left behind.
  for (const [x, z, r, h] of [
    [-8, 1.5, 0.5, 0.6],
    [-7.1, 1.9, 0.3, 0.5],
    [-8.7, 2.2, 0.3, 0.45],
    [-7.8, 2.4, 0.35, 0.35],
  ] as const) {
    kit.near("sand").lathe(
      [x, 0, z],
      [
        [0, r],
        [h, r * 0.75],
        [h, r * 0.55],
        [h + r * 0.8, 0.02],
      ],
      8,
    );
  }
  kit.fine("lineGrey").line(
    [
      [-8, 0.9, 1.5],
      [-8, 1.7, 1.5],
    ],
    0.02,
  );
  kit.fine("red").facing(
    [
      [-8, 1.7, 1.5],
      [-8, 1.42, 1.5],
      [-7.55, 1.56, 1.5],
    ],
    [0, 0, -1],
  );
  kit.fine("blue").lathe(
    [-6.6, 0, 1],
    [
      [0, 0.16],
      [0.35, 0.23],
      [0.35, 0.02],
    ],
    9,
  );
  child(kit, [-7, 0, 3], "teal");
  // Stepping stumps.
  for (let i = 0; i < 6; i++)
    kit.near("wood").lathe(
      [-9.4 + i * 0.4 + Math.sin(i * 1.7) * 0.5, 0, 5 + i * 0.9],
      [
        [0, 0.34],
        [0.3 + i * 0.1, 0.3],
        [0.3 + i * 0.1, 0.02],
      ],
      9,
    );
  // Fence in the city's colours, open to the street.
  railing(
    kit,
    [
      [-1.4, 0, -11.4],
      [-11.4, 0, -11.4],
      [-11.4, 0, 11.4],
      [11.4, 0, 11.4],
      [11.4, 0, -11.4],
      [1.4, 0, -11.4],
    ],
    1,
    "lineTeal",
    0.7,
  );
  for (const [a, b] of [
    [
      [-11.4, -11.4],
      [-1.4, -11.4],
    ],
    [
      [1.4, -11.4],
      [11.4, -11.4],
    ],
    [
      [-11.4, 11.4],
      [11.4, 11.4],
    ],
    [
      [-11.4, -11.4],
      [-11.4, 11.4],
    ],
    [
      [11.4, -11.4],
      [11.4, 11.4],
    ],
  ] as const)
    kit.far("teal").bar([a[0], 0.9, a[1]], [b[0], 0.9, b[1]], 0.1, 0.2);
  for (const x of [-1.5, 1.5]) {
    for (const s of [kit.near("wood"), kit.far("wood")])
      s.box([x, 1.4, -11.4], [0.3, 2.8, 0.3], false);
    ball(kit.near("red"), [x, 2.95, -11.4], [0.24, 0.24, 0.24], 8, 4);
  }
  kit.near("yellow").bar([-1.5, 2.6, -11.4], [1.5, 2.6, -11.4], 0.14, 0.34, true);
  // Those who watch.
  for (const [x, z, yaw, coat] of [
    [-3.5, -10.3, Math.PI, "green"],
    [10.4, 1, Math.PI / 2, "orange"],
  ] as const) {
    bench(kit, { at: [x, 0, z], yaw });
    sitter(kit, [x, 0.47, z], yaw, coat);
  }
  bench(kit, { at: [4.5, 0, -10.3], yaw: Math.PI });
  bench(kit, { at: [-10.4, 0, -1], yaw: -Math.PI / 2 });
  figure(kit, { at: [-3.6, 0, -6.3], yaw: Math.PI / 2 }, "blue");
  lampPost(kit, [10.2, 0, -10.2]);
  lampPost(kit, [-10.2, 0, 9.8]);
}

const swing = (x: number, coat: Coat, phase: number, rider: boolean) => ({
  build(kit: Kit) {
    for (const dx of [-0.28, 0.28])
      kit.near("lineGrey").line(
        [
          [x + dx, 3.15, -7],
          [x + dx, 0.8, -7],
        ],
        0.03,
      );
    kit.near("black").box([x, 0.76, -7], [0.7, 0.08, 0.34]);
    if (rider) child(kit, [x, 0.8, -7], coat);
  },
  move: (m: Float32Array, now: { time: number; seed: number }) =>
    turned(m, "x", (rider ? 0.6 : 0.2) * Math.sin(now.time * 2 + now.seed * 6 + phase), SWING),
});
const SWING: V3 = [0, 3.15, -7];
const HUB: V3 = [7, 0, -6];
const PIVOT: V3 = [8, 0.72, 5.5];
const playthings = [
  swing(-8.6, "red", 0, true),
  swing(-6, "yellow", 2.4, false),
  {
    build(kit: Kit) {
      const [x, , z] = HUB;
      kit.near("steelBlue").lathe(
        [x, 0, z],
        [
          [0.3, 0.2],
          [0.34, 1.9],
          [0.46, 1.9],
          [0.46, 0.02],
        ],
        24,
      );
      kit.near("steelYellow").lathe(
        [x, 0, z],
        [
          [0.46, 0.12],
          [1.35, 0.1],
          [1.45, 0.02],
        ],
        8,
      );
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        kit.near(i % 2 ? "red" : "white").flat(
          [
            [x, z],
            [x + c * 1.85, z + s * 1.85],
            [x + Math.cos(a + 0.8) * 1.85, z + Math.sin(a + 0.8) * 1.85],
          ],
          0.49,
        );
        kit.near("lineWhite").line(
          [
            [x + c * 1.7, 0.46, z + s * 1.7],
            [x + c * 1.7, 1.2, z + s * 1.7],
            [x, 1.2, z],
          ],
          0.035,
        );
        if (i !== 3)
          child(
            kit,
            [x + Math.cos(a + 0.4) * 1.35, 0.5, z + Math.sin(a + 0.4) * 1.35],
            (["green", "orange", "blue"] as const)[i]!,
          );
      }
    },
    move: (m: Float32Array, now: { time: number; seed: number }) =>
      turned(m, "y", now.time * 1.1 + now.seed * 6, HUB),
  },
  {
    build(kit: Kit) {
      const [x, y, z] = PIVOT;
      kit.near("steelOrange").box([x, y, z], [4.8, 0.12, 0.4]);
      for (const s of [-1, 1]) {
        kit.near("lineDark").line(
          [
            [x + s * 1.8, y, z],
            [x + s * 1.8, y + 0.45, z],
          ],
          0.035,
        );
        child(kit, [x + s * 2.15, y + 0.06, z], s > 0 ? "teal" : "red");
      }
    },
    move: (m: Float32Array, now: { time: number; seed: number }) =>
      turned(m, "z", 0.24 * Math.sin(now.time * 1.5 + now.seed * 6), PIVOT),
  },
];

export const playground: Model = {
  item: "playground",
  high: 8.6,
  ground: "grass",
  yard: [
    {
      kind: "sand",
      ring: spline(
        [
          [-10, -9.5],
          [0, -10],
          [9.8, -9.3],
          [10.5, 0],
          [10, 8.5],
          [2, 10],
          [-8, 9.5],
          [-10.5, 2],
        ],
        5,
        true,
      ),
    },
    {
      kind: "paved",
      ring: ribbon(
        [
          [0, -11.9],
          [0, -9.2],
        ],
        2.6,
      ),
    },
  ],
  trees: [
    [-9.5, 9.8],
    [9.6, 9.8],
    [3, 10.2],
  ],
  build: playgroundBuild,
  moving: [...playthings, flag([-0.8, 8.5, 3], "teal", "white", 0.8)],
  lamps: [
    { at: [10.2, 3.8, -10.2], range: 14, color: [30, 21, 12] },
    { at: [-10.2, 3.8, 9.8], range: 14, color: [30, 21, 12] },
  ],
};

export const parksModels: readonly Model[] = [
  smallPark,
  square,
  bigPark,
  sportsGround,
  swimmingPool,
  playground,
  stadium,
];
