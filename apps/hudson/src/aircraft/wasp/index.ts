/** The Wasp: the helicopter. */
import type { Making } from "../index";
import { createKite } from "../kite";
import { createCabin } from "../kite/cabin";

// Until its own model is in, it looks like the Kite.
export const createWasp = (making: Making): readonly { update(): void }[] => [
  createKite(making),
  createCabin(making),
];
