/** Traffic lights: black heads on dark green masts, low enough to be seen under the girders of the railway. */
import { Mesher } from "@vektor/shell";
import { hoods, type SignalLook } from "../../../street/signals";

const ARM = 3;
const HIGH = 3.95;
const SHAPE = { lamp: 0.2, rows: [0.47, 0, -0.47], glass: 0.23 } as const;

export const SIGNALS: SignalLook = {
  behind: 7,
  ...SHAPE,
  heads: [
    [ARM, HIGH],
    [0, HIGH - 1.1],
  ],
  parts() {
    const [post, head, dark] = [new Mesher(), new Mesher(), new Mesher()];
    post.pipe(
      [
        [0, 0, 0],
        [0, HIGH + 0.72, 0],
      ],
      0.1,
      10,
    );
    post.box([0, 0.22, 0], [0.2, 0.22, 0.2], 0.05);
    for (const y of [HIGH - 0.35, HIGH + 0.35])
      post.pipe(
        [
          [0, y, 0],
          [ARM, y, 0],
        ],
        0.04,
        6,
      );
    for (const [x, y] of [
      [ARM, HIGH],
      [0, HIGH - 1.1],
    ] as const) {
      head.box([x, y, 0.06], [0.26, 0.76, 0.15], 0.05);
      dark.box([x, y, 0.05], [0.38, 0.88, 0.02], 0.02);
      hoods(head, dark, [x, y], SHAPE);
    }
    return [
      [post, { baseColor: [0.03, 0.05, 0.042], roughness: 0.5, metallic: 0.3 }],
      [head, { baseColor: [0.02, 0.02, 0.021], roughness: 0.4 }],
      [dark, { baseColor: [0.01, 0.01, 0.01], roughness: 0.6 }],
    ];
  },
};
