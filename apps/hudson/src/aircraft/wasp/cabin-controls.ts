/** Cyclic, collective with its twist grip, and the pedals: what moves with the pilot's hands and feet. */
import { Plane } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import type { Craft } from "../craft";
import { type Build, frame, label, plate, rect, turned } from "../cockpit/panel";
import { lagged } from "../cockpit/scales";
import type { Rig } from "../rig";
import type { Materials } from "./cabin-materials";
import { SILL } from "./cabin-shell";
import { EYE, FLOOR } from "./shape";

export const CYCLIC: V3 = [EYE[0], FLOOR + 0.02, -0.97];
export const COLLECTIVE: V3 = [0.09, -0.34, -0.44];
/** The pedals' rest, and how far they go. */
export const PEDAL = { y: -0.4, z: -1.24, travel: 0.06 };

/** A boot that the stick comes out of. */
function boot(build: Build, m: Materials, at: V3, r: number): void {
  const f = frame(at, [1, 0, 0], [0, 0, -1]);
  turned(build.mesh(m.hide), f, 0, 0, [
    [-0.02, r],
    [0.006, r * 0.92],
    [0.022, r * 0.68],
    [0.028, r * 0.7],
    [0.045, r * 0.45],
    [0.052, r * 0.48],
    [0.07, 0.017],
  ]);
  turned(build.mesh(m.metal), f, 0, 0, [
    [-0.02, r + 0.012],
    [0.002, r + 0.008],
    [0.004, r],
  ]);
}

function cyclic(build: Build, m: Materials, rig: Rig) {
  const pitch = rig.joint(CYCLIC, [1, 0, 0]);
  const roll = rig.joint([0, 0, 0], [0, 0, 1], pitch);
  boot(build, m, [CYCLIC[0], FLOOR + 0.02, CYCLIC[2]], 0.052);
  const way: V3[] = [
    [0, 0, 0],
    [0, 0.14, -0.015],
    [0, 0.25, 0.0],
    [0, 0.33, 0.035],
  ];
  build.mesh(m.steel, roll).pipe(way, 0.0115, 10);
  // The grip, its guard and the buttons on its head.
  build.mesh(m.hide, roll).pipe(
    [
      [0, 0.315, 0.029],
      [0, 0.39, 0.055],
      [0, 0.415, 0.058],
    ],
    0.0195,
    14,
  );
  for (let i = 0; i < 4; i++) {
    const y = 0.33 + i * 0.015;
    turned(
      build.mesh(m.black, roll),
      frame([0, y, 0.029 + (y - 0.315) * 0.347], [1, 0, 0], [0.0, 0.33, -0.94]),
      0,
      0,
      [
        [-0.003, 0.0208],
        [0, 0.0214],
        [0.003, 0.0208],
      ],
      14,
    );
  }
  build.mesh(m.bezel, roll).box([0, 0.428, 0.058], [0.027, 0.02, 0.023], 0.009);
  const head = frame([0, 0.449, 0.06], [1, 0, 0], [0, 0, -1]);
  for (const [a, b, material, r] of [
    [-0.012, 0.006, m.red, 0.0065],
    [0.011, 0.008, m.metal, 0.0055],
    [0.002, -0.011, m.gloss, 0.0075],
  ] as const)
    turned(
      build.mesh(material, roll),
      head,
      a,
      b,
      [
        [-0.002, r],
        [0.006, r * 0.85],
        [0.008, 0],
      ],
      10,
    );
  build.mesh(m.red, roll).pipe(
    [
      [0, 0.4, 0.03],
      [0, 0.37, 0.012],
      [0, 0.34, 0.012],
    ],
    0.005,
    6,
  );
  // A friction knob and the lead that runs up the stick.
  build.mesh(m.black, roll).pipe(
    way.map(([x, y, z]): V3 => [x + 0.013, y, z + 0.004]),
    0.0028,
    5,
  );
  return { pitch, roll };
}

function collective(build: Build, m: Materials, rig: Rig) {
  const lever = rig.joint(COLLECTIVE, [1, 0, 0]);
  const tip: V3 = [0, 0.13, -0.3];
  build
    .mesh(m.steel, lever)
    .pipe([[0, 0, 0.02], [0, 0.02, -0.06], [0, 0.085, -0.2], tip], 0.017, 12);
  boot(build, m, [COLLECTIVE[0], COLLECTIVE[1] - 0.035, COLLECTIVE[2]], 0.045);
  build.mesh(m.panel).box([COLLECTIVE[0], -0.4, COLLECTIVE[2]], [0.038, 0.035, 0.075], 0.012);
  // The twist grip turns about the lever's own line.
  const way = Math.hypot(0.045, 0.1);
  const axis: V3 = [0, 0.045 / way, -0.1 / way];
  const grip = rig.joint(tip, axis, lever);
  const along = (d: number): V3 => [0, axis[1] * d, axis[2] * d];
  build.mesh(m.hide, grip).pipe([along(0), along(0.11)], 0.0225, 16);
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2;
    const [c, s] = [Math.cos(t) * 0.0228, Math.sin(t) * 0.0228];
    const rib = (d: number): V3 => [c, along(d)[1] - s * axis[2], along(d)[2] + s * axis[1]];
    build.mesh(i === 0 ? m.gold : m.black, grip).pipe([rib(0.008), rib(0.1)], 0.0028, 5);
  }
  build.mesh(m.metal, grip).pipe([along(-0.008), along(0.004)], 0.027, 16);
  // The box on its end: starter and governor.
  build.mesh(m.bezel, lever).box(add3(tip, along(0.145)), [0.03, 0.022, 0.034], 0.01);
  const face = frame(add3(tip, add3(along(0.145), [0, 0.023, 0])), [1, 0, 0], [0, 0, -1]);
  turned(
    build.mesh(m.red, lever),
    face,
    -0.01,
    0.006,
    [
      [0, 0.0075],
      [0.006, 0.0065],
      [0.008, 0],
    ],
    10,
  );
  plate(build.mesh(m.metal, lever), face, rect(0.012, 0.006, 0.008, 0.016), 0.006, 0.01);
  label(build.mesh(m.white, lever), face, "GOV", 0.008, -0.018, 0.0065, 0.001);
  return { lever, grip };
}
const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Left and right, hung over the window under the feet. */
function pedals(build: Build, m: Materials, rig: Rig) {
  return [-1, 1].map((side) => {
    const x = EYE[0] + side * 0.105;
    const joint = rig.joint([x, PEDAL.y, PEDAL.z], [1, 0, 0], null, [0, 0, 1]);
    build.mesh(m.steel, joint).pipe(
      [
        [0, -0.075, 0.19],
        [0, -0.06, 0.04],
        [0, -0.02, 0],
      ],
      0.01,
      8,
    );
    const f = frame([0, 0, 0], [1, 0, 0], [0, 0.82, -0.57]);
    const shape: [number, number][] = [
      [-0.036, -0.055],
      [0.036, -0.055],
      [0.044, 0.038],
      [0.03, 0.058],
      [-0.03, 0.058],
      [-0.044, 0.038],
    ];
    plate(build.mesh(m.metal, joint), f, shape, 0.006, 0.012);
    for (let k = 0; k < 5; k++)
      plate(build.mesh(m.black, joint), f, rect(0, -0.038 + k * 0.019, 0.064, 0.008), 0.01, 0.004);
    // The guide it slides in, fixed to the sill.
    build.mesh(m.bezel).pipe(
      [
        [x, FLOOR - 0.008, SILL],
        [x, PEDAL.y - 0.077, SILL - 0.05],
      ],
      0.016,
      8,
    );
    return joint;
  });
}

export function createControls(build: Build, m: Materials, rig: Rig) {
  const stick = cyclic(build, m, rig);
  const lever = collective(build, m, rig);
  const [left, right] = pedals(build, m, rig) as [
    ReturnType<Rig["joint"]>,
    ReturnType<Rig["joint"]>,
  ];
  let begun = false;
  return {
    stick,
    lever,
    pedals: [left, right] as const,
    update(craft: Craft): void {
      const { dt } = craft;
      stick.pitch.angle = craft.pull * 0.13;
      stick.roll.angle = -craft.roll * 0.15;
      const up = craft.floats[Plane.collective]!;
      lever.lever.angle = (up - 0.4) * 0.3;
      // The governor winds the throttle open as the lever comes up.
      const twist = -(up - 0.4) * 1.1;
      lever.grip.angle = begun ? lagged(lever.grip.angle, twist, 0.12, dt) : twist;
      left.shift = craft.rudder * PEDAL.travel;
      right.shift = -craft.rudder * PEDAL.travel;
      begun = true;
    },
  };
}
