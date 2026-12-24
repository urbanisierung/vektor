/** What stands behind each stadium: a city one knows by its skyline. */
import type { Kit } from "../kit";
import { belvedere } from "./belvedere";
import { isar } from "./isar";
import { tramuntana } from "./tramuntana";
import { verbena } from "./verbena";
import { bogaz } from "./bogaz";
import { farol } from "./farol";
import { glafka } from "./glafka";
import { grachten } from "./grachten";
import { havnen } from "./havnen";
import { lanterns } from "./lanterns";
import { looms } from "./looms";
import { navigli } from "./navigli";
import { orloj } from "./orloj";
import { pigna } from "./pigna";
import { prater } from "./prater";
import { spree } from "./spree";

export interface City {
  /** Everything outside the stadium's walls: ground, streets, houses, landmarks. */
  build(kit: Kit): void;
}
/** By club. */
export const CITIES: Readonly<Record<string, City>> = {
  lanterns,
  spree,
  navigli,
  orloj,
  looms,
  grachten,
  farol,
  bogaz,
  havnen,
  belvedere,
  verbena,
  tramuntana,
  isar,
  pigna,
  prater,
  glafka,
};
