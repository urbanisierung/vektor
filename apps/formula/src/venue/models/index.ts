/** All models by name. Those of `Thing.model` in the circuits' files are here, too. */
import type { Model } from "../kit";
import { ARDENNES } from "./ardennes";
import { CIRCUIT } from "./circuit";
import { FUNFAIR } from "./funfair";
import { GULF } from "./gulf";
import { NORTHSEA } from "./northsea";
import { PADDOCK } from "./paddock";
import { PALM } from "./palm";
import { PITS } from "./pits";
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
};
