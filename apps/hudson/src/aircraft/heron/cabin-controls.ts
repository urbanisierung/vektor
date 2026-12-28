/**
 * What moves under the pilot's hands: the throw-over wheel on its column, pedals, the engine levers, the flap lever
 * overhead, the water rudder handle with its cable, and the trim wheel.
 */
import type { V3 } from "@vektor/shell";
import type { Craft } from "../craft";
import { type Build, frame, label, plate, rect, turned } from "../cockpit/panel";
import { lagged } from "../cockpit/scales";
import type { Joint, Rig } from "../rig";
import type { Materials } from "./cabin-materials";
import { rudderDown } from "./cabin-panel";
import { ceiling, wall } from "./cabin-shell";
import { EYE, FLOOR } from "./shape";

const SEAT = -EYE[0];
/** The column's foot on the floor, and where the wheel stands at rest. */
const FOOT: V3 = [0, FLOOR, -0.5];
export const WHEEL: V3 = [-SEAT, 0.13, -0.39];
/** The levers turn about this point behind the panel's face. */
export const QUADRANT: V3 = [-0.035, 0.145, -0.755];
export const FLAP_AT: V3 = [-0.07, ceiling(-0.3) - 0.025, -0.3];

function column(build: Build, m: Materials, rig: Rig) {
  const lean = rig.joint(FOOT, [1, 0, 0]);
  const from = ([x, y, z]: V3): V3 => [x - FOOT[0], y - FOOT[1], z - FOOT[2]];
  const knee = from([0, 0.0, -0.475]);
  build.mesh(m.crackle, lean).pipe([[0, 0, 0], from([0, -0.28, -0.5]), knee], 0.022, 14);
  // The arm that throws over to whoever flies.
  build
    .mesh(m.crackle, lean)
    .pipe([knee, from([-0.08, 0.075, -0.46]), from([-SEAT + 0.05, 0.11, -0.447])], 0.016, 10);
  build.mesh(m.brass, lean).pipe([from([0, -0.09, -0.482]), from([0, -0.02, -0.477])], 0.027, 14);
  const hub = from(WHEEL);
  build.mesh(m.metal, lean).pipe(
    [
      [hub[0] + 0.05, hub[1] - 0.012, hub[2] - 0.055],
      [hub[0], hub[1], hub[2] - 0.045],
      [hub[0], hub[1], hub[2] - 0.012],
    ],
    0.014,
    10,
  );
  // Its boot on the floor.
  turned(build.mesh(m.greenDark), frame(FOOT, [1, 0, 0], [0, 0, -1]), 0, 0, [
    [0, 0.075],
    [0.02, 0.055],
    [0.05, 0.034],
    [0.07, 0.026],
  ]);

  const wheel = rig.joint(hub, [0, 0, 1], lean);
  const R = 0.135;
  const rim = (a: number): V3 => [Math.cos(a) * R, Math.sin(a) * R * 0.82, 0];
  const arc = (a: number, b: number, n: number): V3[] =>
    Array.from({ length: n + 1 }, (_, i) => rim(a + ((b - a) * i) / n));
  // Three quarters of a varnished ring, open at the top, leather where the hands are.
  build.mesh(m.moulding, wheel).pipe(arc(Math.PI * 0.78, Math.PI * 2.22, 30), 0.0135, 10);
  for (const [a, b] of [
    [0.86, 1.12],
    [1.88, 2.14],
  ] as const) {
    build.mesh(m.greenDark, wheel).pipe(arc(Math.PI * a, Math.PI * b, 8), 0.0172, 12);
    for (let i = 0; i < 12; i++) {
      const p = rim(Math.PI * (a + ((b - a) * (i + 0.5)) / 12));
      build.mesh(m.thread, wheel).box([p[0], p[1], 0.0172], [0.0008, 0.003, 0.0008]);
    }
  }
  for (const a of [0.78, 2.22])
    build
      .mesh(m.brass, wheel)
      .pipe(arc(Math.PI * (a - 0.012), Math.PI * (a + 0.012), 2), 0.016, 10);
  for (const a of [Math.PI * 1.02, Math.PI * 1.98, Math.PI * 1.5])
    build.mesh(m.metal, wheel).pipe([[0, 0, -0.004], rim(a)], 0.0085, 8);
  const boss = frame([0, 0, 0.004], [1, 0, 0], [0, 1, 0]);
  turned(build.mesh(m.crackle, wheel), boss, 0, 0, [
    [-0.015, 0.034],
    [0.008, 0.032],
    [0.015, 0.024],
  ]);
  turned(build.mesh(m.brass, wheel), boss, 0, 0, [
    [0.014, 0.025],
    [0.018, 0.022],
    [0.019, 0],
  ]);
  label(build.mesh(m.black, wheel), boss, "HERON", 0, 0, 0.0085, 0.0196);
  turned(build.mesh(m.red, wheel), frame(rim(Math.PI * 0.86), [1, 0, 0], [0, 1, 0]), 0, 0, [
    [0.01, 0.008],
    [0.022, 0.007],
    [0.025, 0],
  ]);
  return { lean, wheel };
}

function pedals(build: Build, m: Materials, rig: Rig): [Joint, Joint] {
  const joints = [-1, 1].map(() => rig.joint([0, -0.44, -0.88], [1, 0, 0], null, [0, 0, 1])) as [
    Joint,
    Joint,
  ];
  for (const seat of [-SEAT, SEAT])
    joints.forEach((joint, i) => {
      const x = seat + (i ? 0.1 : -0.1);
      build.mesh(m.metal, joint).pipe(
        [
          [x, -0.18, -0.08],
          [x, -0.04, -0.012],
          [x, 0, 0],
        ],
        0.011,
        8,
      );
      const at = frame([x, 0.015, 0.014], [1, 0, 0], [0, 0.94, -0.34]);
      const shape: [number, number][] = [
        [-0.042, -0.062],
        [0.042, -0.062],
        [0.05, 0.045],
        [0.032, 0.066],
        [-0.032, 0.066],
        [-0.05, 0.045],
      ];
      plate(build.mesh(m.metal, joint), at, shape, 0, 0.012);
      for (let k = 0; k < 5; k++)
        plate(
          build.mesh(m.black, joint),
          at,
          rect(0, -0.042 + k * 0.022, 0.074, 0.008),
          0.003,
          0.003,
        );
    });
  return joints;
}

/** Three levers with big knobs in a quadrant standing out from the panel's middle. */
function levers(build: Build, m: Materials, rig: Rig) {
  const [qx, qy, qz] = QUADRANT;
  for (const x of [-0.072, -0.024, 0.024, 0.072]) {
    const side = frame([qx + x, qy, qz], [0, 0, -1], [0, 1, 0]);
    plate(
      build.mesh(Math.abs(x) > 0.05 ? m.crackle : m.metal),
      side,
      [
        [-0.02, -0.075],
        [-0.075, -0.05],
        [-0.092, 0.005],
        [-0.07, 0.052],
        [0.0, 0.072],
        [0.02, 0.06],
      ],
      0,
      Math.abs(x) > 0.05 ? 0.006 : 0.0015,
    );
  }
  build.mesh(m.crackle).box([qx, qy - 0.078, qz + 0.035], [0.078, 0.008, 0.038], 0.006);
  const names = ["THROTTLE", "PROP", "MIXTURE"];
  const inks = frame([qx, qy - 0.078, qz + 0.0735], [1, 0, 0], [0, 1, 0]);
  names.forEach((name, i) => {
    const x = (i - 1) * 0.05;
    label(build.mesh(m.white, rig.root, "day"), inks, name, x, 0, 0.0062, 0.0008);
    label(build.mesh(m.whiteNight, rig.root, "night"), inks, name, x, 0, 0.0062, 0.0008);
  });
  return [m.gloss, m.blue, m.red].map((knobs, i) => {
    const x = (i - 1) * 0.046;
    const joint = rig.joint([qx + x, qy, qz], [1, 0, 0]);
    build.mesh(m.metal, joint).pipe(
      [
        [0, 0, 0],
        [0, 0.07, 0.072],
        [0, 0.095, 0.09],
      ],
      0.0065,
      8,
    );
    build.mesh(knobs, joint).lathe(
      [
        [-0.022, 0],
        [-0.02, 0.014],
        [-0.008, 0.022],
        [0.008, 0.022],
        [0.02, 0.014],
        [0.022, 0],
      ],
      18,
      [0, 0.108, 0.1],
      "x",
    );
    return joint;
  });
}

function flapLever(build: Build, m: Materials, rig: Rig): Joint {
  const [x, y, z] = FLAP_AT;
  build.mesh(m.crackle).box([x, y + 0.018, z], [0.042, 0.012, 0.11], 0.006);
  for (const side of [-1, 1])
    build.mesh(m.metal).box([x + side * 0.014, y + 0.004, z], [0.003, 0.004, 0.1], 0.001);
  const card = frame([x + 0.09, y + 0.004, z], [1, 0, 0], [0, 0, 1]);
  plate(build.mesh(m.cream), card, rect(0, 0, 0.096, 0.15), 0.002, 0.002);
  label(build.mesh(m.black), card, "FLAPS", 0, 0.055, 0.017, 0.003);
  ["UP", "TAKE-OFF", "LANDING"].forEach((text, i) =>
    label(build.mesh(m.black), card, text, 0, (i - 1) * 0.038 - 0.014, 0.012, 0.003),
  );
  const joint = rig.joint([x, y + 0.01, z], [1, 0, 0]);
  build.mesh(m.metal, joint).pipe(
    [
      [0, 0, 0],
      [0, -0.035, 0],
    ],
    0.007,
    8,
  );
  build.mesh(m.gloss, joint).pipe(
    [
      [-0.024, -0.042, 0],
      [0.024, -0.042, 0],
    ],
    0.012,
    12,
  );
  for (const side of [-1, 1])
    build.mesh(m.brass, joint).pipe(
      [
        [side * 0.022, -0.042, 0],
        [side * 0.029, -0.042, 0],
      ],
      0.0135,
      12,
    );
  return joint;
}

/** A T handle on the floor between the seats: pulled back and up, the water rudders are up. */
function rudderHandle(build: Build, m: Materials, rig: Rig): Joint {
  const at: V3 = [0.02, FLOOR + 0.02, -0.14];
  build.mesh(m.crackle).box([at[0], FLOOR + 0.012, at[2]], [0.035, 0.012, 0.07], 0.006);
  const joint = rig.joint(at, [1, 0, 0]);
  build.mesh(m.metal, joint).pipe(
    [
      [0, 0, 0],
      [0, 0.25, 0],
    ],
    0.011,
    10,
  );
  build.mesh(m.red, joint).pipe(
    [
      [-0.05, 0.255, 0],
      [0.05, 0.255, 0],
    ],
    0.016,
    12,
  );
  // The cable: from the lever's foot through fairleads to the back.
  const path: V3[] = [
    [0.02, FLOOR + 0.04, -0.12],
    [0.02, FLOOR + 0.022, 0.1],
    [0.02, FLOOR + 0.022, 0.9],
    [0.05, FLOOR + 0.022, 1.95],
  ];
  build.mesh(m.alu).pipe(path, 0.0035, 6);
  for (const z of [0.1, 0.5, 0.9, 1.45])
    build
      .mesh(m.brass)
      .box([0.02 + (z > 0.9 ? 0.015 : 0), FLOOR + 0.014, z], [0.012, 0.014, 0.01], 0.004);
  const card = frame([at[0], FLOOR + 0.001, at[2] + 0.115], [1, 0, 0], [0, 0, -1]);
  plate(build.mesh(m.cream), card, rect(0, 0, 0.19, 0.056), 0.003, 0.003);
  label(build.mesh(m.black), card, "WATER RUDDER", 0, 0.012, 0.015, 0.0042);
  label(build.mesh(m.black), card, "PULL: UP", 0, -0.014, 0.012, 0.0042);
  return joint;
}

/** Elevator trim: a wheel on the left wall by the pilot's hand. */
function trimWheel(build: Build, m: Materials, rig: Rig): Joint {
  const [wx, y, z] = wall(-1, -0.1, -0.22, 0.05);
  build.mesh(m.crackle).box([wx - 0.016, y, z], [0.008, 0.1, 0.1], 0.006);
  const joint = rig.joint([wx, y, z], [1, 0, 0]);
  build.mesh(m.moulding, joint).pipe(
    Array.from({ length: 25 }, (_, i): V3 => {
      const a = (i / 24) * Math.PI * 2;
      return [0, Math.sin(a) * 0.085, Math.cos(a) * 0.085];
    }),
    0.011,
    8,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    build.mesh(m.metal, joint).pipe(
      [
        [0, 0, 0],
        [0, Math.sin(a) * 0.085, Math.cos(a) * 0.085],
      ],
      0.006,
      6,
    );
  }
  build.mesh(m.brass, joint).pipe(
    [
      [0, 0.085, 0],
      [0.03, 0.085, 0],
    ],
    0.008,
    8,
  );
  return joint;
}

export function createControls(build: Build, m: Materials, rig: Rig) {
  const yoke = column(build, m, rig);
  const [left, right] = pedals(build, m, rig);
  const [throttle, prop, mixture] = levers(build, m, rig) as [Joint, Joint, Joint];
  const flap = flapLever(build, m, rig);
  const handle = rudderHandle(build, m, rig);
  const trim = trimWheel(build, m, rig);

  let begun = false;
  const ease = (shown: number, wanted: number, tau: number, dt: number): number =>
    begun ? lagged(shown, wanted, tau, dt) : wanted;
  return {
    joints: { ...yoke, left, right, throttle, prop, mixture, flap, handle, trim },
    update(craft: Craft): void {
      const { dt } = craft;
      yoke.lean.angle = craft.pull * 0.13;
      yoke.wheel.angle = -craft.roll * 1.1;
      left.shift = craft.rudder * 0.05;
      right.shift = -craft.rudder * 0.05;
      // Forward is full. At 0 they stand near upright.
      throttle.angle = (0.5 - craft.power) * 0.85;
      prop.angle = ease(prop.angle, craft.power > 0.8 ? -0.42 : -0.12, 0.6, dt);
      mixture.angle = -0.42 + Math.min(0.3, Math.max(0, craft.position[1]! - 900) * 0.000_2);
      flap.angle = ease(flap.angle, 0.55 - craft.flaps * 1.1, 0.15, dt);
      handle.angle = ease(handle.angle, rudderDown(craft) ? -0.35 : 0.75, 0.35, dt);
      trim.angle = ease(trim.angle, craft.pull * 2.5, 1.5, dt);
      begun = true;
    },
  };
}
