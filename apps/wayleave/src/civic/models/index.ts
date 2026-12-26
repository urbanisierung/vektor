/** All that the player can place, by its number in `ITEMS`. How to make one: ../README.md. */
import { ITEMS } from "@vektor/wayleave-wasm";
import type { Model } from "../kit/model";
import { careModels } from "./care";
import { parksModels } from "./parks";
import { powerModels } from "./power";
import { schoolModels } from "./schools";
import { scienceModels } from "./science";
import { townModels } from "./town";
import { waterModels } from "./water";
import { waysModels } from "./ways";

const ALL: readonly Model[] = [
  ...powerModels,
  ...waterModels,
  ...schoolModels,
  ...careModels,
  ...scienceModels,
  ...parksModels,
  ...townModels,
  ...waysModels,
];

/** Null: not made yet. */
export const MODELS: readonly (Model | null)[] = ITEMS.map(
  (item) => ALL.find((m) => m.item === item) ?? null,
);
