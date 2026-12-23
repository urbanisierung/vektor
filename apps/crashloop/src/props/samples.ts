/** One of each drawing, for the gallery. */
import { FIGURE_SAMPLES } from "./paper/figures";
import { PAPER_SAMPLES } from "./paper/papers";
import { SCREEN_SAMPLES } from "./paper/screens";
import type { Drawing } from "./types";

export const SAMPLES: Readonly<Record<string, Drawing>> = {
  ...PAPER_SAMPLES,
  ...FIGURE_SAMPLES,
  ...SCREEN_SAMPLES,
};
