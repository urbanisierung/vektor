/** What stands in its streets and sails in its harbour: signals, lamps, cabs, the green and cream ferries. */
import type { Material } from "@vektor/engine";
import { Mesher, type V3 } from "@vektor/shell";
import type { Vehicles } from "../../cars/traffic";
import type { Part, Stage } from "../../part";
import type { LampLook } from "../../street/lamps";
import { hoods, type SignalLook } from "../../street/signals";
import { parisian } from "../paris/traffic";

/** Black boards with a thin white edge, one on an arm over the road, one on the post; for walkers a small box. */
export const SIGNALS: SignalLook = {
  behind: 7,
  lamp: 0.19,
  rows: [0.47, 0, -0.47],
  glass: 0.23,
  heads: [
    [4.2, 5.7],
    [0.32, 3.3],
  ],
  parts() {
    const [steel, dark, edge, yellow] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
    steel.pipe(
      [
        [0, 0, 0],
        [0, 6.5, 0],
      ],
      0.095,
      10,
    );
    steel.pipe(
      [
        [0, 6.1, 0],
        [2, 6.32, 0],
        [4.2, 6.4, 0],
      ],
      0.06,
      8,
    );
    steel.box([0, 0.25, 0], [0.2, 0.25, 0.2], 0.05);
    for (const at of this.heads) {
      const [x, y] = at;
      dark.box([x, y, 0.06], [0.22, 0.74, 0.15], 0.04);
      dark.box([x, y, 0.05], [0.42, 0.96, 0.02], 0.03);
      for (const s of [-1, 1]) {
        edge.box([x + s * 0.42, y, 0.055], [0.02, 0.98, 0.022]);
        edge.box([x, y + s * 0.97, 0.055], [0.42, 0.02, 0.022]);
      }
      hoods(dark, dark, at, this);
    }
    // The round button of the walkers, and their two lamps.
    dark.box([0.02, 2.5, -0.2], [0.17, 0.33, 0.12], 0.03);
    yellow.box([0, 1.1, 0.13], [0.1, 0.16, 0.05], 0.03);
    return [
      [steel, { baseColor: [0.3, 0.31, 0.31], roughness: 0.45, metallic: 0.6 }],
      [dark, { baseColor: [0.012, 0.012, 0.013], roughness: 0.5 }],
      [edge, { baseColor: [0.25, 0.25, 0.24], emissive: [0.12, 0.12, 0.12], roughness: 0.5 }],
      [yellow, { baseColor: [0.65, 0.4, 0.02], roughness: 0.5 }],
    ];
  },
};

const HIGH = 8.8;
const REACH = 2.6;
/** The slim grey poles of the city centre: a ring where the pole gets thinner, a flat disc on a short arm, a banner. */
export const LAMPS: LampLook = {
  every: 34,
  light: [REACH, HIGH - 0.2],
  colour: [112, 88, 58],
  metal: { baseColor: [0.24, 0.25, 0.25], roughness: 0.4, metallic: 0.7 },
  glow: { baseColor: [0.4, 0.38, 0.34], emissive: [27, 21, 13], atNight: true },
  post() {
    const m = new Mesher();
    m.lathe(
      [
        [0, 0.17],
        [1.1, 0.17],
        [1.16, 0.13],
        [4.2, 0.115],
        [4.24, 0.15],
        [4.4, 0.15],
        [4.44, 0.09],
        [HIGH + 0.5, 0.07],
        [HIGH + 0.75, 0.012],
      ],
      10,
      [0, 0, 0],
      "y",
    );
    m.pipe(
      [
        [0, HIGH - 0.25, 0],
        [REACH * 0.5, HIGH + 0.12, 0],
        [REACH, HIGH + 0.1, 0],
      ],
      0.045,
      7,
    );
    m.pipe(
      [
        [0, HIGH + 0.4, 0],
        [REACH * 0.62, HIGH + 0.12, 0],
      ],
      0.014,
      5,
    );
    m.lathe(
      [
        [HIGH - 0.06, 0.36],
        [HIGH + 0.02, 0.38],
        [HIGH + 0.12, 0.22],
        [HIGH + 0.16, 0.05],
      ],
      16,
      [REACH, 0, 0],
      "y",
    );
    return m;
  },
  glass() {
    const m = new Mesher();
    m.lathe(
      [
        [HIGH - 0.12, 0.02],
        [HIGH - 0.1, 0.22],
        [HIGH - 0.06, 0.33],
      ],
      16,
      [REACH, 0, 0],
      "y",
    );
    return m;
  },
};

/** White cab, white van, a bus in the blue of the state. */
export function traffic(): Vehicles {
  return {
    looks: parisian().looks,
    paints: [
      [0.62, 0.62, 0.6],
      [0.6, 0.6, 0.58],
      [0.03, 0.24, 0.52],
    ],
  };
}

/** Half its length, half its width. */
const [LONG, WIDE] = [21, 5];
/** Pointed at both ends: half its width at u, -1 to 1 along the hull. */
const beam = (u: number, w: number): number => w * (1 - Math.abs(u) ** 3.2) ** 0.7;
const tube = (m: Mesher, rings: V3[][]): void => {
  m.grid(rings);
  m.grid(rings.map((r) => r.toReversed()));
};
/** A ferry of the harbour: green hull with two ends alike, two storeys of cream with rows of windows, a wheelhouse at either end, a funnel. */
function ferry(): readonly (readonly [Mesher, Material])[] {
  const [green, cream, lit, dark, red, port] = Array.from({ length: 6 }, () => new Mesher()) as [
    Mesher,
    Mesher,
    Mesher,
    Mesher,
    Mesher,
    Mesher,
  ];
  const N = 24;
  const ring = (y: number, w: number, l: number): V3[] => {
    const along = Array.from({ length: N + 1 }, (_, i) => -1 + (2 * i) / N);
    return [
      ...along.map((u): V3 => [beam(u, w), y, u * l]),
      ...along.toReversed().map((u): V3 => [-beam(u, w), y, u * l]),
    ];
  };
  const lid = (m: Mesher, y: number, w: number, l: number): void => {
    const r = ring(y, w, l);
    for (let i = 0; i < N; i++) {
      const [a, b, c, d] = [r[i]!, r[i + 1]!, r[2 * N - i]!, r[2 * N + 1 - i]!];
      m.face([a, b, c, d], [0, 1, 0]);
    }
  };
  tube(green, [
    ring(-1, WIDE * 0.72, LONG * 0.94),
    ring(0.6, WIDE * 0.9, LONG * 0.98),
    ring(2.1, WIDE, LONG),
  ]);
  tube(cream, [ring(2.1, WIDE + 0.06, LONG + 0.1), ring(2.45, WIDE + 0.06, LONG + 0.1)]);
  lid(dark, 2.4, WIDE, LONG);
  for (const [y, w, l] of [
    [2.4, WIDE * 0.94, LONG * 0.84],
    [5.1, WIDE * 0.86, LONG * 0.7],
  ] as const) {
    tube(cream, [ring(y, w, l), ring(y + 0.9, w, l)]);
    tube(lit, [ring(y + 0.9, w - 0.05, l), ring(y + 2, w - 0.05, l)]);
    tube(cream, [ring(y + 2, w, l), ring(y + 2.6, w, l)]);
    lid(cream, y + 2.62, w + 0.5, l + 0.7);
    // Posts between the windows.
    const outer = ring(y + 1.45, w + 0.01, l);
    outer.forEach(([x, py, z], i) => {
      if (i % (N + 1) !== 0 && i % (N + 1) !== N) cream.box([x, py, z], [0.1, 0.58, 0.16]);
    });
  }
  for (const end of [-1, 1]) {
    cream.box([0, 8.5, end * 11], [1.5, 0.8, 1.5], 0.1);
    lit.box([0, 9.5, end * 11], [1.42, 0.38, 1.42]);
    cream.box([0, 10, end * 11], [1.7, 0.12, 1.7], 0.05);
    dark.pipe(
      [
        [0, 10, end * 11],
        [0, 14, end * 11],
      ],
      0.06,
      6,
    );
    red.box([0, 14.1, end * 11], [0.14, 0.14, 0.14]);
  }
  green.lathe(
    [
      [7.6, 1.1],
      [10.6, 0.95],
      [10.7, 0.85],
    ],
    14,
    [0, 0, 0],
    "y",
  );
  port.box([WIDE * 0.7, 8.4, 9], [0.16, 0.16, 0.16]);
  red.box([-WIDE * 0.7, 8.4, 9], [0.16, 0.16, 0.16]);
  return [
    [green, { baseColor: [0.012, 0.085, 0.04], roughness: 0.4 }],
    [
      cream,
      {
        baseColor: [0.68, 0.58, 0.34],
        emissive: [0.16, 0.12, 0.06],
        atNight: true,
        roughness: 0.5,
      },
    ],
    [lit, { baseColor: [0.4, 0.34, 0.22], emissive: [5.4, 3.7, 1.8], atNight: true }],
    [dark, { baseColor: [0.03, 0.03, 0.03], roughness: 0.7 }],
    [red, { baseColor: [0.4, 0.03, 0.02], emissive: [20, 0.7, 0.3], atNight: true }],
    [port, { baseColor: [0.03, 0.4, 0.1], emissive: [0.7, 20, 4], atNight: true }],
  ];
}

/** Lines they shuttle on, x and z from and to, metres a second, seconds they are ahead; the last two lie at the quay. */
const LINES = [
  [165, -330, 300, -1010, 6, 30],
  [430, -1290, -330, -960, 7, 70],
  [-640, -900, 90, -1120, 6, 10],
  [820, -1010, 330, -760, 6, 40],
  [118, -175, 126, -250, 0, 0],
  [196, -170, 204, -246, 0, 0],
] as const;

export function createFerries({ engine }: Stage): Part {
  const transforms = engine.createTransforms(LINES.length);
  for (const [mesh, material] of ferry())
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(35)),
      material: engine.addMaterial(material),
      transforms,
      instances: Uint32Array.from(LINES, (_, i) => i),
      castsShadow: false,
    });
  const matrices = new Float32Array(LINES.length * 16);
  return {
    update({ time }) {
      for (let i = 0; i < LINES.length; i++) {
        const [ax, az, bx, bz, fast, ahead] = LINES[i]!;
        const long = Math.hypot(bx - ax, bz - az);
        const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
        // There and back; both ends are bows, so it never turns.
        const u = (((time + ahead) * fast) / long) % 2;
        const s = (u > 1 ? 2 - u : u) * long;
        const y = 0.35 + Math.sin(time * 0.9 + i * 2) * 0.1;
        const roll = Math.sin(time * 0.7 + i) * 0.012;
        const o = i * 16;
        matrices[o] = -uz;
        matrices[o + 1] = roll;
        matrices[o + 2] = ux;
        matrices[o + 4] = uz * roll;
        matrices[o + 5] = 1;
        matrices[o + 6] = -ux * roll;
        matrices[o + 8] = ux;
        matrices[o + 10] = uz;
        matrices[o + 12] = ax + ux * s;
        matrices[o + 13] = y;
        matrices[o + 14] = az + uz * s;
        matrices[o + 15] = 1;
      }
      transforms.write(matrices);
    },
  };
}
