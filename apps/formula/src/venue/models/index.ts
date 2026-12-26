/** All models by name. Those of `Thing.model` in the circuits' files are here, too. */
import type { Model } from "../kit";
import { CIRCUIT } from "./circuit";
import { FUNFAIR } from "./funfair";
import { PADDOCK } from "./paddock";
import { PITS } from "./pits";
import { TRIBUNES } from "./tribunes";

export const MODELS: Readonly<Record<string, Model>> = {
  ...PITS,
  ...TRIBUNES,
  ...CIRCUIT,
  ...PADDOCK,
  ...FUNFAIR,
};
