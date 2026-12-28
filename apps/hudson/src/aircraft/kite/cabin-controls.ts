/** Yokes, pedals, the plungers, the flap lever and the trim wheel: what moves under the pilot's hands. */
import type { V3 } from "@vektor/shell";
import type { Craft } from "../craft";
import { type Build, type Frame, frame, knob, label, plate, rect, turned } from "../cockpit/panel";
import { lagged } from "../cockpit/scales";
import type { Rig } from "../rig";
import type { Materials } from "./cabin-materials";
import { FLOOR } from "./cabin-shell";
import { EYE } from "./shape";

const SEAT = -EYE[0];
/** Where the yokes' columns leave the panel, and the wheels stand at rest. */
export const COLUMN = { y: -0.055, panel: -0.655, wheel: -0.45 };
/** Flap lever's place on the panel and its travel. */
export const FLAP = { a: 0.175, top: -0.098, travel: 0.075 };
export const PLUNGERS = { b: -0.132, carb: -0.052, throttle: 0.018, mixture: 0.088 };

/** The parking brake's handle, under the panel's edge. */
export const BRAKE = { a: 0.02, b: -0.236, travel: 0.045 };

function yoke(build: Build, m: Materials, rig: Rig, x: number) {
  const column = rig.joint([x, COLUMN.y, COLUMN.wheel], [0, 0, 1], null, [0, 0, 1]);
  const wheel = rig.joint([0, 0, 0], [0, 0, 1], column);
  const long = COLUMN.panel - COLUMN.wheel - 0.08;
  build.mesh(m.bezel, column).pipe(
    [
      [0, 0, long],
      [0, 0, -0.01],
    ],
    0.0135,
    14,
  );
  build.mesh(m.black, column).pipe(
    [
      [0, 0, long],
      [0, 0, -0.14],
    ],
    0.0142,
    14,
  );
  for (const side of [-1, 1]) {
    const path: V3[] = [
      [side * 0.02, -0.004, 0],
      [side * 0.07, -0.012, 0],
      [side * 0.105, -0.01, 0.002],
      [side * 0.128, 0.006, 0.004],
      [side * 0.137, 0.035, 0.006],
      [side * 0.135, 0.075, 0.006],
      [side * 0.122, 0.092, 0.006],
      [side * 0.104, 0.093, 0.006],
    ];
    build.mesh(m.gloss, wheel).pipe(path.slice(0, 4), 0.0125, 10);
    build.mesh(m.hide, wheel).pipe(path.slice(3, 7), 0.0168, 12);
    build.mesh(m.gloss, wheel).pipe(path.slice(6), 0.013, 10);
    // Worn through to the metal where the thumbs have been.
    build.mesh(m.metal, wheel).box([side * 0.112, 0.093, 0.0165], [0.008, 0.005, 0.0015], 0.001);
  }
  build.mesh(m.gloss, wheel).box([0, -0.006, 0.002], [0.036, 0.023, 0.016], 0.008);
  const face = frame([0, -0.006, 0.0182], [1, 0, 0], [0, 1, 0]);
  plate(build.mesh(m.brass, wheel), face, rect(0, 0, 0.042, 0.016), 0.001, 0.001);
  label(build.mesh(m.black, wheel), face, "KITE", 0, 0, 0.008, 0.0014);
  turned(
    build.mesh(m.red, wheel),
    frame([-0.11, 0.108, 0], [1, 0, 0], [0, 0, -1]),
    0,
    0,
    [
      [-0.004, 0.006],
      [0.002, 0.0055],
      [0.004, 0],
    ],
    10,
  );
  return { column, wheel };
}

function pedals(build: Build, m: Materials, rig: Rig) {
  const joints = [-1, 1].map(() => rig.joint([0, -0.4, -0.85], [1, 0, 0], null, [0, 0, 1]));
  for (const seat of [-SEAT, SEAT]) {
    joints.forEach((joint, i) => {
      const x = seat + (i ? 0.085 : -0.085);
      build.mesh(m.shade, joint).pipe(
        [
          [x, -0.16, -0.06],
          [x, -0.04, -0.01],
          [x, 0, 0],
        ],
        0.009,
        8,
      );
      const plateAt = frame([x, 0.012, 0.012], [1, 0, 0], [0, 0.94, -0.34]);
      plate(
        build.mesh(m.shade, joint),
        plateAt,
        [
          [-0.036, -0.055],
          [0.036, -0.055],
          [0.042, 0.04],
          [0.028, 0.056],
          [-0.028, 0.056],
          [-0.042, 0.04],
        ],
        0,
        0.012,
      );
      for (let k = 0; k < 5; k++)
        plate(
          build.mesh(m.black, joint),
          plateAt,
          rect(0, -0.038 + k * 0.019, 0.066, 0.007),
          0.003,
          0.003,
        );
    });
  }
  return joints;
}

export function createControls(build: Build, m: Materials, rig: Rig, f: Frame) {
  const yokes = [yoke(build, m, rig, -SEAT), yoke(build, m, rig, SEAT)];
  for (const x of [-SEAT, SEAT]) {
    const boot = frame([x, COLUMN.y, COLUMN.panel], f.right, f.up);
    turned(build.mesh(m.bezel), boot, 0, 0, [
      [-0.004, 0.032],
      [0.012, 0.028],
      [0.016, 0.02],
      [0.01, 0.0142],
    ]);
  }
  const [left, right] = pedals(build, m, rig) as [
    ReturnType<Rig["joint"]>,
    ReturnType<Rig["joint"]>,
  ];

  // Plungers: throttle, mixture, carburettor heat.
  const plunger = (a: number, body: Materials["black"], r: number, ribs: number, name: string) => {
    const at = f.at(a, PLUNGERS.b, 0);
    const joint = rig.joint(at, [1, 0, 0], null, f.out);
    knob(
      build.mesh(body, joint),
      build.mesh(m.metal, joint),
      frame([0, 0, 0], f.right, f.up),
      0,
      0,
      r,
      0.028,
      ribs,
    );
    turned(
      build.mesh(m.metal),
      f,
      a,
      PLUNGERS.b,
      [
        [0, 0.0125],
        [0.007, 0.011],
        [0.008, 0.005],
      ],
      6,
    );
    label(build.mesh(m.white, rig.root, "day"), f, name, a, PLUNGERS.b + 0.034, 0.0065);
    label(build.mesh(m.whiteNight, rig.root, "night"), f, name, a, PLUNGERS.b + 0.034, 0.0065);
    return joint;
  };
  const carb = plunger(PLUNGERS.carb, m.gloss, 0.014, 0, "CARB HEAT");
  const throttle = plunger(PLUNGERS.throttle, m.black, 0.022, 0, "THROTTLE");
  const mixture = plunger(PLUNGERS.mixture, m.red, 0.018, 12, "MIXTURE");

  // Flap lever in its slot.
  const { a, top, travel } = FLAP;
  plate(build.mesh(m.black), f, rect(a, top - travel / 2, 0.009, travel + 0.022), 0.0012, 0.002);
  ["UP", "10", "20", "30"].forEach((text, i) => {
    const b = top - (i / 3) * travel;
    label(build.mesh(m.white, rig.root, "day"), f, text, a - 0.022, b, 0.0062);
    label(build.mesh(m.whiteNight, rig.root, "night"), f, text, a - 0.022, b, 0.0062);
  });
  label(build.mesh(m.white, rig.root, "day"), f, "FLAPS", a, top + 0.02, 0.0068);
  label(build.mesh(m.whiteNight, rig.root, "night"), f, "FLAPS", a, top + 0.02, 0.0068);
  const flap = rig.joint(f.at(a, top, 0), [1, 0, 0], null, f.up);
  const own = frame([0, 0, 0], f.right, f.up);
  plate(build.mesh(m.metal, flap), own, rect(0, 0, 0.006, 0.005), 0.022, 0.02);
  plate(
    build.mesh(m.card, flap),
    own,
    [
      [-0.006, -0.008],
      [0.03, -0.006],
      [0.034, 0],
      [0.03, 0.006],
      [-0.006, 0.008],
    ],
    0.033,
    0.012,
  );

  // The console between the seats, with the trim wheel let into it.
  build.mesh(m.panel).box([0, -0.34, -0.5], [0.062, 0.1, 0.13], 0.018);
  build.mesh(m.panel).box([0, -0.5, -0.46], [0.05, 0.06, 0.1], 0.012);
  build.mesh(m.black).box([0, -0.238, -0.45], [0.026, 0.004, 0.078], 0.002);
  const trim = rig.joint([0, -0.287, -0.45], [1, 0, 0]);
  const rubber = build.mesh(m.hide, trim);
  rubber.lathe(
    [
      [-0.011, 0.02],
      [-0.011, 0.068],
      [-0.006, 0.072],
      [0.006, 0.072],
      [0.011, 0.068],
      [0.011, 0.02],
    ],
    36,
    [0, 0, 0],
    "x",
  );
  for (let i = 0; i < 30; i++) {
    const t = (i / 30) * Math.PI * 2;
    build
      .mesh(i === 0 ? m.card : m.gloss, trim)
      .box([0, Math.sin(t) * 0.0725, Math.cos(t) * 0.0725], [0.0115, 0.0024, 0.0024]);
  }
  const onTop = frame([0, -0.234, -0.45], [1, 0, 0], [0, 0, -1]);
  label(build.mesh(m.white), onTop, "NOSE DN", -0.043, 0.06, 0.0055);
  label(build.mesh(m.white), onTop, "TRIM", -0.042, 0, 0.0075);
  label(build.mesh(m.white), onTop, "NOSE UP", -0.043, -0.06, 0.0055);
  // Fuel selector on the floor.
  const floor = frame([0, FLOOR, -0.27], [1, 0, 0], [0, 0, -1]);
  turned(build.mesh(m.metal), floor, 0, 0, [
    [0, 0.055],
    [0.008, 0.05],
    [0.01, 0],
  ]);
  plate(
    build.mesh(m.red),
    floor,
    [
      [-0.012, -0.02],
      [0.012, -0.02],
      [0.004, 0.045],
      [-0.004, 0.045],
    ],
    0.028,
    0.016,
  );
  label(build.mesh(m.black), floor, "BOTH", 0, 0.035, 0.009, 0.0108);

  // The parking brake: a handle on a rod under the panel's edge, pulled out when it is set.
  build.mesh(m.panel).box(f.at(BRAKE.a, BRAKE.b, -0.012), [0.024, 0.017, 0.014], 0.004);
  const brake = rig.joint(f.at(BRAKE.a, BRAKE.b, 0), [1, 0, 0], null, f.out);
  build.mesh(m.metal, brake).pipe([own.at(0, 0, -0.02), own.at(0, 0, 0.03)], 0.005, 6);
  build.mesh(m.red, brake).pipe([own.at(-0.03, 0, 0.034), own.at(0.03, 0, 0.034)], 0.0095, 10);
  label(build.mesh(m.white, rig.root, "day"), f, "BRAKE", BRAKE.a, BRAKE.b + 0.034, 0.0068);
  label(build.mesh(m.whiteNight, rig.root, "night"), f, "BRAKE", BRAKE.a, BRAKE.b + 0.034, 0.0068);

  let wound = 0;
  let begun = false;
  return {
    update(craft: Craft): void {
      const { dt } = craft;
      for (let i = 0; i < yokes.length; i++) {
        const { column, wheel } = yokes[i]!;
        column.shift = craft.pull * 0.055;
        wheel.angle = -craft.roll * 0.95;
      }
      left.shift = craft.rudder * 0.045;
      right.shift = -craft.rudder * 0.045;
      // Pushed in is full.
      throttle.shift = (1 - craft.power) * 0.05;
      // Leaned a little with height, and carburettor heat at idle in the air, as a pilot would.
      mixture.shift = Math.min(0.025, Math.max(0, craft.position[1]! - 900) * 0.000_02);
      const idle = craft.power < 0.2 && craft.height > 30;
      carb.shift = begun ? lagged(carb.shift, idle ? 0.03 : 0, 0.3, dt) : idle ? 0.03 : 0;
      flap.shift = begun
        ? lagged(flap.shift, -craft.flaps * travel, 0.15, dt)
        : -craft.flaps * travel;
      const set = craft.brake ? BRAKE.travel : 0;
      brake.shift = begun ? lagged(brake.shift, set, 0.08, dt) : set;
      // The wheel is wound after the stick, slowly.
      wound = begun ? lagged(wound, craft.pull * 2.5, 1.5, dt) : craft.pull * 2.5;
      trim.angle = wound;
      begun = true;
    },
  };
}
