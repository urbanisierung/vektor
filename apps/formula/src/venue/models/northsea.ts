/** What stands only at the North Sea: a lighthouse on the last dune. */
import { DARK, glow, type Kit, type Model, paint, PANE } from "../kit";

const WHITE = paint([0.7, 0.69, 0.65], 0.7);
const RED = paint([0.46, 0.05, 0.03], 0.7);
const LAMP = glow([6, 5, 3]);

const radius = (y: number): number => 3.9 - y * 0.055;

/** 34 m, white with two red bands. */
const lighthouse =
  (sides: number) =>
  (kit: Kit): void => {
    const bands = [-2, 6, 12, 18, 24, 28.4];
    for (let i = 0; i + 1 < bands.length; i++) {
      const [a, b] = [bands[i]!, bands[i + 1]!];
      kit.of(i % 2 ? RED : WHITE).lathe(
        [0, 0, 0],
        [
          [radius(a), a],
          [radius(b), b],
        ],
        sides,
      );
    }
    // The gallery, the lantern, its cap.
    kit.of(DARK).lathe(
      [0, 0, 0],
      [
        [2.3, 27.9],
        [3.7, 28.4],
        [3.7, 28.7],
        [1.6, 28.7],
      ],
      sides,
    );
    kit.of(DARK).lathe(
      [0, 0, 0],
      [
        [3.6, 29.7],
        [3.7, 29.7],
        [3.7, 29.8],
        [3.6, 29.8],
      ],
      sides,
    );
    kit.of(PANE).lathe(
      [0, 0, 0],
      [
        [1.9, 28.7],
        [1.9, 31.4],
      ],
      sides,
    );
    kit.of(LAMP).box([0, 30, 0], [4, 0.7, 0.7]);
    kit.of(RED).lathe(
      [0, 0, 0],
      [
        [2.3, 31.4],
        [1.4, 32.9],
        [0.12, 33.7],
        [0.06, 35.6],
      ],
      sides,
    );
    // The keeper's house at its foot.
    kit.of(WHITE).box([8, 1, 2], [9, 6, 7], false);
    kit.of(RED).face(
      [
        [3, 3.9, -2],
        [13, 3.9, -2],
        [13, 7, 2],
        [3, 7, 2],
      ].toReversed() as [number, number, number][],
    );
    kit.of(RED).face(
      [
        [13, 3.9, 6],
        [3, 3.9, 6],
        [3, 7, 2],
        [13, 7, 2],
      ].toReversed() as [number, number, number][],
    );
  };

export const NORTHSEA: Readonly<Record<string, Model>> = {
  lighthouse: {
    levels: [
      { to: 500, build: lighthouse(20) },
      { to: 6000, build: lighthouse(9) },
    ],
  },
};
