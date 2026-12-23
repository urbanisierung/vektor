/** The Heron: the seaplane. */
import type { Making } from "../index";
import { createKite } from "../kite";
import { createCabin } from "../kite/cabin";

// Until its own model is in, it looks like the Kite.
export const createHeron = (making: Making): readonly { update(): void }[] => [
  createKite(making),
  createCabin(making),
];
