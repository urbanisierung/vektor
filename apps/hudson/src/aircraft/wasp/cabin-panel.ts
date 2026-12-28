/** The pedestal in the middle: flight and engine dials, a tablet with the moving map, warning lamps, radio, switches. */
import { Flag } from "@vektor/hudson-wasm";
import type { V3 } from "@vektor/shell";
import { createCompass, createInstruments, DIALS, type Dial, HOLE } from "../cockpit/instruments";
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
import { needleAngle, SCALES } from "../cockpit/scales";
import { polygon, steps } from "../shape";
import { SURFACES } from "../../surfaces";
import { lampsLit } from "../craft";
import type { Making } from "../index";
import type { Rig } from "../rig";
import type { Materials } from "./cabin-materials";
import { FLOOR, PANEL, roofAt, sideAt } from "./shape";

const [LOW, BACK] = PANEL.bottom;
const [HIGH, FORE] = PANEL.top;
/** Half the height of the face. */
const HALF = Math.hypot(HIGH - LOW, FORE - BACK) / 2;
export const panelFrame = (): Frame =>
  frame([0, (LOW + HIGH) / 2, (BACK + FORE) / 2], [1, 0, 0], [0, HIGH - LOW, FORE - BACK]);

/** The engine turns this much faster than the rotor. */
const GEAR = 6.12;
/** On the panel: the key, and the switch of the lamps. */
export const KEY_AT = [-0.055, -0.276] as const;
export const LAND_AT = [0.065, -0.234] as const;
const R = 0.036;
const SMALL = 0.022;
/** The narrow lower part: half width and where it ends. */
const FOOT = { half: 0.088, end: -0.3 };

const tacho: Dial = {
  face: "rpm",
  at: [0.002, -0.036],
  radius: R,
  hands: [
    {
      angle: (r) => needleAngle(SCALES.rpm, r.rpm * GEAR),
      length: 0.76,
      width: 0.075,
      tail: 0.22,
      lag: 0.25,
    },
  ],
};

export const WASP_DIALS: readonly Dial[] = [
  DIALS.airspeed([0.002, 0.054], R),
  DIALS.horizon([0.095, 0.054], R),
  DIALS.altimeter([0.188, 0.054], R),
  tacho,
  DIALS.heading([0.095, -0.036], R),
  DIALS.vsi([0.188, -0.036], R),
  DIALS.gauge("fuel", (s) => s.fuel, [0.014, -0.104], SMALL),
  DIALS.gauge("oilTemperature", (s) => s.oilTemperature, [0.075, -0.104], SMALL),
  DIALS.gauge("oilPressure", (s) => s.oilPressure, [0.136, -0.104], SMALL),
  DIALS.gauge("amps", (s) => (s.rpm > 200 ? 4 : -7), [0.197, -0.104], SMALL),
];

type Engrave = (text: string, a: number, b: number, size?: number, d?: number) => void;

export function createPanel(making: Making, build: Build, m: Materials) {
  const { rig, engine, textures, cover } = making;
  const f = panelFrame();
  const materials = { ...m };
  const engrave: Engrave = (text, a, b, size = 0.0068, d) => {
    label(build.mesh(m.white, rig.root, "day"), f, text, a, b, size * 1.15, d);
    label(build.mesh(m.whiteNight, rig.root, "night"), f, text, a, b, size * 1.15, d);
  };
  const fix = (a: number, b: number, d = 0): void =>
    screw(build.mesh(m.metal), build.mesh(m.black), f, a, b, a * 71 + b * 43, 0.0045, d);
  const local = (p: V3): [number, number] => [
    p[0],
    (p[1] - (LOW + HIGH) / 2) * f.up[1] + (p[2] - (BACK + FORE) / 2) * f.up[2],
  ];

  // The face: wide above, a narrow foot below, cut out for every dial.
  const corners: [number, number][] = [
    [-FOOT.half, FOOT.end],
    [FOOT.half, FOOT.end],
    [FOOT.half, -HALF],
    [PANEL.half, -HALF],
    [PANEL.half, HALF],
    [-PANEL.half, HALF],
    [-PANEL.half, -HALF],
    [-FOOT.half, -HALF],
  ];
  const outline = polygon(corners, 0.012);
  build
    .skin(m.panel)
    .patch((a, b) => f.at(a, b), steps(-PANEL.half, PANEL.half, 80), steps(FOOT.end, HALF, 68), {
      keep: [
        (p) => -outline(...local(p)),
        ...WASP_DIALS.map(({ at, radius }) => (p: V3): number => {
          const [a, b] = local(p);
          return Math.hypot(a - at[0], b - at[1]) - radius - HOLE;
        }),
      ],
    });
  // The housing's sides and back, and a gold bead around the face.
  const side = build.mesh(m.black);
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length]!;
    const e = [q[0] - p[0], q[1] - p[1]] as const;
    side.face(
      [f.at(...p, 0), f.at(...q, 0), f.at(...q, -0.085), f.at(...p, -0.085)],
      [e[1], -e[0] * f.up[1], -e[0] * f.up[2]],
    );
  });
  side.face(
    [
      f.at(-PANEL.half, -HALF, -0.085),
      f.at(-PANEL.half, HALF, -0.085),
      f.at(PANEL.half, HALF, -0.085),
      f.at(PANEL.half, -HALF, -0.085),
    ],
    [-f.out[0], -f.out[1], -f.out[2]],
  );
  const bead = [...corners, corners[0]!].map(([a, b]) => f.at(a, b, -0.001));
  for (let i = 1; i < bead.length; i++)
    build.mesh(m.bezel).pipe([bead[i - 1]!, bead[i]!], 0.0075, 8);
  for (const [a, b] of [
    [-0.232, 0.117],
    [0.232, 0.117],
    [-0.232, -0.117],
    [0.232, -0.117],
    [-0.07, -0.282],
    [0.07, -0.282],
  ] as const)
    fix(a, b);

  const instruments = createInstruments({ build, rig, materials }, f, WASP_DIALS);
  engrave("ENG RPM", 0.002, -0.0575, 0.005, -0.008);

  // Warning lamps along the top.
  const lamps = [
    {
      name: "ROTOR",
      on: m.lampRed,
      lit: (): boolean => making.craft.turns < 5.9,
    },
    {
      name: "OIL",
      on: m.lampRed,
      lit: (): boolean => instruments.readings.oilPressure < 1,
    },
    {
      name: "FUEL",
      on: m.lampAmber,
      lit: (): boolean => instruments.readings.fuel < 0.15,
    },
    {
      name: "VOLTS",
      on: m.lampAmber,
      lit: (): boolean => making.craft.turns < 3.2,
    },
    {
      name: "SINK",
      on: m.lampAmber,
      // Sinking into one's own wash.
      lit: (): boolean => instruments.readings.climb < -800 && instruments.readings.knots < 25,
    },
    {
      name: "GOV",
      on: m.lampGreen,
      lit: (): boolean => making.craft.turns >= 5.9,
    },
  ].map(({ name, on, lit }, i) => {
    const a = -0.005 + i * 0.041;
    const b = 0.111;
    plate(build.mesh(m.bezel), f, rect(a, b, 0.036, 0.018), 0.005, 0.006);
    const bulbs = [m.lampOff, on].map((material, k) => {
      const joint = rig.joint(f.at(a, b, 0.0058), f.out);
      plate(
        build.mesh(material, joint),
        frame([0, 0, 0], f.right, f.up),
        rect(0, 0, 0.031, 0.013),
        k * 0.0002,
        0.001,
      );
      return joint;
    });
    label(build.mesh(m.black), f, name, a, b, 0.0058, 0.0068);
    return { bulbs, lit };
  });

  tablet(making, build, m, f, engrave);
  const { key, land } = radiosAndSwitches(rig, build, m, f, engrave);
  const column = build.mesh(m.panel);
  // The foot comes down to the floor behind the windows under the feet.
  column.pipe([f.at(0, FOOT.end + 0.03, -0.05), [0, FLOOR - 0.02, -1.02]], 0.045, 14);
  build.mesh(m.metal).box([0, FLOOR + 0.006, -1.0], [0.075, 0.008, 0.06], 0.004);

  // The compass, hung under the middle frame.
  const z = -1.22;
  const at: V3 = [0, roofAt(z) - 0.1, z];
  const compass = createCompass({ build, rig, materials }, at);
  build.mesh(m.bezel).pipe(
    [
      [0, at[1] + 0.028, z],
      [0, roofAt(z) - 0.034, z - 0.01],
    ],
    0.007,
    8,
  );

  shield(build, m);

  const gps = cover
    ? createMap(engine.context.device.queue, textures.albedo, SURFACES["gps"]!, cover)
    : null;

  return {
    frame: f,
    readings: instruments.readings,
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
      gps?.update(craft.time, craft.position[0]!, craft.position[2]!, craft.heading);
    },
  };
}

/** A tablet in a cradle, left of the dials, with the moving map. */
function tablet({ rig }: Making, build: Build, m: Materials, f: Frame, engrave: Engrave): void {
  const [a, b] = [-0.139, 0.012];
  const [w, h] = [0.172, 0.129];
  const body: [number, number][] = [
    [-0.096, -0.082],
    [-0.088, -0.09],
    [0.088, -0.09],
    [0.096, -0.082],
    [0.096, 0.082],
    [0.088, 0.09],
    [-0.088, 0.09],
    [-0.096, 0.082],
  ];
  plate(
    build.mesh(m.gloss),
    f,
    body.map(([x, y]) => [a + x, b + y]),
    0.017,
    0.012,
  );
  for (const [material, shown] of [
    [m.screen, "day"],
    [m.screenNight, "night"],
  ] as const)
    build
      .skin(material, rig.root, shown)
      .patch((s, t) => f.at(a + s * w, b + 0.008 + t * h, 0.0178), [-0.5, 0.5], [-0.5, 0.5], {
        uv: (s, t) => [((s + 0.5) * MAP_WIDTH) / 1024, ((0.5 - t) * MAP_HEIGHT) / 1024],
      });
  for (let i = 0; i < 4; i++)
    plate(
      build.mesh(m.metal),
      f,
      rect(a - 0.054 + i * 0.036, b - 0.073, 0.022, 0.008),
      0.019,
      0.004,
    );
  // The cradle's arms.
  for (const x of [-0.1, 0.1])
    plate(build.mesh(m.metal), f, rect(a + x * 0.99, b, 0.01, 0.045), 0.02, 0.022);
  engrave("NAV  MAP", a, 0.118, 0.0062);
  for (const [i, text] of ["DIRECT  47 L USABLE", "VNE 115 KT  -  MCP 2350"].entries())
    engrave(text, a, -0.095 - i * 0.017, 0.0052);
}

/** Radios, keys and switches down the foot. */
function radiosAndSwitches(rig: Rig, build: Build, m: Materials, f: Frame, engrave: Engrave) {
  for (const [i, [name, digits]] of (
    [
      ["COM", "123.05  121.50"],
      ["XPDR", "1200  ALT"],
    ] as const
  ).entries()) {
    const b = -0.158 - i * 0.036;
    plate(build.mesh(m.bezel), f, rect(0, b, 0.156, 0.031), 0.006, 0.008);
    plate(build.mesh(m.gloss), f, rect(-0.008, b + 0.003, 0.092, 0.017), 0.0068, 0.001);
    label(build.mesh(m.digits), f, digits, -0.008, b + 0.003, 0.0085, 0.0072);
    engrave(name, -0.008, b - 0.0105, 0.0045, 0.0066);
    for (const x of [-0.064, 0.062])
      knob(build.mesh(m.gloss), build.mesh(m.metal), f, x, b, 0.0085, 0.016, 10);
  }
  for (const [i, name] of ["BAT", "ALT", "PUMP", "STRB", "NAV", "LAND"].entries()) {
    const a = -0.065 + i * 0.026;
    if (name !== "LAND") toggle(build.mesh(m.metal), f, a, -0.234, true);
    engrave(name, a, -0.254, 0.0046);
  }
  const land = switched(build, rig, m.metal, f, ...LAND_AT);
  // Key, rotor clutch under its red guard, cabin air.
  turned(build.mesh(m.metal), f, -0.055, -0.276, [
    [0, 0.013],
    [0.004, 0.012],
    [0.005, 0.006],
  ]);
  const key = ignition(rig, f, KEY_AT[0], KEY_AT[1], (on, own) =>
    plate(build.mesh(m.gold, on), own, rect(0, 0, 0.004, 0.013), 0.016, 0.018),
  );
  plate(build.mesh(m.red), f, rect(0, -0.276, 0.024, 0.022), 0.009, 0.014);
  engrave("CLUTCH", 0, -0.293, 0.0045);
  knob(build.mesh(m.red), build.mesh(m.metal), f, 0.055, -0.276, 0.01, 0.018, 8);
  engrave("HEAT", 0.055, -0.294, 0.0045);
  return { key, land };
}

/** The leather hood over the dials, with its rolled lip and stitches. */
function shield(build: Build, m: Materials): void {
  const { y, front, back } = PANEL.shield;
  const half = PANEL.half + 0.028;
  /** `s` -1..1 across, `t` 0..1 from the lip forward. */
  const at = (s: number, t: number): V3 => [
    s * Math.min(half, sideAt(front, y) - 0.04) * (1 - 0.12 * t * t),
    y + 0.01 * (1 - s * s) * Math.sin(t * Math.PI * 0.8) - 0.022 * s ** 8 - 0.014 * t ** 3,
    back + (front - back) * t + 0.03 * s ** 4 * (1 - t),
  ];
  build.skin(m.hide).patch(at, steps(-1, 1, 28), steps(0, 1, 8));
  build.skin(m.black).patch(
    (s, t) => {
      const [x, h, z] = at(s, t);
      return [x, h - 0.016, z];
    },
    steps(-1, 1, 14),
    steps(0, 1, 4),
    { inward: true },
  );
  const roll = steps(-1, 1, 36).map((s): V3 => {
    const [x, h, z] = at(s, 0);
    return [x, h - 0.008, z];
  });
  build.mesh(m.hide).pipe(roll, 0.0115, 10);
  for (let i = 0; i < 48; i++) {
    const [x, h, z] = at(-0.96 + (i / 47) * 1.92, 0.16);
    build.mesh(m.stitch).box([x, h + 0.0012, z], [0.0042, 0.0008, 0.0009]);
  }
  // Closed at the ends and in front.
  for (const s of [-1, 1])
    build.mesh(m.hide).pipe(
      steps(0, 1, 8).map((t) => {
        const [x, h, z] = at(s, t);
        return [x, h - 0.008, z] as V3;
      }),
      0.0095,
      8,
    );
}
