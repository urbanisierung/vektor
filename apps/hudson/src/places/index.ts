import { ALLGAEU } from "./allgaeu";
import { AMSTERDAM } from "./amsterdam";
import { BARCELONA } from "./barcelona";
import { CINQUETERRE } from "./cinqueterre";
import { COLOGNE } from "./cologne";
import { COMO } from "./como";
import { COSTABRAVA } from "./costabrava";
import { DOLOMITES } from "./dolomites";
import { ETRETAT } from "./etretat";
import { ILE_DE_FRANCE } from "./iledefrance";
import { JUNGFRAU } from "./jungfrau";
import { KARLSRUHE } from "./karlsruhe";
import { LATIUM } from "./latium";
import { LORELEY } from "./loreley";
import { MATTERHORN } from "./matterhorn";
import { MONTBLANC } from "./montblanc";
import { MONT_SAINT_MICHEL } from "./montsaintmichel";
import { NEW_YORK } from "./new-york";
import type { Place } from "./place";
import { RIVIERA } from "./riviera";
import { VENICE } from "./venice";

export type { Label, Place } from "./place";

/** In the order of the menu. */
export const PLACES: readonly Place[] = [
  NEW_YORK,
  KARLSRUHE,
  ALLGAEU,
  DOLOMITES,
  VENICE,
  MONTBLANC,
  COSTABRAVA,
  BARCELONA,
  COMO,
  CINQUETERRE,
  LATIUM,
  JUNGFRAU,
  MATTERHORN,
  RIVIERA,
  LORELEY,
  COLOGNE,
  AMSTERDAM,
  ILE_DE_FRANCE,
  ETRETAT,
  MONT_SAINT_MICHEL,
];

export const placeOf = (search: string): Place => {
  const id = new URLSearchParams(search).get("city");
  return PLACES.find((p) => p.id === id) ?? NEW_YORK;
};
/** Of this page: `?city=karlsruhe`. Workers do not know it; what they need is in their orders. */
export const HERE: Place = placeOf(typeof location === "undefined" ? "" : location.search);

/** The page's address in another city; all else in it stays. */
export const addressOf = (place: Place, address: string): string => {
  const url = new URL(address);
  if (place === NEW_YORK) url.searchParams.delete("city");
  else url.searchParams.set("city", place.id);
  // Of the flight that ends.
  for (const key of ["start", "put"]) url.searchParams.delete(key);
  // A stage of a long way brought these along, see play/route.ts.
  if (url.searchParams.has("stage"))
    for (const key of ["route", "stage", "aircraft", "hour", "sky"]) url.searchParams.delete(key);
  return url.href;
};
