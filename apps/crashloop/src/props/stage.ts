/** What stands in every area, whatever happens. */
import type { AreaId } from "../building/plan";
import type { Furnishing } from "./rules";
import { BACK } from "./stage-back";
import { GROUND } from "./stage-ground";
import { SCREENS } from "./stage-screens";
import { UPPER } from "./stage-upper";

export const STAGE: Partial<Record<AreaId, readonly Furnishing[]>> = {
  ...GROUND,
  ...BACK,
  ...UPPER,
  noc: [...UPPER.noc!, ...SCREENS],
};
