/** Everybody of the valley as a figure. Known from thirty metres by hat, build and what they wear. */
import type { Rgb } from "@vektor/engine";
import type { Figure } from "./figures";
import type { Hair } from "./head";
import { type Cloth, dress, type Outfit } from "./outfit";
import type { Build } from "./skeleton";

const PALE: Rgb = [0.62, 0.42, 0.32];
const TAN: Rgb = [0.54, 0.345, 0.245];
const RED: Rgb = [0.58, 0.32, 0.235];
const OLIVE: Rgb = [0.4, 0.25, 0.16];
const BROWN: Rgb = [0.22, 0.125, 0.078];
const DARK: Rgb = [0.12, 0.066, 0.043];

const WHITE: Rgb = [0.6, 0.58, 0.54];
const GREY: Rgb = [0.27, 0.255, 0.24];
const BLACK: Rgb = [0.022, 0.018, 0.016];
const CHESTNUT: Rgb = [0.13, 0.06, 0.028];
const GINGER: Rgb = [0.34, 0.13, 0.045];
const STRAW: Rgb = [0.42, 0.29, 0.13];

const wool = (r: number, g: number, b: number): Cloth => ["wool", [r, g, b]];
const linen = (r: number, g: number, b: number): Cloth => ["linen", [r, g, b]];
const CREAM = linen(0.56, 0.5, 0.4);
const straw: Cloth = ["linen", [0.5, 0.37, 0.18]];
const CLOGS = { color: [0.12, 0.07, 0.04] as Rgb, high: 0.1 };
const BOOTS = { color: [0.075, 0.04, 0.023] as Rgb, high: 0.34 };

type Eyes = 0 | 1 | 2 | 3;
interface Person extends Omit<Figure, "dress" | "hair"> {
  wears: Omit<Outfit, "tone">;
  hair?: Omit<Hair, "thick"> & { thick?: number; color: Rgb };
}
const HAZEL: Eyes = 0;
const GREYEYE: Eyes = 1;
const DARKEYE: Eyes = 2;
const BLUE: Eyes = 3;

const woman = (more: Partial<Build>): Partial<Build> => ({
  height: 1.65,
  shoulders: 0.92,
  hips: 1.05,
  bust: 0.02,
  ...more,
});
const man = (more: Partial<Build>): Partial<Build> => ({ height: 1.77, shoulders: 1.08, ...more });
/** Children are narrow, with large heads. */
const child = (height: number): Partial<Build> => ({
  height,
  shoulders: 0.93,
  hips: 0.95,
  weight: 1.02,
  head: 1.7 / height - (1.7 / height - 1) * 0.42,
});

const PEOPLE = {
  // The twelve
  bram: {
    build: man({ height: 1.84, weight: 1.28, belly: 0.085, shoulders: 1.14 }),
    face: { man: 1, old: 0.65, cheeks: 0.7, jaw: 0.6, nose: 0.5 },
    skin: "faceold",
    tone: RED,
    eyes: BLUE,
    hair: { long: 0.3, hat: true, beard: 0.05, color: WHITE },
    seed: 11,
    wears: {
      shirt: linen(0.5, 0.47, 0.4),
      sleeves: 0.3,
      trousers: wool(0.12, 0.095, 0.07),
      boots: BOOTS,
      apron: { of: linen(0.62, 0.59, 0.53), top: 1.33, hem: 0.42 },
      hat: { of: linen(0.55, 0.52, 0.46), brim: 0.018, crown: 0.07, droop: 0, dent: 0.2 },
    },
  },
  nettie: {
    build: woman({ height: 1.62, weight: 1.16, bust: 0.045, hips: 1.18, belly: 0.03 }),
    face: { old: 0.55, cheeks: 0.8, lips: 0.4 },
    skin: "faceold",
    tone: PALE,
    eyes: GREYEYE,
    hair: { long: 0.2, hat: true, color: GREY },
    seed: 12,
    wears: {
      coat: { of: ["wool", [0.03, 0.045, 0.11]], hem: 0.1, flare: 0.17, pleats: 1.5 },
      collar: 0.055,
      shawl: { of: ["knit", [0.36, 0.2, 0.05]], low: 1.02 },
      hat: {
        of: ["felt", [0.03, 0.03, 0.06]],
        band: [0.36, 0.2, 0.05],
        brim: 0.165,
        crown: 0.085,
        droop: 0.03,
        dent: 0.1,
      },
      veil: { of: linen(0.05, 0.06, 0.12), low: 0.44, off: 0.05, face: 1.25, top: 0.09 },
    },
  },
  corvin: {
    build: man({ height: 1.9, weight: 0.84, shoulders: 0.98 }),
    face: { man: 1, old: 0.5, cheeks: -0.9, nose: 1, jaw: -0.3 },
    skin: "faceold",
    tone: [0.26, 0.17, 0.125],
    eyes: HAZEL,
    hair: { long: 0.9, hat: true, beard: 0.02, color: [0.06, 0.045, 0.035] },
    seed: 13,
    wears: {
      coat: { of: ["wool", [0.035, 0.03, 0.028]], hem: 0.36, open: 0.3, flare: 0.05 },
      collar: 0.06,
      scarf: ["knit", [0.09, 0.085, 0.075]],
      trousers: wool(0.05, 0.043, 0.038),
      boots: BOOTS,
      belt: [0.05, 0.03, 0.02],
      gloves: [0.06, 0.04, 0.028],
      hat: {
        of: ["felt", [0.03, 0.026, 0.024]],
        brim: 0.075,
        crown: 0.16,
        droop: 0.03,
        dent: 0.35,
      },
    },
  },
  halla: {
    build: woman({ height: 1.74, weight: 0.88, bust: 0.008 }),
    face: { old: 0.6, cheeks: -0.5, nose: 0.4, lips: -0.5 },
    skin: "faceold",
    tone: PALE,
    eyes: GREYEYE,
    seed: 14,
    wears: {
      coat: { of: ["wool", [0.3, 0.31, 0.32]], hem: 0.07, flare: 0.11, pleats: 1.4 },
      belt: [0.1, 0.06, 0.035],
      veil: { of: wool(0.42, 0.42, 0.41), low: 0.5, face: 0.72 },
      gloves: [0.12, 0.08, 0.05],
    },
  },
  emmet: {
    build: man({ height: 1.66, weight: 1.22, belly: 0.075 }),
    face: { man: 1, old: 0.35, cheeks: 1, nose: -0.2, lips: 0.3 },
    skin: "faceman",
    tone: RED,
    eyes: BLUE,
    hair: { long: 0.1, bald: 0.9, color: GINGER },
    seed: 15,
    wears: {
      coat: { of: ["wool", [0.3, 0.31, 0.32]], hem: 0.09, flare: 0.1, pleats: 1.4 },
      belt: [0.1, 0.06, 0.035],
      scarf: ["knit", [0.4, 0.27, 0.06]],
    },
  },
  jory: {
    build: man({ height: 1.72, weight: 0.98 }),
    face: { man: 1, old: 0.55, cheeks: -0.4, jaw: 0.4 },
    skin: "faceold",
    tone: OLIVE,
    eyes: DARKEYE,
    hair: { long: 0.5, hat: true, beard: 0.03, color: GREY },
    seed: 16,
    wears: {
      shirt: ["knit", [0.045, 0.07, 0.12]],
      collar: 0.05,
      trousers: linen(0.16, 0.15, 0.13),
      boots: { color: [0.05, 0.042, 0.035], high: 0.42 },
      hat: {
        of: straw,
        band: [0.05, 0.07, 0.12],
        brim: 0.12,
        crown: 0.09,
        droop: 0.035,
        dent: 0.2,
      },
    },
  },
  marit: {
    build: woman({ height: 1.76, weight: 1.08, shoulders: 1.05, bust: 0.018 }),
    face: { old: 0.2, jaw: 0.4, cheeks: -0.2 },
    skin: "face",
    tone: RED,
    eyes: BLUE,
    hair: { long: 0.3, hat: true, color: STRAW },
    seed: 17,
    wears: {
      shirt: linen(0.42, 0.25, 0.14),
      sleeves: 0.24,
      trousers: linen(0.2, 0.14, 0.09),
      boots: BOOTS,
      belt: [0.07, 0.04, 0.025],
      gloves: [0.2, 0.12, 0.06],
      hat: { of: straw, band: [0.3, 0.09, 0.05], brim: 0.13, crown: 0.09, droop: 0.02, dent: 0.4 },
      veil: { of: linen(0.5, 0.42, 0.3), low: 0.36, off: 0.03, face: 1.5, top: 0.1 },
    },
  },
  dov: {
    build: man({ height: 1.8, weight: 1.14, shoulders: 1.2, belly: 0.02 }),
    face: { man: 1, old: 0.25, jaw: 0.7, cheeks: -0.1 },
    skin: "faceman",
    tone: RED,
    eyes: BLUE,
    hair: { long: 0.2, beard: 0.035, color: [0.3, 0.2, 0.1] },
    seed: 18,
    wears: {
      shirt: linen(0.26, 0.2, 0.15),
      sleeves: 0.24,
      trousers: linen(0.13, 0.095, 0.065),
      boots: BOOTS,
      belt: [0.07, 0.04, 0.025],
      veil: { of: linen(0.45, 0.13, 0.07), low: 0.2, off: 0.01, face: 1.3 },
    },
  },
  pim: {
    build: child(1.33),
    face: { grown: 0.25, cheeks: 0.7 },
    skin: "face",
    tone: PALE,
    eyes: BLUE,
    hair: { long: 0.6, thick: 0.02, color: STRAW },
    seed: 19,
    wears: {
      coat: { of: linen(0.56, 0.52, 0.45), hem: 0.3, flare: 0.09 },
      trousers: linen(0.3, 0.3, 0.32),
      boots: CLOGS,
      shawl: { of: ["knit", [0.09, 0.12, 0.26]], low: 1.12 },
    },
  },
  aune: {
    build: woman({ height: 1.73, weight: 1.02, shoulders: 1.02 }),
    face: { old: 0.75, jaw: 0.3, nose: 0.3, cheeks: -0.4 },
    skin: "faceold",
    tone: BROWN,
    eyes: DARKEYE,
    hair: { long: 0.5, hat: true, color: WHITE },
    seed: 20,
    wears: {
      coat: { of: ["wool", [0.022, 0.032, 0.075]], hem: 0.42, open: 0.2, flare: 0.05, pleats: 0.7 },
      collar: 0.065,
      buttons: true,
      scarf: linen(0.6, 0.57, 0.52),
      trousers: wool(0.45, 0.42, 0.36),
      boots: { color: [0.02, 0.018, 0.017], high: 0.4 },
      hat: {
        of: ["felt", [0.02, 0.028, 0.06]],
        band: [0.4, 0.27, 0.08],
        brim: 0.03,
        crown: 0.075,
        droop: 0.02,
        dent: 0,
      },
    },
  },
  oda: {
    build: woman({ height: 1.68, weight: 0.86, shoulders: 0.95, bust: 0.01 }),
    face: { old: 1, cheeks: -0.8, nose: 0.5, lips: -0.4 },
    skin: "faceold",
    tone: PALE,
    eyes: GREYEYE,
    hair: { long: 1, plait: true, thick: 0.014, color: WHITE },
    seed: 21,
    wears: {
      coat: { of: ["wool", [0.12, 0.03, 0.03]], hem: 0.16, open: 0.24, flare: 0.09 },
      collar: 0.075,
      belt: [0.16, 0.09, 0.04],
      trousers: wool(0.06, 0.055, 0.05),
      boots: BOOTS,
      gloves: [0.09, 0.05, 0.03],
    },
  },
  // On the road below Sallow. Tam wears her hat's twin and her scarf's colour.
  ines: {
    build: woman({ height: 1.7, weight: 0.94, shoulders: 0.95, bust: 0.014, head: 1.04 }),
    face: { cheeks: 0.3, jaw: -0.6, nose: -0.5, wide: -0.4, lips: 0.6 },
    skin: "face",
    tone: TAN,
    eyes: HAZEL,
    hair: { long: 0.9, thick: 0.016, hat: true, plait: true, color: CHESTNUT },
    seed: 22,
    wears: {
      shirt: CREAM,
      sleeves: 0.3,
      skirt: { of: wool(0.3, 0.075, 0.035), hem: 0.2, flare: 0.17 },
      belt: [0.13, 0.065, 0.03],
      boots: { color: [0.12, 0.06, 0.03], high: 0.3 },
      shawl: { of: ["knit", [0.055, 0.1, 0.085]], low: 1.2 },
      hat: {
        of: ["felt", [0.115, 0.085, 0.06]],
        brim: 0.085,
        crown: 0.112,
        droop: 0.018,
        curl: 0.022,
        dent: 1,
      },
    },
  },
  // Sallow, twenty-three years ago
  henrik: {
    build: man({ height: 1.79, weight: 1.1, shoulders: 1.14 }),
    face: { man: 1, old: 0.2, jaw: 0.6 },
    skin: "faceman",
    tone: RED,
    eyes: BLUE,
    hair: { long: 0.2, hat: true, beard: 0.03, color: STRAW },
    seed: 31,
    wears: {
      coat: { of: wool(0.16, 0.12, 0.075), hem: 0.68, open: 0.2, flare: 0.05 },
      trousers: wool(0.09, 0.08, 0.07),
      boots: BOOTS,
      belt: [0.08, 0.045, 0.025],
      hat: { of: ["felt", [0.09, 0.07, 0.05]], brim: 0.07, crown: 0.1 },
    },
  },
  osric: {
    build: man({ height: 1.7, weight: 1.24, belly: 0.09 }),
    face: { man: 1, old: 0.2, cheeks: 1 },
    skin: "faceman",
    tone: RED,
    eyes: HAZEL,
    hair: { long: 0, hat: true, color: CHESTNUT },
    seed: 32,
    wears: {
      shirt: CREAM,
      sleeves: 0.28,
      trousers: linen(0.35, 0.36, 0.38),
      apron: { of: linen(0.64, 0.62, 0.57), top: 1.3, hem: 0.5 },
      hat: { of: linen(0.62, 0.6, 0.55), brim: 0.004, crown: 0.11, droop: 0, curl: 0, dent: 0.5 },
    },
  },
  frida: {
    build: woman({ height: 1.68 }),
    face: { cheeks: 0.2 },
    skin: "face",
    tone: BROWN,
    eyes: DARKEYE,
    hair: { long: 1, thick: 0.02, color: BLACK },
    seed: 33,
    wears: {
      coat: { of: wool(0.05, 0.12, 0.1), hem: 0.22, flare: 0.13 },
      belt: [0.12, 0.07, 0.035],
      collar: 0.04,
    },
  },
  veit: {
    build: child(1.08),
    face: { grown: 0, cheeks: 0.9 },
    skin: "face",
    tone: BROWN,
    eyes: DARKEYE,
    hair: { long: 0.3, thick: 0.018, color: BLACK },
    seed: 34,
    wears: { shirt: ["knit", [0.42, 0.24, 0.05]], trousers: wool(0.09, 0.1, 0.14), boots: CLOGS },
  },
  lotte: {
    build: woman({ height: 1.66, weight: 1.02 }),
    face: { cheeks: 0.5, lips: 0.6 },
    skin: "face",
    tone: PALE,
    eyes: BLUE,
    hair: { long: 0.4, color: GINGER },
    seed: 35,
    wears: {
      shirt: CREAM,
      sleeves: 0.2,
      skirt: { of: linen(0.1, 0.17, 0.27), hem: 0.34 },
      apron: { of: linen(0.55, 0.53, 0.48), top: 1.07, hem: 0.42 },
      veil: { of: linen(0.55, 0.14, 0.08), low: 0.2, off: 0.012, face: 1.0 },
    },
  },
  hanne: {
    build: child(1.4),
    face: { grown: 0.35, cheeks: 0.6 },
    skin: "face",
    tone: PALE,
    eyes: BLUE,
    hair: { long: 0.9, plait: true, thick: 0.014, color: GINGER },
    seed: 36,
    wears: {
      coat: { of: linen(0.34, 0.4, 0.3), hem: 0.72, flare: 0.09 },
      sleeves: 0.26,
      boots: CLOGS,
    },
  },
  piet: {
    build: child(1.41),
    face: { grown: 0.35, cheeks: 0.5 },
    skin: "face",
    tone: PALE,
    eyes: BLUE,
    hair: { long: 0.2, thick: 0.02, color: GINGER },
    seed: 37,
    wears: {
      shirt: linen(0.5, 0.46, 0.36),
      sleeves: 0.24,
      trousers: linen(0.2, 0.15, 0.1),
      boots: CLOGS,
    },
  },
  matthis: {
    build: man({ height: 1.7, weight: 0.88 }),
    face: { man: 1, old: 1, cheeks: -0.7, nose: 0.8 },
    skin: "faceold",
    tone: OLIVE,
    eyes: GREYEYE,
    hair: { long: 0.4, hat: true, beard: 0.09, color: WHITE },
    seed: 38,
    wears: {
      shirt: linen(0.3, 0.32, 0.33),
      trousers: linen(0.13, 0.12, 0.1),
      boots: { color: [0.05, 0.042, 0.035], high: 0.42 },
      hat: { of: straw, brim: 0.14, crown: 0.075, droop: 0.05, dent: 0.1 },
    },
  },
  greta: {
    build: woman({ height: 1.63, weight: 1.04, belly: 0.13, bust: 0.04 }),
    face: { cheeks: 0.4 },
    skin: "face",
    tone: OLIVE,
    eyes: DARKEYE,
    hair: { long: 1, thick: 0.018, color: BLACK },
    seed: 39,
    wears: {
      coat: { of: linen(0.6, 0.57, 0.52), hem: 0.14, flare: 0.1, pleats: 1.2 },
      sleeves: 0.42,
    },
  },
  ilse: {
    build: woman({ height: 1.7, weight: 1.12, shoulders: 1.02 }),
    face: { old: 0.55, cheeks: 0.2 },
    skin: "faceold",
    tone: DARK,
    eyes: DARKEYE,
    hair: { long: 0.2, hat: true, color: GREY },
    seed: 40,
    wears: {
      coat: { of: wool(0.1, 0.1, 0.12), hem: 0.16, flare: 0.12 },
      sleeves: 0.22,
      apron: { of: linen(0.6, 0.58, 0.54), top: 1.32, hem: 0.3 },
      veil: { of: linen(0.58, 0.56, 0.52), low: 0.22, face: 0.85 },
    },
  },
  agnes: {
    build: woman({ height: 1.55, weight: 0.95, shoulders: 0.88 }),
    face: { old: 1, cheeks: -0.2 },
    skin: "faceold",
    tone: PALE,
    eyes: GREYEYE,
    hair: { long: 0.4, thick: 0.02, color: WHITE },
    seed: 41,
    wears: {
      coat: { of: wool(0.16, 0.08, 0.12), hem: 0.12, flare: 0.1 },
      shawl: { of: ["knit", [0.42, 0.38, 0.33]], low: 0.98 },
    },
  },
  tobias: {
    build: man({ height: 1.75, weight: 0.86, shoulders: 0.98 }),
    face: { man: 1, old: 0.9, nose: 0.9, cheeks: -0.5 },
    skin: "faceold",
    tone: PALE,
    eyes: BLUE,
    hair: { long: 0.3, bald: 1, color: WHITE },
    seed: 42,
    wears: {
      coat: { of: wool(0.025, 0.025, 0.028), hem: 0.12, flare: 0.06 },
      collar: 0.06,
      scarf: linen(0.6, 0.58, 0.55),
    },
  },
  edda: {
    build: woman({ height: 1.72, weight: 0.94 }),
    face: { old: 0.1, nose: 0.1, cheeks: -0.1 },
    skin: "face",
    tone: BROWN,
    eyes: DARKEYE,
    hair: { long: 0.5, thick: 0.02, color: BLACK },
    seed: 43,
    wears: {
      shirt: CREAM,
      collar: 0.05,
      skirt: { of: wool(0.05, 0.08, 0.055), hem: 0.13, flare: 0.12 },
      belt: [0.08, 0.045, 0.025],
    },
  },
  lukas: {
    build: child(1.22),
    face: { grown: 0.15, cheeks: 0.7 },
    skin: "face",
    tone: TAN,
    eyes: HAZEL,
    hair: { long: 0.3, thick: 0.02, color: CHESTNUT },
    seed: 44,
    wears: { shirt: ["knit", [0.14, 0.2, 0.12]], trousers: wool(0.12, 0.09, 0.07), boots: CLOGS },
  },
  sanne: {
    build: child(1.28),
    face: { grown: 0.2, cheeks: 0.6 },
    skin: "face",
    tone: PALE,
    eyes: GREYEYE,
    hair: { long: 1, plait: true, thick: 0.014, color: STRAW },
    seed: 45,
    wears: { coat: { of: wool(0.3, 0.07, 0.06), hem: 0.55, flare: 0.09 }, boots: CLOGS },
  },
  benno: {
    build: child(1.15),
    face: { grown: 0.1, cheeks: 0.9 },
    skin: "face",
    tone: OLIVE,
    eyes: DARKEYE,
    hair: { long: 0.4, thick: 0.02, color: BLACK },
    seed: 46,
    wears: { shirt: linen(0.42, 0.45, 0.5), trousers: wool(0.14, 0.1, 0.06), boots: CLOGS },
  },
  anselm: {
    build: man({ height: 1.88, weight: 0.86 }),
    face: { man: 1, old: 0.1, cheeks: -0.6, nose: 1 },
    skin: "faceman",
    tone: TAN,
    eyes: HAZEL,
    hair: { long: 0.8, hat: true, color: [0.06, 0.045, 0.035] },
    seed: 47,
    wears: {
      shirt: CREAM,
      sleeves: 0.3,
      trousers: linen(0.18, 0.15, 0.1),
      boots: CLOGS,
      hat: { of: straw, brim: 0.11, crown: 0.13, droop: 0.02 },
    },
  },
  wilma: {
    build: woman({
      height: 1.58,
      weight: 0.88,
      shoulders: 0.9,
      hips: 0.95,
      bust: 0.006,
      head: 1.05,
    }),
    face: { grown: 0.65, cheeks: 0.3 },
    skin: "face",
    tone: DARK,
    eyes: DARKEYE,
    hair: { long: 0.3, thick: 0.03, color: BLACK },
    seed: 48,
    wears: {
      coat: { of: ["knit", [0.36, 0.33, 0.27]], hem: 0.6, open: 0.25, flare: 0.05 },
      trousers: wool(0.1, 0.09, 0.075),
      boots: BOOTS,
      scarf: ["knit", [0.05, 0.14, 0.16]],
    },
  },
  joost: {
    build: man({ height: 1.82, weight: 1.05 }),
    face: { man: 1, cheeks: 0.2 },
    skin: "faceman",
    tone: TAN,
    eyes: BLUE,
    hair: { long: 0.3, hat: true, color: STRAW },
    seed: 49,
    wears: {
      shirt: linen(0.2, 0.27, 0.34),
      sleeves: 0.26,
      trousers: linen(0.2, 0.17, 0.12),
      boots: CLOGS,
      hat: { of: straw, brim: 0.1, crown: 0.09, droop: 0.03 },
    },
  },
  karl: {
    build: man({ height: 1.74, weight: 1.16, shoulders: 1.16 }),
    face: { man: 1, cheeks: 0.5, jaw: 0.4 },
    skin: "faceman",
    tone: TAN,
    eyes: BLUE,
    hair: { long: 0.2, beard: 0.012, color: STRAW },
    seed: 50,
    wears: {
      shirt: linen(0.36, 0.2, 0.14),
      sleeves: 0.24,
      trousers: linen(0.2, 0.17, 0.12),
      boots: CLOGS,
      belt: [0.08, 0.045, 0.025],
    },
  },
} satisfies Record<string, Person>;

export type Name = keyof typeof PEOPLE;
export const NAMES = Object.keys(PEOPLE) as Name[];

export function figure(name: Name): Figure {
  const { wears, hair, ...rest }: Person = PEOPLE[name];
  return {
    ...rest,
    ...(hair && { hair: { thick: hair.hat ? 0.011 : 0.018, ...hair } }),
    dress: (wear, body) => dress({ ...wears, tone: rest.tone }, wear, body),
  };
}
/** Skirts and coats are open in front or closed all round. */
export const opens = (name: Name): boolean => ((PEOPLE[name] as Person).wears.coat?.open ?? 0) > 0;
export const flows = (name: Name): boolean => {
  const { coat, skirt, apron } = (PEOPLE[name] as Person).wears;
  return (coat ?? skirt ?? apron) !== undefined;
};
export const plaited = (name: Name): boolean => (PEOPLE[name] as Person).hair?.plait === true;
