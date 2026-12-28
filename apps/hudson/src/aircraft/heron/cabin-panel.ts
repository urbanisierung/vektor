/** The Heron's panel: cream enamel, a crackle black plate for flying, engine gauges, radio, map and lamps. */
import { Flag, Plane } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import { lampsLit } from "../craft";
import type { Making } from "../index";
import { createCompass, createInstruments, DIALS, HOLE } from "../cockpit/instruments";
import { createMap, MAP_HEIGHT, MAP_WIDTH } from "../cockpit/gps";
import {
  type Build,
  frame,
  type Frame,
  ignition,
  knob,
  label,
  plate,
  rect,
  screw,
  switched,
  toggle,
  turned,
} from "../cockpit/panel";
import { type Cut, polygon, steps } from "../shape";
import type { Rig } from "../rig";
import { SURFACES } from "../../surfaces";
import type { Materials } from "./cabin-materials";
import { PANEL } from "./shape";

const [LOW, BACK] = PANEL.bottom;
const [HIGH, FORE] = PANEL.top;
/** Half the height of the face. */
const HALF = Math.hypot(HIGH - LOW, FORE - BACK) / 2;
export const panelFrame = (): Frame =>
  frame([0, (LOW + HIGH) / 2, (BACK + FORE) / 2], [1, 0, 0], [0, HIGH - LOW, FORE - BACK]);

/** On the panel: the key, and the switch of the lamps. */
export const KEY_AT = [-0.432, -0.13] as const;
export const LAND_AT = [-0.246, -0.13] as const;

const R = 0.048;
const SMALL = 0.029;
export const HERON_DIALS = [
  DIALS.airspeed([-0.412, 0.138], R),
  DIALS.horizon([-0.297, 0.138], R),
  DIALS.altimeter([-0.182, 0.138], R),
  DIALS.turn([-0.412, 0.025], R),
  DIALS.heading([-0.297, 0.025], R),
  DIALS.vsi([-0.182, 0.025], R),
  DIALS.rpm([0.138, 0.14], R),
  DIALS.clock([0.245, 0.142], SMALL),
  DIALS.gauge("amps", (s) => s.amps, [0.245, 0.064], SMALL),
  DIALS.gauge("oilTemperature", (s) => s.oilTemperature, [0.112, 0.022], SMALL),
  DIALS.gauge("oilPressure", (s) => s.oilPressure, [0.18, 0.022], SMALL),
  DIALS.gauge("fuel", (s) => s.fuel, [0.248, -0.012], SMALL, "FRONT"),
  DIALS.gauge("fuel", (s) => s.fuel, [0.314, -0.012], SMALL, "REAR"),
];

/** Slow on the water the water rudders are down, as outside. */
export const rudderDown = ({ flags, airspeed }: Making["craft"]): boolean =>
  (flags & Flag.floats) !== 0 && airspeed < 9;

export function createPanel(making: Making, build: Build, m: Materials) {
  const { rig, engine, textures, cover } = making;
  const f = panelFrame();
  /** White on black, lit from behind at night. */
  const white = (text: string, a: number, b: number, size: number, d = 0.0008): void => {
    label(build.mesh(m.white, rig.root, "day"), f, text, a, b, size, d);
    label(build.mesh(m.whiteNight, rig.root, "night"), f, text, a, b, size, d);
  };
  /** Black on the cream enamel. */
  const ink = (text: string, a: number, b: number, size = 0.0075, d = 0.0008): void =>
    label(build.mesh(m.black), f, text, a, b, size, d);
  const screws = (list: readonly (readonly [number, number])[], d = 0, r = 0.0045): void => {
    for (const [a, b] of list)
      screw(build.mesh(m.metal), build.mesh(m.black), f, a, b, a * 70 + b * 90, r, d);
  };

  const along = (p: V3): number =>
    (p[1] - (LOW + HIGH) / 2) * f.up[1] + (p[2] - (BACK + FORE) / 2) * f.up[2];
  const holes: Cut[] = HERON_DIALS.map(
    ({ at, radius }) =>
      (p: V3): number =>
        Math.hypot(p[0] - at[0], along(p) - at[1]) - radius - HOLE,
  );
  const within = (points: [number, number][], round: number): Cut => {
    const d = polygon(points, round);
    return (p) => -d(p[0], along(p));
  };
  const face = (material: Materials["cream"], keep: Cut, d: number): void => {
    build
      .skin(material)
      .patch((a, b) => f.at(a, b, d), steps(-PANEL.half, PANEL.half, 52), steps(-HALF, HALF, 24), {
        keep: [keep, ...holes],
      });
  };
  face(m.cream, within(rect(0, 0, PANEL.half * 2, HALF * 2), 0.05), 0);
  const flying = rect(-0.297, 0.081, 0.36, 0.248);
  face(m.crackle, within(flying, 0.035), 0.0016);
  screws(
    flying.map(([a, b]) => [a + (a < -0.3 ? 0.013 : -0.013), b + (b < 0.06 ? 0.013 : -0.013)]),
    0.0016,
  );
  screws([
    [-0.475, -0.19],
    [-0.15, -0.195],
    [0.15, -0.195],
    [0.475, -0.19],
    [-0.475, 0.19],
    [0.475, 0.19],
    [0.075, 0.19],
  ]);
  // Its rolled edge below.
  build
    .mesh(m.moulding)
    .pipe(
      [
        f.at(-0.5, -HALF + 0.05),
        f.at(-0.485, -HALF + 0.015),
        f.at(-0.45, -HALF - 0.002),
        f.at(0.45, -HALF - 0.002),
        f.at(0.485, -HALF + 0.015),
        f.at(0.5, -HALF + 0.05),
      ],
      0.014,
      9,
    );

  const instruments = createInstruments({ build, rig, materials: m }, f, HERON_DIALS);
  const compass = createCompass({ build, rig, materials: m }, [0, 0.662, -0.61]);
  build.mesh(m.metal).pipe(
    [
      [0, 0.69, -0.61],
      [0, 0.745, -0.6],
    ],
    0.006,
    8,
  );

  const lampList = [
    ["VOLTS", m.lampAmber, (): boolean => instruments.readings.amps < 0],
    ["OIL", m.lampRed, (): boolean => instruments.readings.oilPressure < 1],
    ["FUEL", m.lampAmber, (): boolean => instruments.readings.fuel < 0.15],
    ["STALL", m.lampRed, (): boolean => making.craft.floats[Plane.stall]! >= 0.7],
    ["WTR RUD", m.lampGreen, (): boolean => rudderDown(making.craft)],
    ["ON WATER", m.lampGreen, (): boolean => (making.craft.flags & Flag.floats) !== 0],
  ] as const;
  const lamps = lampList.map(([name, on, lit], i) => {
    const [a, b] = [-0.012 + (i % 3) * 0.056 + 0.0, -0.06 - Math.floor(i / 3) * 0.05];
    plate(build.mesh(m.bezel), f, rect(a, b, 0.03, 0.022), 0.005, 0.006);
    const bulbs = [m.lampOff, on].map((material) => {
      const joint = rig.joint(f.at(a, b, 0.0062), f.out);
      plate(
        build.mesh(material, joint),
        frame([0, 0, 0], f.right, f.up),
        rect(0, 0, 0.022, 0.015),
        0,
        0.001,
      );
      return joint;
    });
    ink(name, a, b - 0.0195, 0.0068);
    return { bulbs, lit };
  });

  // Map and radio in their black boxes.
  const [w, h] = [0.116, (0.116 * MAP_HEIGHT) / MAP_WIDTH];
  const at = { a: 0.412, b: 0.115 };
  plate(build.mesh(m.crackle), f, rect(at.a, at.b - 0.004, w + 0.022, h + 0.034), 0.012, 0.012);
  for (const [material, shown] of [
    [m.screen, "day"],
    [m.screenNight, "night"],
  ] as const)
    build
      .skin(material, rig.root, shown)
      .patch((s, t) => f.at(at.a + s * w, at.b + t * h, 0.0128), [-0.5, 0.5], [-0.5, 0.5], {
        uv: (s, t) => [((s + 0.5) * MAP_WIDTH) / 1024, ((0.5 - t) * MAP_HEIGHT) / 1024],
      });
  for (let i = 0; i < 4; i++)
    plate(
      build.mesh(m.black),
      f,
      rect(at.a - 0.042 + i * 0.028, at.b - h / 2 - 0.011, 0.017, 0.007),
      0.0138,
      0.002,
    );
  const radio = { a: 0.412, b: 0.012 };
  plate(build.mesh(m.crackle), f, rect(radio.a, radio.b, 0.138, 0.054), 0.008, 0.008);
  plate(build.mesh(m.gloss), f, rect(radio.a, radio.b + 0.008, 0.1, 0.022), 0.0088, 0.001);
  label(build.mesh(m.digits), f, "122.80  118.30", radio.a, radio.b + 0.008, 0.0095, 0.0092);
  white("COM", radio.a, radio.b - 0.015, 0.0075, 0.0086);
  for (const side of [-1, 1])
    knob(
      build.mesh(m.gloss),
      build.mesh(m.metal),
      f,
      radio.a + side * 0.046,
      radio.b - 0.012,
      0.01,
      0.02,
      10,
    );
  const map = cover
    ? createMap(engine.context.device.queue, textures.albedo, SURFACES["gps"]!, cover)
    : null;

  const { key, land } = switches(making.rig, build, m, f, ink);
  placards(build, m, f, ink, white, screws);

  return {
    frame: f,
    ink,
    white,
    update(): void {
      const { craft } = making;
      instruments.update(craft);
      compass.update(craft.heading, craft.dt);
      key.set((craft.flags & Flag.engine) !== 0, craft.dt);
      land.set(lampsLit(craft));
      for (let i = 0; i < lamps.length; i++) {
        const { bulbs, lit } = lamps[i]!;
        const on = lit();
        bulbs[0]!.visible = !on;
        bulbs[1]!.visible = on;
      }
      map?.update(craft.time, craft.position[0]!, craft.position[2]!, craft.heading);
    },
  };
}

type Text = (text: string, a: number, b: number, size: number, d?: number) => void;

function switches(rig: Rig, build: Build, m: Materials, f: Frame, ink: Text) {
  const b = -0.13;
  // Magneto switch with its key and tag.
  turned(build.mesh(m.brass), f, -0.432, b, [
    [0, 0.023],
    [0.005, 0.021],
    [0.007, 0.009],
    [0.012, 0.008],
    [0.013, 0],
  ]);
  const key = ignition(rig, f, KEY_AT[0], KEY_AT[1], (on, own) =>
    plate(build.mesh(m.metal, on), own, rect(0, 0, 0.006, 0.019), 0.024, 0.022),
  );
  build
    .mesh(m.metal)
    .pipe(
      [
        f.at(-0.432, b - 0.009, 0.032),
        f.at(-0.428, b - 0.03, 0.03),
        f.at(-0.432, b - 0.043, 0.022),
      ],
      0.0013,
      5,
    );
  plate(build.mesh(m.tartan), f, rect(-0.432, b - 0.058, 0.018, 0.032), 0.024, 0.004);
  ["OFF", "R", "L", "BOTH"].forEach((text, i) => {
    const t = (-60 + i * 40) * (Math.PI / 180);
    ink(text, -0.432 + Math.sin(t) * 0.037, b + Math.cos(t) * 0.033, 0.0066);
  });
  ["MASTER", "PUMP", "BCN", "LAND", "NAV", "STRB"].forEach((name, i) => {
    const a = -0.36 + i * 0.038;
    if (name !== "LAND") toggle(build.mesh(m.metal), f, a, b, i !== 2);
    ink(name, a, b - 0.027, 0.0068);
  });
  const land = switched(build, rig, m.metal, f, ...LAND_AT);
  plate(build.mesh(m.black), f, rect(-0.265, b + 0.026, 0.22, 0.002), 0.001, 0.001);
  for (const [a, name, material, r] of [
    [-0.115, "STARTER", m.red, 0.012],
    [-0.065, "PRIMER", m.brass, 0.016],
  ] as const) {
    knob(build.mesh(material), build.mesh(m.metal), f, a, b, r, 0.024, 8);
    ink(name, a, b - 0.03, 0.0068);
  }
  ["FLAP", "INST", "RADIO", "GPS", "PITOT"].forEach((name, i) => {
    const a = -0.355 + i * 0.045;
    turned(
      build.mesh(m.metal),
      f,
      a,
      -0.183,
      [
        [0, 0.008],
        [0.003, 0.0075],
        [0.0035, 0.005],
      ],
      8,
    );
    turned(
      build.mesh(m.black),
      f,
      a,
      -0.183,
      [
        [0.003, 0.0052],
        [0.011, 0.0048],
        [0.0125, 0],
      ],
      8,
    );
    ink(name, a + 0.022, -0.183, 0.0052);
  });
  for (const [a, name] of [
    [0.33, "HEAT"],
    [0.4, "CARB HEAT"],
    [0.47, "AIR"],
  ] as const) {
    knob(build.mesh(m.gloss), build.mesh(m.metal), f, a, -0.165, 0.013, 0.026);
    ink(name, a, -0.196, 0.0068);
  }
  return { key, land };
}

function placards(
  build: Build,
  m: Materials,
  f: Frame,
  ink: Text,
  white: Text,
  screws: (list: readonly (readonly [number, number])[], d?: number, r?: number) => void,
): void {
  // The maker's plate.
  const [a, b] = [0.4, -0.058];
  plate(build.mesh(m.brass), f, rect(a, b, 0.142, 0.054), 0.004, 0.004);
  ink("HERON", a, b + 0.012, 0.015, 0.0048);
  ink("MARSH AND QUILL AIRWORKS", a, b - 0.006, 0.0058, 0.0048);
  ink("HN-472    NO. 58", a, b - 0.018, 0.0066, 0.0048);
  screws(
    [
      [a - 0.063, b + 0.019],
      [a + 0.063, b + 0.019],
    ],
    0.0042,
    0.0028,
  );
  plate(build.mesh(m.black), f, rect(0.215, -0.175, 0.17, 0.042), 0.0015, 0.0015);
  white("WATER RUDDERS UP FOR", 0.215, -0.167, 0.0078, 0.0026);
  white("TAKE-OFF AND LANDING", 0.215, -0.182, 0.0078, 0.0026);
  plate(build.mesh(m.black), f, rect(0.2, -0.135, 0.14, 0.022), 0.0015, 0.0015);
  white("NEVER EXCEED 140 KT", 0.2, -0.135, 0.0078, 0.0026);
}
