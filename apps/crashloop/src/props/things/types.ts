import type { MakeOptions, Model } from "../types";

export interface Maker {
  words: readonly string[];
  /** For the gallery. */
  sample?: Omit<MakeOptions, "random">;
  /** Wall things: back at z 0. */
  hangs?: boolean;
  make(options: MakeOptions): Model;
}
export type Makers = Readonly<Record<string, Maker>>;
