/** All models by name. Those of `Thing.model` in the circuits' files are here, too. */
import type { Model } from "../kit";
import { ANAHUAC } from "./anahuac";
import { ARDENNES } from "./ardennes";
import { BOULEVARD } from "./boulevard";
import { CIRCUIT } from "./circuit";
import { FUNFAIR } from "./funfair";
import { GULF } from "./gulf";
import { KLANG } from "./klang";
import { NORTHSEA } from "./northsea";
import { HILL_COUNTRY } from "./hillcountry";
import { PADDOCK } from "./paddock";
import { PALM } from "./palm";
import { PORT_PHILLIP } from "./portphillip";
import { PITS } from "./pits";
import { RIVIERA } from "./riviera";
import { RIVER } from "./river";
import { TRIBUNES } from "./tribunes";
import { WING } from "./wing";

export const MODELS: Readonly<Record<string, Model>> = {
  ...PITS,
  ...TRIBUNES,
  ...CIRCUIT,
  ...PADDOCK,
  ...WING,
  ...ARDENNES,
  ...FUNFAIR,
  ...GULF,
  ...PALM,
  ...NORTHSEA,
  ...HILL_COUNTRY,
  ...RIVER,
  ...BOULEVARD,
  ...PORT_PHILLIP,
  ...ANAHUAC,
  ...RIVIERA,
  ...KLANG,
};
