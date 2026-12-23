import { type Batch, type MaterialId, ParticleKind, type Rgb } from "@vektor/engine";
import { Role, Seat, SEAT_STRIDE, SEATS } from "@vektor/heist-wasm";
import { type GameFrame, Mesher, type Sim, type V3 } from "@vektor/shell";
import { pose } from "./pose";
import { createMovers, type Kit, type Part } from "./kit";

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

/** Motors and duct centres, FL FR RL RR. */
const MOTORS: readonly (readonly [number, number])[] = [
  [-0.172, -0.148],
  [0.172, -0.148],
  [-0.172, 0.164],
  [0.172, 0.164],
];
const DUCT = 0.087;
/** The body's width against its drawing. */
const WIDE = 1.14;
const HUB_Y = 0.014;
const ROTOR = 0.074;
const GIMBAL: V3 = [0, -0.02, -0.17];

interface Meshes {
  shell: Mesher;
  matte: Mesher;
  metal: Mesher;
  duct: Mesher;
  glass: Mesher;
  led: Mesher;
  red: Mesher;
}

function screw(m: Mesher, x: number, y: number, z: number, r: number): void {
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

/** A round-cornered bar from `a` to `b`, level, with its own width and height at both ends. */
function spar(
  m: Mesher,
  a: V3,
  b: V3,
  wa: number,
  ha: number,
  wb: number,
  hb: number,
  around = 14,
): void {
  const d: V3 = [b[0] - a[0], 0, b[2] - a[2]];
  const l = Math.hypot(d[0], d[2]);
  const side: V3 = [d[2] / l, 0, -d[0] / l];
  const rows = [0, 0.12, 0.5, 0.88, 1].map((t) => {
    // Flared where it meets the body and the pod.
    const flare = t === 0 || t === 1 ? 1.25 : 1;
    const w = (wa + (wb - wa) * t) * flare;
    const h = ha + (hb - ha) * t;
    const c: V3 = [a[0] + d[0] * t, a[1] + (b[1] - a[1]) * t, a[2] + d[2] * t];
    return Array.from({ length: around }, (_, k): V3 => {
      const q = (k / around) * Math.PI * 2;
      const x = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** 0.6 * w;
      const y = Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** 0.8 * h;
      return [c[0] - side[0] * x, c[1] + y, c[2] - side[2] * x];
    });
  });
  m.grid(rows, true);
}

/** One duct: a thin wall with a rounded inlet lip, the motor on three thin stators. */
function duct(p: Meshes, x: number, z: number, front: boolean): void {
  const R = DUCT;
  p.duct.lathe(
    [
      [-0.016, R - 0.0035],
      [-0.011, R - 0.0005],
      [0.012, R],
      [0.019, R - 0.0015],
      [0.0225, R - 0.0045],
      [0.0215, R - 0.0078],
      [0.016, R - 0.0098],
      [0.002, R - 0.0092],
      [-0.016, R - 0.0072],
      [-0.018, R - 0.0053],
      [-0.016, R - 0.0035],
    ],
    32,
    [x, 0, z],
    "y",
  );
  // A hairline band around the lip.
  torus(p.metal, [x, 0.0196, z], R - 0.0016, 0.0009, 32, 3);
  p.matte.lathe(
    [
      [-0.022, 0.001],
      [-0.02, 0.013],
      [-0.006, 0.019],
      [0.005, 0.0185],
      [0.008, 0.008],
      [0.009, 0.001],
    ],
    18,
    [x, 0, z],
    "y",
  );
  torus(p.metal, [x, 0.0045, z], 0.0186, 0.0011, 14, 3);
  const out = Math.atan2(z, x);
  for (let i = 0; i < 3; i++) {
    const a = out + Math.PI / 3 + (i * Math.PI * 2) / 3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    spar(
      p.matte,
      [x + c * 0.014, -0.012, z + s * 0.014],
      [x + c * (R - 0.007), -0.011, z + s * (R - 0.007)],
      0.0032,
      0.0022,
      0.0028,
      0.002,
      7,
    );
  }
  // Light along the outside of the guard, in the seat's colour.
  const from = front ? out - 0.55 : out - 0.4;
  const to = front ? out + 0.55 : out + 0.4;
  torus(
    p.led,
    [x, 0.003, z],
    R + 0.0006,
    0.0021,
    18,
    5,
    [1, 0, 0],
    [0, 0, 1],
    [0, -1, 0],
    from,
    to,
  );
}

function arm(p: Meshes, x: number, z: number): void {
  const [sx, sz] = [Math.sign(x), Math.sign(z)];
  const out = Math.atan2(z, x);
  // The arm runs into the duct's inner side and on to the motor.
  const root: V3 = [sx * 0.045, -0.01, sz * 0.055];
  const wall: V3 = [x - Math.cos(out) * DUCT * 0.93, -0.006, z - Math.sin(out) * DUCT * 0.93];
  spar(p.shell, root, wall, 0.026, 0.017, 0.022, 0.011);
  spar(
    p.matte,
    wall,
    [x - Math.cos(out) * 0.012, -0.015, z - Math.sin(out) * 0.012],
    0.01,
    0.006,
    0.006,
    0.004,
  );
  // A foot under the outer end.
  p.matte.lathe(
    [
      [-0.052, 0.001],
      [-0.05, 0.007],
      [-0.028, 0.0055],
      [-0.012, 0.008],
    ],
    12,
    [(root[0] + wall[0]) / 2 + sx * 0.012, 0, (root[2] + wall[2]) / 2 + sz * 0.012],
    "y",
  );
}

/** A hull of the body, broadened. */
function hull(m: Mesher, stations: readonly Station[], power: number, around: number): void {
  const broad = stations.map(([z, half, low, high]): Station => [z, half * WIDE, low, high]);
  loft(m, broad, power, around);
}

function body(): Meshes {
  const p: Meshes = {
    shell: new Mesher(),
    matte: new Mesher(),
    metal: new Mesher(),
    duct: new Mesher(),
    glass: new Mesher(),
    led: new Mesher(),
    red: new Mesher(),
  };
  // Belly, a metal waistline and the upper shell: the gaps between them are the panel lines.
  hull(
    p.matte,
    [
      [-0.13, 0.024, -0.02, -0.002],
      [-0.108, 0.046, -0.034, 0.0],
      [-0.05, 0.062, -0.042, 0.0],
      [0.06, 0.064, -0.042, 0.0],
      [0.12, 0.052, -0.032, 0.0],
      [0.136, 0.038, -0.022, -0.002],
    ],
    3.2,
    32,
  );
  hull(
    p.metal,
    [
      [-0.133, 0.026, -0.003, 0.002],
      [-0.108, 0.0495, -0.003, 0.002],
      [-0.05, 0.0665, -0.003, 0.002],
      [0.06, 0.0685, -0.003, 0.002],
      [0.12, 0.0565, -0.003, 0.002],
      [0.139, 0.042, -0.003, 0.002],
    ],
    3.2,
    32,
  );
  hull(
    p.shell,
    [
      [-0.141, 0.018, 0.0, 0.012],
      [-0.128, 0.036, 0.001, 0.021],
      [-0.095, 0.058, 0.001, 0.034],
      [-0.045, 0.072, 0.001, 0.043],
      [0.02, 0.075, 0.001, 0.045],
      [0.08, 0.068, 0.001, 0.042],
      [0.125, 0.056, 0.001, 0.036],
      [0.14, 0.05, 0.001, 0.032],
    ],
    3,
    36,
  );
  // Sensor visor over the nose and the battery's back as a raised spine.
  hull(
    p.glass,
    [
      [-0.122, 0.01, 0.018, 0.0255],
      [-0.105, 0.028, 0.022, 0.0325],
      [-0.072, 0.033, 0.028, 0.0415],
      [-0.058, 0.02, 0.03, 0.0418],
    ],
    2.6,
    24,
  );
  hull(
    p.matte,
    [
      [-0.038, 0.022, 0.036, 0.0475],
      [-0.025, 0.033, 0.036, 0.0505],
      [0.09, 0.034, 0.033, 0.0495],
      [0.112, 0.026, 0.03, 0.044],
    ],
    5,
    28,
  );
  hull(
    p.shell,
    [
      [-0.02, 0.016, 0.047, 0.0525],
      [-0.01, 0.023, 0.047, 0.0538],
      [0.078, 0.024, 0.045, 0.0528],
      [0.09, 0.018, 0.043, 0.05],
    ],
    5,
    24,
  );
  // Status chevron on the spine, to be read from above.
  for (const s of [-1, 1]) {
    obox(
      p.led,
      [s * 0.0085, 0.054, 0.046],
      [0.0105, 0.0008, 0.0022],
      0.0005,
      [0.82, 0, s * 0.57],
      [0, 1, 0],
      [-s * 0.57, 0, 0.82],
    );
    // Intake slots and latch screws on the shoulders.
    for (let i = 0; i < 4; i++)
      obox(
        p.matte,
        [s * 0.052 * WIDE, 0.0385 - i * 0.0004, 0.028 + i * 0.011],
        [0.012, 0.0012, 0.0026],
        0.0008,
        [0.93, -s * 0.36, 0],
        [s * 0.36, 0.93, 0],
        [0, 0, 1],
      );
    obox(p.metal, [s * 0.0745 * WIDE, 0.013, -0.02], [0.0008, 0.0035, 0.026], 0.0006);
    obox(p.matte, [s * 0.0735 * WIDE, 0.019, 0.045], [0.0012, 0.008, 0.024], 0.001);
    for (const z of [-0.03, 0.098]) screw(p.metal, s * 0.024, z < 0 ? 0.0475 : 0.047, z, 0.0026);
    // Short light blades beside the nose.
    obox(
      p.led,
      [s * 0.047 * WIDE, 0.012, -0.112],
      [0.0016, 0.0022, 0.017],
      0.001,
      [0.83, 0, s * 0.56],
      [0, 1, 0],
      [-s * 0.56, 0, 0.83],
    );
    // Twin stubby antennae swept back.
    p.matte.pipe(
      [
        [s * 0.036, 0.038, 0.108],
        [s * 0.05, 0.062, 0.142],
      ],
      0.0036,
      8,
    );
  }
  // The back: a dark glass panel, a segmented light bar in it and the status lamp above.
  obox(p.glass, [0, 0.016, 0.1405], [0.046, 0.0135, 0.0022], 0.002);
  obox(p.metal, [0, 0.0315, 0.1415], [0.047, 0.0012, 0.0022], 0.0008);
  for (let i = -3; i <= 3; i++) {
    const half = i === 0 ? 0.0072 : 0.0049;
    obox(
      p.led,
      [i * 0.0122 + Math.sign(i) * 0.0012, 0.0145, 0.143],
      [half, 0.0036 - Math.abs(i) * 0.00028, 0.0012],
      0.001,
    );
  }
  obox(p.red, [0, 0.0248, 0.1428], [0.0045, 0.0022, 0.0012], 0.001);
  obox(p.matte, [0, -0.017, 0.136], [0.022, 0.006, 0.004], 0.002);
  for (const x of [-0.012, 0, 0.012])
    obox(p.metal, [x, -0.017, 0.1402], [0.0035, 0.0022, 0.0006], 0.0004);
  // Downward sensors.
  for (const z of [-0.03, 0.055]) {
    p.metal.lathe(
      [
        [-0.0455, 0.001],
        [-0.045, 0.009],
        [-0.04, 0.011],
      ],
      14,
      [0, 0, z],
      "y",
    );
    p.glass.lathe(
      [
        [-0.047, 0.001],
        [-0.046, 0.0062],
        [-0.044, 0.007],
      ],
      12,
      [0, 0, z],
      "y",
    );
  }
  // Gimbal yoke under the nose.
  obox(p.matte, [0, -0.0005, -0.146], [0.017, 0.004, 0.02], 0.002);
  obox(p.matte, [0, 0.001, GIMBAL[2]], [0.031, 0.0035, 0.0075], 0.0025);
  for (const side of [-1, 1]) {
    obox(p.matte, [side * 0.0285, -0.01, GIMBAL[2]], [0.0032, 0.013, 0.0065], 0.0025);
    p.metal.pipe(
      [
        [side * 0.03, GIMBAL[1], GIMBAL[2]],
        [side * 0.034, GIMBAL[1], GIMBAL[2]],
      ],
      0.0062,
      14,
    );
  }
  for (const [i, [x, z]] of MOTORS.entries()) {
    arm(p, x, z);
    duct(p, x, z, i < 2);
  }
  return p;
}

/** The camera, around its pitch axis. */
function camera(): { housing: Mesher; lens: Mesher; lamp: Mesher; trim: Mesher } {
  const [housing, lens, lamp, trim] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
  obox(housing, [0, 0, 0.001], [0.025, 0.0165, 0.0165], 0.0085);
  const along: [V3, V3, V3] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  housing.pipe(
    [
      [-0.005, 0, -0.012],
      [-0.005, 0, -0.027],
    ],
    0.0128,
    24,
  );
  torus(trim, [-0.005, 0, -0.027], 0.0112, 0.0018, 24, 6, ...along);
  torus(trim, [-0.005, 0, -0.019], 0.013, 0.0007, 24, 4, ...along);
  // Front element: a shallow dome.
  loft(
    lens,
    [
      [-0.0312, 0.002, -0.002, 0.002],
      [-0.0301, 0.007, -0.007, 0.007],
      [-0.027, 0.0103, -0.0103, 0.0103],
    ],
    2,
    24,
    -0.005,
  );
  obox(lens, [0.015, 0.0055, -0.0162], [0.006, 0.006, 0.0012], 0.0028);
  obox(lamp, [0.015, -0.0072, -0.0165], [0.0042, 0.0026, 0.001], 0.0012);
  return { housing, lens, lamp, trim };
}

function blades(): Mesher {
  const m = new Mesher();
  for (let n = 0; n < 3; n++) {
    const a = (n / 3) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const rows: V3[][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const r = 0.009 + t * (ROTOR - 0.009);
      const chord = 0.008 + 0.014 * Math.sin(Math.PI * Math.min(0.92, 0.15 + t * 0.8));
      const rise = 0.0045 * (1 - t * 0.6);
      const at = (w: number, y: number): V3 => [c * r - s * w, y, s * r + c * w];
      rows.push([at(-chord / 2, rise), at(0, 0.0012), at(chord / 2, -rise), at(0, -0.0005)]);
    }
    m.grid(rows, true);
    m.face(rows[6]!, [c, 0, s]);
  }
  m.lathe(
    [
      [-0.006, 0.0092],
      [0.004, 0.0088],
      [0.008, 0.005],
      [0.0095, 0.0005],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  return m;
}

function sector(
  m: Mesher,
  inner: number,
  outer: number,
  y: number,
  from: number,
  to: number,
  n: number,
): void {
  for (let i = 0; i < n; i++) {
    const at = (r: number, k: number): V3 => {
      const a = from + ((to - from) * k) / n;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    m.face([at(inner, i), at(outer, i), at(outer, i + 1), at(inner, i + 1)], [0, 1, 0]);
  }
}

/** Motion blur of a turning prop: a faint disc with smeared blades, and streaks at the rim. */
function disc(): { blur: Mesher; streak: Mesher } {
  const [blur, streak] = [new Mesher(), new Mesher()];
  sector(blur, 0.012, ROTOR, 0, 0, Math.PI * 2, 36);
  for (let n = 0; n < 3; n++) {
    const a = (n / 3) * Math.PI * 2;
    sector(blur, 0.012, ROTOR - 0.004, 0.0006, a - 0.45, a + 0.2, 5);
    sector(streak, ROTOR - 0.0032, ROTOR - 0.0006, 0.001, a - 0.9, a + 0.3, 10);
    sector(streak, ROTOR * 0.62, ROTOR * 0.635, 0.001, a - 0.6, a + 0.1, 6);
  }
  return { blur, streak };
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
  const make = (n: number) => createMovers(engine, n);
  const bodies = make(SEATS);
  const gimbals = make(SEATS);
  const ghosts = make(SEATS);
  const lamps = make(SEATS);
  const leds = make(SEATS);
  const reds = make(SEATS);
  const stuns = make(SEATS);
  const props = make(SEATS * 4);
  const discs = make(SEATS * 4);
  const groups = [bodies, gimbals, ghosts, lamps, leds, reds, stuns, props, discs];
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

  const graphite = plain([0.075, 0.082, 0.095], 0.3, 0.55, 0.6);
  const matte = plain([0.014, 0.015, 0.017], 0.55);
  const trim = plain([0.42, 0.43, 0.45], 0.26, 1);
  add(parts.shell, graphite, bodies, all, true, 50);
  add(parts.matte, matte, bodies, all, true, 50);
  add(parts.duct, plain([0.03, 0.033, 0.038], 0.34, 0.3, 0.5), bodies, all, true, 55);
  add(parts.metal, trim, bodies, all, false);
  add(parts.glass, materials.lens, bodies, all, false, 55);
  add(cam.housing, graphite, gimbals, all, true, 50);
  add(cam.trim, trim, gimbals, all, false);
  add(cam.lens, materials.lens, gimbals, all, false, 60);
  const lampBatch = add(cam.lamp, kit.glow([9, 10, 12]), lamps, all, false);
  add(blades(), materials.carbon, props, rotorsAll, false, 50);
  const blur = disc();
  const smear = (opacity: number, glow: number): MaterialId =>
    engine.addMaterial({
      baseColor: [0.35, 0.38, 0.42],
      roughness: 0.5,
      opacity,
      emissive: [glow, glow * 1.15, glow * 1.3],
    });
  add(blur.blur, smear(0.065, 0.004), discs, rotorsAll, false);
  add(blur.streak, smear(0.22, 0.03), discs, rotorsAll, false);
  const ledMesh = engine.addMesh(parts.led.build(40));
  const ledBatches = SEAT_COLORS.map(([r, g, b], i) =>
    engine.addBatch({
      mesh: ledMesh,
      material: kit.glow([r * 3.2, g * 3.2, b * 3.2], [r * 0.1, g * 0.1, b * 0.1]),
      transforms: leds.transforms,
      instances: new Uint32Array([i]),
      castsShadow: false,
    }),
  );
  const redBatch = add(parts.red, kit.glow([5, 0.12, 0.05]), reds, all, false);
  const stunBatch = engine.addBatch({
    mesh: ledMesh,
    material: kit.glow([7, 12, 24]),
    transforms: stuns.transforms,
    instances: all,
    castsShadow: false,
  });
  const outline = new Mesher();
  for (const m of [parts.shell, parts.duct]) outline.append(m);
  outline.append(cam.housing, { at: GIMBAL });
  const ghost = engine.addMaterial({
    baseColor: [0.2, 0.45, 0.6],
    roughness: 0.12,
    opacity: 0.05,
    emissive: [0.002, 0.008, 0.012],
  });
  const ghostBatch = add(outline, ghost, ghosts, all, false);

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
      let anyRed = false;
      for (let seat = 0; seat < SEATS; seat++) {
        const at = seat * SEAT_STRIDE;
        const o = seat * 16;
        const drone = floats[at + Seat.role] === Role.drone;
        if (!drone) {
          for (const g of [bodies, gimbals, ghosts, lamps, leds, reds, stuns]) zero(g.data, o);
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
        // The status lamp double-blinks.
        const beat = (time * 0.8 + seat * 0.17) % 1;
        if (led && (beat < 0.08 || (beat > 0.16 && beat < 0.24))) {
          reds.data.set(root, o);
          anyRed = true;
        } else zero(reds.data, o);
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
          // The player's own stays faint: in a duct it would tint everything they see.
          const k = stunned ? (flicker ? 0.9 : 0) : seat === sim.seat ? 0.07 : 0.35;
          if (!own && k > 0)
            kit.point(x, y - 0.11, z, 1.4, color[0] * k, color[1] * k, color[2] * k);
          // Headlight from the camera, following its pitch a little.
          const p = tiltCam * 0.7 - 0.05;
          const c = Math.cos(p);
          const s = Math.sin(p);
          const dx = -root[8]! * c + root[4]! * s;
          const dy = -root[9]! * c + root[5]! * s;
          const dz = -root[10]! * c + root[6]! * s;
          const dim = stunned && !flicker ? 0.2 : 1;
          kit.spot(
            x + dx * 0.22,
            y + dy * 0.22 - 0.02,
            z + dz * 0.22,
            dx,
            dy,
            dz,
            12,
            13 * dim,
            14 * dim,
            16 * dim,
            COS_OUTER,
            COS_INNER,
            seat === sim.seat ? 1 : 0,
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
      redBatch.visible = anyRed;
      for (const g of groups) g.send();
    },
  };
}
