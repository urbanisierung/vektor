/** The Heron: the seaplane. Its cockpit is still to come. */
import type { Making } from "../index";
import { createOutside } from "./outside";

export const createHeron = (making: Making): readonly { update(): void }[] => [
  createOutside(making),
];
