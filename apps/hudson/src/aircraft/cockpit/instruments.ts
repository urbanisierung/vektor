/**
 * Round instruments from a short description: a cockpit lists its dials, `createInstruments` makes bezels, recessed
 * faces, hands, cards and glass, and moves them by the sim's numbers. Holes in the panel: `radius + HOLE`.
 */
import type { MaterialId } from "@vektor/engine";
import { Plane } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import type { Craft } from "../craft";
import type { Joint, Rig } from "../rig";
import { type Face, FACES } from "./faces";
import { about, type Build, disc, type Frame, label, plate, screw, turned } from "./panel";
import { altimeterHands, compassStep, lagged, needleAngle, SCALES, STANDARD_RATE } from "./scales";

export const HOLE = 0.0012;
/** Depth of the face behind the panel. */
const SUNK = 0.009;
const TURN = Math.PI * 2;
const KNOTS = 1.943_84;
const FEET = 3.280_84;

/** What the dials show, read once a frame. */
export interface Readings {
  knots: number;
  feet: number;
  /** Feet per minute. */
  climb: number;
  /** Degrees per second. */
  turn: number;
  ball: number;
  heading: number;
  bank: number;
  pitch: number;
  rpm: number;
  oilTemperature: number;
  oilPressure: number;
  fuel: number;
  amps: number;
  hour: number;
  readonly hands: Float64Array;
}
export const createReadings = (): Readings => ({
  knots: 0,
  feet: 0,
  climb: 0,
  turn: 0,
  ball: 0,
  heading: 0,
  bank: 0,
  pitch: 0,
  rpm: 0,
  oilTemperature: 0,
  oilPressure: 0,
  fuel: 0,
  amps: 0,
  hour: 0,
  hands: new Float64Array(3),
});
export function readInstruments(r: Readings, craft: Craft): void {
  const { floats } = craft;
  r.knots = floats[Plane.indicated]! * KNOTS;
  r.feet = craft.position[1]! * FEET;
  r.climb = floats[Plane.climb]! * FEET * 60;
  r.turn = (floats[Plane.turnRate]! * 180) / Math.PI;
  r.ball = floats[Plane.ball]!;
  r.heading = craft.heading;
  r.bank = craft.bank;
  r.pitch = craft.pitch;
  r.rpm = craft.turns * 60;
  r.oilTemperature = floats[Plane.oilTemperature]!;
  r.oilPressure = floats[Plane.oilPressure]!;
  r.fuel = floats[Plane.fuel]!;
  // The alternator charges above idle; below it the battery carries the load.
  r.amps = craft.turns > 14 ? 4 : -7;
  r.hour = craft.weather.hour;
  altimeterHands(r.hands, r.feet);
}

type Colour = "white" | "red" | "orange";
export interface Hand {
  /** Radians clockwise from twelve. */
  angle: (r: Readings) => number;
  /** In shares of the dial's radius. */
  length: number;
  width: number;
  tail?: number;
  colour?: Colour;
  /** Seconds. */
  lag?: number;
}
export interface Dial {
  face: Face;
  /** In the panel's frame, metres. */
  at: readonly [number, number];
  radius: number;
  hands?: readonly Hand[];
  /** The face itself turns, anticlockwise by these radians. */
  card?: (r: Readings) => number;
  /** More than hands: the horizon's ball, the turn coordinator. */
  kind?: "horizon" | "turn";
  /** Printed under the dial. */
  name?: string;
}

const hand = (
  scale: keyof typeof SCALES,
  value: (r: Readings) => number,
  length = 0.78,
  lag = 0.12,
): Hand => ({
  angle: (r) => needleAngle(SCALES[scale], value(r)),
  length,
  width: 0.075,
  tail: 0.22,
  lag,
});

/** The descriptions of the usual instruments; a cockpit says where and how big. */
export const DIALS = {
  airspeed: (at: Dial["at"], radius: number): Dial => ({
    face: "airspeed",
    at,
    radius,
    hands: [hand("airspeed", (r) => r.knots)],
  }),
  horizon: (at: Dial["at"], radius: number): Dial => ({
    face: "horizon",
    at,
    radius,
    kind: "horizon",
  }),
  altimeter: (at: Dial["at"], radius: number): Dial => ({
    face: "altimeter",
    at,
    radius,
    hands: [
      { angle: (r) => r.hands[2]!, length: 0.86, width: 0.026, lag: 0.3 },
      { angle: (r) => r.hands[1]!, length: 0.5, width: 0.13, tail: 0.15, lag: 0.3 },
      { angle: (r) => r.hands[0]!, length: 0.8, width: 0.065, tail: 0.22, lag: 0.3 },
    ],
  }),
  turn: (at: Dial["at"], radius: number): Dial => ({ face: "turn", at, radius, kind: "turn" }),
  heading: (at: Dial["at"], radius: number): Dial => ({
    face: "heading",
    at,
    radius,
    card: (r) => r.heading,
  }),
  vsi: (at: Dial["at"], radius: number): Dial => ({
    face: "vsi",
    at,
    radius,
    hands: [hand("vsi", (r) => r.climb, 0.76, 0.7)],
  }),
  rpm: (at: Dial["at"], radius: number): Dial => ({
    face: "rpm",
    at,
    radius,
    hands: [hand("rpm", (r) => r.rpm, 0.76, 0.25)],
  }),
  clock: (at: Dial["at"], radius: number): Dial => ({
    face: "clock",
    at,
    radius,
    hands: [
      { angle: (r) => needleAngle(SCALES.hours, r.hour % 12), length: 0.5, width: 0.11, tail: 0.1 },
      { angle: (r) => (r.hour % 1) * TURN, length: 0.76, width: 0.075, tail: 0.12 },
    ],
  }),
  gauge: (
    face: "fuel" | "oilTemperature" | "oilPressure" | "amps",
    value: (r: Readings) => number,
    at: Dial["at"],
    radius: number,
    name?: string,
  ): Dial => ({
    face,
    at,
    radius,
    hands: [hand(face, value, 0.74, 0.5)],
    ...(name !== undefined && { name }),
  }),
};

export interface InstrumentMaterials {
  /** The sheet of faces, by day and lit. */
  face: MaterialId;
  faceNight: MaterialId;
  white: MaterialId;
  whiteNight: MaterialId;
  red: MaterialId;
  orange: MaterialId;
  orangeNight: MaterialId;
  bezel: MaterialId;
  metal: MaterialId;
  black: MaterialId;
  glass: MaterialId;
}

/** UVs of a disc within a square of the sheet; canvas rows run down. */
const cell =
  (face: Face) =>
  (x: number, y: number): readonly [number, number] => {
    const i = FACES[face];
    return [((i % 4) + 0.5 + x * 0.496) / 4, (Math.floor(i / 4) + 0.5 - y * 0.496) / 4];
  };

interface Moving {
  joint: Joint;
  angle: (r: Readings) => number;
  lag: number;
  shown: number;
  /** +1: `angle` is anticlockwise; -1: clockwise. */
  sense: number;
  /** Radians of tremble when the engine runs hard. */
  tremble: number;
}

export function createInstruments(
  { build, rig, materials: m }: { build: Build; rig: Rig; materials: InstrumentMaterials },
  f: Frame,
  dials: readonly Dial[],
) {
  const readings = createReadings();
  const moving: Moving[] = [];
  let ballJoint: Joint | null = null;
  let begun = false;

  /** A joint that turns in the panel's plane at (a, b, d), and the frame of the meshes on it. */
  const spindle = (a: number, b: number, d: number): [Joint, Frame] => [
    rig.joint(f.at(a, b, d), f.out),
    about(f, [0, 0, 0]),
  ];
  const day = [m.white, m.orange] as const;
  const night = [m.whiteNight, m.orangeNight] as const;
  const needle = (
    on: Joint,
    r: Frame,
    points: readonly (readonly [number, number])[],
    colour: Colour,
    d = 0,
  ): void => {
    if (colour === "red") {
      plate(build.mesh(m.red, on), r, points, d, 0.0008);
      return;
    }
    const i = colour === "white" ? 0 : 1;
    plate(build.mesh(day[i], on, "day"), r, points, d, 0.0008);
    plate(build.mesh(night[i], on, "night"), r, points, d, 0.0008);
  };

  for (const dial of dials) {
    const { at, radius: r, kind } = dial;
    const [a, b] = at;
    // The bezel and the well behind it.
    turned(
      build.mesh(m.bezel),
      f,
      a,
      b,
      [
        [-0.001, r + 0.0075],
        [0.0045, r + 0.0068],
        [0.0065, r + 0.0045],
        [0.0062, r + 0.0022],
        [0.002, r + 0.0004],
        [-SUNK - 0.004, r + 0.0004],
      ],
      r > 0.03 ? 28 : 22,
    );
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * TURN + TURN / 8;
      const far = r + 0.0085;
      screw(
        build.mesh(m.metal),
        build.mesh(m.black),
        f,
        a + Math.cos(t) * far,
        b + Math.sin(t) * far,
        i * 2.3 + a * 40,
        0.0033,
      );
    }
    if (dial.name) {
      label(build.mesh(m.white, rig.root, "day"), f, dial.name, a, b - r - 0.015, 0.0065);
      label(build.mesh(m.whiteNight, rig.root, "night"), f, dial.name, a, b - r - 0.015, 0.0065);
    }
    // The glass: only the crescent where it catches the light, or the whole face turns the colour of the sky.
    build.skin(m.glass).patch(
      (s, t) => {
        const wide = r * 0.11 * Math.sin(((t - 1.9) / 1.5) * Math.PI);
        const far = r * 0.86 + (s - 0.5) * wide;
        return f.at(a + Math.cos(t) * far, b + Math.sin(t) * far, 0.0028);
      },
      [0, 1],
      Array.from({ length: 13 }, (_, i) => 1.9 + (i / 12) * 1.5),
    );

    if (kind === "horizon") {
      // A ball behind the hole: whatever it does, the bezel clips it.
      const R = r * 1.16;
      const centre = f.at(a, b, -R - 0.004);
      const bank = rig.joint(centre, f.out);
      const pitch = rig.joint([0, 0, 0], f.right, bank);
      const local = about(f, [0, 0, 0]);
      const uv = cell("horizon");
      for (const [material, shown] of [
        [m.face, "day"],
        [m.faceNight, "night"],
      ] as const)
        build.skin(material, pitch, shown).patch(
          (lon, lat) =>
            local.at(
              R * Math.cos(lat) * Math.sin(lon),
              R * Math.sin(lat),
              R * Math.cos(lat) * Math.cos(lon),
            ),
          Array.from({ length: 25 }, (_, i) => -Math.PI / 2 + (i / 24) * Math.PI),
          Array.from({ length: 25 }, (_, i) => -Math.PI / 2 + (i / 24) * Math.PI),
          { uv: (lon, lat) => uv((lon / Math.PI) * 2, (lat / Math.PI) * 2) },
        );
      moving.push(
        { joint: bank, angle: (s) => s.bank, lag: 0.08, shown: 0, sense: 1, tremble: 0 },
        { joint: pitch, angle: (s) => s.pitch, lag: 0.08, shown: 0, sense: 1, tremble: 0.001 },
      );
      // The sky pointer turns with the ball; the scale and the little aircraft stand.
      const [pointer, own] = spindle(a, b, -0.0025);
      needle(
        pointer,
        own,
        [
          [-0.0035, r * 0.68],
          [0.0035, r * 0.68],
          [0, r * 0.82],
        ],
        "orange",
      );
      moving.push({
        joint: pointer,
        angle: (s) => s.bank,
        lag: 0.08,
        shown: 0,
        sense: 1,
        tremble: 0,
      });
      disc(build.skin(m.black), f, a, b, -0.0035, r, undefined, 40, r * 0.84);
      for (const deg of [-90, -60, -30, -20, -10, 0, 10, 20, 30, 60, 90]) {
        const t = (deg * Math.PI) / 180;
        const [s, c] = [Math.sin(t), Math.cos(t)];
        const w = deg % 30 === 0 ? 0.0018 : 0.0009;
        const from = r * (deg % 30 === 0 ? 0.85 : 0.9);
        needle(
          rig.root,
          f,
          [
            [a + s * from - c * w, b + c * from + s * w],
            [a + s * from + c * w, b + c * from - s * w],
            [a + s * r * 0.98 + c * w, b + c * r * 0.98 - s * w],
            [a + s * r * 0.98 - c * w, b + c * r * 0.98 + s * w],
          ],
          "white",
          -0.0028,
        );
      }
      for (const side of [-1, 1]) {
        const wing: [number, number][] = [
          [a + side * r * 0.22, b - 0.0016],
          [a + side * r * 0.66, b - 0.0016],
          [a + side * r * 0.66, b + 0.0016],
          [a + side * r * 0.22, b + 0.0016],
        ];
        needle(rig.root, f, wing, "orange", -0.001);
      }
      needle(
        rig.root,
        f,
        [
          [a - 0.0026, b],
          [a, b - 0.0026],
          [a + 0.0026, b],
          [a, b + 0.0026],
        ],
        "orange",
        -0.001,
      );
      continue;
    }

    if (dial.card) {
      const [card, own] = spindle(a, b, -SUNK + 0.001);
      disc(build.skin(m.face, card, "day"), own, 0, 0, 0, r, cell(dial.face));
      disc(build.skin(m.faceNight, card, "night"), own, 0, 0, 0, r, cell(dial.face));
      moving.push({ joint: card, angle: dial.card, lag: 0.15, shown: 0, sense: 1, tremble: 0.002 });
      // The lubber line and a little aircraft, fixed on the glass.
      needle(
        rig.root,
        f,
        [
          [a - 0.0025, b + r],
          [a + 0.0025, b + r],
          [a, b + r * 0.82],
        ],
        "orange",
        -0.001,
      );
      for (const [x0, y0, x1, y1] of [
        [-0.05, -0.4, 0.05, 0.42],
        [-0.42, -0.04, 0.42, 0.08],
        [-0.18, -0.36, 0.18, -0.28],
      ] as const)
        needle(
          rig.root,
          f,
          [
            [a + x0 * r, b + y0 * r],
            [a + x1 * r, b + y0 * r],
            [a + x1 * r, b + y1 * r],
            [a + x0 * r, b + y1 * r],
          ],
          "orange",
          -0.0015,
        );
      continue;
    }

    disc(build.skin(m.face, rig.root, "day"), f, a, b, -SUNK, r, cell(dial.face));
    disc(build.skin(m.faceNight, rig.root, "night"), f, a, b, -SUNK, r, cell(dial.face));

    if (kind === "turn") {
      const [wings, own] = spindle(a, b, -0.004);
      needle(
        wings,
        own,
        [
          [-r * 0.66, -0.0014],
          [r * 0.66, -0.0014],
          [r * 0.66, 0.0012],
          [-r * 0.66, 0.0012],
        ],
        "white",
      );
      needle(
        wings,
        own,
        [
          [-0.0016, 0],
          [0.0016, 0],
          [0.001, r * 0.3],
          [-0.001, r * 0.3],
        ],
        "white",
      );
      needle(
        wings,
        own,
        [
          [-r * 0.2, r * 0.14],
          [r * 0.2, r * 0.14],
          [r * 0.2, r * 0.19],
          [-r * 0.2, r * 0.19],
        ],
        "white",
      );
      turned(build.mesh(m.black, wings), own, 0, 0, [
        [0, 0.0055],
        [0.003, 0],
      ]);
      moving.push({
        joint: wings,
        angle: (s) =>
          needleAngle(
            SCALES.turn,
            Math.max(-2 * STANDARD_RATE, Math.min(2 * STANDARD_RATE, s.turn)),
          ),
        lag: 0.25,
        shown: 0,
        sense: -1,
        tremble: 0.006,
      });
      // The curved tube and its ball, which hangs from the middle of the curve.
      const R = r * 1.9;
      const low = b - r * 0.44;
      const span = 0.27;
      for (const [material, half, extra, d] of [
        [m.metal, 0.0066, 0.016, -SUNK + 0.001],
        [m.black, 0.0052, 0.002, -SUNK + 0.0018],
      ] as const) {
        const point = (k: number): [number, number] => {
          const t = ((k / 12) * 2 - 1) * (span + extra);
          return [a + Math.sin(t) * R, low + R - Math.cos(t) * R];
        };
        for (let i = 1; i <= 12; i++) {
          const [p, q] = [point(i - 1), point(i)];
          plate(
            build.mesh(material),
            f,
            [
              [p[0], p[1] - half],
              [q[0], q[1] - half],
              [q[0], q[1] + half],
              [p[0], p[1] + half],
            ],
            d,
            0.0006,
          );
        }
      }
      for (const x of [-0.0064, 0.0064])
        needle(
          rig.root,
          f,
          [
            [a + x - 0.0006, low - 0.007],
            [a + x + 0.0006, low - 0.007],
            [a + x + 0.0006, low + 0.007],
            [a + x - 0.0006, low + 0.007],
          ],
          "white",
          -0.0035,
        );
      ballJoint = rig.joint(f.at(a, low + R, -0.0048), f.out);
      turned(build.mesh(m.bezel, ballJoint), about(f, [0, 0, 0]), 0, -R, [
        [-0.001, 0.0048],
        [0.002, 0.0038],
        [0.0034, 0],
      ]);
      continue;
    }

    (dial.hands ?? []).forEach((h, i) => {
      const [joint, own] = spindle(a, b, -SUNK + 0.0025 + i * 0.0016);
      const length = r * h.length;
      const w = (r * h.width) / 2;
      const colour = h.colour ?? "white";
      needle(
        joint,
        own,
        [
          [-w, 0],
          [w, 0],
          [w * 0.55, length * 0.8],
          [0, length],
          [-w * 0.55, length * 0.8],
        ],
        colour,
      );
      if (h.tail) {
        const back = -r * h.tail;
        plate(
          build.mesh(m.black, joint),
          own,
          [
            [-w * 1.4, back],
            [w * 1.4, back],
            [w * 0.7, 0],
            [-w * 0.7, 0],
          ],
          0,
          0.0008,
        );
      }
      moving.push({
        joint,
        angle: h.angle,
        lag: h.lag ?? 0.1,
        shown: 0,
        sense: -1,
        tremble: 0.004,
      });
    });
    turned(build.mesh(m.black), f, a, b, [
      [-SUNK, r * 0.09],
      [-0.003, r * 0.08],
      [-0.002, 0],
    ]);
  }

  let ball = 0;
  return {
    readings,
    update(craft: Craft): void {
      readInstruments(readings, craft);
      const { dt, time } = craft;
      const engine = craft.turns / 40;
      const shake = (engine * 0.5 + craft.floats[Plane.shake]! * 3) * (dt > 0 ? 1 : 0);
      for (let i = 0; i < moving.length; i++) {
        const n = moving[i]!;
        const target = n.angle(readings);
        const off = target - n.shown;
        // Angles that go round take the short way.
        const near = n.shown + off - TURN * Math.round(off / TURN);
        n.shown = begun ? lagged(n.shown, near, n.lag, dt) : target;
        n.joint.angle = n.sense * n.shown + Math.sin(time * 71 + i * 1.7) * n.tremble * shake;
      }
      ball = begun ? lagged(ball, readings.ball, 0.3, dt) : readings.ball;
      if (ballJoint) ballJoint.angle = ball * 0.24;
      begun = true;
    },
  };
}

/** The whiskey compass: a floating card seen through the front of its housing. */
export function createCompass(
  { build, rig, materials: m }: { build: Build; rig: Rig; materials: InstrumentMaterials },
  at: V3,
) {
  const [x, y, z] = at;
  const R = 0.03;
  const card = rig.joint(at, [0, 1, 0]);
  for (const [material, shown] of [
    [m.face, "day"],
    [m.faceNight, "night"],
  ] as const)
    build.skin(material, card, shown).patch(
      (a, h) => [Math.sin(a) * R, h, Math.cos(a) * R],
      Array.from({ length: 49 }, (_, i) => -Math.PI + (i / 48) * Math.PI * 2),
      [-0.012, 0.012],
      { uv: (a, h) => [a / (Math.PI * 2), 0.875 - (h / 0.024) * 0.245] },
    );
  const body = build.mesh(m.black);
  body.box([x, y + 0.021, z], [0.04, 0.008, 0.038], 0.006);
  body.box([x, y - 0.021, z], [0.04, 0.008, 0.038], 0.006);
  body.box([x, y, z - 0.036], [0.038, 0.016, 0.003]);
  for (const side of [-1, 1])
    body.box([x + side * 0.037, y, z - 0.004], [0.004, 0.016, 0.034], 0.002);
  const bright = build.mesh(m.metal);
  for (const side of [-1, 1])
    bright.pipe(
      [
        [x + side * 0.033, y - 0.013, z + 0.034],
        [x + side * 0.033, y + 0.013, z + 0.034],
      ],
      0.0025,
      6,
    );
  build.mesh(m.orange).box([x, y, z + R + 0.0035], [0.0007, 0.013, 0.0004]);
  const state = new Float64Array(2);
  let begun = false;
  return {
    update(heading: number, dt: number): void {
      if (!begun) state[0] = heading;
      begun = true;
      compassStep(state, heading, dt);
      card.angle = state[0]!;
    },
  };
}
