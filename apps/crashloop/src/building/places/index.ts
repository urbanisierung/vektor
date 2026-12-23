import type { AreaId } from "../plan";
import type { Design } from "./design";
import { operator } from "./operator";
import { storage } from "./storage";
import { nodes } from "./nodes";
import { platform } from "./platform";
import { lobby } from "./lobby";
import { customers } from "./customers";
import { consoleHall } from "./console";
import { desk } from "./desk";
import { kitchen } from "./kitchen";
import { noc } from "./noc";
import { warroom } from "./warroom";

export const DESIGNS: Partial<Record<AreaId, Design>> = {
  operator,
  storage,
  nodes,
  platform,
  lobby,
  customers,
  console: consoleHall,
  desk,
  kitchen,
  noc,
  warroom,
};
