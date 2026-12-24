import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import type { Living } from "./part";

export function createTrees(_setup: Setup, _sky: Sky): Living {
  return { update() {} };
}
