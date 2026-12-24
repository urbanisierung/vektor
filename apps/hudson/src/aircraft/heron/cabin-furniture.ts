/** Seats, belts, doors, and a bush pilot's gear: paddle, rope, float pump, headphones, chart, flask, bags. */
import type { Mesher, V3 } from "@vektor/shell";
import { type Build, frame, label, plate, rect, turned } from "../cockpit/panel";
import { beyond, type Cut, steps, type Surface, within } from "../shape";
import type { Materials } from "./cabin-materials";
import { ceiling, wall } from "./cabin-shell";
import { FLOOR } from "./shape";

const sgn = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/** A stuffed cushion: a rounded box, leaning by `tilt` about x (top towards the tail). */
function cushion(at: V3, half: V3, tilt: number) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const put = (x: number, y: number, z: number): V3 => [
    at[0] + x,
    at[1] + y * c - z * s,
    at[2] + y * s + z * c,
  ];
  const surface: Surface = (turn, up) => {
    const ring = sgn(Math.cos(up), 0.4);
    return put(
      half[0] * ring * sgn(Math.sin(turn), 0.4),
      half[1] * sgn(Math.sin(up), 0.4),
      half[2] * ring * sgn(Math.cos(turn), 0.4),
    );
  };
  return { put, surface };
}
function stuffed(
  build: Build,
  material: Materials["green"],
  c: ReturnType<typeof cushion>,
  fine = 20,
  wear?: { m: Materials; at: Cut },
): void {
  const around = steps(-Math.PI, Math.PI, fine);
  // A whole count, or the net stops short of the pole and leaves the cushion open.
  const over = steps(-Math.PI / 2, Math.PI / 2, Math.round(fine * (wear ? 0.36 : 0.3)));
  const part = (paint: Materials["green"], keep: Cut[]): void => {
    build.skin(paint).patch(c.surface, around, over, { keep });
  };
  if (!wear) return part(material, []);
  const deep = beyond(wear.at, 0.014);
  part(material, [within(wear.at)]);
  part(wear.m.greenScuffed, [wear.at, within(deep)]);
  part(wear.m.greenRubbed, [deep]);
}
/** Worn within `reach` of the line from `a` to `b`, ragged. */
const rubbed =
  (a: V3, b: V3, reach: number): Cut =>
  ([x, y, z]) => {
    const [ex, ey, ez] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const along =
      ((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez);
    const t = Math.min(1, Math.max(0, along));
    const from = Math.hypot(x - a[0] - ex * t, y - a[1] - ey * t, z - a[2] - ez * t);
    const ragged =
      0.55 * Math.sin(x * 93 + z * 41) * Math.sin(z * 87 - y * 59) +
      0.45 * Math.sin(x * 171 + y * 67) * Math.sin(z * 149 + x * 53);
    return reach * (1 + 0.55 * ragged) - from;
  };

/** Stitches along a line. */
function stitches(build: Build, m: Materials, a: V3, b: V3, count: number): void {
  const half: V3 = [0, 1, 2].map((c) => ((b[c]! - a[c]!) / count) * 0.32) as unknown as V3;
  for (let i = 0; i < count; i++) {
    const at = [0, 1, 2].map((c) => a[c]! + ((b[c]! - a[c]!) * (i + 0.5)) / count) as unknown as V3;
    build.mesh(m.thread).pipe(
      [
        [at[0] - half[0], at[1] - half[1], at[2] - half[2]],
        [at[0] + half[0], at[1] + half[1], at[2] + half[2]],
      ],
      0.0014,
      3,
    );
  }
}

/** A back with bolsters and sewn flutes towards -z. */
function back(build: Build, m: Materials, x: number, y: number, z: number, w: number): void {
  const c = cushion([x, y, z], [w, 0.31, 0.05], 0.18);
  stuffed(build, m.green, c);
  for (const side of [-1, 1]) {
    const bolster = cushion(c.put(side * (w - 0.035), -0.02, -0.032), [0.038, 0.26, 0.036], 0.18);
    stuffed(build, m.green, bolster, 12, {
      m,
      at: rubbed(bolster.put(0, -0.02, -0.036), bolster.put(0, 0.22, -0.036), 0.032),
    });
  }
  for (const k of [-0.075, -0.025, 0.025, 0.075]) {
    const roll = cushion(c.put(k * (w / 0.2), -0.02, -0.045), [0.022, 0.21, 0.016], 0.18);
    stuffed(build, m.green, roll, 8);
  }
  for (const k of [-0.1, 0.1])
    stitches(build, m, c.put(k * (w / 0.2), -0.23, -0.062), c.put(k * (w / 0.2), 0.19, -0.062), 22);
  build.mesh(m.thread).pipe(
    (
      [
        [-1, -0.9],
        [-1, 0.82],
        [-0.82, 0.97],
        [0.82, 0.97],
        [1, 0.82],
        [1, -0.9],
      ] as const
    ).map(([a, b]) => c.put(a * (w - 0.008), b * 0.31, -0.043)),
    0.0045,
    6,
  );
}

function frontSeat(build: Build, m: Materials, x: number): void {
  const base = cushion([x, -0.3, 0.1], [0.215, 0.07, 0.23], 0.04);
  stuffed(build, m.green, base, 20, {
    m,
    at: rubbed(base.put(-0.15, 0.06, -0.22), base.put(0.15, 0.06, -0.22), 0.05),
  });
  for (const side of [-1, 1]) {
    const bolster = cushion(base.put(side * 0.172, 0.048, 0), [0.044, 0.038, 0.225], 0.04);
    stuffed(build, m.green, bolster, 12, {
      m,
      at: rubbed(bolster.put(side * 0.02, 0.03, -0.2), bolster.put(side * 0.02, 0.03, 0.08), 0.03),
    });
    stitches(build, m, base.put(side * 0.09, 0.074, -0.19), base.put(side * 0.09, 0.074, 0.19), 20);
    // A tubular frame down to the floor boards.
    const tube = build.mesh(m.crackle);
    tube.pipe(
      [
        [x + side * 0.18, FLOOR, -0.08],
        [x + side * 0.19, -0.37, -0.1],
        [x + side * 0.19, -0.37, 0.3],
        [x + side * 0.18, FLOOR, 0.34],
      ],
      0.016,
      8,
    );
  }
  stuffed(build, m.greenDark, cushion([x, -0.39, 0.1], [0.19, 0.02, 0.21], 0), 10);
  build
    .mesh(m.thread)
    .pipe(
      [base.put(-0.19, 0.056, -0.22), base.put(0, 0.064, -0.228), base.put(0.19, 0.056, -0.22)],
      0.0045,
      6,
    );
  back(build, m, x, 0.0, 0.39, 0.2);
}

/** A flat webbing strap along a path, `across` half its width. */
function strap(mesh: Mesher, path: readonly V3[], across: V3): void {
  const edge = (p: V3, k: number, lift: number): V3 => [
    p[0] + across[0] * k,
    p[1] + across[1] * k + lift,
    p[2] + across[2] * k,
  ];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    mesh.face([edge(a, -1, 0), edge(a, 1, 0), edge(b, 1, 0), edge(b, -1, 0)], [0, 1, -0.6]);
    mesh.face(
      [edge(a, -1, -0.002), edge(a, 1, -0.002), edge(b, 1, -0.002), edge(b, -1, -0.002)],
      [0, -1, 0.6],
    );
  }
}
/** A lap belt, undone on the cushion. */
function belts(build: Build, m: Materials, x: number): void {
  const webbing = build.mesh(m.khaki);
  for (const side of [-1, 1]) {
    strap(
      webbing,
      [
        [x + side * 0.215, -0.33, 0.27],
        [x + side * 0.18, -0.205, 0.21],
        [x + side * 0.1, -0.22, side < 0 ? 0.11 : 0.06],
        [x + side * (side < 0 ? 0.04 : 0.12), -0.222, side < 0 ? 0.13 : -0.04],
      ],
      [side < 0 ? 0.01 : 0.023, 0, side < 0 ? 0.023 : 0.008],
    );
    const [bx, bz] = side < 0 ? [x - 0.038, 0.135] : [x + 0.122, -0.05];
    build.mesh(m.metal).box([bx, -0.216, bz], [0.03, 0.007, 0.023], 0.003);
    build.mesh(m.black).box([bx, -0.209, bz], [0.015, 0.002, 0.011], 0.001);
  }
}

function doors(build: Build, m: Materials): void {
  for (const side of [-1, 1]) {
    const at = (y: number, z: number, out: number): V3 => wall(side, y, z, 0.028 + out);
    build
      .mesh(m.greenDark)
      .pipe(
        [at(0.02, -0.55, 0), at(0.02, -0.46, 0.04), at(0.02, 0.06, 0.045), at(0.02, 0.15, 0)],
        0.028,
        10,
      );
    stitches(build, m, at(0.052, -0.44, 0.042), at(0.052, 0.04, 0.047), 18);
    // The handle on its brass plate.
    const cup = at(0.095, -0.62, 0.004);
    build.mesh(m.brass).box(cup, [0.004, 0.026, 0.05], 0.004);
    build
      .mesh(m.metal)
      .pipe([at(0.095, -0.65, 0.004), at(0.095, -0.64, 0.034), at(0.097, -0.55, 0.036)], 0.009, 8);
    // Map pocket of canvas.
    build
      .skin(m.khaki)
      .patch(
        (z, t) =>
          at(-0.36 + t * 0.2, z, 0.004 + 0.045 * t * Math.sin(((z + 0.62) / 0.54) * Math.PI)),
        steps(side < 0 ? -0.62 : -0.08, side < 0 ? -0.08 : -0.62, 14),
        steps(0, 1, 5),
      );
    build.mesh(m.greenDark).pipe(
      steps(-0.62, -0.08, 12).map((z) =>
        at(-0.16, z, 0.004 + 0.045 * Math.sin(((z + 0.62) / 0.54) * Math.PI)),
      ),
      0.0075,
      6,
    );
    // Air vent at the pillar's foot.
    const [vx, vy, vz] = at(0.11, -0.8, 0.012);
    build.mesh(m.crackle).box([vx, vy, vz], [0.012, 0.03, 0.05], 0.008);
    for (let i = -2; i <= 2; i++)
      build.mesh(m.metal).box([vx - side * 0.013, vy + i * 0.01, vz], [0.0015, 0.002, 0.04]);
  }
}

const alongRight = (z: number, y = 0.075): V3 => wall(1, y, z + 0.22, 0.07);

/** A canoe paddle in two clips along the right wall, under the windows. */
function paddle(build: Build, m: Materials): void {
  build.mesh(m.moulding).pipe(
    [0.05, 0.35, 0.7, 1.02].map((z) => alongRight(z)),
    0.017,
    10,
  );
  build
    .mesh(m.moulding)
    .pipe([alongRight(0.05, 0.045), alongRight(0.04), alongRight(0.05, 0.105)], 0.016, 8);
  const blade: Surface = (z, t) => {
    const u = (z - 1.22) / 0.55;
    const half = 0.014 + 0.08 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.55) * (1 - u ** 8);
    const a = t * Math.PI * 2;
    const [x, y] = alongRight(z - 0.22);
    return [x - Math.sin(a) * 0.01 * (1 - 0.6 * u), y + Math.cos(a) * half, z];
  };
  build.skin(m.wood[2]).patch(blade, steps(1.22, 1.77, 12), steps(0, 1, 16), {
    uv: (z, t) => [z / 1.2, t],
  });
  build
    .mesh(m.brass)
    .pipe([alongRight(1.53, 0.0), alongRight(1.555, 0.075), alongRight(1.53, 0.15)], 0.006, 6);
  for (const z of [0.22, 0.92]) {
    const [x, y, far] = alongRight(z);
    build.mesh(m.greenDark).box([x, y, far], [0.022, 0.023, 0.016], 0.01);
    build.mesh(m.brass).box([x + 0.03, y, far], [0.012, 0.012, 0.012], 0.003);
  }
}

/** A coil of mooring line hung from a peg on the left wall. */
function rope(build: Build, m: Materials): void {
  const [x, y, z] = wall(-1, -0.02, 0.92, 0.07);
  const line = build.mesh(m.rope);
  for (let turn = 0; turn < 5; turn++) {
    const r = 0.125 + 0.016 * Math.sin(turn * 2.3);
    line.pipe(
      steps(0, Math.PI * 2, 18).map((a): V3 => [
        x + 0.022 * Math.sin(turn * 1.9 + a) + (turn % 3) * 0.008,
        y - 0.02 + Math.sin(a) * r * 1.2 + 0.008 * Math.cos(turn * 3.1),
        z + Math.cos(a) * r + 0.014 * Math.sin(turn * 4.7),
      ]),
      0.0095,
      5,
    );
  }
  line.pipe(
    steps(0, Math.PI * 4, 24).map((a): V3 => [
      x + Math.cos(a) * 0.032,
      y + 0.11 + a * 0.004,
      z + Math.sin(a) * 0.026,
    ]),
    0.0095,
    5,
  );
  build.mesh(m.brass).pipe([wall(-1, 0.14, 0.92, 0.02), [x + 0.02, y + 0.15, z]], 0.011, 8);
}

/** The float pump: an aluminium barrel with a wooden T grip, clipped by the right front seat. */
function pump(build: Build, m: Materials): void {
  const [x, , z] = wall(1, -0.3, -0.42, 0.085);
  const barrel = build.mesh(m.alu);
  barrel.pipe(
    [
      [x, FLOOR + 0.03, z],
      [x, -0.12, z],
    ],
    0.033,
    16,
  );
  for (const y of [-0.5, -0.2])
    build.mesh(m.crackle).pipe(
      steps(0, Math.PI * 2, 14).map((a): V3 => [
        x + Math.cos(a) * 0.036,
        y,
        z + Math.sin(a) * 0.036,
      ]),
      0.006,
      5,
    );
  build.mesh(m.brass).pipe(
    [
      [x, -0.12, z],
      [x, -0.09, z],
    ],
    0.037,
    16,
  );
  barrel.pipe(
    [
      [x, -0.09, z],
      [x, 0.0, z],
    ],
    0.009,
    8,
  );
  build.mesh(m.moulding).pipe(
    [
      [x, 0.0, z - 0.055],
      [x, 0.0, z + 0.055],
    ],
    0.016,
    10,
  );
  build.mesh(m.black).pipe(
    [
      [x - 0.02, FLOOR + 0.04, z],
      [x - 0.09, FLOOR + 0.03, z + 0.03],
      [x - 0.07, FLOOR + 0.03, z + 0.2],
    ],
    0.012,
    8,
  );
}

function headphones(build: Build, m: Materials): void {
  // On a hook between the door's window and the next.
  const [hx, hy, hz] = wall(-1, 0.55, 0.27, 0.075);
  build
    .mesh(m.brass)
    .pipe(
      [wall(-1, 0.57, 0.27, 0.02), [hx, hy + 0.015, hz], [hx + 0.012, hy + 0.03, hz]],
      0.005,
      7,
    );
  const band: V3[] = steps(0, Math.PI, 12).map((t) => [
    hx,
    hy - 0.075 + Math.sin(t) * 0.09,
    hz + Math.cos(t) * 0.075,
  ]);
  build.mesh(m.metal).pipe(band, 0.0055, 8);
  build.mesh(m.greenDark).pipe(band.slice(3, 10), 0.014, 10);
  for (const side of [-1, 1]) {
    const at: V3 = [hx, hy - 0.11, hz + side * 0.075];
    build.mesh(m.gloss).lathe(
      [
        [-0.028, 0],
        [-0.028, 0.032],
        [-0.014, 0.047],
        [0.012, 0.047],
        [0.016, 0.04],
      ],
      18,
      at,
      "x",
    );
    build.mesh(m.greenDark).lathe(
      [
        [0.012, 0.044],
        [0.022, 0.048],
        [0.03, 0.04],
        [0.031, 0.026],
        [0.02, 0.022],
      ],
      18,
      at,
      "x",
    );
  }
  build.mesh(m.black).pipe(
    steps(0, 1, 30).map((t): V3 => [
      hx + 0.008 + Math.sin(t * 40) * 0.009,
      hy - 0.15 - t * 0.36,
      hz + 0.075 - t * 0.12 + Math.cos(t * 40) * 0.009,
    ]),
    0.0028,
    5,
  );
}

/** How far the outer folds of the chart stand up. */
const folded = (u: number): number =>
  u < 0.34 ? (0.34 - u) * 0.09 : u > 0.67 ? (u - 0.67) * 0.035 : 0;

function chart(build: Build, m: Materials): void {
  // Folded, lying askew on the right seat.
  const [c, s] = [Math.cos(0.45), Math.sin(0.45)];
  const at = (u: number, v: number): V3 => {
    const x = (u - 0.5) * 0.3;
    const z = (v - 0.5) * 0.2;
    return [0.29 + x * c - z * s, -0.203 + folded(u) + v * 0.005, 0.0 + x * s + z * c];
  };
  build
    .skin(m.chart)
    .patch((v, u) => at(u, v), steps(0, 1, 4), [0, 0.17, 0.34, 0.5, 0.67, 0.84, 1], {
      uv: (v, u) => [u, v],
    });
}

/** An enamel flask in a leather sleeve by the column. */
function flask(build: Build, m: Materials): void {
  const at: V3 = [0.11, FLOOR, -0.55];
  const part = (material: Materials["card"], profile: [number, number][]): void =>
    build.mesh(material).lathe(profile, 20, at, "y");
  part(m.tartan, [
    [0, 0],
    [0, 0.042],
    [0.23, 0.042],
    [0.25, 0.028],
  ]);
  part(m.alu, [
    [0.248, 0.027],
    [0.27, 0.027],
    [0.272, 0.034],
    [0.31, 0.031],
    [0.314, 0],
  ]);
  part(m.greenDark, [
    [0.05, 0.043],
    [0.06, 0.044],
    [0.15, 0.044],
    [0.16, 0.043],
  ]);
}

/** Behind: a bench, a canvas bag, a crate and a net to hold them. */
function cargo(build: Build, m: Materials): void {
  stuffed(build, m.green, cushion([0, -0.32, 1.0], [0.48, 0.07, 0.2], 0.04));
  for (const x of [-0.24, 0.24]) back(build, m, x, -0.02, 1.26, 0.235);
  build.mesh(m.crackle).box([0, -0.5, 1.02], [0.46, 0.012, 0.18], 0.006);
  const bag = cushion([-0.15, -0.1, 1.68], [0.26, 0.19, 0.18], -0.08);
  stuffed(build, m.khaki, bag, 18);
  for (const x of [-0.11, 0.11])
    strap(
      build.mesh(m.greenDark),
      [bag.put(x, -0.19, -0.19), bag.put(x, 0.14, -0.19), bag.put(x, 0.198, -0.08)],
      [0.018, 0, 0],
    );
  stuffed(build, m.tartan, cushion([0.25, 0.14, 1.7], [0.15, 0.075, 0.11], 0), 14);
  for (let i = 0; i < 4; i++)
    build.mesh(m.moulding).box([0.26, -0.56 + i * 0.075, 1.7], [0.19, 0.03, 0.2], 0.006);
  const net = build.mesh(m.rope);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.13;
    net.pipe(
      [
        [x, -0.3, 1.45],
        [x, 0.3, 1.5],
        [x * 0.9, 0.62, 1.62],
      ],
      0.0045,
      4,
    );
  }
  for (let y = -0.2; y < 0.55; y += 0.15)
    net.pipe(
      [
        [-0.45, y, 1.47 + Math.max(0, y - 0.3) * 0.37],
        [0.45, y, 1.47 + Math.max(0, y - 0.3) * 0.37],
      ],
      0.0045,
      4,
    );
}

export function buildFurniture(build: Build, m: Materials): void {
  frontSeat(build, m, -0.3);
  frontSeat(build, m, 0.3);
  belts(build, m, -0.3);
  belts(build, m, 0.3);
  // Shoulder straps from the roof, hooked back.
  for (const side of [-1, 1])
    strap(
      build.mesh(m.khaki),
      [
        wall(side, 0.68, 0.33, 0.06),
        wall(side, 0.45, 0.32, 0.075),
        [side * 0.52, 0.0, 0.34],
        [side * 0.52, -0.33, 0.28],
      ],
      [0, 0, 0.024],
    );
  doors(build, m);
  paddle(build, m);
  rope(build, m);
  pump(build, m);
  headphones(build, m);
  chart(build, m);
  flask(build, m);
  cargo(build, m);

  // Extinguisher on the floor behind the right seat.
  build.mesh(m.red).pipe(
    [
      [0.22, -0.56, 0.62],
      [0.46, -0.56, 0.62],
    ],
    0.05,
    16,
  );
  build.mesh(m.black).pipe(
    [
      [0.46, -0.56, 0.62],
      [0.52, -0.56, 0.62],
    ],
    0.018,
    10,
  );
  // The dome lamp between the seats.
  const lamp = frame([0.08, ceiling(0) - 0.012, 0.0], [1, 0, 0], [0, 0, 1]);
  turned(build.mesh(m.brass), lamp, 0, 0, [
    [-0.012, 0.058],
    [0.008, 0.052],
    [0.012, 0.042],
  ]);
  turned(build.mesh(m.card), lamp, 0, 0, [
    [0.01, 0.042],
    [0.024, 0.03],
    [0.03, 0],
  ]);
  const rear = frame([0, 0.45, 2.015], [-1, 0, 0], [0, 1, 0]);
  plate(build.mesh(m.cream), rear, rect(0, 0, 0.34, 0.07), 0.004, 0.003);
  label(build.mesh(m.black), rear, "CARGO 180 KG MAX", 0, 0, 0.022, 0.006);
}
