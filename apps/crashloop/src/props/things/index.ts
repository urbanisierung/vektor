/** All models by name. `words` are what a prop's texts call it. */
import type { MakeOptions, Model } from "../types";

export interface Maker {
  words: readonly string[];
  /** For the gallery. */
  sample?: Omit<MakeOptions, "random">;
  make(options: MakeOptions): Model;
}
export const MODELS: Readonly<Record<string, Maker>> = {};
