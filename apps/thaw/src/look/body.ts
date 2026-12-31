/** Everybody on two legs: clothes and skin as clay on bones, what is of metal, ice and glass in rigid pieces. */
import type { Engine, MaterialId, SkinId } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { blob, both, type Carry, type Clay, cone, type Field, meet, nearest, sculpt, toSkin, without } from "./clay"; // prettier-ignore
import { type Kit, Model } from "./kit";
import { B, type Bone, BONES, type Frame, Rig, SLIM } from "./rig";
import { lathe, ribbon, TAU } from "./shapes";
import type { Stuff } from "./stuff";

const { sin, max, min, hypot, atan2 } = Math;
export type Who = "sunniva" | "eskil" | "pike" | "page" | "porter" | "master" | "skater" | "host" | "lady" | "man" | "cook"; // prettier-ignore
export interface Plan {
  rig: Rig;
  size: number;
  skins: { skin: SkinId; material: MaterialId }[];
  /** In the space of the body at rest; `tool` along y from the right hand, `lantern` down from the left. */
  rigid: { model: Model; on: Bone | "tool" | "lantern"; shadow?: boolean }[];
}
interface Look {
  frame: Frame;
  size: number;
  coat: MaterialId;
  under: MaterialId;
  skin: MaterialId;
  hair: MaterialId | null;
  trim: MaterialId | null;
  /** Where the coat ends, how wide it is there, how deep its folds are, whether it is open in front. */
  hem: number;
  flare: number;
  folds: number;
  slit: boolean;
  stout: number;
  sleeve: number;
  braid: boolean;
  face: boolean;
  cell: number;
}
const frame = (more: Partial<Frame>): Frame => ({ ...SLIM, ...more });
const TALL = frame({ hip: 1.0, waist: 1.13, chest: 1.3, neck: 1.55, shoulderY: 1.48, shoulder: 0.2, arm: [0.3, 0.29], leg: [0.47, 0.46], legX: 0.1 }); // prettier-ignore

function lookOf(who: Who, s: Stuff): Look {
  const ice: Look = { frame: TALL, size: 1, coat: s.guard, under: s.guardDark, skin: s.guard, hair: null, trim: null, hem: 0.62, flare: 0.26, folds: 0.008, slit: true, stout: 1, sleeve: 0.062, braid: false, face: false, cell: 0.026 }; // prettier-ignore
  switch (who) {
    case "sunniva":
      return { frame: SLIM, size: 1, coat: s.coat, under: s.leggings, skin: s.skin, hair: s.hair, trim: s.fur, hem: 0.52, flare: 0.255, folds: 0.013, slit: true, stout: 0.86, sleeve: 0.049, braid: true, face: true, cell: 0.0205 }; // prettier-ignore
    case "eskil":
      return { frame: TALL, size: 0.98, coat: s.shirt, under: s.leggings, skin: s.skin, hair: s.hairDark, trim: null, hem: 0.72, flare: 0.21, folds: 0.01, slit: false, stout: 0.94, sleeve: 0.06, braid: false, face: true, cell: 0.024 }; // prettier-ignore
    case "man":
      return { frame: TALL, size: 1, coat: s.velvet, under: s.leggings, skin: s.skin, hair: s.hairDark, trim: s.gold, hem: 0.55, flare: 0.27, folds: 0.012, slit: true, stout: 0.96, sleeve: 0.058, braid: false, face: true, cell: 0.028 }; // prettier-ignore
    case "cook":
      return { frame: TALL, size: 0.96, coat: s.linen, under: s.leggings, skin: s.skin, hair: s.hairGrey, trim: null, hem: 0.5, flare: 0.31, folds: 0.012, slit: false, stout: 1.3, sleeve: 0.07, braid: false, face: true, cell: 0.03 }; // prettier-ignore
    case "lady":
      return { frame: SLIM, size: 1.02, coat: s.gown, under: s.gown, skin: s.skin, hair: s.hairDark, trim: s.gold, hem: 0.05, flare: 0.46, folds: 0.026, slit: false, stout: 0.84, sleeve: 0.045, braid: false, face: true, cell: 0.027 }; // prettier-ignore
    case "page":
      return { ...ice, frame: SLIM, size: 1.02, hem: 0.7, flare: 0.21, stout: 0.88, sleeve: 0.05 };
    case "porter":
      return { ...ice, size: 1.12, stout: 1.35, sleeve: 0.09, hem: 0.5, flare: 0.33 };
    case "master":
      return { ...ice, coat: s.masterCoat, size: 1.04, stout: 0.9, sleeve: 0.052, hem: 0.36, flare: 0.33, folds: 0.016 }; // prettier-ignore
    case "skater":
      return { ...ice, coat: s.skater, frame: SLIM, size: 1.05, stout: 0.86, sleeve: 0.047, hem: 0.74, flare: 0.34, folds: 0.02, slit: false }; // prettier-ignore
    case "host":
      return { ...ice, coat: s.hostCoat, under: s.guardDark, skin: s.hostSkin, hair: s.hairWhite, trim: s.fur, size: 1.12, hem: 0.1, flare: 0.44, folds: 0.024, slit: true, face: true, cell: 0.025 }; // prettier-ignore
    default:
      return ice;
  }
}

const ofHands: Carry = (x, _y, _z, out) => out.push(x > 0 ? B.handL : B.handR, 1);
export function createBody(engine: Engine, kit: Kit, s: Stuff, who: Who): Plan {
  const look = lookOf(who, s);
  const f = look.frame;
  const rig = new Rig(f);
  const at = (b: Bone): V3 => rig.rest[B[b]]!;
  const w = look.stout;
  const { hem, flare, folds, sleeve, cell } = look;
  const [shoulder, elbow, hand] = [at("armL"), at("foreL"), at("handL")];
  const woman = who === "sunniva" || who === "lady" || who === "page" || who === "skater";
  const n = f.neck;

  // The upper part, with its sleeves.
  const trunk = meet(
    0.08,
    blob([0, f.chest + 0.05, 0.004], [0.152 * w, (n - f.chest) * 0.72, 0.112 * w]),
    ...(woman ? [both(blob([0.055, f.chest + 0.055, 0.062], [0.058, 0.06, 0.05]))] : []),
    blob([0, f.waist + 0.01, 0], [0.122 * w, 0.15, 0.095 * w]),
    both(cone([0.04, n - 0.075, -0.012], 0.056 * w, [shoulder[0] - 0.012, shoulder[1] - 0.012, -0.004], 0.062 * w)), // prettier-ignore
    cone([0, n - 0.09, -0.01], 0.06, [0, n - 0.02, 0], 0.05),
  );
  const cuff: V3 = [hand[0] - (hand[0] - elbow[0]) * 0.16, hand[1] + (elbow[1] - hand[1]) * 0.16, 0]; // prettier-ignore
  const wide = who === "master" || who === "host" ? 1.7 : 1.05;
  const arms = both(meet(0.04, cone(shoulder, sleeve * 1.18, elbow, sleeve * 0.9), cone(elbow, sleeve * 0.9, cuff, sleeve * 0.82 * wide))); // prettier-ignore
  const top = f.waist + 0.03;
  const skirt: Field = (x, y, z) => {
    const t = (top - y) / (top - hem);
    const a = atan2(x, z);
    const k = max(0, min(1.1, t));
    const fold = folds * k * (sin(a * 8 + 1) + 0.6 * sin(a * 13 + 4 * k));
    const r = 0.118 * w + (flare - 0.118 * w) * k ** 0.8 + fold;
    let d = (hypot(x, z * 1.12) - r) * 0.86;
    // Thin as cloth, so that legs show below.
    d = max(d, -(d + 0.046));
    if (look.slit) d = max(d, (0.01 + 0.07 * k * k - Math.abs(x) - (z > 0 ? 0 : 1)) * 0.8);
    return max(d, hem - y - 0.01 * sin(a * 9), y - top - 0.02);
  };
  const lines: [number, V3, V3][] = [
    [B.hips, at("hips"), [0, f.hip - 0.04, 0]], [B.spine, at("spine"), [0, f.chest - 0.04, 0]], [B.chest, at("chest"), [0, n - 0.05, 0]],
    [B.armL, shoulder, elbow], [B.foreL, elbow, hand], [B.armR, at("armR"), at("foreR")], [B.foreR, at("foreR"), at("handR")],
  ]; // prettier-ignore
  const hung: Carry = (x, y, _z, out) => {
    const k = max(0, min(1, (f.waist - 0.04 - y) / (f.waist - 0.1)));
    const left = max(0, min(1, 0.5 + x * 3.4));
    const knee = max(0, min(1, (f.hip - f.leg[0] * 0.8 - y) / (f.leg[0] * 0.8)));
    out.push(B.skirt, 1.1 - k * 0.72, B.spine, max(0, (y - f.waist + 0.06) * 9));
    out.push(B.legL, k * left * (1 - knee * 0.5) * 1.3, B.shinL, k * left * knee * 0.4);
    out.push(B.legR, k * (1 - left) * (1 - knee * 0.5) * 1.3, B.shinR, k * (1 - left) * knee * 0.4); // prettier-ignore
  };
  const reach = hand[0] + 0.14;
  const skins: Plan["skins"] = [];
  const add = (
    material: MaterialId,
    pieces: { clay: Clay; carry: Carry }[],
    repeat = 0.9,
  ): void => {
    skins.push({ skin: engine.addSkin(toSkin(pieces, BONES, repeat)), material });
  };
  add(look.coat, [
    { clay: sculpt(meet(0.025, trunk, arms), [-reach, f.hip - 0.14, -0.32], [reach, n + 0.04, 0.32], cell), carry: nearest(lines) }, // prettier-ignore
    { clay: sculpt(skirt, [-flare - 0.08, hem - 0.05, -flare - 0.08], [flare + 0.08, top + 0.06, flare + 0.08], cell), carry: hung }, // prettier-ignore
  ]);

  // Legs and boots.
  const [hip, knee, foot] = [at("legL"), at("shinL"), at("footL")];
  const g = w ** 0.5;
  const legs = both(meet(0.045, cone([hip[0], hip[1] - 0.02, 0], 0.076 * g, knee, 0.05 * g), cone([knee[0], knee[1] - 0.02, -0.006], 0.052 * g, [foot[0], foot[1] + 0.03, 0], 0.036 * g))); // prettier-ignore
  const boots = both(meet(0.035, cone([foot[0], foot[1] + 0.2, -0.004], 0.056 * g, [foot[0], foot[1] - 0.01, -0.012], 0.047 * g), cone([foot[0], foot[1] - 0.02, -0.028], 0.043, [foot[0] + 0.012, 0.036, 0.13], 0.036), blob([foot[0], 0.035, -0.042], [0.041, 0.038, 0.044]))); // prettier-ignore
  const legLines = (["L", "R"] as const).flatMap((k): [number, V3, V3][] => [
    [B[`leg${k}`], at(`leg${k}`), at(`shin${k}`)], [B[`shin${k}`], at(`shin${k}`), at(`foot${k}`)], [B[`foot${k}`], [at(`foot${k}`)[0], 0.03, -0.03], [at(`foot${k}`)[0] * 1.1, 0.03, 0.14]],
  ]); // prettier-ignore
  const side: Carry = (x, y, z, out) => {
    const list: number[] = [];
    nearest(legLines, 5)(x, y, z, list);
    // One leg never pulls at the other.
    for (let i = 0; i < 6; i++) if (i < 3 === x > 0) out.push(list[i * 2]!, list[i * 2 + 1]!);
  };
  if (who !== "lady") {
    add(look.under, [{ clay: sculpt(legs, [-0.3, 0.1, -0.16], [0.3, f.hip + 0.08, 0.16], cell), carry: side }]); // prettier-ignore
    add(who === "sunniva" || who === "eskil" || who === "man" || who === "cook" ? s.boots : look.under, [{ clay: sculpt(boots, [-0.3, -0.02, -0.14], [0.3, foot[1] + 0.3, 0.22], cell * 0.92), carry: side }]); // prettier-ignore
  }

  // Hands.
  const [hx, hy] = [hand[0] + 0.02, hand[1] - 0.045];
  const hands = both(meet(0.022, blob([hx - 0.01, hy + 0.012, 0], [0.028, 0.05, 0.036]), blob([hx + 0.002, hy - 0.028, 0.012], [0.027, 0.03, 0.034]), cone([hx - 0.014, hy, 0.022], 0.012, [hx - 0.02, hy - 0.03, 0.044], 0.01))); // prettier-ignore
  add(who === "sunniva" ? s.gloves : look.skin, [{ clay: sculpt(hands, [-reach, hy - 0.08, -0.08], [reach, hy + 0.09, 0.09], 0.0125), carry: ofHands }]); // prettier-ignore

  // The head.
  const headOnly: Carry = (_x, y, _z, out) => {
    const k = max(0, min(1, (n + 0.02 - y) / 0.09));
    out.push(B.head, 1.001 - k, B.chest, k);
  };
  const skull = blob([0, n + 0.152, 0.004], [0.075, 0.1, 0.094]);
  const face = meet(
    0.03,
    skull,
    blob([0, n + 0.085, 0.036], [0.052, 0.062, 0.058]),
    cone([0, n + 0.036, 0.052], 0.02, [0, n + 0.05, 0.062], 0.022),
    cone([0, n + 0.128, 0.094], 0.009, [0, n + 0.1, 0.108], 0.0125),
    cone([0, n - 0.05, -0.005], 0.046, [0, n + 0.06, 0.002], 0.042),
  );
  const eyes = both(blob([0.032, n + 0.134, 0.1], [0.02, 0.014, 0.018]));
  if (look.face) add(look.skin, [{ clay: sculpt(without(face, eyes, 0.012), [-0.12, n - 0.06, -0.13], [0.12, n + 0.28, 0.15], 0.0125), carry: headOnly }]); // prettier-ignore
  if (look.hair) {
    const cap = without(
      meet(
        0.03,
        blob([0, n + 0.166, -0.014], [0.09, 0.106, 0.104]),
        blob([0, n + 0.11, -0.055], [0.076, 0.09, 0.066]),
        ...(who === "lady" ? [blob([0, n + 0.25, -0.05], [0.055, 0.05, 0.055])] : []),
        ...(who === "host"
          ? [both(cone([0.05, n + 0.1, -0.05], 0.05, [0.075, n - 0.1, -0.05], 0.035))]
          : []),
      ),
      meet(0.02, blob([0, n + 0.09, 0.118], [0.071, 0.098, 0.09]), blob([0, n + 0.02, 0.07], [0.09, 0.07, 0.09])), // prettier-ignore
      0.018,
    );
    const pieces: { clay: Clay; carry: Carry }[] = [{ clay: sculpt(cap, [-0.13, n - 0.18, -0.16], [0.13, n + 0.33, 0.12], 0.0135), carry: headOnly }]; // prettier-ignore
    if (look.braid) {
      const [b1, b2, b3] = [at("braid"), at("braidMid"), at("braidEnd")];
      // Plaited: knots one below the other, a little left and right.
      const knots = Array.from({ length: 11 }, (_, i): Field => {
        const t = i / 10;
        const y = b1[1] - t * 0.5;
        const z = b1[2] - 0.035 * sin(t * 2.4);
        return blob([(i % 2 ? 1 : -1) * 0.012, y, z], [0.031 - t * 0.012, 0.034, 0.03 - t * 0.011]);
      });
      const braid = meet(0.018, ...knots, blob([0, b1[1] - 0.555, b1[2] - 0.03], [0.021, 0.045, 0.02])); // prettier-ignore
      const chain: Carry = (_x, y, _z, out) => {
        const a = max(0, min(1, (y - b2[1]) / (b1[1] - b2[1]) + 0.5));
        const c = max(0, min(1, (b3[1] - y) / 0.12 + 0.6));
        out.push(B.head, max(0, (y - b1[1]) * 20), B.braid, a, B.braidMid, 1 - Math.abs(a - 0.4) - c * 0.6, B.braidEnd, c); // prettier-ignore
      };
      pieces.push({ clay: sculpt(braid, [-0.07, b1[1] - 0.63, b1[2] - 0.1], [0.07, b1[1] + 0.05, b1[2] + 0.06], 0.0125), carry: chain }); // prettier-ignore
    }
    add(look.hair, pieces, 0.3);
  }
  if (look.trim === s.fur) {
    // Fur at the neck and the wrists, and along the hem.
    const collar: Field = (x, y, z) => {
      const a = atan2(x, z);
      const r = hypot(x, z + 0.004) - 0.075 - 0.007 * sin(a * 17 + y * 60);
      return hypot(r * 0.95, (y - (n - 0.036) - 0.014 * sin(a)) * 1.05) - 0.036;
    };
    const wrists = both(blob([cuff[0], cuff[1], 0], [0.05, 0.036, 0.05]));
    const hemFur: Field = (x, y, z) => {
      const a = atan2(x, z);
      const fold = folds * (sin(a * 8 + 1) + 0.6 * sin(a * 13 + 4));
      const r = hypot(x, z * 1.12) - (flare + fold) + 0.012;
      const open = look.slit && z > 0 ? 0.072 - Math.abs(x) : -1;
      return max(hypot(r, (y - hem - 0.012) * 0.8) - 0.026 - 0.004 * sin(a * 40), open);
    };
    add(s.fur, [
      { clay: sculpt(collar, [-0.15, n - 0.11, -0.15], [0.15, n + 0.04, 0.15], 0.015), carry: (_x, _y, _z, out) => out.push(B.chest, 0.75, B.head, 0.25) }, // prettier-ignore
      { clay: sculpt(wrists, [-reach, cuff[1] - 0.06, -0.08], [reach, cuff[1] + 0.06, 0.08], 0.015), carry: (x, _y, _z, out) => out.push(x > 0 ? B.foreL : B.foreR, 1) }, // prettier-ignore
      { clay: sculpt(hemFur, [-flare - 0.09, hem - 0.05, -flare - 0.09], [flare + 0.09, hem + 0.07, flare + 0.09], 0.02), carry: hung }, // prettier-ignore
    ], 0.4); // prettier-ignore
  }
  const plan: Plan = { rig, size: look.size, skins, rigid: [] };
  const on = (bone: Bone | "tool" | "lantern", shadow = true): Model => {
    const model = new Model();
    plan.rigid.push({ model, on: bone, shadow });
    return model;
  };
  if (look.face) {
    const head = on("head", false);
    for (const k of [-1, 1]) {
      lathe(head.round(s.eyeWhite), [[-0.012, 0], [-0.006, 0.011], [0.004, 0.012], [0.012, 0]], 10, ([a, b, c]) => [k * 0.032 + a, n + 0.134 + c * 0.9, 0.084 + b]); // prettier-ignore
      lathe(head.round(s.eyeDark), [[0, 0.0066], [0.003, 0.005], [0.0035, 0]], 10, ([a, b, c]) => [k * 0.032 + a, n + 0.134 + c, 0.0935 + b]); // prettier-ignore
      ribbon(head.round(look.hair ?? s.hairDark), [[k * 0.014, n + 0.158, 0.098], [k * 0.032, n + 0.164, 0.096], [k * 0.052, n + 0.157, 0.083]], () => [0, 0.0028, 0]); // prettier-ignore
    }
    head.round(s.lips).pipe([[-0.018, n + 0.077, 0.087], [0, n + 0.076, 0.0945], [0.018, n + 0.077, 0.087]], 0.0042, 6); // prettier-ignore
  }
  dress(who, on, s, f);
  return plan;
}

/** A belt, or anything else that lies around somebody. */
const ring = (y: number, rx: number, rz: number, wave = 0): V3[] => Array.from({ length: 25 }, (_, i): V3 => [sin((i / 24) * TAU) * rx, y + wave * Math.cos((i / 24) * TAU), Math.cos((i / 24) * TAU) * rz]); // prettier-ignore
/** A blade along y, `wide` at its foot. */
export function blade(
  m: Model,
  stuff: MaterialId,
  from: number,
  to: number,
  wide: number,
  thick = 0.011,
  bend = 0,
): void {
  // prettier-ignore
  const rows: V3[][] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const k = (1 - t ** 5) * (0.8 + 0.2 * sin(t * 3.1)) + 0.001;
    const y = from + (to - from) * t;
    const z = bend * t * t;
    rows.push([
      [thick * k, y, z],
      [0, y, z + wide * k],
      [-thick * k, y, z],
      [0, y, z - wide * k],
    ]);
  }
  m.flat(stuff).grid(rows, true);
}
function dress(
  who: Who,
  on: (b: Bone | "tool" | "lantern", shadow?: boolean) => Model,
  s: Stuff,
  f: Frame,
): void {
  // prettier-ignore
  const n = f.neck;
  if (who === "sunniva") {
    const belt = on("spine");
    belt.round(s.boots).pipe(ring(f.waist - 0.035, 0.124, 0.104), 0.015, 6);
    belt.flat(s.gold).box([0, f.waist - 0.035, 0.112], [0.02, 0.018, 0.006], 0.003);
    const chest = on("chest", false);
    for (let i = 0; i < 4; i++) lathe(chest.round(s.gold), [[0, 0.009], [0.005, 0.006], [0.006, 0]], 8, ([a, b, c]) => [a, f.chest + 0.13 - i * 0.055 + c, 0.106 + b + (i === 1 ? 0.012 : 0)]); // prettier-ignore
    const tie = on("braidEnd", false);
    lathe(tie.round(s.coat), [[0, 0.02], [0.012, 0.024], [0.024, 0.02]], 10, ([a, b, c]) => [a, n + 0.1 - 0.505 + b, -0.135 + c]); // prettier-ignore
    // Glass on an iron, as glass-blowers have it.
    const tool = on("tool");
    tool.round(s.boots).pipe(
      [
        [0, -0.09, 0],
        [0, 0.06, 0],
      ],
      0.0135,
      8,
    );
    lathe(tool.round(s.gold), [[-0.115, 0], [-0.11, 0.016], [-0.09, 0.018], [-0.085, 0]], 10, (p) => p); // prettier-ignore
    tool.round(s.gold).pipe([[0, 0.055, -0.055], [0, 0.068, -0.03], [0, 0.07, 0.03], [0, 0.056, 0.055]], 0.0085, 7); // prettier-ignore
    blade(tool, s.bladeHot, 0.07, 0.86, 0.02, 0.0085);
    lantern(on("lantern"), s);
    return;
  }
  if (who === "eskil") {
    const apron = on("spine");
    apron.round(s.boots).pipe(ring(f.waist - 0.03, 0.135, 0.112), 0.013, 6);
    return;
  }
  if (who === "lady" || who === "man" || who === "cook") {
    const belt = on("spine");
    if (who !== "cook") belt.round(s.gold).pipe(ring(f.waist - 0.03, 0.13, 0.108), 0.008, 6);
    if (who === "cook") lathe(on("head").round(s.linen), [[0.2, 0.094], [0.27, 0.1], [0.3, 0.14], [0.36, 0.145], [0.4, 0.1], [0.41, 0]], 18, ([a, b, c]) => [a, n + b, c - 0.02]); // prettier-ignore
    return;
  }
  // Guards: helmets, collars and plates of ice, with a cold light behind the visor.
  const head = on("head");
  const ice = head.round(s.guard);
  if (who !== "host") {
    const helm = who === "porter" ? 1.14 : 1;
    lathe(ice, [[-0.02, 0.08], [0.02, 0.1], [0.12, 0.108], [0.2, 0.098], [0.27, 0.06], [0.31, 0.012], [0.4, 0.006], [0.42, 0]].map(([a, b]) => [a! * helm, b! * helm] as const), 14, ([a, b, c]) => [a, n + b, c]); // prettier-ignore
    head.flat(s.guardGlow).box([0, n + 0.135 * helm, 0.1 * helm], [0.055, 0.0085, 0.014], 0.003);
    head.flat(s.guardDark).box([0, n + 0.07 * helm, 0.104 * helm], [0.006, 0.06, 0.014], 0.003);
  }
  const chest = on("chest");
  if (who !== "host" && who !== "page" && who !== "skater") {
    for (const k of [-1, 1]) lathe(chest.round(s.guard), [[-0.05, 0.1], [0, 0.115], [0.05, 0.095], [0.09, 0.05], [0.1, 0]], 12, ([a, b, c]) => [k * (f.shoulder + 0.01) + a * 0.95, f.shoulderY + b * 0.9, c]); // prettier-ignore
    // Icicles hang from the shoulders like fringe.
    for (const k of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const a = (i / 4 - 0.5) * 2.4;
        lathe(chest.round(s.iceBright), [[0, 0.013], [-0.05 - 0.03 * (i % 2), 0.008], [-0.12 - 0.05 * (i % 2), 0]], 6, ([x, y, z]) => [k * (f.shoulder + 0.02 + Math.cos(a) * 0.09) + x, f.shoulderY - 0.04 + y, sin(a) * 0.1 + z]); // prettier-ignore
      }
  }
  const tool = on("tool");
  if (who === "pike") {
    tool.round(s.guardDark).pipe(
      [
        [0, -0.95, 0],
        [0, 0.75, 0],
      ],
      0.018,
      8,
    );
    blade(tool, s.bladeCold, 0.72, 1.36, 0.055, 0.014);
    blade(tool, s.bladeCold, 0.8, 0.42, 0.03, 0.01, 0.24);
  } else if (who === "page") {
    tool.round(s.guardDark).pipe(
      [
        [0, -0.08, 0],
        [0, 0.06, 0],
      ],
      0.014,
      8,
    );
    lathe(tool.round(s.guard), [[0.04, 0.02], [0.05, 0.062], [0.075, 0.066], [0.08, 0.02]], 14, (p) => p); // prettier-ignore
    blade(tool, s.bladeCold, 0.07, 0.96, 0.013, 0.009);
    // A plume.
    ribbon(head.round(s.velvet), [[0, n + 0.3, -0.02], [0, n + 0.4, -0.07], [0, n + 0.42, -0.16], [0, n + 0.36, -0.25], [0, n + 0.24, -0.29]], (i) => [0.004, 0.03 - i * 0.004, 0.012]); // prettier-ignore
  } else if (who === "porter") {
    tool.round(s.guardDark).pipe(
      [
        [0, -0.25, 0],
        [0, 0.62, 0],
      ],
      0.022,
      8,
    );
    lathe(tool.round(s.bladeCold), [[0.55, 0.03], [0.58, 0.075], [0.7, 0.095], [0.82, 0.075], [0.86, 0.02], [0.96, 0]], 7, (p) => p); // prettier-ignore
  } else if (who === "skater") {
    tool.round(s.gold).pipe(
      [
        [0, -0.09, 0],
        [0, 0.06, 0],
      ],
      0.013,
      8,
    );
    // A sabre, bent like the runners below, and a long scarf that flies behind.
    blade(tool, s.bladeCold, 0.07, 1.16, 0.018, 0.009, 0.16);
    chest.round(s.velvet).pipe(ring(n - 0.03, 0.09, 0.085, 0.01), 0.026, 7);
    ribbon(chest.round(s.velvet), [[0.04, n - 0.03, -0.08], [0.06, n - 0.06, -0.3], [0.02, n - 0.02, -0.55], [0.06, n - 0.09, -0.82], [0.03, n - 0.05, -1.05]], (i) => [0.02, 0.05 + 0.012 * (i % 2), 0.02]); // prettier-ignore
    ribbon(head.round(s.lampGreen), [[0, n + 0.29, 0.02], [0, n + 0.36, -0.05], [0, n + 0.33, -0.16]], (i) => [0.004, 0.022 - i * 0.005, 0.01]); // prettier-ignore
    for (const side of ["footL", "footR"] as const) {
      const fx = side === "footL" ? 0.086 : -0.086;
      on(side).round(s.steel).pipe([[fx, 0.012, -0.13], [fx, 0.004, 0], [fx, 0.006, 0.16], [fx, 0.035, 0.25], [fx, 0.09, 0.26]], 0.011, 6); // prettier-ignore
    }
  } else if (who === "master") {
    tool.round(s.gold).pipe(
      [
        [0, -0.1, 0],
        [0, 0.06, 0],
      ],
      0.013,
      8,
    );
    tool.round(s.gold).pipe([[0, -0.1, 0.012], [0, -0.05, 0.055], [0, 0.02, 0.065], [0, 0.075, 0.03]], 0.007, 7); // prettier-ignore
    blade(tool, s.bladeCold, 0.07, 1.02, 0.016, 0.009, 0.06);
    chest.round(s.gold).pipe(ring(n - 0.045, 0.1, 0.09, 0.02), 0.01, 6);
    ribbon(chest.round(s.velvet), [[-0.13, f.shoulderY - 0.02, 0.09], [0, f.chest + 0.02, 0.13], [0.14, f.waist - 0.06, 0.1]], () => [0.016, 0.026, 0]); // prettier-ignore
  } else if (who === "host") {
    // A crown of candles that never burnt.
    lathe(head.round(s.gold), [[0.2, 0.098], [0.202, 0.104], [0.225, 0.106], [0.227, 0.1]], 24, ([a, b, c]) => [a, n + b + 0.012 * (c > 0 ? 1 : -0.6), c - 0.008]); // prettier-ignore
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const [x, z] = [sin(a) * 0.1, Math.cos(a) * 0.1 - 0.008];
      const high = 0.1 + 0.05 * (0.5 + 0.5 * Math.cos(a));
      lathe(head.round(s.candle), [[0.22, 0.0105], [0.22 + high, 0.0095], [0.225 + high, 0]], 8, ([p, y, q]) => [x + p, n + y, z + q]); // prettier-ignore
      lathe(head.round(s.guardGlow), [[0.225 + high, 0.004], [0.24 + high, 0.0075], [0.27 + high, 0]], 7, ([p, y, q]) => [x + p, n + y, z + q]); // prettier-ignore
    }
    tool.round(s.gold).pipe(
      [
        [0, -0.12, 0],
        [0, 0.07, 0],
      ],
      0.015,
      8,
    );
    tool.flat(s.gold).box([0, 0.075, 0], [0.012, 0.012, 0.095], 0.004);
    blade(tool, s.bladeCold, 0.08, 1.14, 0.03, 0.012);
    lathe(chest.round(s.gold), [[-0.03, 0], [-0.03, 0.03], [0, 0.036], [0.01, 0]], 14, ([a, b, c]) => [a, f.chest + 0.1 + c, 0.13 + b]); // prettier-ignore
  }
}
/** Brass and glass; the ember is a mesh of its own, so that it can fade. */
export function lantern(m: Model, s: Stuff): void {
  const brass = m.round(s.gold);
  brass.pipe(
    [
      [0, 0.0, 0],
      [0, -0.03, 0],
    ],
    0.004,
    6,
  );
  brass.pipe([[-0.04, -0.075, 0], [-0.034, -0.04, 0], [0, -0.022, 0], [0.034, -0.04, 0], [0.04, -0.075, 0]], 0.004, 6); // prettier-ignore
  lathe(
    brass,
    [
      [-0.115, 0.05],
      [-0.1, 0.044],
      [-0.075, 0.022],
      [-0.066, 0.014],
      [-0.06, 0],
    ],
    14,
    (p) => p,
  );
  lathe(brass, [[-0.265, 0], [-0.265, 0.05], [-0.25, 0.054], [-0.238, 0.05], [-0.238, 0.03]], 14, (p) => p); // prettier-ignore
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TAU;
    const [x, z] = [sin(a) * 0.046, Math.cos(a) * 0.046];
    brass.pipe(
      [
        [x, -0.115, z],
        [x * 1.12, -0.18, z * 1.12],
        [x, -0.24, z],
      ],
      0.0034,
      5,
    );
  }
}
