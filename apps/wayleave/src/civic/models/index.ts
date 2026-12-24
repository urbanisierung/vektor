/** All that the player can place, by its number in `ITEMS`. How to make one: README.md beside this folder. */
import { ITEMS } from "@vektor/wayleave-wasm";
import type { Model } from "../kit/model";
import { powerModels } from "./power";
import { schoolModels } from "./schools";

const ALL: readonly Model[] = [...powerModels, ...schoolModels];

/** Null: not made yet. */
export const MODELS: readonly (Model | null)[] = ITEMS.map(
  (item) => ALL.find((m) => m.item === item) ?? null,
);
