export const BLOOM_LEVELS = 5;

/** Level 0 of the bloom pyramid, never so small that the last level would not exist. */
export const bloomBase = (width: number, height: number): [number, number] => {
  const smallest = 1 << (BLOOM_LEVELS - 1);
  return [Math.max(smallest, Math.ceil(width / 2)), Math.max(smallest, Math.ceil(height / 2))];
};
