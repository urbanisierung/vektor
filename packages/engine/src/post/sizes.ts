export const BLOOM_LEVELS = 5;

export const outputSize = (
  width: number,
  height: number,
  renderScale: number,
): [number, number] => [
  Math.max(1, Math.round(width / renderScale)),
  Math.max(1, Math.round(height / renderScale)),
];

/** Level 0 of the bloom pyramid, never so small that the last level would not exist. */
export const bloomBase = (width: number, height: number): [number, number] => {
  const smallest = 1 << (BLOOM_LEVELS - 1);
  return [Math.max(smallest, Math.ceil(width / 2)), Math.max(smallest, Math.ceil(height / 2))];
};
