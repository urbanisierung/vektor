const MAX_MIPS = 7;

export const halfSize = (width: number, height: number): [number, number] => [
  Math.ceil(width / 2),
  Math.ceil(height / 2),
];

export const mipCount = (width: number, height: number): number =>
  Math.min(MAX_MIPS, 1 + Math.floor(Math.log2(Math.max(width, height))));
