/** London's traffic lights: black heads on black boards with a white edge, on posts at the kerb and once more over the lane. */
import type { Material } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { hoods, type SignalLook } from "../../street/signals";

const HEADS = [
  [1.9, 5.7],
  [0, 3.35],
] as const;

export const SIGNALS: SignalLook = {
  behind: 7,
  lamp: 0.2,
  rows: [0.48, 0, -0.48],
  heads: HEADS,
  glass: 0.24,
  parts(): readonly (readonly [Mesher, Material])[] {
    const [black, white, dark, grey] = [new Mesher(), new Mesher(), new Mesher(), new Mesher()];
    grey.pipe(
      [
        [0, 0, 0],
        [0, 6.35, 0],
      ],
      0.085,
      10,
    );
    grey.pipe(
      [
        [0, 6.2, 0],
        [1.9, 6.2, 0],
      ],
      0.05,
      8,
    );
    grey.box([0, 0.5, 0], [0.13, 0.5, 0.13], 0.04);
    // The box with the button for those on foot.
    dark.box([0, 1.15, 0.16], [0.09, 0.15, 0.05], 0.02);
    for (const [x, y] of HEADS) {
      black.box([x, y, 0.08], [0.23, 0.76, 0.15], 0.05);
      // White edge, black board: as thick as paint before it.
      white.box([x, y, 0.03], [0.47, 1.0, 0.018], 0.015);
      dark.box([x, y, 0.05], [0.42, 0.95, 0.02], 0.015);
      hoods(black, dark, [x, y], SIGNALS);
    }
    return [
      [grey, { baseColor: [0.03, 0.03, 0.032], roughness: 0.4, metallic: 0.3 }],
      [black, { baseColor: [0.012, 0.012, 0.013], roughness: 0.4 }],
      [white, { baseColor: [0.75, 0.75, 0.73], roughness: 0.5, emissive: [0.25, 0.25, 0.24] }],
      [dark, { baseColor: [0.008, 0.008, 0.008], roughness: 0.6 }],
    ];
  },
};
