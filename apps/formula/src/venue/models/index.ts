/** All models by name. Those of `Thing.model` in the circuits' files are here, too. */
import type { Model } from "../kit";
import { ARDENNES } from "./ardennes";
import { CIRCUIT } from "./circuit";
import { PADDOCK } from "./paddock";
import { PITS } from "./pits";
import { TRIBUNES } from "./tribunes";

export const MODELS: Readonly<Record<string, Model>> = {
  ...PITS,
  ...TRIBUNES,
  ...CIRCUIT,
  ...PADDOCK,
  ...ARDENNES,
};
