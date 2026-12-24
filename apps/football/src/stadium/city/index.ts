/** What stands behind each stadium: a city one knows by its skyline. */
import type { Kit } from "../kit";
import { lanterns } from "./lanterns";
import { navigli } from "./navigli";
import { spree } from "./spree";

export interface City {
  /** Everything outside the stadium's walls: ground, streets, houses, landmarks. */
  build(kit: Kit): void;
}
/** By club. */
export const CITIES: Readonly<Record<string, City>> = { lanterns, spree, navigli };
