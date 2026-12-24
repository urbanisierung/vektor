/** Sun: eight tables that follow it, sheep that mow under them, and one that has the day off. */
import type { V3 } from "@vektor/shell/shape";
import type { Kit, Model, Moving } from "../kit/model";
import { circle, door, fence, figure, hedge, pitched, rect } from "../kit/parts";
import { picture, sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";

/** A table: its size, the height of its pivot, how far it may lean. */
const [WIDE, DEEP, PIVOT, LEAN] = [11, 6, 3.5, 0.9];
const TABLES: readonly V3[] = [-4, 11].flatMap((z) =>
  [-22, -7.5, 7, 21.5].map((x): V3 => [x, PIVOT, z]),
);

export const solarField: Model = {
  item: "solar-field",
  high: 6.5,
  ground: "grass",
  yard: [
    { kind: "sand", ring: rect(1, -14.5, 5, 11) },
    { kind: "sand", ring: rect(0, -10.6, 56, 2.4) },
    { kind: "sand", ring: rect(0, 3.5, 56, 2.2) },
    { kind: "paved", ring: rect(21, -15.5, 14, 6) },
  ],
  trees: [
    [-29, 17.6],
    [-14.5, 18],
    [0, 17.6],
    [14.5, 18],
    [29, 17.6],
    [-29.5, -16.5],
  ],
  build(kit) {
    for (const [x, , z] of TABLES) post(kit, x, z);
    for (const x of [18, 24.5]) inverter(kit, x, -15.3);
    gate(kit);
    barn(kit);
    fence(
      kit,
      [
        [-1.8, 0, -19.4],
        [-31.4, 0, -19.4],
        [-31.4, 0, 19.4],
        [31.4, 0, 19.4],
        [31.4, 0, -19.4],
        [3.8, 0, -19.4],
      ],
      1.4,
      "lineDark",
    );
    hedge(kit, [-30.5, 19], [30.5, 19], 0.8, 0.5);
    // The flock: grazing, lying, looking.
    for (const [x, z, yaw, pose] of [
      [-15, -10.8, 0.6, "graze"],
      [-12.6, -12.4, 2.2, "stand"],
      [-14.8, 3.6, -1.2, "graze"],
      [-1, 2.8, 2.6, "lie"],
      [1.4, 4.2, -2.3, "graze"],
      [13.8, 3.4, 0.4, "stand"],
      [28.5, 5, 1.9, "graze"],
      [-28.6, 3, -0.3, "lie"],
      [14.6, 16.4, 2.9, "graze"],
      [-9.6, -13.2, -0.9, "graze"],
    ] as const)
      sheep(kit, [x, 0, z], yaw, pose);
    holiday(kit);
    trough(kit, [-22, -13.5]);
    flowers(kit);
    pylon(kit);
  },
  moving: [...TABLES.map(tracker), grazer([8.5, 0, -12.6], -1.9)],
  lamps: [{ at: [1, 4, -18], range: 14, color: [28, 22, 14] }],
};

/** What stands still of a table: its foot and its post. */
function post(kit: Kit, x: number, z: number): void {
  kit.near("concrete").box([x, 0.15, z], [1.2, 0.3, 1.2], false);
  kit.near("steel").lathe(
    [x, 0, z],
    [
      [0.3, 0.28],
      [PIVOT - 0.25, 0.2],
    ],
    10,
  );
  kit.far("steel").box([x, PIVOT / 2, z], [0.4, PIVOT, 0.4], false);
  kit.fine("steelDark").box([x + 0.34, 1.2, z], [0.25, 0.5, 0.35]);
}

/** A table that lies flat at rest and turns its face to the sun: round about, and leaning. */
function tracker([x, y, z]: V3): Moving {
  const [w, d] = [WIDE / 2, DEEP / 2];
  return {
    build(kit) {
      const top = y + 0.2;
      const corners = [
        [x + w, top, z + d],
        [x + w, top, z - d],
        [x - w, top, z - d],
        [x - w, top, z + d],
      ] as const;
      picture(kit.both("picture"), "solars", corners);
      kit.both("steelDark").facing(
        corners.map(([a, b, c]): V3 => [a, b - 0.08, c]),
        [0, -1, 0],
      );
      // The frame, the seams, the ribs below.
      for (const s of [-1, 1]) {
        kit.near("steelWhite").box([x, top - 0.03, z + s * d], [WIDE + 0.14, 0.14, 0.14]);
        kit.near("steelWhite").box([x + s * w, top - 0.03, z], [0.14, 0.14, DEEP]);
      }
      const seam = kit.near("lineWhite");
      for (let i = 1; i < 8; i++)
        seam.line(
          [
            [x - w + (i * WIDE) / 8, top + 0.02, z - d],
            [x - w + (i * WIDE) / 8, top + 0.02, z + d],
          ],
          0.025,
          i % 2 ? 1.4 : 2.8,
        );
      seam.line(
        [
          [x - w, top + 0.02, z],
          [x + w, top + 0.02, z],
        ],
        0.035,
      );
      kit.near("steel").pipe(
        [
          [x - w + 0.4, y - 0.14, z],
          [x + w - 0.4, y - 0.14, z],
        ],
        0.15,
        8,
      );
      for (const dx of [-4.2, -1.4, 1.4, 4.2])
        kit.near("steel").box([x + dx, y + 0.04, z], [0.14, 0.16, DEEP - 0.4]);
      kit.near("teal").box([x, y - 0.14, z], [0.7, 0.42, 0.42]);
    },
    move(m, now) {
      const [sx, sy, sz] = [now.sun[0]!, now.sun[1]!, now.sun[2]!];
      // By night they lie flat and rest.
      const lean = sy > 0 ? Math.min(LEAN, Math.acos(Math.min(1, sy))) : 0;
      const round = sy > 0 ? Math.atan2(sx, sz) : 0;
      const [s, c, p, q] = [Math.sin(round), Math.cos(round), Math.sin(lean), Math.cos(lean)];
      m[0] = c;
      m[1] = 0;
      m[2] = -s;
      m[4] = s * p;
      m[5] = q;
      m[6] = c * p;
      m[8] = s * q;
      m[9] = -p;
      m[10] = c * q;
      m[12] = x - c * x - s * p * y - s * q * z;
      m[13] = y - q * y + p * z;
      m[14] = z + s * x - c * p * y - c * q * z;
    },
  };
}

type Pose = "graze" | "stand" | "lie";
/** A lump of wool, `r` wide and high, `long` along x. */
function wool(kit: Kit, [x, y, z]: V3, long: number, r: number, stuff: StuffName = "white"): void {
  const rows = (
    [
      [-1, 0.05],
      [-0.85, 0.7],
      [-0.4, 1],
      [0.35, 0.96],
      [0.8, 0.75],
      [1, 0.05],
    ] as const
  ).map(([u, q]) =>
    Array.from({ length: 9 }, (_, i): V3 => {
      const a = (i / 8) * Math.PI * 2;
      const lumpy = 1 + 0.07 * Math.sin(a * 4 + u * 9);
      return [x + (u * long) / 2, y + Math.cos(a) * r * q * lumpy, z + Math.sin(a) * r * q * lumpy];
    }),
  );
  kit.fine(stuff).grid(rows);
}
/** The head looks to +x. */
function head(kit: Kit, [x, y, z]: V3): void {
  kit.fine("black").box([x, y, z], [0.36, 0.3, 0.26]);
  kit.fine("black").box([x + 0.22, y - 0.05, z], [0.14, 0.18, 0.18]);
  for (const s of [-1, 1])
    kit.fine("black").box([x - 0.08, y + 0.08, z + s * 0.2], [0.09, 0.07, 0.18]);
  wool(kit, [x - 0.08, y + 0.17, z], 0.28, 0.11);
}
function sheep(kit: Kit, at: V3, yaw: number, pose: Pose): void {
  kit.at(at, yaw, (k) => {
    const y = pose === "lie" ? 0.38 : 0.78;
    wool(k, [0, y, 0], 1.25, 0.42);
    k.near("white").box([0, y, 0], [0.8, 0.5, 0.56]);
    if (pose !== "lie")
      for (const x of [-0.35, 0.35])
        for (const z of [-0.2, 0.2]) k.fine("black").box([x, 0.22, z], [0.1, 0.46, 0.1], false);
    head(k, pose === "graze" ? [0.78, 0.36, 0] : [0.7, y + 0.34, 0]);
    k.fine("white").box([-0.66, y + 0.1, 0], [0.16, 0.2, 0.16]);
  });
}
/** One that eats: its head goes down and up. */
function grazer([x, y, z]: V3, yaw: number): Moving {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const neck: V3 = [x + c * 0.5, y + 0.85, z - s * 0.5];
  return {
    build(kit) {
      kit.at([x, y, z], yaw, (k) => head(k, [0.85, 0.95, 0]));
    },
    move(m, now) {
      // Around the axis across the neck: (sin yaw, 0, cos yaw).
      const down =
        -0.55 * Math.max(0, Math.sin(now.time * 0.7 + now.seed * 6)) -
        0.05 * Math.sin(now.time * 7);
      const [p, q] = [Math.sin(down), Math.cos(down)];
      const t = 1 - q;
      m[0] = q + t * s * s;
      m[1] = p * c;
      m[2] = t * s * c;
      m[4] = -p * c;
      m[5] = q;
      m[6] = p * s;
      m[8] = t * s * c;
      m[9] = -p * s;
      m[10] = q + t * c * c;
      m[12] = neck[0] - (m[0] * neck[0] + m[4] * neck[1] + m[8] * neck[2]);
      m[13] = neck[1] - (m[1] * neck[0] + m[5] * neck[1] + m[9] * neck[2]);
      m[14] = neck[2] - (m[2] * neck[0] + m[6] * neck[1] + m[10] * neck[2]);
    },
  };
}

/** A point of the parasol's rim, about (1, 0.3). */
const rim = (t: number): V3 => [1 + Math.cos(t) * 1.35, 2.35, 0.3 + Math.sin(t) * 1.35];

/** The sheep on holiday: deckchair, sunglasses, parasol, a glass of something. */
function holiday(kit: Kit): void {
  const [x, z] = [-4.6, -15];
  kit.at([x, 0, z], 0, (k) => {
    // The chair: two frames and striped cloth, the back towards +z.
    for (const s of [-0.62, 0.62]) {
      k.fine("wood").bar([s, 0, -1], [s, 1.55, 0.75], 0.08);
      k.fine("wood").bar([s, 0, 0.8], [s, 0.6, -0.55], 0.08);
    }
    for (let i = 0; i < 6; i++) {
      const stuff = i % 2 ? "red" : "white";
      const [a, b] = [-0.6 + i * 0.2, -0.4 + i * 0.2];
      k.fine(stuff).facing(
        [
          [a, 0.55, -0.6],
          [b, 0.55, -0.6],
          [b, 0.42, 0.1],
          [a, 0.42, 0.1],
        ],
        [0, 1, 0],
      );
      k.fine(stuff).facing(
        [
          [a, 0.42, 0.1],
          [b, 0.42, 0.1],
          [b, 1.5, 0.72],
          [a, 1.5, 0.72],
        ],
        [0, 0.5, -1],
      );
    }
    // Sitting up in it, the face to the road, hind legs stretched out.
    k.at([0, 0, 0], Math.PI / 2, (q) => {
      // Turned so that +x looks to -z.
      wool(q, [0.02, 0.8, 0], 0.85, 0.42);
      wool(q, [-0.2, 1.2, 0], 0.65, 0.38);
      q.fine("black").box([0.05, 1.77, 0], [0.34, 0.46, 0.4]);
      q.fine("black").box([0.25, 1.66, 0], [0.16, 0.2, 0.26]);
      for (const s of [-1, 1]) {
        q.fine("black").box([0, 1.84, s * 0.3], [0.1, 0.1, 0.24]);
        q.fine("black").bar([0.2, 0.62, s * 0.22], [0.95, 0.7, s * 0.26], 0.14);
        q.fine("black").bar([0.95, 0.7, s * 0.26], [1.15, 0.2, s * 0.26], 0.12);
        q.fine("black").bar([0.1, 1.25, s * 0.34], [0.5, 0.95, s * 0.2], 0.11);
        // Sunglasses.
        q.fine("red").box([0.235, 1.84, s * 0.11], [0.03, 0.17, 0.19]);
        q.fine("chrome").box([0.25, 1.84, s * 0.11], [0.03, 0.11, 0.13]);
      }
      q.fine("red").box([0.235, 1.89, 0], [0.03, 0.04, 0.1]);
      wool(q, [0, 2.06, 0], 0.36, 0.15);
    });
    // A little table with lemonade, and the parasol.
    k.fine("wood").box([-1.3, 0.55, -0.3], [0.6, 0.06, 0.6]);
    k.fine("woodGrey").box([-1.3, 0.27, -0.3], [0.08, 0.54, 0.08], false);
    k.fine("yellow").lathe(
      [-1.3, 0.58, -0.3],
      [
        [0, 0.08],
        [0.24, 0.11],
        [0.25, 0.01],
      ],
      8,
    );
    k.fine("lineWhite").line(
      [
        [-1.3, 0.6, -0.12],
        [-1.22, 1.05, -0.12],
      ],
      0.015,
    );
    k.near("lineGrey").line(
      [
        [1.35, 0, 0.3],
        [1, 2.7, 0.3],
      ],
      0.045,
    );
    for (let i = 0; i < 8; i++) {
      const [a, b] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
      const cloth = k.near(i % 2 ? "teal" : "white");
      cloth.facing([[1, 2.85, 0.3], rim(a), rim(b)], [0, 1, 0]);
      cloth.facing([[1, 2.82, 0.3], rim(a), rim(b)], [0, -1, 0]);
    }
  });
}

/** A hut of the inverters: white, teal door, ribs that cool, a bolt. */
function inverter(kit: Kit, x: number, z: number): void {
  kit.near("concrete").box([x, 0.15, z], [5.4, 0.3, 3.2], false);
  kit.near("sheetWhite").box([x, 1.7, z], [5, 2.8, 2.8], false);
  kit.far("sheetWhite").box([x, 1.6, z], [5, 3.2, 2.8], false);
  kit.both("teal").walls(rect(x, z, 5.06, 2.86), { from: 2.5, to: 2.8, top: false });
  kit.near("zinc").box([x, 3.2, z], [5.4, 0.22, 3.2]);
  kit.near("teal").box([x - 1.3, 1.3, z - 1.43], [1.1, 2, 0.08]);
  for (let i = 0; i < 7; i++)
    kit.fine("steelDark").box([x + 0.4 + i * 0.26, 1.35, z - 1.44], [0.1, 1.5, 0.08]);
  sign(kit.fine("picture"), "bolt", [x - 0.3, 1.8, z - 1.45], 0.55, 0.55);
  for (const dx of [-1.2, 1.2])
    kit.near("zinc").lathe(
      [x + dx, 3.3, z],
      [
        [0, 0.45],
        [0.35, 0.45],
        [0.36, 0.02],
      ],
      10,
    );
}

/** Two posts of brick, the gate left open, the name, a lamp. */
function gate(kit: Kit): void {
  for (const x of [-1.8, 3.8]) {
    kit.near("brickPale").box([x, 1.2, -19.3], [0.8, 2.4, 0.8], false);
    kit.far("brickPale").box([x, 1.2, -19.3], [0.8, 2.4, 0.8], false);
    kit.near("teal").box([x, 2, -19.3], [0.88, 0.22, 0.88], false);
    kit.near("stone").box([x, 2.52, -19.3], [1.05, 0.24, 1.05]);
    kit.near("lampWarm").box([x, 2.85, -19.3], [0.35, 0.42, 0.35]);
    const inside = x < 0 ? 1 : -1;
    // Leaves that swung inwards.
    for (const y of [0.3, 0.8, 1.3])
      kit
        .near("teal")
        .bar([x + inside * 0.4, y, -19.2], [x + inside * 0.9, y, -16.7], 0.08, 0.1, true);
    for (let i = 0; i < 6; i++)
      kit
        .fine("teal")
        .box([x + inside * (0.45 + i * 0.09), 0.75, -19 + i * 0.45], [0.07, 1.3, 0.07]);
  }
  sign(kit.fine("sign"), "volts", [9, 1.3, -19.45], 3, 0.75);
  kit.near("woodGrey").box([9, 1.3, -19.38], [3.2, 0.9, 0.08]);
}

/** The shepherd's barn of the old days, with new panels on its roof. */
function barn(kit: Kit): void {
  const [x, z, w, d] = [-25, -15.2, 8, 5.4];
  kit.near("brickDark").walls(rect(x, z, w + 0.2, d + 0.2), { from: 0, to: 0.6 });
  kit.near("wood").walls(rect(x, z, w, d), { from: 0.6, to: 3.2, top: false });
  kit.far("wood").walls(rect(x, z, w, d), { from: 0, to: 3.2, top: false });
  pitched(kit, [x, z, w, d], { from: 3.2, high: 2.2, roof: "tiles", wall: "wood", over: 0.45 });
  for (let i = 0; i <= 8; i++)
    kit.fine("woodGrey").box([x - w / 2 + i, 1.9, z - d / 2 - 0.04], [0.12, 2.6, 0.08]);
  kit.near("teal").walls(rect(x, z, w + 0.1, d + 0.1), { from: 2.75, to: 3.02, top: false });
  door(
    kit,
    { at: [x - 1.4, 0, z - d / 2 - 0.05] },
    { wide: 1.5, high: 2.2, steps: 1, trim: "woodGrey", leaf: "teal" },
  );
  kit.near("glassWarm").box([x + 2, 1.9, z - d / 2 - 0.02], [1.4, 1, 0.06]);
  kit.near("white").box([x + 2, 1.34, z - d / 2 - 0.12], [1.6, 0.12, 0.24]);
  for (const dx of [-1.8, 1.8]) {
    const at = x + dx;
    picture(kit.near("picture"), "solar", [
      [at + 1.6, 5.12, z - 0.4],
      [at + 1.6, 3.62, z - 2.45],
      [at - 1.6, 3.62, z - 2.45],
      [at - 1.6, 5.12, z - 0.4],
    ]);
  }
  figure(kit, { at: [x + 5.2, 0, z - 1], yaw: 0.6 }, "green", "black");
  kit.fine("lineDark").line(
    [
      [x + 5.55, 0, z - 1.2],
      [x + 5.55, 2, z - 1.2],
    ],
    0.03,
  );
  // Bales.
  for (const [dx, y, dz] of [
    [5, 0.35, 1.2],
    [6.1, 0.35, 1.4],
    [5.5, 1, 1.3],
  ] as const)
    kit.fine("sand").box([x + dx, y, z + dz], [1, 0.65, 0.7]);
}

function trough(kit: Kit, [x, z]: readonly [number, number]): void {
  kit.near("woodGrey").box([x, 0.35, z], [2.2, 0.4, 0.7]);
  kit.fine("water").box([x, 0.56, z], [2, 0.04, 0.5]);
  for (const dx of [-0.9, 0.9])
    kit.fine("woodGrey").box([x + dx, 0.08, z], [0.15, 0.16, 0.6], false);
}

/** Flowers in the meadow, in drifts. */
function flowers(kit: Kit): void {
  let state = 41;
  const random = (): number => (state = (state * 75) % 65537) / 65537;
  for (const [cx, cz, stuff] of [
    [-27, -8, "yellow"],
    [-10, -15, "white"],
    [12, -15, "yellow"],
    [29, -6, "white"],
    [-18, 17, "red"],
    [8, 17, "yellow"],
    [28, 14, "red"],
    [-29, 9, "white"],
  ] as const)
    for (let i = 0; i < 14; i++) {
      const [x, z] = [cx + (random() - 0.5) * 3.6, cz + (random() - 0.5) * 2.2];
      kit.fine(stuff).box([x, 0.22, z], [0.13, 0.08, 0.13], false);
      kit.fine("hedge").box([x, 0.09, z], [0.05, 0.18, 0.05], false);
    }
}

/** Where the current leaves: a wooden pole with three wires from the huts. */
function pylon(kit: Kit): void {
  const [x, z] = [29.6, -12];
  kit.near("woodGrey").lathe(
    [x, 0, z],
    [
      [0, 0.2],
      [6.2, 0.13],
      [6.22, 0.01],
    ],
    8,
  );
  kit.far("woodGrey").box([x, 3, z], [0.3, 6, 0.3], false);
  kit.near("woodGrey").box([x, 5.8, z], [0.14, 0.14, 2]);
  for (const dz of [-0.85, 0, 0.85]) {
    kit.fine("white").box([x, 6, z + dz], [0.12, 0.24, 0.12]);
    kit.near("lineDark").line(
      [
        [x, 6.05, z + dz],
        [27, 3.6, -15 + dz * 0.4],
        [26, 3.3, -15.3 + dz * 0.3],
      ],
      0.03,
    );
  }
  for (const a of circle(x, z, 0.24, 8))
    kit.fine("yellow").box([a[0], 1.6, a[1]], [0.08, 0.5, 0.08]);
}
