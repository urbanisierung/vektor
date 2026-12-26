/** The paddock: transporters, team houses, tents and services, the rescue vehicles and the television's helicopter. */
import type { Model } from "../kit";
import { HELICOPTER, HELIPAD } from "./paddock-air";
import { AMBULANCE, RECOVERY } from "./paddock-rescue";
import { truck } from "./paddock-trucks";
import { hospitality, TENT } from "./paddock-units";
import { CONTAINER, FORKLIFT, SCOOTER_ROW, TYRE_STACK } from "./paddock-yard";

export { ROTOR } from "./paddock-air";
export { PADDOCK_LAYOUT } from "./paddock-layout";

export const PADDOCK: Readonly<Record<string, Model>> = {
  ...Object.fromEntries([0, 1, 2, 3, 4].map((team) => [`truck-${team}`, truck(team)])),
  ...Object.fromEntries([0, 3, 6].map((team, i) => [`hospitality-${i}`, hospitality(team)])),
  tent: TENT,
  container: CONTAINER,
  "tyre-stack": TYRE_STACK,
  forklift: FORKLIFT,
  "scooter-row": SCOOTER_ROW,
  ambulance: AMBULANCE,
  recovery: RECOVERY,
  helipad: HELIPAD,
  helicopter: HELICOPTER,
};
