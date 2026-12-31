/** Balance: what stands on the left has to be made up for on the right. */
import { BUILDINGS, HOUSE } from "./goods";
import { BERTHS, PLATES, rim } from "./shell";
import type { State } from "./state";

/** Below this the soup stands level. */
export const LEVEL = 0.75;
export const LOPSIDED = 1.9;

type Load = Pick<State, "plates" | "berths">;
/** Above 0 she leans to her left. 1 is one field on a rib too many. */
export function leanOf({ plates, berths }: Load): number {
  let sum = 0;
  for (let i = 0; i < plates.length; i++) {
    const { kind } = plates[i]!;
    if (kind) sum += (BUILDINGS[kind].weight * PLATES[i]!.x) / 13;
  }
  for (let i = 0; i < berths.length; i++)
    if (berths[i]) sum += (HOUSE.weight * rim(BERTHS[i]!).x) / 13;
  return sum;
}
