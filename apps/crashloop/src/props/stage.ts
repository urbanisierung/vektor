/** What stands in every area, whatever happens. */
import type { AreaId } from "../building/plan";
import type { Furnishing } from "./rules";
import { GROUND } from "./stage-ground";
import { SCREENS } from "./stage-screens";
import { UPPER } from "./stage-upper";

export const STAGE: Partial<Record<AreaId, readonly Furnishing[]>> = {
  ...GROUND,
  ...UPPER,
  noc: [...UPPER.noc!, ...SCREENS],
};
