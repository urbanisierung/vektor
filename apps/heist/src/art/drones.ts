import { type Batch, type MaterialId, ParticleKind, type Rgb } from "@vektor/engine";
import { Role, Seat, SEAT_STRIDE, SEATS } from "@vektor/heist-wasm";
import { type GameFrame, Mesher, type Sim, type V3 } from "@vektor/shell";
import { pose } from "../game";
import { type Kit, type Part } from "./kit";

/** LED colour by seat, linear: cyan, amber, magenta, lime, white, violet. */
export const SEAT_COLORS: readonly Rgb[] = [
  [0.02, 0.75, 1],
  [1, 0.36, 0.01],
  [1, 0.02, 0.5],
  [0.3, 1, 0.02],
  [0.85, 0.9, 1],
  [0.32, 0.05, 1],
];

// Matrix and mesh helpers, shared by the other machines.

export function zero(out: Float32Array, o: number): void {
  out.fill(0, o, o + 16);
}

const local = new Float32Array(16);

/**
 * `out = parent * T(x,y,z) * Ry(yaw) * Rx(pitch) * Rz(roll) * S(sx,sy,sz)`, column-major.
 * `out` may be `parent` at the same offset.
 */
export function attach(
  out: Float32Array,
  o: number,
  parent: Float32Array,
  po: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  pitch = 0,
  roll = 0,
  sx = 1,
  sy = sx,
  sz = sx,
): void {
  const cy = Math.cos(yaw);
  const ny = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const np = Math.sin(pitch);
  const cr = Math.cos(roll);
  const nr = Math.sin(roll);
  local[0] = (cy * cr + ny * np * nr) * sx;
  local[1] = cp * nr * sx;
  local[2] = (-ny * cr + cy * np * nr) * sx;
  local[4] = (-cy * nr + ny * np * cr) * sy;
  local[5] = cp * cr * sy;
  local[6] = (ny * nr + cy * np * cr) * sy;
  local[8] = ny * cp * sz;
  local[9] = -np * sz;
  local[10] = cy * cp * sz;
  local[12] = x;
  local[13] = y;
  local[14] = z;
  local[15] = 1;
  const p0 = parent[po]!;
  const p1 = parent[po + 1]!;
  const p2 = parent[po + 2]!;
  const p4 = parent[po + 4]!;
  const p5 = parent[po + 5]!;
  const p6 = parent[po + 6]!;
  const p8 = parent[po + 8]!;
  const p9 = parent[po + 9]!;
  const p10 = parent[po + 10]!;
  const p12 = parent[po + 12]!;
  const p13 = parent[po + 13]!;
  const p14 = parent[po + 14]!;
  for (let c = 0; c < 4; c++) {
    const a = local[c * 4]!;
    const b = local[c * 4 + 1]!;
    const d = local[c * 4 + 2]!;
    const w = c === 3 ? 1 : 0;
    out[o + c * 4] = p0 * a + p4 * b + p8 * d + p12 * w;
    out[o + c * 4 + 1] = p1 * a + p5 * b + p9 * d + p13 * w;
    out[o + c * 4 + 2] = p2 * a + p6 * b + p10 * d + p14 * w;
    out[o + c * 4 + 3] = w;
  }
}

/** Box with chamfered edges in any orientation; `u`, `v`, `w` are unit and right-handed. */
export function obox(
  m: Mesher,
  at: V3,
  half: V3,
  bevel = 0,
  u: V3 = [1, 0, 0],
  v: V3 = [0, 1, 0],
  w: V3 = [0, 0, 1],
): void {
  const axes = [u, v, w] as const;
  const turn = (x: number, y: number, z: number): V3 => [
    u[0] * x + v[0] * y + w[0] * z,
    u[1] * x + v[1] * y + w[1] * z,
    u[2] * x + v[2] * y + w[2] * z,
  ];
  const b = Math.min(bevel, half[0] * 0.9, half[1] * 0.9, half[2] * 0.9);
  const corner = (s: readonly number[], axis: number): V3 => {
    const k = [0, 1, 2].map((i) => s[i]! * (half[i]! - (i === axis ? 0 : b)));
    const p = turn(k[0]!, k[1]!, k[2]!);
    return [at[0] + p[0], at[1] + p[1], at[2] + p[2]];
  };
  const quad = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  for (let axis = 0; axis < 3; axis++) {
    const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of [-1, 1]) {
      const n = axes[axis]!;
      m.face(
        quad.map(([p, q]) => {
          const s = [0, 0, 0];
          s[axis] = side;
          s[i] = p;
          s[j] = q;
          return corner(s, axis);
        }),
        [n[0] * side, n[1] * side, n[2] * side],
      );
    }
    if (b === 0) continue;
    // The four edges along `axis`.
    for (const [p, q] of quad) {
      const s = (e: number): number[] => {
        const out = [0, 0, 0];
        out[axis] = e;
        out[i] = p;
        out[j] = q;
        return out;
      };
      const out = [0, 0, 0];
      out[i] = p;
      out[j] = q;
      m.face(
        [corner(s(-1), i), corner(s(1), i), corner(s(1), j), corner(s(-1), j)],
        turn(out[0]!, out[1]!, out[2]!),
      );
    }
  }
  if (b === 0) return;
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1])
        m.face([corner([x, y, z], 0), corner([x, y, z], 1), corner([x, y, z], 2)], turn(x, y, z));
}

/** Cross-section of a hull: z, half width, bottom, top. */
export type Station = readonly [number, number, number, number];

/** A hull through superellipse sections, stations in rising z. `power` 2 is round, more is boxier. */
export function loft(m: Mesher, stations: readonly Station[], power = 3, around = 24, x = 0): void {
  const rows = stations.map(([z, half, low, high]) =>
    Array.from({ length: around }, (_, k): V3 => {
      const a = (k / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      return [
        x + Math.sign(c) * Math.abs(c) ** (2 / power) * half,
        (low + high) / 2 + (Math.sign(s) * Math.abs(s) ** (2 / power) * (high - low)) / 2,
        z,
      ];
    }),
  );
  m.grid(rows, true);
  m.face(rows[0]!, [0, 0, -1]);
  m.face(rows[rows.length - 1]!, [0, 0, 1]);
}

/** A torus around the axis `w` (`u`, `v`, `w` right-handed). */
export function torus(
  m: Mesher,
  at: V3,
  radius: number,
  tube: number,
  segments = 32,
  sides = 6,
  u: V3 = [0, 0, 1],
  v: V3 = [1, 0, 0],
  w: V3 = [0, 1, 0],
  from = 0,
  to = Math.PI * 2,
): void {
  const rows: V3[][] = [];
  for (let i = 0; i <= segments; i++) {
    const a = from + ((to - from) * i) / segments;
    const c = Math.cos(a);
    const s = Math.sin(a);
    rows.push(
      Array.from({ length: sides }, (_, k): V3 => {
        const b = (-k / sides) * Math.PI * 2;
        const r = radius + Math.cos(b) * tube;
        const h = Math.sin(b) * tube;
        return [
          at[0] + u[0] * c * r + v[0] * s * r + w[0] * h,
          at[1] + u[1] * c * r + v[1] * s * r + w[1] * h,
          at[2] + u[2] * c * r + v[2] * s * r + w[2] * h,
        ];
      }),
    );
  }
  m.grid(rows, true);
}

/** A repeatable 0..1 from a number. */
export function noise(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

// The drone. Origin in the middle of the collision sphere, nose towards -Z.

/** Motors sit at (±ARM, ±ARM). */
const ARM = 0.17;
const HUB_Y = 0.05;
const ROTOR = 0.1;
const GIMBAL: V3 = [0, -0.028, -0.128];
const MOTORS: readonly (readonly [number, number])[] = [
  [-ARM, -ARM],
  [ARM, -ARM],
  [-ARM, ARM],
  [ARM, ARM],
];

interface Meshes {
  white: Mesher;
  grey: Mesher;
  carbon: Mesher;
  black: Mesher;
  metal: Mesher;
  copper: Mesher;
  led: Mesher;
}

function screw(m: Mesher, x: number, y: number, z: number, r = 0.0032): void {
  m.lathe(
    [
      [-0.002, r],
      [0.0006, r],
      [0.0016, r * 0.6],
      [0.0006, 0.0001],
    ],
    6,
    [x, y, z],
    "y",
  );
}

function motor(p: Meshes, x: number, z: number): void {
  p.black.lathe(
    [
      [-0.008, 0.001],
      [-0.008, 0.018],
      [0.001, 0.029],
      [0.011, 0.029],
      [0.013, 0.025],
      [0.013, 0.001],
    ],
    20,
    [x, 0, z],
    "y",
  );
  // Stator: twelve coils that show through the bell's windows.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    obox(
      p.copper,
      [x + c * 0.0165, 0.0215, z + s * 0.0165],
      [0.0055, 0.0085, 0.0033],
      0.0022,
      [c, 0, s],
      [0, 1, 0],
      [-s, 0, c],
    );
  }
  p.black.lathe(
    [
      [0.012, 0.012],
      [0.031, 0.012],
    ],
    12,
    [x, 0, z],
    "y",
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    obox(
      p.metal,
      [x + c * 0.0255, 0.022, z + s * 0.0255],
      [0.0017, 0.0095, 0.0042],
      0.001,
      [c, 0, s],
      [0, 1, 0],
      [-s, 0, c],
    );
  }
  p.metal.lathe(
    [
      [0.03, 0.0235],
      [0.03, 0.0275],
      [0.036, 0.0272],
      [0.041, 0.019],
      [0.043, 0.008],
      [0.043, 0.0045],
      [0.056, 0.004],
      [0.058, 0.001],
    ],
    24,
    [x, 0, z],
    "y",
  );
  // Ring guard on three struts.
  torus(p.carbon, [x, 0.048, z], 0.108, 0.0034, 36, 6);
  // Short light sleeves break up the ring.
  for (let i = 0; i < 3; i++) {
    const a = Math.atan2(z, x) + i * 2.1 - 2.1;
    torus(p.grey, [x, 0.048, z], 0.108, 0.0043, 6, 8, [0, 0, 1], [1, 0, 0], [0, 1, 0], a, a + 0.3);
  }
  const out = Math.atan2(z, x);
  for (const turn of [-1.25, 0, 1.25]) {
    const a = out + turn;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    p.carbon.pipe(
      [
        [x + c * 0.022, 0.0, z + s * 0.022],
        [x + c * 0.085, 0.008, z + s * 0.085],
        [x + c * 0.107, 0.047, z + s * 0.107],
      ],
      0.0033,
      6,
    );
    obox(
      p.black,
      [x + c * 0.108, 0.048, z + s * 0.108],
      [0.006, 0.0065, 0.008],
      0.002,
      [c, 0, s],
      [0, 1, 0],
      [-s, 0, c],
    );
  }
}

function arm(p: Meshes, x: number, z: number): void {
  const [sx, sz] = [Math.sign(x), Math.sign(z)];
  const root: V3 = [sx * 0.035, -0.006, sz * 0.05];
  const end: V3 = [x, -0.002, z];
  const d: V3 = [end[0] - root[0], 0, end[2] - root[2]];
  const length = Math.hypot(d[0], d[2]);
  const u: V3 = [d[0] / length, 0, d[2] / length];
  const w: V3 = [-u[2], 0, u[0]];
  const along = (t: number, y = 0, side = 0): V3 => [
    root[0] + d[0] * t + w[0] * side,
    root[1] + (end[1] - root[1]) * t + y,
    root[2] + d[2] * t + w[2] * side,
  ];
  obox(p.carbon, along(0.5), [length / 2, 0.0075, 0.0115], 0.004, u, [0, 1, 0], w);
  // Clamps with their screws, and the motor's three wires in a sleeve.
  for (const t of [0.3, 0.8]) {
    obox(p.black, along(t), [0.008, 0.0105, 0.0145], 0.003, u, [0, 1, 0], w);
    for (const side of [-0.008, 0.008]) screw(p.metal, ...along(t, 0.0112, side), 0.0028);
  }
  p.black.pipe(
    [along(0.1, 0.004, 0.008), along(0.34, 0.012, 0.006), along(0.55, 0.0095, 0.002)],
    0.0026,
    6,
  );
  p.black.pipe(
    [along(0.55, 0.0095, 0.002), along(0.82, 0.012, 0.004), along(0.9, 0.006)],
    0.0026,
    6,
  );
  // Light bar near the motor, over a dark lens that stays when it is off.
  obox(p.black, along(0.58, 0.007), [0.021, 0.0025, 0.0085], 0.001, u, [0, 1, 0], w);
  obox(p.led, along(0.58, 0.0094), [0.019, 0.0018, 0.0065], 0.0012, u, [0, 1, 0], w);
  motor(p, x, z);
  obox(p.led, [x + sx * 0.02, -0.0045, z + sz * 0.02], [0.006, 0.0035, 0.006], 0.002);
}

function body(): Meshes {
  const p: Meshes = {
    white: new Mesher(),
    grey: new Mesher(),
    carbon: new Mesher(),
    black: new Mesher(),
    metal: new Mesher(),
    copper: new Mesher(),
    led: new Mesher(),
  };
  // Lower chassis, and a dark core that shows in the gaps between the shell's panels.
  loft(
    p.grey,
    [
      [-0.105, 0.026, -0.018, 0.004],
      [-0.085, 0.048, -0.026, 0.006],
      [0.075, 0.05, -0.026, 0.006],
      [0.108, 0.034, -0.018, 0.004],
    ],
    4,
  );
  loft(
    p.black,
    [
      [-0.107, 0.024, 0.0, 0.018],
      [-0.08, 0.047, 0.0, 0.035],
      [0.0, 0.051, 0.0, 0.044],
      [0.08, 0.047, 0.0, 0.035],
      [0.108, 0.03, 0.0, 0.02],
    ],
    3,
  );
  // Nose, canopy and tail.
  loft(p.white, [
    [-0.114, 0.018, 0.004, 0.016],
    [-0.108, 0.032, 0.003, 0.026],
    [-0.088, 0.05, 0.003, 0.039],
    [-0.062, 0.055, 0.003, 0.046],
    [-0.046, 0.056, 0.003, 0.048],
  ]);
  loft(p.white, [
    [-0.0432, 0.056, 0.003, 0.049],
    [-0.015, 0.058, 0.003, 0.0535],
    [0.02, 0.057, 0.003, 0.053],
    [0.048, 0.055, 0.003, 0.048],
  ]);
  loft(p.white, [
    [0.0508, 0.0548, 0.003, 0.0475],
    [0.08, 0.05, 0.003, 0.04],
    [0.104, 0.037, 0.004, 0.03],
    [0.113, 0.022, 0.007, 0.022],
  ]);
  // Raised hatch over the canopy, in two greys.
  loft(
    p.grey,
    [
      [-0.036, 0.022, 0.044, 0.055],
      [-0.022, 0.032, 0.046, 0.0595],
      [0.024, 0.032, 0.046, 0.0595],
      [0.043, 0.022, 0.04, 0.054],
    ],
    4,
    20,
  );
  obox(p.black, [0, 0.0594, -0.004], [0.017, 0.0012, 0.019], 0.001);
  obox(p.grey, [0, 0.0606, -0.004], [0.015, 0.0011, 0.017], 0.001);
  for (const x of [-0.024, 0.024]) for (const z of [-0.02, 0.024]) screw(p.metal, x, 0.0595, z);
  // Satellite receiver on the tail and a sensor on the nose.
  p.grey.lathe(
    [
      [0.038, 0.02],
      [0.052, 0.019],
      [0.055, 0.014],
      [0.0565, 0.001],
    ],
    24,
    [0, 0, 0.066],
    "y",
  );
  torus(p.metal, [0, 0.05, 0.066], 0.0198, 0.0012, 24, 4);
  obox(p.black, [0, 0.038, -0.09], [0.017, 0.004, 0.007], 0.002);
  for (const x of [-0.008, 0.008]) {
    p.metal.pipe(
      [
        [x, 0.038, -0.094],
        [x, 0.038, -0.099],
      ],
      0.0036,
      10,
    );
    p.black.pipe(
      [
        [x, 0.038, -0.098],
        [x, 0.038, -0.1005],
      ],
      0.0024,
      8,
    );
  }
  for (const side of [-1, 1]) {
    // Side cheeks with vent slats.
    obox(p.grey, [side * 0.055, 0.019, 0.004], [0.0045, 0.0125, 0.043], 0.003);
    for (let i = 0; i < 6; i++) {
      obox(p.black, [side * 0.0598, 0.019, -0.022 + i * 0.0095], [0.001, 0.0085, 0.0026], 0.0006);
    }
    for (const z of [-0.033, 0.041]) {
      p.metal.pipe(
        [
          [side * 0.058, 0.019, z],
          [side * 0.0615, 0.019, z],
        ],
        0.0026,
        6,
      );
    }
    // Long light strip low on the nose and tail.
    obox(p.black, [side * 0.049, 0.01, -0.075], [0.003, 0.0045, 0.022], 0.001, [1, 0, 0]);
    obox(p.led, [side * 0.0515, 0.01, -0.075], [0.0022, 0.0028, 0.02], 0.001);
    obox(p.led, [side * 0.0495, 0.012, 0.074], [0.0022, 0.0028, 0.018], 0.001);
    // Louvres on the tail's shoulders.
    for (let i = 0; i < 4; i++) {
      obox(
        p.black,
        [side * 0.03, 0.0455 - i * 0.0019, 0.056 + i * 0.008],
        [0.011, 0.0014, 0.0022],
        0.0008,
      );
    }
    screw(p.metal, side * 0.028, 0.0455, -0.064);
    screw(p.metal, side * 0.02, 0.041, 0.09);
    // Antennae.
    p.black.pipe(
      [
        [side * 0.022, 0.026, 0.098],
        [side * 0.03, 0.036, 0.118],
      ],
      0.0045,
      8,
    );
    p.black.pipe(
      [
        [side * 0.03, 0.036, 0.118],
        [side * 0.055, 0.094, 0.148],
      ],
      0.0019,
      6,
    );
    p.white.pipe(
      [
        [side * 0.052, 0.087, 0.1444],
        [side * 0.059, 0.1033, 0.1528],
      ],
      0.0032,
      8,
    );
    // Skid: a rail, two struts and rubber sleeves.
    p.carbon.pipe(
      [
        [side * 0.082, -0.07, -0.098],
        [side * 0.082, -0.079, -0.07],
        [side * 0.082, -0.079, 0.082],
        [side * 0.082, -0.07, 0.11],
      ],
      0.0055,
      8,
    );
    for (const z of [-0.055, 0.066]) {
      p.carbon.pipe(
        [
          [side * 0.036, -0.016, z],
          [side * 0.082, -0.079, z],
        ],
        0.0048,
        8,
      );
      obox(p.black, [side * 0.082, -0.079, z], [0.0078, 0.0078, 0.012], 0.0035);
    }
  }
  obox(p.led, [0, 0.016, 0.1135], [0.016, 0.0032, 0.0022], 0.001);
  // Battery under the belly: ribbed pack, label stripes, strap and plug.
  obox(p.black, [0, -0.0395, 0.026], [0.036, 0.0145, 0.06], 0.005);
  for (const side of [-1, 1]) {
    obox(p.copper, [side * 0.0366, -0.036, 0.03], [0.0008, 0.0072, 0.044], 0.0004);
    obox(p.white, [side * 0.0373, -0.036, 0.018], [0.0006, 0.0072, 0.005], 0);
    obox(p.white, [side * 0.0373, -0.036, 0.04], [0.0006, 0.0028, 0.012], 0);
    obox(p.metal, [side * 0.0368, -0.048, 0.03], [0.0006, 0.0016, 0.05], 0);
  }
  obox(p.grey, [0, -0.039, -0.006], [0.0385, 0.016, 0.006], 0.002);
  obox(p.copper, [0, -0.039, 0.089], [0.011, 0.008, 0.006], 0.002);
  p.black.pipe(
    [
      [0.006, -0.038, 0.093],
      [0.008, -0.034, 0.108],
      [0.008, -0.018, 0.102],
    ],
    0.0035,
    6,
  );
  // Gimbal mount: a damper plate and the yaw post.
  obox(p.black, [0, -0.002, -0.11], [0.028, 0.004, 0.012], 0.0015);
  for (const x of [-0.018, 0.018]) {
    p.grey.lathe(
      [
        [-0.016, 0.004],
        [-0.011, 0.006],
        [-0.006, 0.004],
      ],
      8,
      [x, 0, -0.112],
      "y",
    );
  }
  p.black.pipe(
    [
      [0, -0.004, -0.112],
      [0, -0.008, GIMBAL[2]],
    ],
    0.007,
    8,
  );
  obox(p.black, [0, -0.008, GIMBAL[2]], [0.034, 0.0045, 0.008], 0.002);
  for (const side of [-1, 1]) {
    obox(p.black, [side * 0.03, -0.022, GIMBAL[2]], [0.0038, 0.017, 0.007], 0.002);
    p.metal.pipe(
      [
        [side * 0.032, GIMBAL[1], GIMBAL[2]],
        [side * 0.037, GIMBAL[1], GIMBAL[2]],
      ],
      0.0075,
      10,
    );
  }
  for (const [x, z] of MOTORS) arm(p, x, z);
  return p;
}

/** The camera, around its pitch axis. */
function camera(): { housing: Mesher; lens: Mesher; lamp: Mesher } {
  const [housing, lens, lamp] = [new Mesher(), new Mesher(), new Mesher()];
  obox(housing, [0, 0, 0.002], [0.026, 0.019, 0.019], 0.007);
  for (const x of [-0.012, -0.004, 0.004, 0.012])
    obox(housing, [x, 0.0195, 0.006], [0.0022, 0.0015, 0.01], 0.0006);
  // Barrel with two knurled rings.
  housing.pipe(
    [
      [-0.006, -0.001, -0.014],
      [-0.006, -0.001, -0.03],
    ],
    0.0125,
    20,
  );
  for (const z of [-0.0215, -0.029])
    torus(housing, [-0.006, -0.001, z], 0.0128, 0.0015, 20, 4, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  lens.lathe(
    [
      [0, 0.0001],
      [0, 0.0105],
    ],
    20,
    [0, 0, 0],
    "y",
  );
  const glass = new Mesher();
  loft(
    glass,
    [
      [-0.0335, 0.002, -0.003, 0.001],
      [-0.0325, 0.007, -0.008, 0.006],
      [-0.0302, 0.0105, -0.0115, 0.0095],
    ],
    2,
    20,
    -0.006,
  );
  const bulb = new Mesher();
  bulb.append(glass);
  obox(housing, [0.017, 0.006, -0.018], [0.0075, 0.0075, 0.004], 0.002);
  obox(lamp, [0.017, 0.006, -0.0228], [0.0052, 0.0052, 0.0012], 0.0022);
  housing.pipe(
    [
      [0.017, -0.01, -0.014],
      [0.017, -0.01, -0.02],
    ],
    0.004,
    10,
  );
  return { housing, lens: bulb, lamp };
}

function blades(): Mesher {
  const m = new Mesher();
  for (const side of [1, -1]) {
    const rows: V3[][] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const r = 0.008 + t * (ROTOR - 0.008);
      const chord =
        0.007 + 0.017 * Math.sin(Math.PI * Math.min(0.95, 0.12 + t * 0.85)) * (1 - t * 0.35);
      const pitch = 0.45 - t * 0.28;
      const [c, s] = [Math.cos(pitch) * chord * 0.5, Math.sin(pitch) * chord * 0.5];
      const sweep = -0.006 * t * t;
      const thick = 0.0016 * (1 - t * 0.7);
      // A thin closed section: leading edge, top, trailing edge, bottom.
      rows.push([
        [side * r, s, side * (sweep - c)],
        [side * r, thick, side * sweep],
        [side * r, -s, side * (sweep + c)],
        [side * r, -thick * 0.4, side * sweep],
      ]);
    }
    m.grid(rows, true);
    m.face(rows[8]!, [side, 0, 0]);
  }
  m.lathe(
    [
      [-0.004, 0.0095],
      [0.004, 0.009],
      [0.008, 0.005],
      [0.0095, 0.0005],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  return m;
}

/** Motion blur of a turning prop: the line of the tips and two smeared blades. */
function disc(): Mesher {
  const m = new Mesher();
  const ring = (inner: number, outer: number, y: number, from: number, to: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const at = (r: number, k: number): V3 => {
        const a = from + ((to - from) * k) / n;
        return [Math.cos(a) * r, y, Math.sin(a) * r];
      };
      const q = [at(inner, i), at(outer, i), at(outer, i + 1), at(inner, i + 1)];
      m.face(q, [0, 1, 0]);
      m.face(q, [0, -1, 0]);
    }
  };
  ring(ROTOR - 0.003, ROTOR - 0.001, 0, 0, Math.PI * 2, 32);
  // Each blade smeared over a fan, densest where it is now.
  for (const a of [0, Math.PI]) {
    for (let i = 0; i < 3; i++) {
      const wide = 0.35 + i * 0.4;
      ring(0.012, ROTOR - 0.003, 0.0004 + i * 0.0005, a - wide, a + wide * 0.4, 3 + i * 3);
    }
  }
  return m;
}

export interface Drones extends Part {
  /** The seat whose body is not drawn (first person); its headlight stays. -1 for none. */
  readonly hidden: { seat: number };
}

const COS_OUTER = Math.cos((25 * Math.PI) / 180);
const COS_INNER = Math.cos((13 * Math.PI) / 180);

export function createDrones(kit: Kit, sim: Sim): Drones {
  const { engine, materials } = kit;
  const parts = body();
  const cam = camera();
  const plain = (baseColor: Rgb, roughness: number, metallic = 0, clearcoat = 0): MaterialId =>
    engine.addMaterial({ baseColor, roughness, metallic, clearcoat });
  const all = Uint32Array.from({ length: SEATS }, (_, i) => i);
  const rotorsAll = Uint32Array.from({ length: SEATS * 4 }, (_, i) => i);
  const make = (n: number) => {
    const data = new Float32Array(n * 16);
    return { data, transforms: engine.createTransforms(n) };
  };
  const bodies = make(SEATS);
  const gimbals = make(SEATS);
  const ghosts = make(SEATS);
  const lamps = make(SEATS);
  const leds = make(SEATS);
  const stuns = make(SEATS);
  const props = make(SEATS * 4);
  const discs = make(SEATS * 4);
  const groups = [bodies, gimbals, ghosts, lamps, leds, stuns, props, discs];
  const add = (
    mesh: Mesher,
    material: MaterialId,
    group: (typeof groups)[number],
    instances: Uint32Array<ArrayBuffer>,
    castsShadow = true,
    crease = 40,
  ): Batch =>
    engine.addBatch({
      mesh: engine.addMesh(mesh.build(crease)),
      material,
      transforms: group.transforms,
      instances,
      castsShadow,
    });

  add(parts.white, materials.whitePlastic, bodies, all);
  add(parts.grey, plain([0.13, 0.14, 0.155], 0.45), bodies, all);
  add(parts.carbon, materials.carbon, bodies, all, true, 50);
  add(parts.black, materials.black, bodies, all);
  add(parts.metal, plain([0.55, 0.56, 0.58], 0.28, 1), bodies, all, false);
  add(parts.copper, plain([0.85, 0.36, 0.13], 0.32, 0.85), bodies, all, false);
  add(cam.housing, materials.black, gimbals, all);
  add(cam.lens, materials.lens, gimbals, all, false, 60);
  const lampBatch = add(cam.lamp, kit.glow([9, 10, 12]), lamps, all, false);
  add(blades(), materials.carbon, props, rotorsAll, false, 50);
  const discMaterial = engine.addMaterial({
    baseColor: [0.2, 0.22, 0.25],
    roughness: 0.85,
    opacity: 0.11,
    emissive: [0.002, 0.0025, 0.003],
  });
  add(disc(), discMaterial, discs, rotorsAll, false);
  const ledMesh = engine.addMesh(parts.led.build(40));
  const ledBatches = SEAT_COLORS.map(([r, g, b], i) =>
    engine.addBatch({
      mesh: ledMesh,
      material: kit.glow([r * 5, g * 5, b * 5]),
      transforms: leds.transforms,
      instances: new Uint32Array([i]),
      castsShadow: false,
    }),
  );
  const stunBatch = engine.addBatch({
    mesh: ledMesh,
    material: kit.glow([7, 12, 24]),
    transforms: stuns.transforms,
    instances: all,
    castsShadow: false,
  });
  const shell = new Mesher();
  for (const m of [parts.white, parts.grey, parts.carbon]) shell.append(m);
  shell.append(cam.housing, { at: GIMBAL });
  const ghost = engine.addMaterial({
    baseColor: [0.2, 0.45, 0.6],
    roughness: 0.12,
    opacity: 0.05,
    emissive: [0.002, 0.008, 0.012],
  });
  const ghostBatch = add(shell, ghost, ghosts, all, false);

  const hidden = { seat: -1 };
  const root = new Float32Array(16);
  const angle = new Float32Array(SEATS * 4);
  const speed = new Float32Array(SEATS * 4);
  const seen = new Uint8Array(SEATS);
  const wasAlive = new Uint8Array(SEATS);
  const diedAt = new Float64Array(SEATS);

  return {
    hidden,
    update({ dt, time }: GameFrame): void {
      const { floats } = sim;
      let anyStun = false;
      let anyGhost = false;
      let anyLamp = false;
      for (let seat = 0; seat < SEATS; seat++) {
        const at = seat * SEAT_STRIDE;
        const o = seat * 16;
        const drone = floats[at + Seat.role] === Role.drone;
        if (!drone) {
          for (const g of [bodies, gimbals, ghosts, lamps, leds, stuns]) zero(g.data, o);
          for (let r = 0; r < 4; r++) {
            zero(props.data, (seat * 4 + r) * 16);
            zero(discs.data, (seat * 4 + r) * 16);
          }
          ledBatches[seat]!.visible = false;
          seen[seat] = 0;
          continue;
        }
        const alive = floats[at + Seat.alive]! > 0;
        const cloaked = alive && floats[at + Seat.cloaked]! > 0;
        const stunned = alive && floats[at + Seat.stunned]! > 0;
        const health = floats[at + Seat.health]!;
        const own = hidden.seat === seat;
        if (!seen[seat]) wasAlive[seat] = 1;
        if (!alive && wasAlive[seat]) diedAt[seat] = time;
        wasAlive[seat] = alive ? 1 : 0;

        pose(root, floats, at + Seat.rot, at + Seat.pos);
        // A wreck lies where it is, over on one side.
        if (!alive) attach(root, 0, root, 0, 0, -0.01, 0, 0, -0.22, seat & 1 ? 0.42 : -0.42);
        const x = root[12]!;
        const y = root[13]!;
        const z = root[14]!;

        const solid = !own && !cloaked;
        if (solid) bodies.data.set(root, o);
        else zero(bodies.data, o);
        if (!own && cloaked) {
          ghosts.data.set(root, o);
          anyGhost = true;
        } else zero(ghosts.data, o);

        const tiltCam = Math.max(-1.2, Math.min(0.5, floats[at + Seat.pitch]!));
        if (solid) attach(gimbals.data, o, root, 0, GIMBAL[0], GIMBAL[1], GIMBAL[2], 0, tiltCam);
        else zero(gimbals.data, o);
        const lit = alive && !cloaked;
        if (lit && !own) {
          lamps.data.set(gimbals.data.subarray(o, o + 16), o);
          anyLamp = true;
        } else zero(lamps.data, o);

        // LEDs: the seat's colour, or a white-blue flicker while stunned.
        const flicker = stunned && noise(Math.floor(time * 22) + seat * 7.3) > 0.45;
        const led = lit && !own && !stunned;
        if (led) leds.data.set(root, o);
        else zero(leds.data, o);
        ledBatches[seat]!.visible = led;
        if (flicker && lit && !own) {
          stuns.data.set(root, o);
          anyStun = true;
        } else zero(stuns.data, o);

        // Thrust from speed, climb and lean.
        const vx = floats[at + Seat.vel]!;
        const vy = floats[at + Seat.vel + 1]!;
        const vz = floats[at + Seat.vel + 2]!;
        const lean = Math.acos(Math.max(-1, Math.min(1, root[5]!)));
        const thrust = alive
          ? 0.6 + Math.sqrt(vx * vx + vz * vz) * 0.04 + Math.max(-0.2, vy * 0.12) + lean * 0.5
          : 0;
        for (let r = 0; r < 4; r++) {
          const i = seat * 4 + r;
          let goal = thrust;
          if (alive && health < 0.3 && r === 1)
            goal *= Math.sin(time * 17) + Math.sin(time * 7.3) > 0.2 ? 0.8 : 0.1;
          if (!seen[seat]) speed[i] = goal;
          speed[i] = speed[i]! + (goal - speed[i]!) * Math.min(1, dt * (alive ? 12 : 2.5));
          const s = speed[i]!;
          const turn = (r === 0 || r === 3 ? 1 : -1) * s * 47;
          angle[i] = (angle[i]! + turn * dt) % (Math.PI * 2);
          const [mx, mz] = MOTORS[r]!;
          const fast = s > 0.3;
          if (solid && !fast)
            attach(props.data, i * 16, root, 0, mx, HUB_Y, mz, angle[i]! + r * 1.3);
          else zero(props.data, i * 16);
          if (solid && fast) {
            attach(discs.data, i * 16, root, 0, mx, HUB_Y + 0.001, mz, angle[i]! + r * 1.3);
          } else zero(discs.data, i * 16);
        }
        seen[seat] = 1;

        if (lit) {
          const color = flicker ? SEAT_COLORS[4]! : SEAT_COLORS[seat]!;
          const k = stunned ? (flicker ? 0.9 : 0) : 0.35;
          if (!own && k > 0)
            kit.point(x, y - 0.11, z, 2.5, color[0] * k, color[1] * k, color[2] * k);
          // Headlight from the camera, following its pitch a little.
          const p = tiltCam * 0.7 - 0.05;
          const c = Math.cos(p);
          const s = Math.sin(p);
          const dx = -root[8]! * c + root[4]! * s;
          const dy = -root[9]! * c + root[5]! * s;
          const dz = -root[10]! * c + root[6]! * s;
          const dim = stunned && !flicker ? 0.2 : 1;
          kit.spot(
            x + dx * 0.18,
            y + dy * 0.18 - 0.02,
            z + dz * 0.18,
            dx,
            dy,
            dz,
            12,
            13 * dim,
            14 * dim,
            16 * dim,
            COS_OUTER,
            COS_INNER,
          );
        }

        const { effects } = engine;
        const tick = Math.floor(time * 12) + seat * 31;
        if (alive && !cloaked) {
          if (stunned && noise(tick) > 0.6)
            effects.emit(ParticleKind.spark, x, y + 0.03, z, 0, 0.4, 0, dt * 90);
          if (health < 0.6 && noise(tick + 0.5) > 0.82)
            effects.emit(ParticleKind.spark, x + 0.1, y, z + 0.08, 0.3, 0.2, 0.2, dt * 110);
          if (health < 0.3)
            effects.emit(ParticleKind.smoke, x, y + 0.04, z + 0.05, 0, 0.25, 0, dt * 9);
        } else if (!alive) {
          const age = time - diedAt[seat]!;
          if (age < 9)
            effects.emit(ParticleKind.smoke, x, y + 0.03, z, 0, 0.2, 0, dt * 5 * (1 - age / 9));
        }
      }
      ghostBatch.visible = anyGhost;
      stunBatch.visible = anyStun;
      lampBatch.visible = anyLamp;
      for (const g of groups) g.transforms.write(g.data);
    },
  };
}
