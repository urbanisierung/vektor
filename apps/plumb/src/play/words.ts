/** What the game says: by what Pim stands before, and more plainly the longer nothing goes on. */
import type { World } from "../core/world";

export type With = "keys" | "pad" | "touch";
export const ACTS = {
  lift: "Lift",
  drop: "Put down",
  throw: "Throw",
  cut: "Untie",
  light: "Light",
};
const WALK = { keys: "A and D or the arrow keys walk.", pad: "The stick walks.", touch: "Your left thumb walks." }; // prettier-ignore
const BACK = { keys: "R", pad: "Y", touch: "the arrow at the top" };
/** Seconds on one island until it says more. */
const SOON = 14;
const LATE = 30;

/** `here`: seconds that Pim has been on this island. `stop`: what kept Pim from hopping, still for a while after. */
export function words(world: World, hand: With, here: number, stop: World["stop"]): string | null {
  const { on, held, cut } = world;
  if (world.done || world.hopping) return null;
  const back = `Step back with ${BACK[hand]}: everything stands as when you came here.`;
  const [pumpkin, acorns] = [world.where(0).on, world.where(1).on];
  if (on === 0) {
    if (held === 0) return "Carry it to an edge and throw it off. A lighter island rises.";
    if (pumpkin === 1) return `Now the pumpkin weighs down the other side of the beam. ${back}`;
    if (pumpkin === 0 && stop)
      return "The orchard hangs too high to hop. This island is too heavy. What could go?";
    if (pumpkin === 0 && here < 9) return `${WALK[hand]} At an edge Pim hops by itself.`;
    if (pumpkin === 0 && here > SOON) return "The pumpkin weighs more than Pim. Lift it.";
    return null;
  }
  if (on === 1) {
    if (held === 1) return "Which island should be heavier? Throw them there.";
    if (acorns <= 0) return `The acorns are gone, but they are needed. ${back}`;
    if (acorns === 1 && here > LATE)
      return "Throw the acorns over to the windmill. Its side of the great beam will sink.";
    if (acorns === 1 && (stop || here > SOON))
      return "The windmill hangs too high. What if there was more weight on that side?";
    return null;
  }
  if (on === 2 && stop === "deep") return "Wait for the swing, or walk to the other edge.";
  if (on === 3) {
    if (cut) return here > SOON + 6 ? "The way up to the lamp is open. Hop!" : null;
    if (here > LATE) return "The village below has a sail of its own. Untie the knot at the rope.";
    if (stop || here > SOON) return "The lamp hangs too high. What pulls this island down?";
  }
  return null;
}
