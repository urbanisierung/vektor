/** What the houses of another city look like. The map knows outlines, heights and at times a colour; the rest is guessed here, tile by tile, in the worker. */
import type { Tile, Town } from "../tile";
import { dress as london } from "./london";
import { dress as paris } from "./paris";
import { dress as sanFrancisco } from "./san-francisco";
import { dress as chicago } from "./chicago";
import { dress as hongKong } from "./hong-kong";
import { dress as rome } from "./rome";
import { dress as sydney } from "./sydney";
import { dress as karlsruhe } from "./karlsruhe";
import { dress as alps } from "./alps";
import { dress as venice } from "./venice";
import { dress as vienna } from "./vienna";
import { dress as tokyo } from "./tokyo";
import { dress as montblanc } from "./montblanc";
import { dress as costabrava } from "./costabrava";
import { dress as barcelona } from "./barcelona";
import { dress as como } from "./como";
import { dress as cinqueterre } from "./cinqueterre";
import { dress as latium } from "./latium";
import { dress as jungfrau } from "./jungfrau";
import { dress as matterhorn } from "./matterhorn";
import { dress as riviera } from "./riviera";
import { dress as loreley } from "./loreley";
import { dress as cologne } from "./cologne";
import { dress as amsterdam } from "./amsterdam";
import { dress as iledefrance } from "./iledefrance";
import { dress as etretat } from "./etretat";
import { dress as montsaintmichel } from "./montsaintmichel";

/**
 * Changes `kind`, `roof`, `roofHeight`, `colour`, `roofColour` and the like of a tile's buildings in place, by numbers of the building alone, so
 * that every load gives the same city. Kinds from 64 on are those of city_town.wgsl.
 */
export type Dress = (tile: Tile, column: number, row: number) => Tile;

export const FRONTS: Record<NonNullable<Town["front"]>, Dress> = {
  "san-francisco": sanFrancisco,
  paris,
  london,
  tokyo,
  chicago,
  "hong-kong": hongKong,
  rome,
  sydney,
  vienna,
  karlsruhe,
  alps,
  venice,
  montblanc,
  costabrava,
  barcelona,
  como,
  cinqueterre,
  latium,
  jungfrau,
  matterhorn,
  riviera,
  loreley,
  cologne,
  amsterdam,
  iledefrance,
  etretat,
  montsaintmichel,
};
