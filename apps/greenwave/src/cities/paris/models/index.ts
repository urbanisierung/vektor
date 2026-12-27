/** Its landmarks as models. How to make one: apps/hudson/src/landmarks/README.md. A mark in packages/cities/places needs its model here. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { arc } from "./arc";
import { BRIDGES } from "./bridges";
import { concorde } from "./concorde";
import { eiffel } from "./eiffel";
import { grandPalais } from "./grand-palais";
import { hotelDeVille } from "./hotel-de-ville";
import { invalides } from "./invalides";
import { pyramid } from "./louvre";
import { notreDame } from "./notre-dame";

export const MODELS: readonly Model[] = [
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
