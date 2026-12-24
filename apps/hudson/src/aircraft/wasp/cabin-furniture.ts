/** Seats with their belts, the extinguisher, a headset, the lamp, and a rubber duck for luck. */
import type { MaterialId } from "@vektor/engine";
import { add, type Mesher, scale, sub, unit, cross, type V3 } from "@vektor/shell";
import { type Build, frame, label, plate, rect, turned } from "../cockpit/panel";
import { loft } from "../kite/kit";
import { steps } from "../shape";
import type { Materials } from "./cabin-materials";
import { BACK } from "./cabin-shell";
import { EYE, FLOOR, PANEL, roofAt } from "./shape";

/** Rounds a loft's ends off: the share of its full size at `s` 0..1. */
const cap = (s: number): number =>
  Math.sqrt(Math.max(0.02, 1 - (Math.max(0, Math.abs(2 * s - 1) - 0.82) / 0.18) ** 2));
const ENDS = [0, 0.02, 0.05, 0.09, 0.2, 0.35, 0.5, 0.65, 0.8, 0.91, 0.95, 0.98, 1];

/** A stuffed slab from `from` to `to`: `wide` half along `u`, `thick` half across. */
function pad(
  build: Build,
  material: MaterialId,
  from: V3,
  to: V3,
  wide: number | ((s: number) => number),
  thick: number,
  around = 20,
  u: V3 = [1, 0, 0],
): void {
  const v = unit(cross(u, sub(to, from)));
  loft(
    build.skin(material),
    (s) => ({
      at: add(from, scale(sub(to, from), s)),
      u,
      v,
      a: (typeof wide === "number" ? wide : wide(s)) * (0.7 + 0.3 * cap(s)),
      b: thick * cap(s),
      square: 3.6,
    }),
    ENDS,
    around,
  );
}

/** Small stitches along a line. */
function stitches(build: Build, m: Materials, a: V3, b: V3, count: number): void {
  const d = scale(unit(sub(b, a)), 0.0032);
  for (let i = 0; i < count; i++) {
    const p = add(a, scale(sub(b, a), (i + 0.5) / count));
    build.mesh(m.stitch).pipe([sub(p, d), add(p, d)], 0.0007, 3);
  }
}

/** A seat whose back stands `z` + 0.25 behind the eye at `z`. */
function seat(build: Build, m: Materials, x: number, z: number): void {
  const back = z + 0.24;
  const top = -0.23;
  // The base and its rails.
  build.mesh(m.panel).box([x, -0.39, back - 0.2], [0.17, 0.085, 0.16], 0.02);
  for (const side of [-1, 1])
    build.mesh(m.metal).pipe(
      [
        [x + side * 0.15, FLOOR + 0.012, back - 0.4],
        [x + side * 0.15, FLOOR + 0.012, back + 0.02],
      ],
      0.011,
      8,
    );
  // Cushion: the middle panel, two bolsters, the roll under the knees.
  pad(build, m.leather, [x, -0.285, back - 0.4], [x, -0.275, back + 0.02], 0.15, 0.042);
  for (const side of [-1, 1]) {
    pad(
      build,
      m.leather,
      [x + side * 0.168, -0.262, back - 0.41],
      [x + side * 0.168, -0.252, back + 0.01],
      0.038,
      0.042,
      14,
    );
    build.mesh(m.leatherPale).pipe(
      steps(back - 0.39, back - 0.01, 6).map((zz): V3 => [x + side * 0.134, top - 0.003, zz]),
      0.0055,
      6,
    );
    stitches(
      build,
      m,
      [x + side * 0.115, top - 0.001, back - 0.37],
      [x + side * 0.115, top - 0.001, back - 0.03],
      22,
    );
  }
  // Fluting across the middle.
  for (let i = 1; i < 6; i++)
    build.mesh(m.hide).pipe(
      [
        [x - 0.11, top - 0.002, back - 0.4 + i * 0.068],
        [x + 0.11, top - 0.002, back - 0.4 + i * 0.068],
      ],
      0.0032,
      5,
    );
  // Back, leaning, and its head rest.
  const foot: V3 = [x, -0.25, back + 0.03];
  const head: V3 = [x, 0.3, back + 0.14];
  const up = (s: number, forward: number, across = 0): V3 => [
    x + across,
    foot[1] + (head[1] - foot[1]) * s,
    foot[2] + (head[2] - foot[2]) * s - forward,
  ];
  pad(build, m.leather, foot, head, (s) => 0.185 - 0.06 * s ** 4, 0.045);
  for (const side of [-1, 1]) {
    pad(
      build,
      m.leather,
      up(0.06, 0.03, side * 0.155),
      up(0.8, 0.03, side * 0.145),
      0.036,
      0.038,
      14,
    );
    build.mesh(m.leatherPale).pipe(
      steps(0.08, 0.78, 6).map((s) => up(s, 0.062, side * 0.122)),
      0.0055,
      6,
    );
    stitches(build, m, up(0.1, 0.049, side * 0.095), up(0.9, 0.049, side * 0.085), 36);
    build.mesh(m.metal).pipe([up(0.96, 0, side * 0.045), up(1.14, 0, side * 0.045)], 0.008, 8);
  }
  for (let i = 1; i < 6; i++)
    build.mesh(m.hide).pipe([up(i * 0.15, 0.044, -0.095), up(i * 0.15, 0.044, 0.095)], 0.0032, 5);
  pad(build, m.leather, up(1.08, 0.015), up(1.3, 0.015), 0.095, 0.036, 18);
}

/** A flat webbing strap along a path, `across` half its width, seen from both sides. */
function strap(mesh: Mesher, path: readonly V3[], across: V3): void {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const out = unit(cross(across, sub(b, a)));
    for (const k of [1, -1])
      mesh.face(
        [sub(a, across), add(a, across), add(b, across), sub(b, across)].map((p) =>
          add(p, scale(out, k * 0.0012)),
        ),
        scale(out, k),
      );
  }
}

function buckle(build: Build, m: Materials, at: V3): void {
  const f = frame(at, [1, 0, 0], [0, 0, -1]);
  turned(build.mesh(m.metal), f, 0, 0, [
    [-0.004, 0.034],
    [0.006, 0.033],
    [0.01, 0.026],
  ]);
  turned(build.mesh(m.red), f, 0, 0, [
    [0.009, 0.025],
    [0.015, 0.022],
    [0.017, 0],
  ]);
  plate(build.mesh(m.white), f, rect(0, 0, 0.026, 0.005), 0.0178, 0.001);
}

/**
 * Four points. The empty seats' are fastened; the pilot's own lie open at the sides, since no body is drawn in them.
 */
function belts(build: Build, m: Materials, x: number, z: number, worn: boolean): void {
  const back = z + 0.24;
  const web = build.mesh(m.strap);
  const metal = build.mesh(m.metal);
  const clasp: V3 = [x, -0.21, back - 0.17];
  for (const side of [-1, 1]) {
    const shoulder: V3[] = worn
      ? [
          [x + side * 0.05, 0.3, back + 0.135],
          [x + side * 0.08, 0.22, back + 0.05],
          [x + side * 0.075, -0.02, back + 0.0],
          [x + side * 0.03, -0.2, back - 0.09],
          add(clasp, [side * 0.02, 0, 0.02]),
        ]
      : [
          [x + side * 0.06, 0.3, back + 0.135],
          [x + side * 0.15, 0.25, back + 0.1],
          [x + side * 0.19, 0.05, back + 0.075],
          [x + side * 0.205, -0.18, back + 0.05],
          [x + side * 0.21, -0.33, back + 0.02],
        ];
    strap(web, shoulder, [worn ? 0.022 : 0.016, 0, 0]);
    stitches(build, m, add(shoulder[1]!, [0, 0, -0.004]), add(shoulder[2]!, [0, 0, -0.004]), 14);
    const lap: V3[] = worn
      ? [
          [x + side * 0.22, -0.34, back - 0.05],
          [x + side * 0.16, -0.215, back - 0.1],
          add(clasp, [side * 0.025, 0, 0]),
        ]
      : [
          [x + side * 0.21, -0.36, back - 0.05],
          [x + side * 0.218, -0.23, back - 0.14],
          [x + side * 0.235, -0.3, back - 0.28],
        ];
    strap(web, lap, [0, 0, 0.022]);
    if (!worn)
      for (const end of [shoulder.at(-1)!, lap.at(-1)!]) {
        metal.box(end, [0.022, 0.028, 0.006], 0.004);
        build.mesh(m.black).box(add(end, [0, -0.006, -0.0065]), [0.012, 0.008, 0.001]);
      }
  }
  if (worn) buckle(build, m, clasp);
  else buckle(build, m, [x + 0.215, -0.215, back - 0.14]);
}

/** Red, in two clamps, lying on the floor before the left seat. */
function extinguisher(build: Build, m: Materials): void {
  const y = FLOOR + 0.052;
  const x = -0.14;
  const f = frame([x, y, -0.66], [1, 0, 0], [0, 1, 0]);
  turned(build.mesh(m.red), f, 0, 0, [
    [-0.16, 0],
    [-0.158, 0.035],
    [-0.14, 0.045],
    [0.12, 0.045],
    [0.14, 0.035],
    [0.15, 0.015],
  ]);
  turned(build.mesh(m.metal), f, 0, 0, [
    [0.148, 0.018],
    [0.17, 0.018],
    [0.178, 0.008],
    [0.2, 0.008],
    [0.201, 0],
  ]);
  build.mesh(m.black).pipe(
    [
      [x, y + 0.015, -0.49],
      [x, y + 0.036, -0.47],
      [x, y + 0.038, -0.55],
    ],
    0.006,
    6,
  );
  for (const d of [-0.08, 0.07])
    turned(build.mesh(m.black), f, 0, 0, [
      [d - 0.01, 0.047],
      [d, 0.048],
      [d + 0.01, 0.047],
    ]);
  const top = frame([x, y + 0.0465, -0.66], [0, 0, 1], [1, 0, 0]);
  plate(build.mesh(m.card), top, rect(0, 0, 0.11, 0.032), 0.001, 0.001);
  label(build.mesh(m.black), top, "HALON 1.2 KG", 0, 0, 0.011, 0.0016);
}

/** Hung over a head rest, a cup at each side. */
function headset(build: Build, m: Materials, x: number, y: number, z: number): void {
  const band = steps(0, Math.PI, 14).map((t): V3 => [
    x - Math.cos(t) * 0.125,
    y + Math.sin(t) ** 0.5 * 0.1,
    z,
  ]);
  build.mesh(m.hide).pipe(band, 0.0075, 8);
  build.mesh(m.vinyl).pipe(band.slice(4, 11), 0.013, 10);
  for (const side of [-1, 1]) {
    const cup: V3 = [x + side * 0.128, y - 0.02, z];
    build.mesh(m.bezel).lathe(
      [
        [0, 0.042],
        [side * 0.018, 0.038],
        [side * 0.028, 0.026],
        [side * 0.03, 0],
      ],
      18,
      cup,
      "x",
    );
    build.mesh(m.gold).lathe(
      [
        [side * 0.0295, 0.016],
        [side * 0.032, 0.013],
        [side * 0.032, 0],
      ],
      16,
      cup,
      "x",
    );
    build.mesh(m.hide).lathe(
      [
        [-side * 0.02, 0.026],
        [-side * 0.012, 0.044],
        [0, 0.044],
      ],
      18,
      cup,
      "x",
    );
  }
  // The microphone on its boom, and the coiled lead down the back.
  build.mesh(m.black).pipe(
    [
      [x - 0.135, y - 0.03, z - 0.01],
      [x - 0.11, y - 0.09, z - 0.06],
      [x - 0.04, y - 0.1, z - 0.075],
    ],
    0.0035,
    5,
  );
  build.mesh(m.hide).box([x - 0.03, y - 0.1, z - 0.076], [0.015, 0.009, 0.009], 0.007);
  build.mesh(m.black).pipe(
    steps(0, 1, 40).map((t): V3 => [
      x + 0.14 + Math.sin(t * 60) * 0.007,
      y - 0.04 - 0.3 * t,
      z + 0.02 + 0.03 * t + Math.cos(t * 60) * 0.007,
    ]),
    0.0025,
    4,
  );
}

/** On the glare shield, looking at its pilot. */
function duck(build: Build, m: Materials): void {
  const at: V3 = [0.19, PANEL.shield.y + 0.013, -1.4];
  const to = unit(sub([EYE[0], at[1], EYE[2]], at));
  const side: V3 = [to[2], 0, -to[0]];
  const p = (a: number, up: number, ahead: number): V3 =>
    add(at, add(scale(side, a), add([0, up, 0], scale(to, ahead))));
  const ball = (material: MaterialId, c: V3, a: number, b: number, long: number): void => {
    loft(
      build.skin(material),
      (s) => {
        const t = (s - 0.5) * Math.PI;
        return {
          at: add(c, scale(to, Math.sin(t) * long)),
          u: side,
          v: [0, 1, 0],
          a: a * Math.cos(t),
          b: b * Math.cos(t),
        };
      },
      steps(0, 1, 8),
      12,
    );
  };
  ball(m.duck, p(0, 0.02, 0), 0.028, 0.022, 0.037);
  ball(m.duck, p(0, 0.052, 0.016), 0.019, 0.019, 0.019);
  ball(m.duck, p(0, 0.031, -0.032), 0.011, 0.008, 0.016);
  ball(m.beak, p(0, 0.048, 0.035), 0.009, 0.0045, 0.01);
  for (const s of [-1, 1]) {
    ball(m.duck, p(s * 0.024, 0.022, -0.004), 0.007, 0.012, 0.022);
    ball(m.black, p(s * 0.009, 0.058, 0.0322), 0.0032, 0.0036, 0.0025);
  }
}

/** The dome lamp and the rotor brake's handle behind the glass, and a hook with a headset. */
function overhead(build: Build, m: Materials): void {
  const roof = roofAt(-0.32) - 0.03;
  const lamp = frame([0, roof, -0.32], [1, 0, 0], [0, 0, 1]);
  turned(build.mesh(m.bezel), lamp, 0, 0, [
    [-0.02, 0.055],
    [0.008, 0.048],
    [0.012, 0.036],
  ]);
  turned(build.mesh(m.card), lamp, 0, 0, [
    [0.01, 0.036],
    [0.02, 0.026],
    [0.024, 0],
  ]);
  const y = roofAt(-0.1) - 0.026;
  build.mesh(m.bezel).box([0.14, y, -0.1], [0.025, 0.012, 0.06], 0.006);
  build.mesh(m.metal).pipe(
    [
      [0.14, y - 0.008, -0.13],
      [0.14, y - 0.06, -0.09],
      [0.14, y - 0.07, -0.05],
    ],
    0.007,
    8,
  );
  build.mesh(m.red).pipe(
    [
      [0.14, y - 0.069, -0.056],
      [0.14, y - 0.073, -0.01],
    ],
    0.014,
    12,
  );
}

export function buildFurniture(build: Build, m: Materials): void {
  const [x, , z] = EYE;
  seat(build, m, x, z);
  belts(build, m, x, z, false);
  seat(build, m, -x, z);
  belts(build, m, -x, z, true);
  // The bench behind.
  for (const side of [-1, 1]) {
    const at = side * 0.27;
    pad(build, m.leather, [at, -0.285, 0.14], [at, -0.275, BACK - 0.14], 0.23, 0.05);
    pad(build, m.leather, [at, -0.26, BACK - 0.11], [at, 0.33, BACK - 0.06], 0.23, 0.045);
    for (const across of [-0.12, 0.12])
      build.mesh(m.leatherPale).pipe(
        [
          [at + across, -0.2, BACK - 0.155],
          [at + across, 0.28, BACK - 0.11],
        ],
        0.0055,
        6,
      );
  }
  build.mesh(m.panel).box([0, -0.41, 0.36], [0.5, 0.07, 0.2], 0.02);
  extinguisher(build, m);
  headset(build, m, -x, 0.385, z + 0.385);
  duck(build, m);
  overhead(build, m);
}
