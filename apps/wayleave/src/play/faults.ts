/** A sentence for each reason why something can't be done. */
import { Fault } from "@vektor/wayleave-wasm";

export const SAYS: Readonly<Record<number, string>> = {
  [Fault.unknown]: "Not possible",
  [Fault.short]: "Too short",
  [Fault.outside]: "Outside the city limits",
  [Fault.water]: "Water in the way",
  [Fault.steep]: "Too steep",
  [Fault.occupied]: "Something is in the way",
  [Fault.money]: "Not enough money",
  [Fault.noRoad]: "Needs a road next to it",
  [Fault.locked]: "Not available here, or not yet",
  [Fault.council]: "The council will not pay that much at once",
  [Fault.sharp]: "Too sharp a turn",
  [Fault.credit]: "The bank lends no more",
  [Fault.nothing]: "Nothing here to change",
};
