/** The landmarks of Paris, for the worker and the tests. */
import type { Model } from "../kit/model";
import { PARIS } from "../paris";
import { SIGHTS } from "./list";
import { TOWN } from "./town";

/** The models of the inner city are measured from the level of the sea, this map from the Seine. */
const SEINE = 26.5;

export const MODELS: readonly Model[] = [
  ...PARIS.map((m): Model => ({
    ...m,
    at: [m.at[0], m.at[1] - SEINE, m.at[2]],
    // Bridges and the like: seen on the way from one sight to the next.
    ...(SIGHTS.some((s) => s.id === m.id) ? {} : { scenery: true as const }),
  })),
  ...TOWN,
];
