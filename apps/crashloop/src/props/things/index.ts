/** All models by name. `words` are what a prop's texts call it. */
import { COMPUTERS } from "./computers";
import { DRINKS } from "./drinks";
import { FOOD } from "./food";
import { FURNITURE } from "./furniture";
import { GAMES } from "./games";
import { GEAR } from "./gear";
import { HARDWARE } from "./hardware";
import { KITCHEN } from "./kitchen";
import { LOUNGE } from "./lounge";
import { MACHINES } from "./machines";
import { OFFICE } from "./office";
import { PANTRY } from "./pantry";
import { PLANTS } from "./plants";
import { TOOLS } from "./tools";
import { TOYS } from "./toys";
import type { Makers } from "./types";

export type { Maker } from "./types";
export { mugSheet } from "./drinks";
export { laptopScreen, monitorScreen } from "./computers";
export const MODELS: Makers = {
  ...TOYS,
  ...GAMES,
  ...FOOD,
  ...PANTRY,
  ...DRINKS,
  ...KITCHEN,
  ...MACHINES,
  ...COMPUTERS,
  ...OFFICE,
  ...GEAR,
  ...PLANTS,
  ...FURNITURE,
  ...LOUNGE,
  ...TOOLS,
  ...HARDWARE,
};
