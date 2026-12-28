/** The engine: green and black, with bands of brass, a dome like a drum, and the biggest kettle of all on its back. */
import type { V3 } from "@vektor/shell";
import type { Solid } from "../../core/level";
import { ball, turned } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import { limb } from "../foes/shape";
import { traveller } from "./cars";
import { axle, knob, lining, type P2, type Palette, RAIL, roofing, slab, slack, TAU } from "./plan";

/** The boiler lies along the way; its highest line is exactly where one walks. */
const R = 3.3;
const [CAB, SMOKE, NOSE] = [239.7, 268.6, 276];
export const CHIMNEY: V3 = [272.2, 11.6, -1.45];
export const BIG: V3 = [266.7, 6.55, -1.25];
/** Of the four big wheels. */
const DRIVE = 2.35;
const DRIVERS = [243.5, 248.7, 253.9, 259.1] as const;

const barrel = (
  m: Model,
  material: Parameters<Model["round"]>[0],
  [x0, x1]: P2,
  r: number,
  y: number,
  bevel = 0,
): void =>
  m.round(material).lathe(
    [
      [x0, r - bevel],
      [x0 + bevel, r],
      [x1 - bevel, r],
      [x1, r - bevel],
    ],
    56,
    [0, y, 0],
    "x",
  );

export function engine(m: Model, p: Palette, body: Solid, dome: Solid): void {
  const top = body.y + body.h;
  const y = top - R;
  const [x0] = [body.x];
  // The cab: a roof, a wide window with the fire behind it.
  roofing(m, p, [x0, CAB + 0.35], top, 0.2);
  const z = 2.3;
  slab(m, p.green, [x0, CAB], [0, top - 0.55], [-z, z], 0.04);
  slab(m, p.brass, [x0 + 1.2, x0 + 8.4], [top - 3.5, top - 0.82], [z - 0.02, z + 0.07], 0.05);
  // The fire door is open: bright below, dark under the roof.
  for (let k = 0; k < 8; k++)
    slab(
      m,
      p.fires[k]!,
      [x0 + 1.35, x0 + 8.25],
      [top - 3.35 + k * 0.2975, top - 3.35 + (k + 1) * 0.2975],
      [z, z + 0.08],
    );
  for (const [a, y0] of [
    [2.1, 1.5],
    [2.45, 1.25],
    [3.6, 1.7],
  ] as const)
    limb(
      m.round(p.soot),
      [
        [x0 + a, top - 3.35, z + 0.09],
        [x0 + a, top - y0, z + 0.09],
        [x0 + a + 0.5, top - 0.97, z + 0.09],
      ],
      () => 0.06,
      6,
    );
  ball(m.round(p.brass), [x0 + 3, top - 1.5, z + 0.09], [0.24, 0.24, 0.04], 18);
  slab(m, p.brass, [x0 + 4.7, x0 + 4.9], [top - 3.4, top - 0.9], [z, z + 0.12], 0.02);
  // Who drives it: a pot in a hat, a hand on the lever.
  const f = z + 0.09;
  traveller(m, p, x0 + 6.25, top - 2.45, f, 1, true, 1.65);
  limb(
    m.round(p.soot),
    [
      [x0 + 6.7, top - 2.4, f],
      [x0 + 7.4, top - 2.1, f],
      [x0 + 7.7, top - 1.4, f],
    ],
    () => 0.12,
    7,
  );
  lining(m, p.gold, [x0 + 0.4, CAB - 0.4], [0.5, top - 3.8], z);
  lining(m, p.gold, [x0 + 0.55, CAB - 0.55], [0.65, top - 3.95], z, 0.012);
  // Boiler, its bands, the box for smoke in front.
  barrel(m, p.green, [CAB - 0.2, SMOKE], R - 0.012, y);
  for (const x of [CAB + 0.15, 244.4, 248.9, 253.6, 258.3, SMOKE - 0.1])
    barrel(m, p.brass, [x - 0.14, x + 0.14], R + 0.012, y, 0.02);
  barrel(m, p.black, [SMOKE, NOSE], R, y, 0.1);
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * TAU;
    for (const x of [SMOKE + 0.25, NOSE - 0.3])
      ball(m.round(p.black), [x, y + Math.cos(a) * R, Math.sin(a) * R], [0.075, 0.075, 0.075], 7);
  }
  // Its door, hinges, handle.
  m.round(p.black).lathe(
    [
      [NOSE, R * 0.97],
      [NOSE + 0.05, R * 0.74],
      [NOSE + 0.22, R * 0.7],
      [NOSE + 0.5, R * 0.4],
      [NOSE + 0.6, 0],
    ],
    44,
    [0, y, 0],
    "x",
  );
  m.round(p.brass).lathe(
    [
      [NOSE + 0.55, 0.3],
      [NOSE + 0.75, 0.26],
      [NOSE + 0.85, 0],
    ],
    18,
    [0, y, 0],
    "x",
  );
  // Rails and pipes along its flank.
  const on = (x: number, a: number, out: number): V3 => [
    x,
    y + Math.sin(a) * (R + out),
    Math.cos(a) * (R + out),
  ];
  const rail = 0.72;
  m.round(p.brass).pipe([on(CAB, rail, 0.3), on(NOSE - 0.6, rail, 0.3)], 0.065, 8);
  for (let x = CAB + 1.6; x < NOSE; x += 3.4) {
    m.round(p.brass).pipe([on(x, rail, -0.05), on(x, rail, 0.3)], 0.045, 7);
    ball(m.round(p.brass), on(x, rail, 0.3), [0.12, 0.12, 0.12], 10);
  }
  for (const [a, r, material] of [
    [0.44, 0.13, p.copper],
    [0.34, 0.08, p.copper],
  ] as const)
    limb(
      m.round(material),
      [
        on(CAB + 0.3, a, 0.2),
        on(250, a, 0.2),
        on(251, a - 0.1, 0.24),
        on(263, a - 0.1, 0.24),
        on(264.2, a - 0.5, 0.24),
        on(264.3, -0.6, 0.24),
      ],
      () => r,
      9,
    );
  // The dome: polished, level where one stands.
  const [cx, rim, r] = [dome.x + dome.w / 2, dome.y + dome.h, dome.w / 2];
  turned(
    m.round(p.brass),
    [cx, 0, 0],
    [
      [top - 0.55, r + 0.62],
      [top - 0.12, r + 0.46],
      [top + 0.1, r + 0.16],
      [top + 0.4, r],
      [rim - 0.42, r],
      [rim - 0.16, r - 0.04],
      [rim - 0.03, r - 0.14],
      [rim, r - 0.26],
      [rim, 0],
    ],
    48,
  );
  hoop48(m, p, cx, top + 0.62, r);
  hoop48(m, p, cx, rim - 0.62, r);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * TAU;
    ball(
      m.round(p.copper),
      [cx + Math.sin(a) * (r + 0.33), top + 0.02, Math.cos(a) * (r + 0.33)],
      [0.08, 0.08, 0.08],
      8,
    );
  }
  // Chimney with a lip of copper.
  const [qx, , qz] = CHIMNEY;
  turned(
    m.round(p.black),
    [qx, 0, qz],
    [
      [top - 1.4, 1.75],
      [top - 0.5, 1.5],
      [top + 0.2, 1.1],
      [top + 0.7, 0.98],
      [top + 3.6, 1.14],
    ],
    40,
  );
  turned(
    m.round(p.copper),
    [qx, 0, qz],
    [
      [top + 3.6, 1.14],
      [top + 3.68, 1.36],
      [top + 3.95, 1.5],
      [top + 4.3, 1.46],
      [top + 4.55, 1.28],
      [top + 4.6, 1.05],
      [top + 4.2, 0.96],
    ],
    40,
  );
  turned(
    m.round(p.ember),
    [qx, 0, qz],
    [
      [top + 4.0, 0.97],
      [top + 3.95, 0],
    ],
    24,
  );
  // The lamp that looks ahead.
  const lamp: V3 = [NOSE - 0.65, top + 0.9, -1.5];
  slab(m, p.brass, [lamp[0] - 0.7, lamp[0] + 0.55], [top - 0.7, top + 0.1], [-1.9, -1.1], 0.05);
  m.round(p.brass).lathe(
    [
      [-0.7, 0.3],
      [-0.4, 0.62],
      [0.5, 0.7],
      [0.6, 0.78],
      [0.7, 0.76],
      [0.72, 0.62],
      [0.5, 0.6],
    ],
    28,
    lamp,
    "x",
  );
  m.round(p.lamp).lathe(
    [
      [0.5, 0.62],
      [0.62, 0.4],
      [0.68, 0],
    ],
    24,
    lamp,
    "x",
  );
  // Plate to walk on, valves, cylinder, steps.
  for (const s of [-1, 1]) {
    slab(m, p.black, [CAB - 0.3, NOSE], [0.55, 0.8], [s * 2.3 - 0.5, s * 2.3 + 0.5], 0.03);
    slab(m, p.wine, [CAB - 0.3, NOSE], [0.3, 0.55], [s * 2.75 - 0.05, s * 2.75 + 0.05], 0.02);
    m.round(p.green).lathe(
      [
        [264.6, 0],
        [264.6, 1.05],
        [268.8, 1.05],
        [268.8, 0],
      ],
      24,
      [0, -1.5, s * 2.5],
      "x",
    );
    for (const x of [264.7, 268.7])
      m.round(p.brass).lathe(
        [
          [x - 0.1, 1.05],
          [x - 0.1, 1.14],
          [x + 0.1, 1.14],
          [x + 0.1, 1.05],
        ],
        24,
        [0, -1.5, s * 2.5],
        "x",
      );
  }
  slab(m, p.soot, [CAB - 8, NOSE], [-0.7, 0.5], [-1.2, 1.2]);
  slab(m, p.wine, [NOSE, NOSE + 0.5], [-0.9, 0.5], [-2.4, 2.4], 0.05);
  for (let k = -3; k <= 3; k++)
    limb(
      m.round(p.iron),
      [
        [NOSE + 0.4, -0.7, k * 0.66],
        [NOSE + 1.9, RAIL + 0.35, k * 0.3],
      ],
      () => 0.09,
      6,
    );
  slack(m, p.rubber, [NOSE + 0.5, 0.1, 1.2], [NOSE + 0.9, -0.2, -1.2], 0.6, 0.09);
  // A plate like a crown on the side of the dome: a star, no words.
  knob(
    m,
    p.gold,
    [CAB - 1.1, 2.1],
    [
      [z, 0.55],
      [z + 0.06, 0.52],
      [z + 0.08, 0.3],
      [z + 0.14, 0],
    ],
    5,
  );
}
const hoop48 = (m: Model, p: Palette, x: number, y: number, r: number): void =>
  turned(
    m.round(p.copper),
    [x, y, 0],
    [
      [-0.07, r - 0.02],
      [-0.04, r + 0.05],
      [0.04, r + 0.05],
      [0.07, r - 0.02],
    ],
    48,
  );

/** The biggest kettle of all: the engine's own safety valve, as round as the hero and with a face of two gauges. */
export function bigKettle(m: Model, p: Palette): void {
  const [x, y, z] = BIG;
  const at: V3 = [x, y, z];
  turned(
    m.round(p.black),
    at,
    [
      [-0.5, 1.5],
      [0.12, 1.35],
      [0.3, 1.02],
      [0.42, 1],
    ],
    40,
  );
  turned(
    m.round(p.copper),
    at,
    [
      [0.4, 1.05],
      [0.46, 1.5],
      [0.7, 1.78],
      [1.1, 1.92],
      [1.6, 1.9],
      [2.1, 1.66],
      [2.5, 1.24],
      [2.62, 1.02],
    ],
    56,
  );
  for (const [h, r] of [
    [0.62, 1.71],
    [2.2, 1.59],
  ] as const)
    turned(
      m.round(p.brass),
      at,
      [
        [h - 0.07, r - 0.03],
        [h - 0.04, r + 0.06],
        [h + 0.04, r + 0.05],
        [h + 0.07, r - 0.05],
      ],
      56,
    );
  // Its lid is weighted down, as on every boiler.
  turned(
    m.round(p.brass),
    at,
    [
      [2.58, 1.12],
      [2.68, 1.14],
      [2.76, 1.04],
      [2.98, 0.62],
      [3.08, 0.26],
      [3.2, 0.2],
      [3.28, 0.3],
      [3.45, 0.34],
      [3.6, 0.22],
      [3.64, 0],
    ],
    40,
  );
  // A handle over it, a spout that points at whoever comes.
  limb(
    m.round(p.black),
    Array.from({ length: 19 }, (_, i): V3 => {
      const a = (i / 18) * Math.PI;
      return [x + 1.62 * Math.cos(a), y + 1.95 + 2.35 * Math.sin(a), z];
    }),
    (t) => 0.1 + 0.07 * Math.sin(t * Math.PI),
    12,
  );
  limb(
    m.round(p.copper),
    [
      [x - 1.4, y + 0.95, z + 0.2],
      [x - 2.05, y + 1.25, z + 0.35],
      [x - 2.45, y + 1.95, z + 0.45],
      [x - 2.8, y + 2.55, z + 0.52],
    ],
    [0.62, 0.44, 0.3, 0.26],
    18,
  );
  ball(m.round(p.brass), [x - 2.82, y + 2.58, z + 0.53], [0.36, 0.16, 0.36], 18);
}

const near = (x: number, cx: number, reach: number): boolean => Math.abs(x - cx) < reach;

/** Eyes, wheels and rods: what lives on it. */
export function living(kit: Kit, p: Palette) {
  const { stuff } = kit;
  const white = stuff.of("enamel", 0xf6eedb, { clearcoat: 0.9, emissive: [0.16, 0.13, 0.09] });
  const black = stuff.plain({ baseColor: [0.012, 0.011, 0.014], roughness: 0.1, clearcoat: 1 });
  const shine = stuff.plain({
    baseColor: [0.9, 0.9, 0.9],
    roughness: 0.3,
    emissive: [1.2, 1.2, 1.2],
  });
  const [bx, by, bz] = BIG;
  // The gauges sit on the belly and look out to the front and left.
  const dial = new Model();
  knob(
    dial,
    p.brass,
    [0, 0],
    [
      [-0.35, 0.52],
      [0.06, 0.56],
      [0.12, 0.54],
      [0.13, 0.46],
      [0.06, 0.44],
    ],
    32,
  );
  knob(
    dial,
    white,
    [0, 0],
    [
      [0.05, 0.46],
      [0.09, 0.3],
      [0.1, 0],
    ],
    28,
  );
  for (let k = 0; k < 9; k++) {
    const a = -0.6 + (k / 8) * (Math.PI + 1.2);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    dial.flat(black).prism(
      [
        [0.33, -0.012],
        [0.41, -0.012],
        [0.41, 0.012],
        [0.33, 0.012],
      ],
      [0, 0, 0.085],
      [c, s, 0],
      [-s, c, 0],
      0.008,
    );
  }
  const dials = kit.mover(dial, 2);
  const pupil = new Model();
  ball(pupil.round(black), [0, 0, 0], [0.17, 0.2, 0.05], 18);
  ball(pupil.round(shine), [0.05, 0.07, 0.045], [0.05, 0.05, 0.02], 10);
  const pupils = kit.mover(pupil, 2, false);
  const lid = new Model();
  knob(
    lid,
    p.copper,
    [0, 0],
    [
      [0.1, 0.49],
      [0.17, 0.36],
      [0.2, 0],
    ],
    24,
  );
  const lids = kit.mover(lid, 2, false);
  const smile = new Model();
  limb(
    smile.round(p.brass),
    Array.from({ length: 11 }, (_, i): V3 => {
      const a = -0.62 + (i / 10) * 1.24;
      return [Math.sin(a) * 1.9, 0.12 * Math.cos(a * 2.6) * -1.4, Math.cos(a) * 1.9];
    }),
    (t) => 0.025 + 0.05 * Math.sin(t * Math.PI),
    8,
  );
  const smiles = kit.mover(smile);

  const big = new Model();
  axle(big, p, DRIVE, 1.6, 14);
  const drivers = kit.mover(big, DRIVERS.length);
  const small = new Model();
  axle(small, p, 1.2, 1.6, 9);
  const lead = [234.4, 264.4, 268.4, 272.6];
  const leads = kit.mover(small, lead.length);
  const rod = new Model();
  for (const z of [-2.05, 2.05]) {
    slab(rod, p.steel, [-0.3, 15.9], [-0.17, 0.17], [z - 0.07, z + 0.07], 0.03);
    for (let i = 0; i < 4; i++)
      knob(
        rod,
        p.brass,
        [i * 5.2, 0],
        [
          [z - 0.16, 0.3],
          [z + 0.16, 0.3],
          [z + 0.2, 0.2],
          [z + 0.21, 0],
        ],
        16,
      );
  }
  const rods = kit.mover(rod);

  /** `glad`: 0..1, the hero has come; `kx`, `ky` where it is. */
  return (
    turn: number,
    time: number,
    cx: number,
    reach: number,
    kx: number,
    ky: number,
    glad: number,
  ): void => {
    for (let i = 0; i < DRIVERS.length; i++) {
      if (near(DRIVERS[i]!, cx, reach))
        kit.put(drivers + i, DRIVERS[i]!, RAIL + DRIVE, 0, 0, 0, -(turn / DRIVE) % TAU);
      else kit.hide(drivers + i);
    }
    for (let i = 0; i < lead.length; i++) {
      if (near(lead[i]!, cx, reach))
        kit.put(leads + i, lead[i]!, RAIL + 1.2, 0, 0, 0, -(turn / 1.2) % TAU);
      else kit.hide(leads + i);
    }
    const a = -(turn / DRIVE) % TAU;
    if (near(251, cx, reach + 12))
      kit.put(rods, DRIVERS[0] + Math.cos(a) * 1.1, RAIL + DRIVE + Math.sin(a) * 1.1, 0);
    else kit.hide(rods);
    if (!near(bx, cx, reach + 6)) {
      for (const slot of [dials, dials + 1, pupils, pupils + 1, lids, lids + 1, smiles])
        kit.hide(slot);
      return;
    }
    // It breathes, and trembles with joy.
    const up = 0.014 * Math.sin(time * 2.1) + glad * 0.02 * Math.sin(time * 43);
    const blink = Math.max(0, 1 - Math.abs(((time * 0.31) % 1) - 0.5) * 34);
    for (let i = 0; i < 2; i++) {
      const yaw = -0.62 + i * 0.66;
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      const [ex, ey, ez] = [bx + s * 1.78, by + 1.62 + up, bz + c * 1.78];
      kit.put(dials + i, ex, ey, ez, yaw, -0.12);
      const [dx, dy] = [kx - ex, ky + 0.5 - ey];
      const l = Math.hypot(dx, dy) + 2.5;
      const [u, v] = [(dx / l) * 0.24, (dy / l) * 0.24];
      const size = 1 + 0.22 * glad;
      kit.put(pupils + i, ex + s * 0.1 + c * u, ey + v, ez + c * 0.1 - s * u, yaw, -0.12, 0, size);
      const shut = Math.max(blink, glad * 0.42);
      if (shut < 0.02) kit.hide(lids + i);
      else
        kit.put(
          lids + i,
          ex + s * 0.06,
          ey + 0.46 * (1 - shut),
          ez + c * 0.06,
          yaw,
          -0.12,
          0,
          1,
          shut,
          1,
        );
    }
    kit.put(smiles, bx, by + 0.98 + up, bz, -0.29, 0, 0, 1, 1 + 0.9 * glad, 1);
  };
}
