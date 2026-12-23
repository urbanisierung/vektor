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
import { rooftop } from "./rooftop";
import { spine } from "./spine";
import { upper } from "./upper";
import { stairs } from "./stairs";
import { vault } from "./vault";
import { controlplane } from "./controlplane";
import { security } from "./security";
import { legacy } from "./legacy";
import { deadend } from "./deadend";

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
  rooftop,
  spine,
  upper,
  stairs,
  vault,
  controlplane,
  security,
  legacy,
  deadend,
};
