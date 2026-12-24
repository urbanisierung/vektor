/** The Heron: the seaplane. */
import type { Making } from "../index";
import { createCabin } from "./cabin";
import { createOutside } from "./outside";

export const createHeron = (making: Making): readonly { update(): void }[] => [
  createOutside(making),
  createCabin(making),
];
