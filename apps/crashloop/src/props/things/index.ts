/** All models by name. `words` are what a prop's texts call it. */
import { COMPUTERS } from "./computers";
import { DRINKS } from "./drinks";
import { FOOD } from "./food";
import { FURNITURE } from "./furniture";
import { MACHINES } from "./machines";
import { PLANTS } from "./plants";
import { TOYS } from "./toys";
import type { Makers } from "./types";

export type { Maker } from "./types";
export { mugSheet } from "./drinks";
export { laptopScreen, monitorScreen } from "./computers";
export const MODELS: Makers = {
  ...TOYS,
  ...FOOD,
  ...DRINKS,
  ...MACHINES,
  ...COMPUTERS,
  ...PLANTS,
  ...FURNITURE,
};
