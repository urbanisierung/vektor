/** The Kite's panel: the standard six, engine gauges, switches, radios, the map and the warning lamps. */
import { Flag, Plane } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import { lampsLit } from "../craft";
import type { Making } from "../index";
import { createCompass, createInstruments, DIALS, HOLE } from "../cockpit/instruments";
import { createMap, MAP_HEIGHT, MAP_WIDTH } from "../cockpit/gps";
import {
  type Build,
  disc,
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
import { polygon, steps } from "../shape";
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
export const KEY_AT = [-0.452, -0.128] as const;
export const LAND_AT = [-0.174, -0.128] as const;

const RADIO = { a: 0.064, width: 0.152 };
const R = 0.04;
const SMALL = 0.025;

export const KITE_DIALS = [
  DIALS.airspeed([-0.372, 0.128], R),
  DIALS.horizon([-0.272, 0.128], R),
  DIALS.altimeter([-0.172, 0.128], R),
  DIALS.turn([-0.372, 0.028], R),
  DIALS.heading([-0.272, 0.028], R),
  DIALS.vsi([-0.172, 0.028], R),
  DIALS.rpm([-0.07, 0.028], R),
  DIALS.clock([-0.458, 0.128], SMALL),
  DIALS.gauge("amps", (s) => s.amps, [-0.458, 0.056], SMALL),
  DIALS.gauge("fuel", (s) => s.fuel, [-0.392, -0.05], SMALL, "LEFT"),
  DIALS.gauge("fuel", (s) => s.fuel, [-0.326, -0.05], SMALL, "RIGHT"),
  DIALS.gauge("oilTemperature", (s) => s.oilTemperature, [-0.218, -0.05], SMALL),
  DIALS.gauge("oilPressure", (s) => s.oilPressure, [-0.152, -0.05], SMALL),
];

export function createPanel(making: Making, build: Build, m: Materials) {
  const { rig, engine, textures, cover } = making;
  const f = panelFrame();
  const materials = { ...m };
  const engrave = (text: string, a: number, b: number, size = 0.0068, d?: number): void => {
    label(build.mesh(m.white, rig.root, "day"), f, text, a, b, size * 1.12, d);
    label(build.mesh(m.whiteNight, rig.root, "night"), f, text, a, b, size * 1.12, d);
  };
  const corners = (a: number, b: number, w: number, h: number, d: number, r = 0.0035): void => {
    for (const [i, x] of [-1, 1].entries())
      for (const [k, y] of [-1, 1].entries())
        screw(
          build.mesh(m.metal),
          build.mesh(m.black),
          f,
          a + (x * w) / 2,
          b + (y * h) / 2,
          i * 1.9 + k * 0.7 + a * 31,
          r,
          d,
        );
  };

  // The face, cut out for every dial.
  const outline = polygon(
    [
      [-PANEL.half, -HALF],
      [PANEL.half, -HALF],
      [PANEL.half, HALF],
      [-PANEL.half, HALF],
    ],
    0.06,
  );
  build
    .skin(m.panel)
    .patch((a, b) => f.at(a, b), steps(-PANEL.half, PANEL.half, 72), steps(-HALF, HALF, 32), {
      keep: [
        ([x, y, z]) =>
          -outline(x, (y - (LOW + HIGH) / 2) * f.up[1] + (z - (BACK + FORE) / 2) * f.up[2]),
        ...KITE_DIALS.map(({ at, radius }) => (p: V3): number => {
          const b = (p[1] - (LOW + HIGH) / 2) * f.up[1] + (p[2] - (BACK + FORE) / 2) * f.up[2];
          return Math.hypot(p[0] - at[0], b - at[1]) - radius - HOLE;
        }),
      ],
    });
  // Its rolled edge below and at the ends.
  build
    .mesh(m.hide)
    .pipe(
      [
        f.at(-PANEL.half + 0.002, HALF - 0.05),
        f.at(-PANEL.half + 0.002, -HALF + 0.05),
        f.at(-PANEL.half + 0.02, -HALF + 0.016),
        f.at(-PANEL.half + 0.055, -HALF),
        f.at(PANEL.half - 0.055, -HALF),
        f.at(PANEL.half - 0.02, -HALF + 0.016),
        f.at(PANEL.half - 0.002, -HALF + 0.05),
        f.at(PANEL.half - 0.002, HALF - 0.05),
      ],
      0.011,
      8,
    );
  corners(0, 0, PANEL.half * 2 - 0.05, HALF * 2 - 0.045, 0, 0.005);
  // The flight instruments' own plate.
  for (const b of [-0.022, 0.183]) {
    for (const a of [-0.422, -0.122])
      screw(build.mesh(m.metal), build.mesh(m.black), f, a, b, a * 70 + b * 90);
  }

  const instruments = createInstruments({ build, rig, materials }, f, KITE_DIALS);
  const compass = createCompass({ build, rig, materials }, [0, 0.605, -0.7]);
  // The post down the windscreen's middle that carries it.
  build.mesh(m.trim).pipe(
    [
      [0, PANEL.shield.y - 0.01, -1.0],
      [0, 0.56, -0.765],
      [0, 0.76, -0.56],
    ],
    0.008,
    10,
  );
  build.mesh(m.black).box([0, 0.605, -0.742], [0.012, 0.012, 0.016], 0.003);

  // Warning lamps.
  const lamps = [
    {
      name: "VOLTS",
      on: m.lampAmber,
      a: -0.088,
      b: 0.147,
      lit: (): boolean => instruments.readings.amps < 0,
    },
    {
      name: "OIL",
      on: m.lampRed,
      a: -0.052,
      b: 0.147,
      lit: (): boolean => instruments.readings.oilPressure < 1,
    },
    {
      name: "FUEL",
      on: m.lampAmber,
      a: -0.088,
      b: 0.108,
      lit: (): boolean => instruments.readings.fuel < 0.15,
    },
    {
      name: "STALL",
      on: m.lampRed,
      a: -0.052,
      b: 0.108,
      lit: (): boolean => making.craft.floats[Plane.stall]! >= 0.7,
    },
  ].map(({ name, on, a, b, lit }) => {
    plate(build.mesh(m.bezel), f, rect(a, b, 0.028, 0.019), 0.005, 0.006);
    const bulbs = [m.lampOff, on].map((material, i) => {
      // Both are one piece per lamp: they are switched, never built anew.
      const joint = rig.joint(f.at(a, b, 0.0058), f.out);
      plate(
        build.mesh(material, joint),
        frame([0, 0, 0], f.right, f.up),
        rect(0, 0, 0.022, 0.013),
        i * 0.0002,
        0.001,
      );
      return joint;
    }) as { visible: boolean }[];
    engrave(name, a, b - 0.0165, 0.0058);
    return { bulbs, lit };
  });
  // A green lamp that says the machine is alive.
  turned(
    build.mesh(m.lampGreen),
    f,
    -0.07,
    0.178,
    [
      [0, 0.0045],
      [0.003, 0.0036],
      [0.0045, 0],
    ],
    10,
  );
  engrave("ALT ON", -0.07, 0.19, 0.0058);

  radios(build, m, f, engrave, corners);

  // The moving map's glass, in the top of the stack.
  const [w, h] = [0.128, 0.096];
  const screenAt = 0.13;
  for (const [material, shown] of [
    [m.screen, "day"],
    [m.screenNight, "night"],
  ] as const)
    build
      .skin(material, rig.root, shown)
      .patch((s, t) => f.at(RADIO.a + s * w, screenAt + t * h, 0.0085), [-0.5, 0.5], [-0.5, 0.5], {
        uv: (s, t) => [((s + 0.5) * MAP_WIDTH) / 1024, ((0.5 - t) * MAP_HEIGHT) / 1024],
      });
  plate(
    build.mesh(m.bezel),
    f,
    rect(RADIO.a, screenAt, RADIO.width - 0.004, h + 0.022),
    0.008,
    0.009,
  );
  for (let i = 0; i < 4; i++)
    plate(
      build.mesh(m.black),
      f,
      rect(RADIO.a - 0.045 + i * 0.03, screenAt - h / 2 - 0.0055, 0.018, 0.006),
      0.0095,
      0.002,
    );
  const map = cover
    ? createMap(engine.context.device.queue, textures.albedo, SURFACES["gps"]!, cover)
    : null;

  const { key, land } = switches(making.rig, build, m, f, engrave);
  rightSide(build, m, f, engrave, corners);

  return {
    frame: f,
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

type Engrave = (text: string, a: number, b: number, size?: number, d?: number) => void;
type Corners = (a: number, b: number, w: number, h: number, d: number, r?: number) => void;

function radios(build: Build, m: Materials, f: Frame, engrave: Engrave, corners: Corners): void {
  const { a, width } = RADIO;
  [
    ["COM", "118.30  121.50", 0.048],
    ["NAV", "113.90  110.10", 0.004],
    ["XPDR", "1200  ALT", -0.04],
  ].forEach(([name, digits, b]) => {
    const at = b as number;
    plate(build.mesh(m.bezel), f, rect(a, at, width - 0.004, 0.04), 0.006, 0.007);
    plate(build.mesh(m.gloss), f, rect(a - 0.006, at + 0.005, 0.092, 0.019), 0.0068, 0.001);
    label(build.mesh(m.digits), f, digits as string, a - 0.006, at + 0.005, 0.0085, 0.0072);
    engrave(name as string, a - 0.03, at - 0.012, 0.0056, 0.0066);
    for (const x of [-0.064, 0.055])
      knob(
        build.mesh(m.gloss),
        build.mesh(m.metal),
        f,
        a + x + 0.002,
        at - 0.004,
        0.0085,
        0.017,
        10,
      );
    for (let i = 0; i < 3; i++)
      plate(
        build.mesh(m.black),
        f,
        rect(a + 0.008 + i * 0.015, at - 0.012, 0.01, 0.007),
        0.0075,
        0.002,
      );
  });
  corners(a, 0.064, width + 0.008, 0.25, 0, 0.0038);
}

function switches(rig: Rig, build: Build, m: Materials, f: Frame, engrave: Engrave) {
  const b = -0.128;
  // The key in its switch.
  turned(build.mesh(m.metal), f, -0.452, b, [
    [0, 0.019],
    [0.004, 0.017],
    [0.005, 0.008],
    [0.009, 0.007],
    [0.01, 0],
  ]);
  const key = ignition(rig, f, KEY_AT[0], KEY_AT[1], (on, own) => {
    plate(build.mesh(m.brass, on), own, rect(0, 0, 0.005, 0.016), 0.02, 0.022);
    turned(
      build.mesh(m.brass, on),
      own,
      0,
      -0.004,
      [
        [0.028, 0.009],
        [0.031, 0.009],
        [0.032, 0],
      ],
      10,
    );
  });
  // Its ring and tag, hanging.
  build
    .mesh(m.metal)
    .pipe(
      [
        f.at(-0.452, b - 0.008, 0.028),
        f.at(-0.449, b - 0.028, 0.026),
        f.at(-0.452, b - 0.04, 0.02),
      ],
      0.0012,
      5,
    );
  plate(build.mesh(m.red), f, rect(-0.452, b - 0.052, 0.016, 0.028), 0.022, 0.003);
  ["OFF", "R", "L", "BOTH"].forEach((text, i) => {
    const t = (-60 + i * 40) * (Math.PI / 180);
    engrave(text, -0.452 + Math.sin(t) * 0.032, b + Math.cos(t) * 0.028, 0.0055);
  });
  // Master, then the row of toggles.
  plate(build.mesh(m.red), f, rect(-0.398, b, 0.014, 0.028), 0.004, 0.006);
  plate(build.mesh(m.red), f, rect(-0.382, b, 0.014, 0.028), 0.008, 0.01);
  engrave("MASTER", -0.39, b - 0.024, 0.0062);
  ["PUMP", "BCN", "LAND", "TAXI", "NAV", "STRB"].forEach((name, i) => {
    const a = -0.228 + i * 0.027;
    if (name !== "LAND") toggle(build.mesh(m.metal), f, a, b, i !== 3);
    engrave(name, a, b - 0.021 - (i % 2) * 0.0005, 0.0055);
  });
  const land = switched(build, rig, m.metal, f, ...LAND_AT);
  engrave("LIGHTS", -0.16, b + 0.022, 0.0058);
  // Circuit breakers.
  const names = ["FLAP", "INST", "AVN", "GPS", "XPDR", "PITOT", "FUEL", "ALT"];
  names.forEach((name, i) => {
    const a = i < 3 ? -0.42 + i * 0.03 : -0.2 + (i - 3) * 0.033;
    const at = -0.175;
    turned(
      build.mesh(m.metal),
      f,
      a,
      at,
      [
        [0, 0.0075],
        [0.003, 0.007],
        [0.0035, 0.0048],
      ],
      8,
    );
    turned(
      build.mesh(m.black),
      f,
      a,
      at,
      [
        [0.003, 0.005],
        [0.01, 0.0046],
        [0.0115, 0],
      ],
      10,
    );
    turned(
      build.mesh(m.white),
      f,
      a,
      at,
      [
        [0.0118, 0.0018],
        [0.0119, 0],
      ],
      6,
    );
    engrave(name, a, at - 0.015, 0.0052);
  });
  return { key, land };
}

function rightSide(build: Build, m: Materials, f: Frame, engrave: Engrave, corners: Corners): void {
  // The glove box.
  plate(build.mesh(m.black), f, rect(0.315, 0.045, 0.254, 0.134), 0.0012, 0.002);
  plate(build.mesh(m.panel), f, rect(0.315, 0.045, 0.244, 0.124), 0.004, 0.004);
  turned(build.mesh(m.metal), f, 0.315, 0.085, [
    [0.004, 0.011],
    [0.009, 0.009],
    [0.01, 0],
  ]);
  plate(build.mesh(m.black), f, rect(0.315, 0.085, 0.003, 0.012), 0.011, 0.002);
  for (const a of [0.23, 0.4])
    screw(build.mesh(m.metal), build.mesh(m.black), f, a, -0.009, a * 90, 0.004, 0.004);
  // The maker's plate and the placards.
  plate(build.mesh(m.brass), f, rect(0.315, 0.03, 0.13, 0.046), 0.0052, 0.0012);
  label(build.mesh(m.black), f, "KITE", 0.315, 0.04, 0.014, 0.0058);
  label(build.mesh(m.black), f, "N417KT   1996", 0.315, 0.018, 0.0072, 0.0058);
  engrave("MANEUVERING SPEED 99 KT", 0.315, 0.162, 0.0072);
  engrave("NO SMOKING", 0.315, 0.145, 0.0072);
  engrave("FUEL BOTH FOR TAKEOFF AND LANDING", 0.315, 0.128, 0.0062);
  plate(build.mesh(m.black), f, rect(0.315, -0.06, 0.24, 0.05), 0.001, 0.0015);
  engrave("NORMAL CATEGORY - NO ACROBATIC", 0.315, -0.048, 0.0062, 0.0022);
  engrave("MANEUVERS INCLUDING SPINS", 0.315, -0.06, 0.0062, 0.0022);
  engrave("APPROVED.  NEVER EXCEED 163 KT", 0.315, -0.072, 0.0062, 0.0022);
  corners(0.315, -0.06, 0.225, 0.036, 0.0012, 0.0028);
  for (const [a, name] of [
    [0.385, "CABIN HEAT"],
    [0.452, "CABIN AIR"],
  ] as const) {
    knob(build.mesh(m.gloss), build.mesh(m.metal), f, a, -0.13, 0.012, 0.022);
    engrave(name, a, -0.158, 0.0055);
  }
  // Loudspeaker slots, and the headset sockets.
  for (let i = 0; i < 7; i++)
    plate(build.mesh(m.black), f, rect(0.27, -0.112 - i * 0.012, 0.085, 0.004), 0.0012, 0.0015);
  for (const a of [-0.488, 0.472]) {
    turned(
      build.mesh(m.metal),
      f,
      a,
      -0.085,
      [
        [0, 0.0065],
        [0.003, 0.006],
        [0.0032, 0.0035],
      ],
      8,
    );
    disc(build.skin(m.black), f, a, -0.085, 0.0033, 0.0036, undefined, 8);
  }
}
