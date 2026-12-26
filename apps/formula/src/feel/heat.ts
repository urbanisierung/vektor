/** Air that shimmers over the engines of the nearest cars, as long as the wind does not take it. */
import { type Lens, MAX_HEAT } from "@vektor/engine";
import { Car, CAR_STRIDE, Word } from "@vektor/formula-wasm";
import { rotate } from "@vektor/racing";
import type { Sim } from "@vektor/shell";
import { EXHAUST } from "../cars/places";

/** Metres: beyond it nobody sees any. */
const REACH = 90;

export function createHeat(lens: Lens, sim: Sim) {
  const at = new Float64Array(3);
  const near = new Float64Array(MAX_HEAT);
  return {
    update(eye: ArrayLike<number>): void {
      const { floats, words } = sim;
      lens.heats = 0;
      for (let car = 0; car < words[Word.count]!; car++) {
        const o = car * CAR_STRIDE;
        const away = Math.hypot(floats[o]! - eye[0]!, floats[o + 2]! - eye[2]!);
        const speed = Math.abs(floats[o + Car.speed]!);
        if (away > REACH || speed > 60) continue;
        // The nearest ones, sorted in.
        let i = Math.min(lens.heats, MAX_HEAT - 1);
        if (lens.heats === MAX_HEAT && near[i]! <= away) continue;
        for (; i > 0 && near[i - 1]! > away; i--) {
          near[i] = near[i - 1]!;
          lens.heat.copyWithin(i * 4, i * 4 - 4, i * 4);
        }
        near[i] = away;
        // Standing it rises, at speed it lies flat behind the car.
        rotate(floats, o + Car.rot, 0, EXHAUST[1] + 0.55 - speed * 0.006, EXHAUST[2] - 0.5, at);
        for (let k = 0; k < 3; k++) lens.heat[i * 4 + k] = at[k]! + floats[o + k]!;
        lens.heat[i * 4 + 3] = 1.15 - speed * 0.011;
        lens.heats = Math.min(MAX_HEAT, lens.heats + 1);
      }
    },
  };
}
