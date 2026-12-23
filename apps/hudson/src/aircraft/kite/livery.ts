/** Where the colours meet: smooth lines in the side view, and the registration. All three schemes share them. */
import { glyphs, Mesher, textWidth } from "@vektor/shell";
import { curve, type Cut } from "../shape";
import { sideAt } from "./shape";
import { drape } from "./kit";

export const REGISTRATION = "KT-247";

/** The broad band's lower and upper edge: along the flank, sweeping up into the fin. */
const low = curve([
  [-2.5, -0.13],
  [-1.6, -0.2],
  [-0.4, -0.27],
  [0.8, -0.25],
  [2, -0.11],
  [3.1, 0.05],
  [4.1, 0.2],
  [5.2, 0.36],
]);
const high = curve([
  [-2.5, -0.02],
  [-1.6, -0.02],
  [-0.4, -0.02],
  [0.8, 0.02],
  [2, 0.12],
  [3.1, 0.22],
  [4.1, 0.3],
  [5.2, 0.41],
]);
export const bandLow = (z: number): number => low(z)[0]!;
export const bandHigh = (z: number): number => high(z)[0]!;
/** Positive inside the band. */
export const BAND: Cut = ([, y, z]) => Math.min(y - bandLow(z), bandHigh(z) - y);
/** Below the band and its lower pinstripe, behind the firewall: where the engine's oil goes. */
export const OILY: Cut = ([, y, z]) => Math.min(bandLow(z) - 0.04 - y, z + 1.12, 2.5 - z);
/** Pinstripes, `gap` outside the band: the zero lines. */
export const stripeBelow: Cut = ([, y, z]) => y - (bandLow(z) - 0.04);
export const stripeAbove: Cut = ([, y, z]) => y - (bandHigh(z) + 0.038);
/** The fin's coloured cap: positive above a swept line. */
export const FINCAP: Cut = ([, y, z]) => y - 1.16 + (z - 4.6) * 0.3;
/** The wing tips' colour: positive outboard of a slanted line. */
export const TIP: Cut = ([x, , z]) => Math.abs(x) - 4.78 + z * 0.22;

/** The registration on both sides of the rear fuselage, 1.5 mm off it. */
export function sideLetters(mesher: Mesher): void {
  // Clear of the rear window in front and the fin's root behind.
  const size = 0.22;
  const width = textWidth(REGISTRATION, size);
  const z0 = 1.87;
  for (const side of [-1, 1]) {
    for (const polygon of glyphs(REGISTRATION, size)) {
      const height = (u: number, v: number): [number, number] => {
        // Reads towards +z on the left side, towards -z on the right.
        const z = side < 0 ? z0 + u : z0 + width - u;
        return [z, bandHigh(z) + 0.075 + v - (z - z0) * 0.02];
      };
      drape(
        mesher,
        polygon,
        (u, v) => {
          const [z, y] = height(u, v);
          return [side * (sideAt(z, y) + 0.0028), y, z];
        },
        () => [side, 0.3, 0],
        0.035,
      );
    }
  }
}
