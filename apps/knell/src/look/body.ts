/** Everybody who walks on two legs: clothes as clay on bones, and what is made of bronze, wood and iron in rigid pieces. */
import type { Engine, MaterialId, SkinId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Head } from "../core/tuning";
import {
  blob,
  both,
  type Carry,
  type Clay,
  cone,
  type Field,
  meet,
  nearest,
  sculpt,
  toSkin,
  without,
} from "./clay";
import { type Kit, Model } from "./kit";
import { B, type Bone, BONES, type Frame, PERSON, Rig } from "./rig";
import { bell, lathe, type P2, ribbon, TAU } from "./shapes";
import type { Stuff } from "./stuff";

const { sin, cos, max, min, hypot, atan2, abs } = Math;
export type Who = "founder" | "verger" | "sexton" | "wader" | "canon" | "precentor" | "osmund" | "prime" | "compline" | "ashlar" | "pell"; // prettier-ignore

export interface Plan {
  rig: Rig;
  size: number;
  skins: { skin: SkinId; material: MaterialId }[];
  /** In the space of the body at rest, or of the tool: its shaft along y, the right hand at 0. */
  rigid: { model: Model; on: Bone | "tool" }[];
  /** Middle of its bell and how wide the glow in it is. */
  bell: { on: Bone | "tool"; at: V3; size: number };
}
interface Look {
  frame: Frame;
  size: number;
  coat: number;
  under: number;
  /** Where the coat ends, how wide it is there, how deep its folds are, and whether it is open in front. */
  hem: number;
  flare: number;
  folds: number;
  slit: boolean;
  stout: number;
  sleeve: number;
  hood: "founder" | "cowl" | "none";
  leather: boolean;
  legs: boolean;
}
const frame = (more: Partial<Frame>): Frame => ({ ...PERSON, ...more });
const LOOKS: Readonly<Record<Who, Look>> = {
  founder: { frame: PERSON, size: 1, coat: 0x6b4a30, under: 0x2c2f33, hem: 0.5, flare: 0.31, folds: 0.016, slit: true, stout: 1, sleeve: 0.062, hood: "founder", leather: true, legs: true }, // prettier-ignore
  verger: { frame: PERSON, size: 1.02, coat: 0x3a4247, under: 0x1c2022, hem: 0.12, flare: 0.36, folds: 0.03, slit: false, stout: 0.92, sleeve: 0.075, hood: "none", leather: false, legs: true }, // prettier-ignore
  sexton: { frame: frame({ shoulder: 0.27, arm: [0.36, 0.34], legX: 0.15 }), size: 1.42, coat: 0x4a4233, under: 0x25231e, hem: 0.42, flare: 0.42, folds: 0.03, slit: true, stout: 1.5, sleeve: 0.1, hood: "cowl", leather: false, legs: true }, // prettier-ignore
  wader: { frame: { hip: 1.42, waist: 1.54, chest: 1.68, neck: 1.9, shoulder: 0.17, shoulderY: 1.83, arm: [0.32, 0.32], legX: 0.09, leg: [0.7, 0.68] }, size: 0.98, coat: 0x31505a, under: 0x1b2528, hem: 1.12, flare: 0.3, folds: 0.03, slit: false, stout: 0.8, sleeve: 0.055, hood: "cowl", leather: false, legs: true }, // prettier-ignore
  canon: { frame: frame({ shoulder: 0.23 }), size: 1.08, coat: 0x6a2a2a, under: 0x2a1d1c, hem: 0.12, flare: 0.42, folds: 0.032, slit: false, stout: 1.2, sleeve: 0.09, hood: "none", leather: false, legs: true }, // prettier-ignore
  precentor: { frame: frame({ hip: 1.02, waist: 1.18, chest: 1.38, neck: 1.66, shoulderY: 1.58, arm: [0.33, 0.33], leg: [0.48, 0.47], shoulder: 0.18 }), size: 1.06, coat: 0x8a7a4a, under: 0x2a2620, hem: 0.08, flare: 0.33, folds: 0.03, slit: false, stout: 0.8, sleeve: 0.085, hood: "none", leather: false, legs: true }, // prettier-ignore
  osmund: { frame: frame({ shoulder: 0.29, arm: [0.35, 0.33], legX: 0.16 }), size: 1.95, coat: 0x4f4a40, under: 0x7a6455, hem: 0.5, flare: 0.36, folds: 0.03, slit: true, stout: 1.55, sleeve: 0.1, hood: "none", leather: false, legs: true }, // prettier-ignore
  prime: { frame: frame({ hip: 1.12, waist: 1.24, chest: 1.42, neck: 1.7, shoulderY: 1.62, arm: [0.32, 0.32], shoulder: 0.17 }), size: 1.24, coat: 0xd8c08a, under: 0xc9b48a, hem: 1.02, flare: 0.17, folds: 0.01, slit: false, stout: 0.8, sleeve: 0.06, hood: "cowl", leather: false, legs: false }, // prettier-ignore
  compline: { frame: frame({ hip: 1.12, waist: 1.24, chest: 1.42, neck: 1.7, shoulderY: 1.62, arm: [0.32, 0.32], shoulder: 0.17 }), size: 1.24, coat: 0x26314f, under: 0x3a4260, hem: 1.02, flare: 0.17, folds: 0.01, slit: false, stout: 0.8, sleeve: 0.06, hood: "cowl", leather: false, legs: false }, // prettier-ignore
  ashlar: { frame: frame({ shoulder: 0.215 }), size: 1.13, coat: 0xb9b2a0, under: 0x33302c, hem: 0.34, flare: 0.36, folds: 0.022, slit: true, stout: 1.02, sleeve: 0.066, hood: "none", leather: true, legs: true }, // prettier-ignore
  pell: { frame: PERSON, size: 0.86, coat: 0x4c6157, under: 0x3a3026, hem: 0.36, flare: 0.33, folds: 0.024, slit: false, stout: 1.02, sleeve: 0.07, hood: "none", leather: false, legs: true }, // prettier-ignore
};

export function createBody(engine: Engine, kit: Kit, s: Stuff, who: Who): Plan {
  const look = LOOKS[who];
  const f = look.frame;
  const rig = new Rig(f);
  const R = rig.rest;
  const at = (b: Bone): V3 => R[B[b]]!;
  const w = look.stout;
  const { hem, flare, folds, sleeve } = look;
  // The upper part, with its sleeves.
  const [, shoulder, elbow, hand] = [0, at("armL"), at("foreL"), at("handL")];
  const trunk = meet(
    0.1,
    blob([0, f.chest + 0.02, -0.005], [0.17 * w, (f.neck - f.chest) * 0.78, 0.118 * w]),
    blob([0, f.waist, 0], [0.145 * w, 0.17, 0.112 * w]),
    both(
      cone([0.05, f.neck - 0.08, -0.01], 0.07 * w, [shoulder[0], shoulder[1] - 0.02, 0], 0.078 * w),
    ),
  );
  const wide =
    who === "canon" || who === "precentor" || who === "prime" || who === "compline" ? 2 : 1.12;
  const cuff: V3 = [
    hand[0] - (hand[0] - elbow[0]) * 0.14,
    hand[1] + (elbow[1] - hand[1]) * 0.14,
    0,
  ];
  const arms = both(meet(0.05, cone(shoulder, sleeve * 1.15, elbow, sleeve), cone(elbow, sleeve, cuff, sleeve * wide * 0.9))); // prettier-ignore
  // The lower part: a cone with folds, cut off at the hem.
  const top = f.waist + 0.05;
  const skirt: Field = (x, y, z) => {
    const t = (top - y) / (top - hem);
    const a = atan2(x, z);
    const k = max(0, min(1.1, t));
    const fold = folds * k * (sin(a * 7 + 1) + 0.6 * sin(a * 11 + 4 * k));
    const r = 0.135 * w + (flare - 0.135 * w) * k ** 0.85 + fold;
    let d = (hypot(x, z * 1.18) - r) * 0.86;
    if (look.slit) d = max(d, (0.012 + 0.075 * k * k - abs(x) - (z > 0 ? 0 : 1)) * 0.8);
    return max(d, hem - y - 0.012 * sin(a * 9), y - top - 0.03);
  };
  const lines: [number, V3, V3][] = [
    [B.hips, at("hips"), [0, f.hip - 0.04, 0]], [B.spine, at("spine"), [0, f.chest - 0.04, 0]], [B.chest, at("chest"), [0, f.neck - 0.06, 0]],
    [B.armL, shoulder, elbow], [B.foreL, elbow, hand], [B.armR, at("armR"), at("foreR")], [B.foreR, at("foreR"), at("handR")],
  ]; // prettier-ignore
  const hung: Carry = (x, y, _z, out) => {
    const k = max(0, min(1, (f.hip - y) / (f.hip - 0.1)));
    if (!look.legs) {
      out.push(B.hips, 1);
      return;
    }
    const left = max(0, min(1, 0.5 + x * 3.2));
    const knee = max(0, min(1, (f.hip - f.leg[0] * 0.75 - y) / (f.leg[0] * 0.7)));
    out.push(B.hips, 1.15 - k, B.spine, max(0, (y - f.hip) * 4));
    out.push(B.legL, k * left * (1 - knee * 0.6), B.shinL, k * left * knee * 0.6);
    out.push(B.legR, k * (1 - left) * (1 - knee * 0.6), B.shinR, k * (1 - left) * knee * 0.6);
  };
  const cell = who === "osmund" ? 0.025 : 0.0235;
  const reach = hand[0] + 0.14;
  const coat: { clay: Clay; carry: Carry }[] = [
    { clay: sculpt(meet(0.03, trunk, arms), [-reach, f.hip - 0.12, -0.36], [reach, f.neck + 0.08, 0.36], cell), carry: nearest(lines) }, // prettier-ignore
    { clay: sculpt(skirt, [-flare - 0.1, hem - 0.05, -flare - 0.1], [flare + 0.1, top + 0.08, flare + 0.1], cell), carry: hung }, // prettier-ignore
  ];
  const headOnly: Carry = (_x, y, _z, out) => {
    const k = max(0, min(1, (f.neck + 0.03 - y) / 0.12));
    out.push(B.head, 1.001 - k, B.chest, k);
  };
  const n = f.neck;
  if (look.hood !== "none") {
    const peak = look.hood === "founder" ? 0.05 : 0.11;
    const shape = without(
      meet(
        0.07,
        blob([0, n + 0.13, -0.008], [0.122, 0.158, 0.142]),
        cone([0, n + 0.17, -0.09], 0.075, [0, n + 0.13 - peak, -0.15 - peak], 0.035),
        cone([0, n + 0.02, -0.005], 0.115, [0, n - 0.07, -0.01], 0.17 * min(1.25, w)),
      ),
      meet(
        0.03,
        blob([0, n + 0.115, 0.13], [0.074, 0.106, 0.12]),
        blob([0, n + 0.09, 0.06], [0.07, 0.09, 0.075]),
      ),
    );
    coat.push({
      clay: sculpt(shape, [-0.26, n - 0.14, -0.36], [0.26, n + 0.34, 0.26], 0.0175),
      carry: headOnly,
    });
  }
  // What shows below and between: legs, boots, hands.
  const dark: { clay: Clay; carry: Carry }[] = [];
  if (look.legs) {
    const [hip, knee, foot] = [at("legL"), at("shinL"), at("footL")];
    const thin = who === "wader" ? 0.62 : 1;
    const boot = who === "osmund" ? 0.9 : 1;
    const whole = both(meet(0.05, cone(hip, 0.09 * thin * w ** 0.6, knee, 0.066 * thin * w ** 0.5), cone(knee, 0.066 * thin * w ** 0.5, [foot[0], foot[1] + 0.03, 0], 0.052 * thin * w ** 0.5), cone([foot[0], foot[1] - 0.005, -0.03], 0.055 * boot, [foot[0] + 0.02, 0.045, 0.15], 0.046), blob([foot[0], 0.055, -0.04], [0.052, 0.06, 0.06]))); // prettier-ignore
    // Under a closed robe only what comes out at its hem, or knees would come through the cloth.
    const cut = look.slit || who === "wader" ? 9 : hem + 0.26;
    const legs: Field = (x, y, z) => max(whole(x, y, z), y - cut);
    const legLines = ([["L", 1], ["R", -1]] as const).flatMap(([k]): [number, V3, V3][] => [
      [B[`leg${k}`], at(`leg${k}`), at(`shin${k}`)], [B[`shin${k}`], at(`shin${k}`), at(`foot${k}`)], [B[`foot${k}`], [at(`foot${k}`)[0], 0.04, -0.02], [at(`foot${k}`)[0] * 1.1, 0.04, 0.16]],
    ]); // prettier-ignore
    const side: Carry = (x, y, z, out) => {
      const list: number[] = [];
      nearest(legLines, 5)(x, y, z, list);
      // One leg never pulls at the other.
      for (let i = 0; i < 6; i++) if (i < 3 === x > 0) out.push(list[i * 2]!, list[i * 2 + 1]!);
    };
    dark.push({
      clay: sculpt(legs, [-0.36, -0.02, -0.2], [0.36, min(cut + 0.05, f.hip + 0.08), 0.26], 0.0225),
      carry: side,
    });
  }
  const [hx, hy] = [hand[0] + 0.026, hand[1] - 0.055];
  const hands = both(meet(0.03, blob([hx - 0.012, hy + 0.015, 0], [0.04, 0.058, 0.05]), blob([hx + 0.004, hy - 0.03, 0.018], [0.038, 0.036, 0.044]), cone([hx - 0.02, hy, 0.03], 0.017, [hx - 0.03, hy - 0.035, 0.055], 0.014))); // prettier-ignore
  const handClay = sculpt(hands, [-reach, hy - 0.09, -0.09], [reach, hy + 0.11, 0.11], 0.0145);
  dark.push({ clay: handClay, carry: (x, _y, _z, out) => out.push(x > 0 ? B.handL : B.handR, 1) });

  const cloth = kit.of(look.leather ? "leather" : "cloth", look.coat, {
    tiling: 0,
    roughness: look.leather ? 0.9 : 1,
  });
  const under = kit.of("leather", look.under, { tiling: 0 });
  const skins = [
    { skin: engine.addSkin(toSkin(coat, BONES, 0.9)), material: cloth },
    { skin: engine.addSkin(toSkin(dark, BONES, 0.9)), material: under },
  ];
  const plan: Plan = {
    rig,
    size: look.size,
    skins,
    rigid: [],
    bell: { on: "head", at: [0, n + 0.12, 0], size: 0.2 },
  };
  const on = (bone: Bone | "tool"): Model => {
    const model = new Model();
    plan.rigid.push({ model, on: bone });
    return model;
  };
  dressUp(who, plan, on, s, kit, f, engine);
  return plan;
}

const shaft = (m: Model, stuff: MaterialId, from: number, to: number, r = 0.022): void => {
  m.round(stuff).pipe(
    [
      [0, from, 0],
      [0, (from + to) / 2, 0],
      [0, to, 0],
    ],
    r,
    8,
  );
};
/** A cylinder that lies along z. */
const lying = (m: Model, stuff: MaterialId, y: number, profile: readonly P2[], sides = 16): void =>
  lathe(m.round(stuff), profile, sides, ([a, b, c]) => [a, y + c, b]);

const armOf = (k: number): V3[] => [[0, 0.72, 0], [0, 0.78, k * 0.05], [0, 0.86, k * 0.115], [0, 0.96, k * 0.12], [0, 1.4, k * 0.12]]; // prettier-ignore
/** Heads of the founder's hammer, each on its shaft. */
export function hammer(s: Stuff, head: Head): Model {
  const m = new Model();
  const long = head === "clapper" ? 1.62 : 1.02;
  shaft(m, s.timber, -0.3, long);
  m.round(s.cloth[0]!).pipe(
    [
      [0, -0.06, 0],
      [0, 0.07, 0],
    ],
    0.028,
    8,
  );
  m.round(s.cloth[0]!).pipe(
    [
      [0, 0.28, 0],
      [0, 0.42, 0],
    ],
    0.028,
    8,
  );
  m.round(s.bronze).lathe(
    [
      [-0.34, 0],
      [-0.33, 0.034],
      [-0.28, 0.036],
      [-0.27, 0],
    ],
    8,
    [0, 0, 0],
    "y",
  );
  if (head === "maul") {
    lying(m, s.bronzeDark, 1, [[-0.2, 0], [-0.2, 0.098], [-0.185, 0.11], [-0.14, 0.11], [-0.13, 0.095], [0.13, 0.095], [0.14, 0.11], [0.185, 0.11], [0.2, 0.098], [0.2, 0]], 18); // prettier-ignore
    lying(
      m,
      s.gold,
      1,
      [
        [-0.045, 0.094],
        [-0.04, 0.104],
        [0.04, 0.104],
        [0.045, 0.094],
      ],
      18,
    );
    m.flat(s.iron).box([0, 1, 0], [0.05, 0.125, 0.05], 0.01);
  } else if (head === "fork") {
    for (const k of [-1, 1]) m.round(s.bronze).pipe(armOf(k), 0.032, 8);
    m.round(s.gold).lathe(
      [
        [0.66, 0.02],
        [0.68, 0.05],
        [0.74, 0.05],
        [0.76, 0.02],
      ],
      10,
      [0, 0, 0],
      "y",
    );
  } else if (head === "anvil") {
    m.flat(s.iron).box([0, 1, 0.02], [0.1, 0.105, 0.2], 0.022);
    m.flat(s.bronzeDark).box([0, 0.88, 0.02], [0.065, 0.05, 0.13], 0.015);
    lying(
      m,
      s.iron,
      1.02,
      [
        [-0.44, 0],
        [-0.4, 0.022],
        [-0.28, 0.062],
        [-0.17, 0.082],
      ],
      12,
    );
    m.flat(s.bronze).box([0, 1, 0.2], [0.112, 0.118, 0.025], 0.01);
  } else if (head === "clapper") {
    m.round(s.iron).lathe([[0.9, 0.022], [1.2, 0.034], [1.36, 0.05], [1.42, 0.09], [1.5, 0.128], [1.6, 0.128], [1.68, 0.08], [1.72, 0.045], [1.84, 0.035], [1.85, 0]], 16, [0, 0, 0], "y"); // prettier-ignore
    m.round(s.bronze).lathe(
      [
        [1.54, 0.12],
        [1.545, 0.14],
        [1.565, 0.14],
        [1.57, 0.12],
      ],
      16,
      [0, 0, 0],
      "y",
    );
  } else {
    lying(
      m,
      s.bronze,
      1,
      [
        [-0.13, 0],
        [-0.13, 0.09],
        [-0.1, 0.115],
        [0.1, 0.115],
        [0.13, 0.09],
        [0.13, 0],
      ],
      18,
    );
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const [x, y] = [sin(a) * 0.095, cos(a) * 0.095];
        m.round(s.gold).pipe([[x, 1 + y, side * 0.11], [x * 1.15, 1 + y * 1.15, side * 0.19], [x * 0.95, 1 + y * 0.95, side * 0.25]], 0.019, 6); // prettier-ignore
      }
    m.round(s.gold).lathe(
      [
        [0.86, 0.022],
        [0.87, 0.045],
        [0.89, 0.045],
        [0.9, 0.022],
      ],
      10,
      [0, 0, 0],
      "y",
    );
  }
  return m;
}

function dressUp(
  who: Who,
  plan: Plan,
  on: (b: Bone | "tool") => Model,
  s: Stuff,
  kit: Kit,
  f: Frame,
  engine: Engine,
): void {
  // prettier-ignore
  const n = f.neck;
  const visor = kit.material({ baseColor: [0.01, 0.012, 0.014], roughness: 0.25 });
  const eyes = kit.glow(0xffb060, 5);
  const face = (m: Model, stuff: MaterialId, z = 0.035): void => {
    m.round(stuff).lathe([[-0.1, 0], [-0.085, 0.045], [-0.03, 0.078], [0.03, 0.085], [0.09, 0.07], [0.13, 0]], 14, [0, n + 0.115, z], "y"); // prettier-ignore
  };
  switch (who) {
    case "founder": {
      const head = on("head");
      face(head, s.bronzeDark);
      head.flat(visor).box([0, n + 0.137, 0.116], [0.062, 0.0135, 0.012], 0.004);
      for (const k of [-1, 1]) head.round(eyes).lathe([[-0.006, 0], [0, 0.008], [0.006, 0]], 6, [k * 0.027, n + 0.137, 0.126], "y"); // prettier-ignore
      head.round(s.bronze).pipe(
        [
          [0, n + 0.05, 0.12],
          [0, n + 0.115, 0.13],
          [0, n + 0.2, 0.105],
        ],
        0.007,
        5,
      );
      const belt = on("hips");
      const ring = Array.from({ length: 21 }, (_, i): V3 => [sin((i / 20) * TAU) * 0.165, f.waist - 0.05, cos((i / 20) * TAU) * 0.142]); // prettier-ignore
      belt.round(s.iron).pipe(ring, 0.017, 6);
      belt.flat(s.bronze).box([0, f.waist - 0.05, 0.15], [0.03, 0.026, 0.01], 0.004);
      // One's own bell at the hip, and draughts beside it.
      bell(belt.round(s.bronze), [-0.235, f.hip - 0.13, 0.05], 0.15, 16, 0.08);
      belt.round(s.rope).pipe(
        [
          [-0.17, f.waist - 0.05, 0.05],
          [-0.235, f.hip + 0.02, 0.05],
        ],
        0.008,
        5,
      );
      for (const z of [-0.05, 0.01]) belt.round(s.glassWarm).lathe([[-0.05, 0], [-0.05, 0.024], [0.01, 0.024], [0.03, 0.01], [0.05, 0.01], [0.05, 0]], 8, [0.195, f.hip - 0.02, z], "y"); // prettier-ignore
      // Plates on the shoulders.
      for (const [b, k] of [
        ["armL", 1],
        ["armR", -1],
      ] as const) {
        const arm = on(b);
        arm.round(s.bronzeDark).lathe([[-0.06, 0.092], [-0.03, 0.1], [0.02, 0.085], [0.05, 0.05], [0.06, 0]], 14, [k * (f.shoulder + 0.02), f.shoulderY + 0.02, 0], "y"); // prettier-ignore
      }
      scarf(plan, s, f, engine, kit, 0xa32a22, 0.5);
      plan.bell = { on: "hips", at: [-0.235, f.hip - 0.1, 0.05], size: 0.055 };
      return;
    }
    case "verger": {
      // Where a head should be hangs a bell.
      const head = on("head");
      bell(head.round(s.bronze), [0, n - 0.09, 0], 0.4, 24, -0.08);
      const chest = on("chest");
      chest.round(s.cloth[1]!).lathe([[-0.1, 0.17], [-0.05, 0.19], [0.0, 0.13], [0.03, 0.1]], 16, [0, n - 0.02, 0], "y"); // prettier-ignore
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.7, 1.15, 0.02);
      tool.round(s.bronze).pipe(Array.from({ length: 12 }, (_, i): V3 => [0, 1.15 + 0.17 * sin(i * 0.42), 0.17 - 0.17 * cos(i * 0.42)]), 0.026, 7); // prettier-ignore
      plan.bell = { on: "head", at: [0, n + 0.03, 0], size: 0.14 };
      return;
    }
    case "sexton": {
      const back = on("chest");
      bell(back.round(s.bronze), [0, f.waist + 0.02, -0.4], 0.62, 28, -0.3);
      for (const k of [-1, 1]) back.round(s.rope).pipe([[k * 0.12, f.waist + 0.45, -0.3], [k * 0.19, f.shoulderY + 0.06, -0.02], [k * 0.14, f.waist + 0.05, 0.17]], 0.024, 6); // prettier-ignore
      face(on("head"), s.pale, 0.025);
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.5, 1, 0.028);
      tool.flat(s.iron).box([0, 1.2, 0], [0.15, 0.22, 0.014], 0.01);
      tool.flat(s.iron).box([0, 0.98, 0], [0.17, 0.02, 0.028], 0.006);
      tool.round(s.timberDark).pipe(
        [
          [-0.1, -0.5, 0],
          [0.1, -0.5, 0],
        ],
        0.022,
        6,
      );
      plan.bell = { on: "chest", at: [0, f.waist + 0.17, -0.36], size: 0.24 };
      return;
    }
    case "wader": {
      const head = on("head");
      // The long face of a bird, in bronze.
      lathe(head.round(s.bronze), [[0, 0.075], [0.08, 0.06], [0.2, 0.026], [0.36, 0.006], [0.37, 0]], 10, ([a, b, c]) => [a, n + 0.12 + c * 0.9 - b * 0.35, 0.06 + b]); // prettier-ignore
      for (const k of [-1, 1]) head.round(eyes).lathe([[-0.012, 0], [0, 0.014], [0.012, 0]], 6, [k * 0.055, n + 0.145, 0.115], "y"); // prettier-ignore
      for (const [b, k] of [
        ["shinL", 1],
        ["shinR", -1],
      ] as const) {
        const shin = on(b);
        bell(shin.round(s.bronze), [k * f.legX, f.hip - 0.02 - f.leg[0] - 0.13, 0.085], 0.12, 14);
        shin.round(s.rope).pipe(Array.from({ length: 9 }, (_, i): V3 => [k * f.legX + sin((i / 8) * TAU) * 0.052, f.hip - 0.04 - f.leg[0], cos((i / 8) * TAU) * 0.052]), 0.011, 5); // prettier-ignore
      }
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.7, 1.3, 0.018);
      tool.round(s.bronze).lathe(
        [
          [1.28, 0.03],
          [1.4, 0.045],
          [1.72, 0],
        ],
        6,
        [0, 0, 0],
        "y",
      );
      plan.bell = { on: "head", at: [0, n + 0.12, 0.1], size: 0.085 };
      return;
    }
    case "canon": {
      const head = on("head");
      face(head, s.bronze, 0.0);
      head.flat(visor).box([0, n + 0.13, 0.082], [0.06, 0.012, 0.012], 0.003);
      // A tall hat in two leaves.
      for (const k of [-1, 1]) {
        const leaf: V3[] = [[-0.105, n + 0.17, k * 0.055], [0.105, n + 0.17, k * 0.055], [0.12, n + 0.34, k * 0.05], [0, n + 0.5, k * 0.015], [-0.12, n + 0.34, k * 0.05]]; // prettier-ignore
        head.flat(s.cloth[0]!).face(leaf, [0, 0, k]);
        head.round(s.gold).pipe([...leaf, leaf[0]!], 0.012, 5);
      }
      for (const k of [-1, 1]) head.flat(s.cloth[0]!).face([[k * 0.105, n + 0.17, -0.055], [k * 0.105, n + 0.17, 0.055], [k * 0.12, n + 0.34, 0.05], [k * 0.12, n + 0.34, -0.05]], [k, 0, 0]); // prettier-ignore
      // Half a bell on the left arm, its hollow to the bearer.
      const arm = on("foreL");
      const [ex, ey] = [f.shoulder + 0.42 * f.arm[0], f.shoulderY - 0.9075 * f.arm[0]];
      const shield = arm.round(s.bronze);
      const half = (grow: number, out: boolean): void => {
        const rows = [
          [-0.42, 0.33],
          [-0.41, 0.36],
          [-0.36, 0.34],
          [-0.2, 0.29],
          [0.05, 0.25],
          [0.24, 0.22],
          [0.33, 0.13],
          [0.36, 0],
        ].map(([y, r]) =>
          // prettier-ignore
          Array.from({ length: 13 }, (_, i): V3 => {
            const a = (i / 12 - 0.5) * 2.7;
            const q = max(0, r! - grow);
            return [ex + 0.05 + sin(a) * q, ey - 0.02 + y!, -0.07 + cos(a) * q];
          }),
        );
        shield.grid(out ? rows : rows.toReversed());
      };
      half(0, true);
      half(0.022, false);
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.25, 0.72, 0.022);
      tool.round(s.bronze).lathe([[0.66, 0.03], [0.7, 0.06], [0.76, 0.105], [0.88, 0.115], [0.98, 0.07], [1.03, 0]], 8, [0, 0, 0], "y"); // prettier-ignore
      plan.bell = { on: "head", at: [0, n + 0.3, 0], size: 0.1 };
      return;
    }
    case "precentor": {
      const head = on("head");
      face(head, s.pale, 0.0);
      head.round(s.cloth[2]!).lathe([[-0.02, 0.1], [0.05, 0.13], [0.2, 0.17], [0.21, 0.15], [0.1, 0.11]], 16, [0, n - 0.06, -0.01], "y"); // prettier-ignore
      bell(head.round(s.bronze), [0, n + 0.17, 0], 0.26, 18);
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.2, 0.95, 0.014);
      for (let i = 0; i < 5; i++) {
        const k = (i - 2) * 0.1;
        tool.round(s.gold).pipe(
          [
            [0, 0.7 + 0.04 * (2 - abs(i - 2)), 0],
            [k, 0.88 + 0.03 * (2 - abs(i - 2)), 0],
          ],
          0.008,
          4,
        );
        bell(tool.round(s.gold), [k, 0.88 + 0.03 * (2 - abs(i - 2)) - 0.09, 0], 0.09, 10);
      }
      plan.bell = { on: "head", at: [0, n + 0.24, 0], size: 0.095 };
      return;
    }
    case "osmund": {
      const head = on("head");
      // A bare old head with a beard, and a band over the eyes.
      const skin = kit.of("leather", 0x9a7a66, { tiling: 0 });
      head.round(skin).lathe([[-0.14, 0.05], [-0.06, 0.095], [0.03, 0.115], [0.11, 0.108], [0.17, 0.065], [0.19, 0]], 16, [0, n + 0.1, 0.01], "y"); // prettier-ignore
      head.round(s.cloth[0]!).lathe([[0, 0.114], [0.005, 0.122], [0.045, 0.122], [0.05, 0.114]], 16, [0, n + 0.12, 0.01], "y"); // prettier-ignore
      head.round(s.rope).lathe([[-0.34, 0], [-0.28, 0.035], [-0.12, 0.075], [-0.02, 0.09], [0.02, 0.07]], 10, [0, n + 0.06, 0.055], "y"); // prettier-ignore
      const chest = on("chest");
      for (const k of [-1, 1]) chest.round(s.rope).pipe([[k * 0.24, f.shoulderY + 0.06, -0.05], [k * 0.05, f.chest, 0.21], [-k * 0.2, f.waist - 0.02, 0.12]], 0.028, 6); // prettier-ignore
      // The tenor on a yoke of oak.
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.42, 1.0, 0.04);
      tool.flat(s.timberDark).box([0, 1.0, 0], [0.09, 0.07, 0.2], 0.02);
      for (const k of [-0.13, 0.13]) tool.round(s.iron).lathe([[0.9, 0.06], [0.93, 0.075], [1.07, 0.075], [1.1, 0.06]], 8, [0, 0, k], "y"); // prettier-ignore
      const big = tool.round(s.bronze);
      bell(big, [0, 0.98, 0], 0.82, 36, Math.PI);
      plan.bell = { on: "tool", at: [0, 1.6, 0], size: 0.36 };
      return;
    }
    case "prime":
    case "compline": {
      const own = who === "prime" ? s.gold : s.bronzeDark;
      // Her skirt is the bell itself.
      const skirt = on("hips");
      bell(skirt.round(own), [0, 0.06, 0], 1.3, 40);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        skirt.round(s.bronze).pipe([[sin(a) * 0.52, 0.42, cos(a) * 0.52], [sin(a + 0.13) * 0.475, 0.62, cos(a + 0.13) * 0.475], [sin(a + 0.26) * 0.52, 0.42, cos(a + 0.26) * 0.52]], 0.014, 5); // prettier-ignore
      }
      face(on("head"), s.pale, 0.028);
      const crown = on("head");
      for (let i = 0; i < 9; i++) {
        const a = ((i - 4) / 9) * 3.6;
        const h = who === "prime" ? 0.2 + 0.05 * cos(a) : 0.1;
        crown.round(s.gold).pipe([[sin(a) * 0.13, n + 0.2, cos(a) * 0.11 - 0.03], [sin(a) * (0.16 + h * 0.3), n + 0.22 + h, cos(a) * 0.1 - 0.05]], 0.009, 5); // prettier-ignore
      }
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.3, 1.0, 0.018);
      // Hers is a sun, hers a sickle moon.
      if (who === "prime") {
        tool.round(s.gold).pipe(Array.from({ length: 21 }, (_, i): V3 => [0, 1.18 + sin((i / 20) * TAU) * 0.17, cos((i / 20) * TAU) * 0.17]), 0.022, 7); // prettier-ignore
        for (let i = 0; i < 12; i++) tool.round(s.gold).pipe([[0, 1.18 + sin((i / 12) * TAU) * 0.18, cos((i / 12) * TAU) * 0.18], [0, 1.18 + sin((i / 12) * TAU) * 0.28, cos((i / 12) * TAU) * 0.28]], 0.012, 5); // prettier-ignore
      } else tool.round(s.bronze).pipe(Array.from({ length: 15 }, (_, i): V3 => [0, 1.05 + 0.32 * sin(i * 0.24 - 0.2), 0.3 - 0.32 * cos(i * 0.24 - 0.2)]), 0.028, 7); // prettier-ignore
      plan.bell = { on: "hips", at: [0, 0.4, 0], size: 0.4 };
      return;
    }
    case "ashlar": {
      const head = on("head");
      face(head, s.gold, 0.012);
      head.flat(visor).box([0, n + 0.137, 0.092], [0.06, 0.012, 0.012], 0.003);
      // White hair, tied back, and a short beard.
      const hair = kit.of("cloth", 0xd9d4c8, { tiling: 4 });
      head.round(hair).lathe([[-0.05, 0.075], [0.03, 0.105], [0.11, 0.108], [0.18, 0.075], [0.21, 0]], 14, [0, n + 0.1, -0.022], "y"); // prettier-ignore
      head.round(hair).pipe(
        [
          [0, n + 0.16, -0.11],
          [0, n + 0.06, -0.17],
          [0.01, n - 0.12, -0.16],
        ],
        0.034,
        7,
      );
      const chest = on("chest");
      chest.round(s.gold).pipe(Array.from({ length: 13 }, (_, i): V3 => [sin((i / 12 - 0.5) * 3.8) * 0.17, f.shoulderY + 0.02 - 0.16 * cos((i / 12 - 0.5) * 3.8), 0.06 + 0.1 * cos((i / 12 - 0.5) * 3.8)]), 0.013, 5); // prettier-ignore
      const belt = on("hips");
      bell(belt.round(s.gold), [-0.25, f.hip - 0.17, 0.05], 0.24, 20, 0.06);
      const tool = on("tool");
      plan.rigid[plan.rigid.length - 1] = { model: hammer(s, "maul"), on: "tool" };
      void tool;
      scarf(plan, s, f, engine, kit, 0x2d3b46, 0.55);
      plan.bell = { on: "hips", at: [-0.25, f.hip - 0.12, 0.05], size: 0.085 };
      return;
    }
    case "pell": {
      const head = on("head");
      const skin = kit.of("leather", 0xb08a70, { tiling: 0 });
      head.round(skin).lathe([[-0.12, 0.04], [-0.05, 0.085], [0.03, 0.1], [0.1, 0.092], [0.16, 0.05], [0.17, 0]], 14, [0, n + 0.1, 0.01], "y"); // prettier-ignore
      for (const k of [-1, 1]) head.round(visor).lathe([[-0.012, 0], [0, 0.01], [0.012, 0]], 6, [k * 0.035, n + 0.13, 0.1], "y"); // prettier-ignore
      // A hat as wide as a lid.
      head.round(s.cloth[2]!).lathe([[0.17, 0], [0.165, 0.1], [0.14, 0.3], [0.155, 0.31], [0.2, 0.13], [0.27, 0.1], [0.33, 0.04], [0.34, 0]], 20, [0, n, 0], "y"); // prettier-ignore
      const tool = on("tool");
      shaft(tool, s.timberDark, -0.75, 1.15, 0.017);
      tool.round(s.iron).pipe(
        [
          [0, 1.13, 0],
          [0, 1.2, 0.1],
          [0, 1.15, 0.2],
          [0, 1.08, 0.2],
        ],
        0.012,
        5,
      );
      tool.round(s.flame).lathe(
        [
          [0.86, 0],
          [0.9, 0.035],
          [0.97, 0.04],
          [1.03, 0],
        ],
        8,
        [0, 0, 0.2],
        "y",
      );
      for (let i = 0; i < 6; i++) {
        const [a, c] = [sin((i / 6) * TAU) * 0.075, cos((i / 6) * TAU) * 0.075];
        tool.round(s.iron).pipe(
          [
            [a, 0.84, 0.2 + c],
            [a, 1.05, 0.2 + c],
            [0, 1.1, 0.2],
          ],
          0.007,
          4,
        );
      }
      scarf(plan, s, f, engine, kit, 0xc08a2c, 0.35);
      plan.bell = { on: "tool", at: [0, 0.95, 0.2], size: 0.01 };
    }
  }
}
/** A strip of cloth from the neck down the back, on bones of its own. */
function scarf(
  plan: Plan,
  s: Stuff,
  f: Frame,
  engine: Engine,
  kit: Kit,
  colour: number,
  long: number,
): void {
  void s;
  const m = new Model();
  const stuff = kit.of("cloth", colour, { tiling: 0 });
  const y0 = f.shoulderY + 0.05;
  const around = Array.from({ length: 15 }, (_, i): V3 => [sin((i / 14) * TAU) * 0.105, y0 + 0.015 * sin(i * 1.4), cos((i / 14) * TAU) * 0.1 - 0.005]); // prettier-ignore
  m.round(stuff).pipe(around, 0.04, 8);
  for (const k of [-0.045, 0.05]) {
    const path = Array.from({ length: 9 }, (_, i): V3 => [k * (1 + i * 0.1), y0 - (i / 8) * long * (k > 0 ? 1 : 0.82), -0.13 - 0.05 * sin((i / 8) * 2)]); // prettier-ignore
    ribbon(m.round(stuff), path, () => [0.052, 0, 0.008]);
  }
  for (const [, mesh] of m.each(60)) {
    const count = mesh.vertices.length / 8;
    const [joints, weights] = [new Uint8Array(count * 4), new Uint8Array(count * 4)];
    for (let i = 0; i < count; i++) {
      const [y, z] = [mesh.vertices[i * 8 + 1]!, mesh.vertices[i * 8 + 2]!];
      mesh.vertices[i * 8 + 6] = mesh.vertices[i * 8]! / 0.6;
      mesh.vertices[i * 8 + 7] = y / 0.6;
      const hangs = z < -0.09 ? max(0, min(1, (y0 - 0.03 - y) / 0.1)) : 0;
      const end = max(0, min(1, (y0 - 0.16 - y) / 0.2)) * hangs;
      const [a, b] = [Math.round((hangs - end) * 255), Math.round(end * 255)];
      joints.set([B.chest, B.tail, B.tailEnd, 0], i * 4);
      weights.set([255 - a - b, a, b, 0], i * 4);
    }
    plan.skins.push({
      skin: engine.addSkin({ mesh, joints, weights, bones: BONES }),
      material: stuff,
    });
  }
}
