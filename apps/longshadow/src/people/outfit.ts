/** What people of the valley wear, put together from a few words per person. */
import type { Rgb } from "@vektor/engine";
import {
  type Body,
  type Coat,
  mouldApron,
  mouldArms,
  mouldBelt,
  mouldBoots,
  mouldCoat,
  mouldCollar,
  mouldHands,
  mouldHat,
  mouldPatch,
  mouldScarf,
  mouldShawl,
  mouldSleeves,
  mouldTrousers,
  mouldVeil,
} from "./clothes";
import type { Wear } from "./figures";

export type Cloth = readonly [layer: string, color: Rgb];

export interface Outfit {
  tone: Rgb;
  /** Coat, dress or habit; `open` in front, else closed. */
  coat?: { of: Cloth; hem: number; open?: number; flare?: number; loose?: number; pleats?: number };
  /** Under it, or alone. */
  shirt?: Cloth;
  /** Sleeves are the coat's, or the shirt's, and end here: 0.525 is the wrist. */
  sleeves?: number;
  skirt?: { of: Cloth; hem: number; flare?: number };
  trousers?: Cloth;
  boots?: { color: Rgb; high: number };
  belt?: Rgb;
  collar?: number;
  apron?: { of: Cloth; top: number; hem: number };
  shawl?: { of: Cloth; low: number };
  scarf?: Cloth;
  hat?: {
    of: Cloth;
    band?: Rgb;
    brim: number;
    crown: number;
    droop?: number;
    curl?: number;
    dent?: number;
  };
  veil?: { of: Cloth; low: number; off?: number; face?: number; top?: number };
  gloves?: Rgb;
  /** Two rows of brass on the chest. */
  buttons?: boolean;
}

const SOLE: Rgb = [0.035, 0.024, 0.018];
const STOCKING: Rgb = [0.3, 0.27, 0.23];
const BRASS: Rgb = [0.62, 0.42, 0.18];

export function dress(o: Outfit, wear: Wear, b: Body): void {
  const { coat, shirt, skirt, apron, hat, veil, tone } = o;
  if (o.trousers)
    mouldTrousers(wear(...o.trousers), b, {
      loose: 0.016,
      to: o.boots && o.boots.high > 0.2 ? o.boots.high - 0.07 : 0.1,
      folds: 0.9,
      ...(o.boots && o.boots.high > 0.2 && { tuck: o.boots.high - 0.01 }),
      from: 0.88,
    });
  // Stockings under short skirts.
  const hem = coat?.hem ?? skirt?.hem ?? 0;
  if (!o.trousers && hem > 0.13)
    mouldTrousers(wear("knit", STOCKING), b, {
      loose: 0.003,
      to: 0.09,
      folds: 0.25,
      from: hem + 0.2,
    });
  const boots = o.boots ?? { color: [0.09, 0.05, 0.03] as Rgb, high: 0.11 };
  mouldBoots(wear("leather", boots.color), wear("leather", SOLE), b, {
    high: boots.high,
    loose: 0.008,
    sole: 0.02,
  });
  if (shirt)
    mouldCoat(wear(...shirt), b, {
      hem: skirt ? 0.99 : o.trousers ? 0.86 : 0.8,
      loose: 0.01,
      flare: 0,
      open: 0,
      belt: true,
      pleats: 0.2,
    });
  const under: Coat | undefined = coat
    ? {
        hem: coat.hem,
        loose: coat.loose ?? 0.02,
        flare: coat.flare ?? 0.08,
        open: coat.open ?? 0,
        belt: o.belt !== undefined || apron !== undefined,
        pleats: coat.pleats ?? 1,
      }
    : skirt && {
        top: 1.06,
        hem: skirt.hem,
        loose: 0.02,
        flare: skirt.flare ?? 0.13,
        open: 0,
        belt: false,
        pleats: 1.3,
      };
  if (under) mouldCoat(wear(...(coat ?? skirt)!.of), b, under);
  const outer = coat?.of ?? shirt;
  const to = o.sleeves ?? 0.505;
  if (outer) {
    mouldSleeves(wear(...outer), b, {
      loose: coat ? 0.014 : 0.011,
      to,
      folds: 1,
      ...(to < 0.45 ? { cuff: 0.045 } : { cuff: 0.03 }),
    });
    if (o.collar) mouldCollar(wear(...outer), b, { high: o.collar, off: 0.008 });
  }
  const skin = wear("skin", tone);
  if (to < 0.45) mouldArms(skin, b, to - 0.03);
  if (o.gloves) {
    mouldHands(wear("leather", o.gloves), b, 0.0022, "glove");
    mouldHands(skin, b, 0, "tips");
  } else mouldHands(skin, b);
  const thick = coat ? 0.02 : 0.012;
  if (apron)
    mouldApron(wear(...apron.of), b, {
      top: apron.top,
      hem: apron.hem,
      off: thick + 0.01,
      ...(under && { over: under }),
    });
  if (o.belt) mouldBelt(wear("leather", o.belt), b, { y: 1.045, high: 0.04, off: thick });
  if (o.shawl) mouldShawl(wear(...o.shawl.of), b, { low: o.shawl.low, off: thick + 0.008 });
  if (o.scarf) mouldScarf(wear(...o.scarf), b, { fat: 0.029, ends: false });
  if (o.buttons)
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        mouldPatch(wear("brass", BRASS, 1), b, {
          y0: 1.1 + i * 0.075,
          y1: 1.114 + i * 0.075,
          a0: s * 0.3 - 0.045,
          a1: s * 0.3 + 0.045,
          off: thick + 0.015,
        });
  if (hat)
    mouldHat(wear(...hat.of), wear("leather", hat.band ?? [0.06, 0.04, 0.03]), b, {
      brim: hat.brim,
      crown: hat.crown,
      droop: hat.droop ?? 0.015,
      curl: hat.curl ?? 0.012,
      dent: hat.dent ?? 0.6,
    });
  if (veil)
    mouldVeil(wear(...veil.of), b, {
      low: veil.low,
      off: veil.off ?? 0.014,
      face: veil.face ?? 0.85,
      ...(veil.top !== undefined && { top: veil.top }),
    });
}
