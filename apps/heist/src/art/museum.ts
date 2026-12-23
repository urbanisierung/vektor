import type { Sim } from "@vektor/shell";
import type { Kit, Part } from "./kit";

export function createMuseum(_kit: Kit, _sim: Sim): Part {
  return { update() {} };
}
