/** Numbers about clouds that sky.ts and clouds.ts share. */

/** How far clouds have closed into one layer. */
export const sheetOf = (cover: number): number => {
  const t = Math.min(1, Math.max(0, (cover - 0.55) / 0.35));
  return t * t * (3 - 2 * t);
};

/** What the clouds let through of the sun, on the mean. */
export const meanThrough = (cover: number): number =>
  1 - 0.55 * cover - 0.42 * cover * sheetOf(cover);
