/** Figures for posters, stickers, mugs and whiteboards, and the way from a description to a picture. */
import type { Ctx, Drawing, Random } from "../../types";

/** Draws what `description` says into the box, a stand-in. */
export function compose(
  c: Ctx,
  _description: string,
  box: { x: number; y: number; width: number; height: number },
  _random: Random,
): void {
  c.strokeRect(box.x, box.y, box.width, box.height);
}
export const FIGURE_SAMPLES: Readonly<Record<string, Drawing>> = {};
