import sizes from "./sizes.json";

export interface Sheet {
  /** Metres. */
  size: readonly [number, number];
  /** Tiles across and down. */
  grid: readonly [number, number];
  /** Pixels of one sharp tile, and of the whole small picture. */
  sharp: readonly [number, number];
  small: readonly [number, number];
  /** Average colour, linear. */
  mean: readonly [number, number, number];
}
export const SHEETS = sizes as unknown as Readonly<Record<string, Sheet>>;
