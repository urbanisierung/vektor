import type { Part } from "../game";

/** One part of the life of the picture. `settle`: all it needs for a still is there when it resolves. */
export interface Living extends Part {
  settle?(): Promise<void>;
}
