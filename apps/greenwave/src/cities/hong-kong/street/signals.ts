/** Traffic lights as in Hong Kong: slim posts banded black and white low down, black heads on white-edged boards, one head low on the post and one high, no arm over the road. */
import { Mesher } from "@vektor/shell";
import { hoods, type SignalLook } from "../../../street/signals";

const shape = { lamp: 0.17, rows: [0.4, 0, -0.4], glass: 0.21 } as const;

export const SIGNALS: SignalLook = {
  ...shape,
  behind: 7,
  heads: [
    [0, 4.65],
    [0, 2.85],
  ],
  parts() {
    const [grey, black, white] = [new Mesher(), new Mesher(), new Mesher()];
    grey.pipe(
      [
        [0, 1.6, 0],
        [0, 5.3, 0],
      ],
      0.065,
      8,
    );
    for (let i = 0; i < 6; i++)
      (i % 2 ? white : black).pipe(
        [
          [0, (i * 1.6) / 6, 0],
          [0, ((i + 1) * 1.6) / 6, 0],
        ],
        0.085,
        8,
      );
    black.box([0, 5.33, 0], [0.07, 0.03, 0.07], 0.02);
    for (const at of this.heads) {
      const [x, y] = at;
      black.box([x, y, 0.07], [0.21, 0.63, 0.13], 0.05);
      black.box([x, y, 0.06], [0.36, 0.8, 0.015]);
      for (const side of [-1, 1]) {
        white.box([x + side * 0.375, y, 0.062], [0.026, 0.84, 0.018]);
        white.box([x, y + side * 0.82, 0.062], [0.36, 0.026, 0.018]);
      }
      hoods(black, black, at, this);
    }
    return [
      [grey, { baseColor: [0.2, 0.21, 0.22], roughness: 0.45, metallic: 0.5 }],
      [black, { baseColor: [0.008, 0.008, 0.009], roughness: 0.55 }],
      [white, { baseColor: [0.75, 0.75, 0.72], emissive: [0.12, 0.12, 0.11], roughness: 0.4 }],
    ];
  },
};
