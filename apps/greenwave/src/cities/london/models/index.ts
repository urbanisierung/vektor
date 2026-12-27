/** London's landmarks, built in the worker beside this folder. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { ADMIRALTY_ARCH } from "./admiralty-arch";
import { MONUMENT, NELSON } from "./columns";
import { ELIZABETH_TOWER } from "./elizabeth-tower";
import { PALACE } from "./palace";
import { ST_PAULS } from "./st-pauls";
import { TOWER_BRIDGE } from "./tower-bridge";
import { FENCHURCH, GHERKIN, LEADENHALL, SHARD } from "./towers";
import { WESTMINSTER_BRIDGE } from "./westminster-bridge";
import { WHEEL } from "./wheel";

export const MODELS: readonly Model[] = [
  ELIZABETH_TOWER,
  PALACE,
  TOWER_BRIDGE,
  WESTMINSTER_BRIDGE,
  ADMIRALTY_ARCH,
  WHEEL,
  ST_PAULS,
  NELSON,
  MONUMENT,
  SHARD,
  GHERKIN,
  FENCHURCH,
  LEADENHALL,
];
