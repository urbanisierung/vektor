/** Who wears what: every person as a list of parts, one per material. */
import type { Rgb } from "@vektor/engine";
import {
  type Body,
  mouldApron,
  mouldArms,
  mouldBelt,
  mouldBoots,
  mouldCoat,
  mouldCollar,
  mouldHands,
  mouldHat,
  mouldNeck,
  mouldPatch,
  mouldScarf,
  mouldShawl,
  mouldSleeves,
  mouldStrap,
  mouldTrousers,
} from "./clothes";
import {
  EYES,
  type Face,
  type Hair,
  mouldEars,
  mouldEyes,
  mouldHair,
  mouldHead,
  PLAIN_FACE,
} from "./head";
import { Mould, type Skinned } from "./mould";
import { AVERAGE, bone, type Build, restPose } from "./skeleton";
import { CLOTHES } from "./surfaces";

export interface Part extends Skinned {
  /** Name of a layer in surfaces.ts. */
  layer: string;
  color: Rgb;
  metallic: number;
}

export interface Figure {
  build?: Partial<Build>;
  face?: Partial<Face>;
  /** Layer of the face. */
  skin: "face" | "faceman" | "faceold";
  tone: Rgb;
  /** 0 hazel, 1 grey, 2 brown, 3 blue. */
  eyes: number;
  hair?: Hair & { color: Rgb };
  seed: number;
  dress(wear: Wear, body: Body): void;
}
/** The mould for a material, made on first use. */
type Wear = (layer: string, color: Rgb, metallic?: number) => Mould;

const TAN: Rgb = [0.56, 0.36, 0.26];

/** All parts of a person. `fine`: 1 for the close view, less for fewer triangles. */
export function mouldFigure(f: Figure, fine: number): { rest: Float32Array; parts: Part[] } {
  const build = { ...AVERAGE, ...f.build };
  const rest = restPose(build);
  const body: Body = { build, rest, fine, seed: f.seed };
  const moulds = new Map<string, { mould: Mould; layer: string; color: Rgb; metallic: number }>();
  const wear: Wear = (layer, color, metallic = 0) => {
    const key = `${layer} ${color.join()} ${metallic}`;
    let entry = moulds.get(key);
    if (!entry) {
      const unrolled = layer.startsWith("face") || layer === "eye";
      entry = { mould: new Mould(unrolled ? 1 : CLOTHES.layers[layer]), layer, color, metallic };
      moulds.set(key, entry);
    }
    return entry.mould;
  };
  const face = { ...PLAIN_FACE, ...f.face };
  const head = bone("head") * 3;
  const size = (build.head * build.height) / 1.7;
  const place = {
    at: [0, rest[head + 1]! + EYES * size, rest[head + 2]! - 0.004] as [number, number, number],
    size,
  };
  // The face is looked at most.
  mouldHead(wear(f.skin, f.tone), face, place, Math.min(1, fine * 1.4));
  mouldEars(wear(f.skin, f.tone), face, place, fine);
  if (fine > 0.3) mouldEyes(wear("eye", [1, 1, 1]), place, f.eyes, fine);
  mouldNeck(wear("skin", f.tone), body);
  if (f.hair) mouldHair(wear("hair", f.hair.color), face, place, f.hair, fine);
  f.dress(wear, body);
  return {
    rest,
    parts: [...moulds.values()].map(({ mould, layer, color, metallic }) => ({
      ...mould.build(),
      layer,
      color,
      metallic,
    })),
  };
}

export const TAM: Figure = {
  build: { shoulders: 0.95, bust: 0.014, weight: 0.94, head: 1.04 },
  face: { cheeks: 0.35, jaw: -0.7, nose: -0.6, wide: -0.5, lips: 0.6 },
  skin: "face",
  tone: TAN,
  eyes: 0,
  hair: { thick: 0.011, long: 0.4, plait: true, hat: true, color: [0.14, 0.066, 0.03] },
  seed: 3,
  dress(wear, b) {
    const coat = wear("waxed", [0.115, 0.092, 0.05]);
    const leather = wear("leather", [0.115, 0.052, 0.024]);
    const brass = wear("brass", [0.62, 0.42, 0.18], 1);
    mouldTrousers(wear("wool", [0.085, 0.08, 0.075]), b, {
      loose: 0.013,
      to: 0.3,
      folds: 0.8,
      tuck: 0.36,
      from: 0.88,
    });
    mouldBoots(leather, wear("leather", [0.035, 0.024, 0.018]), b, {
      high: 0.37,
      loose: 0.008,
      sole: 0.026,
    });
    mouldCoat(coat, b, { hem: 0.5, loose: 0.019, flare: 0.09, open: 0.34, belt: true, pleats: 1 });
    mouldSleeves(coat, b, { loose: 0.0125, to: 0.505, folds: 1, cuff: 0.05 });
    mouldCollar(coat, b, { high: 0.05, off: 0.008 });
    for (const s of [-1, 1])
      mouldPatch(coat, b, {
        y0: 0.79,
        y1: 0.86,
        a0: s * 0.95 - 0.42,
        a1: s * 0.95 + 0.42,
        off: 0.056,
      });
    mouldBelt(leather, b, { y: 1.045, high: 0.042, off: 0.016 });
    mouldStrap(leather, b, { from: -1, wide: 0.034, off: 0.031 });
    for (let i = 0; i < 5; i++)
      mouldPatch(brass, b, {
        y0: 1.1 + i * 0.062,
        y1: 1.112 + i * 0.062,
        a0: 0.02,
        a1: 0.09,
        off: 0.036,
      });
    mouldHands(leather, b, 0.0022, "glove");
    mouldHands(wear("skin", TAN), b, 0, "tips");
    mouldScarf(wear("knit", [0.36, 0.105, 0.045]), b, { fat: 0.033, ends: true });
    mouldHat(wear("felt", [0.115, 0.085, 0.06]), leather, b, {
      brim: 0.085,
      crown: 0.112,
      droop: 0.018,
      curl: 0.022,
      dent: 1,
    });
  },
};

export { mouldApron, mouldArms, mouldShawl };
