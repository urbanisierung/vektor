/** The landmarks of Paris on the map of Green Wave (origin 2.3222, 48.8617); iledefrance/models.ts sets them down on Hudson's, which has the same origin. */
import type { Model } from "../kit/model";
import { arc } from "./arc";
import { BRIDGES } from "./bridges";
import { concorde } from "./concorde";
import { eiffel } from "./eiffel";
import { grandPalais } from "./grand-palais";
import { hotelDeVille } from "./hotel-de-ville";
import { invalides } from "./invalides";
import { pyramid } from "./louvre";
import { notreDame } from "./notre-dame";

export const PARIS: readonly Model[] = [
  eiffel,
  arc,
  concorde,
  pyramid,
  grandPalais,
  invalides,
  notreDame,
  hotelDeVille,
  ...BRIDGES,
];
