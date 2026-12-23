/** All models by name. `words` are what a prop's texts call it. */
import { CLOTH } from "./cloth";
import { COMPUTERS } from "./computers";
import { CURIOS } from "./curios";
import { DISPLAYS } from "./displays";
import { DRINKS } from "./drinks";
import { FOOD } from "./food";
import { FRIDAY_THINGS } from "./friday";
import { FURNITURE } from "./furniture";
import { GADGETS } from "./gadgets";
import { GAMES } from "./games";
import { GEAR } from "./gear";
import { HARDWARE } from "./hardware";
import { HOSTS } from "./hosts";
import { KITCHEN } from "./kitchen";
import { GARMENTS } from "./garments";
import { KEEPSAKES } from "./keepsakes";
import { LARDER } from "./larder";
import { LOUNGE } from "./lounge";
import { MACHINES } from "./machines";
import { ODDITIES } from "./oddities";
import { OFFICE } from "./office";
import { OPERATOR_THINGS } from "./operator";
import { OUTDOORS } from "./outdoors";
import { PANTRY } from "./pantry";
import { PLANTS } from "./plants";
import { STORES } from "./stores";
import { TOOLS } from "./tools";
import { TOYS } from "./toys";
import { TRAFFIC_THINGS } from "./traffic";
import type { Makers } from "./types";
import { WORKSHOP_THINGS } from "./workshop";

export type { Maker } from "./types";
export { mugSheet } from "./drinks";
export { framed } from "./hosts";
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
  ...CLOTH,
  ...CURIOS,
  ...STORES,
  ...DISPLAYS,
  ...ODDITIES,
  ...GADGETS,
  ...OUTDOORS,
  ...HOSTS,
  ...LARDER,
  ...KEEPSAKES,
  ...GARMENTS,
  ...FRIDAY_THINGS,
  ...TRAFFIC_THINGS,
  ...OPERATOR_THINGS,
  ...WORKSHOP_THINGS,
};
