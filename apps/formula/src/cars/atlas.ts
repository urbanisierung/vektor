/** Where things lie in a team's picture, which is twice as wide as high: left, top, width, height as shares of it. */
export type Rect = readonly [number, number, number, number];

export const ISLAND = {
  right: [0, 0, 1, 0.38],
  left: [0, 0.38, 1, 0.38],
  /** Front wing from above: across, then from its front edge to its rear one. */
  frontWing: [0.002, 0.765, 0.226, 0.23],
  rearWing: [0.232, 0.765, 0.15, 0.23],
  /** Its outer side, nose to the left. */
  frontPlate: [0.386, 0.765, 0.11, 0.11],
  rearPlate: [0.5, 0.765, 0.09, 0.23],
  /** The fin on the engine cover. */
  fin: [0.386, 0.88, 0.11, 0.115],
  numberA: [0.594, 0.765, 0.055, 0.11],
  numberB: [0.594, 0.88, 0.055, 0.115],
  /** Once around, the visor in the middle; top to bottom. */
  helmetA: [0.653, 0.765, 0.15, 0.23],
  helmetB: [0.807, 0.765, 0.15, 0.23],
  /** Plain patches: first, second and third colour, those of the two cars. */
  first: [0.961, 0.765, 0.037, 0.042],
  second: [0.961, 0.811, 0.037, 0.042],
  third: [0.961, 0.857, 0.037, 0.042],
  carA: [0.961, 0.903, 0.037, 0.042],
  carB: [0.961, 0.949, 0.037, 0.042],
} as const satisfies Record<string, Rect>;

/** A place in a rectangle, 0..1 both ways. */
export const inside = ([u, v, w, h]: Rect, a: number, b: number): readonly [number, number] => [
  u + a * w,
  v + b * h,
];
