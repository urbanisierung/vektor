/** Eyes that look alive: dark and wet, with a spark of the sky in them. */
import type { MaterialId } from "@vektor/engine";
import { add, scale, unit, type V3 } from "@vektor/shell";
import { ball } from "../../look/forms";
import type { Kit, Model } from "../../look/kit";

export interface Tones {
  black: MaterialId;
  shine: MaterialId;
}
export const tones = ({ stuff }: Kit): Tones => ({
  black: stuff.plain({ baseColor: [0.012, 0.011, 0.014], roughness: 0.1, clearcoat: 1 }),
  shine: stuff.plain({ baseColor: [0.9, 0.9, 0.9], roughness: 0.3, emissive: [1.1, 1.1, 1.1] }),
});

/** The same eye on both sides of a head that looks along z. The spark is up and to the front. */
export function eyes(model: Model, tone: Tones, at: V3, r: number, tall = r * 1.15): void {
  for (const side of [-1, 1]) {
    const p: V3 = [at[0] * side, at[1], at[2]];
    ball(model.round(tone.black), p, [r, tall, r], 16);
    const spark = add(p, scale(unit([side * 0.45, 0.62, 0.9]), r * 0.93));
    ball(model.round(tone.shine), spark, [r * 0.24, r * 0.26, r * 0.2], 8);
  }
}
