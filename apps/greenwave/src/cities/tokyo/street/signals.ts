/** Traffic lights as in Japan: three lamps side by side under one flat hood, red towards the middle of the road, on pale posts behind the junction. */
import { Mesher } from "@vektor/shell";
import type { SignalLook } from "../../../street/signals";

const HIGH = 5.6;
const ARM = 3.9;

function parts(): ReturnType<SignalLook["parts"]> {
  const [post, body, dark] = [new Mesher(), new Mesher(), new Mesher()];
  post.pipe(
    [
      [0, 0, 0],
      [0, HIGH + 1.2, 0],
    ],
    0.11,
    10,
  );
  for (const y of [HIGH - 0.02, HIGH + 0.42])
    post.pipe(
      [
        [0, y, 0],
        [ARM - 0.75, y, 0],
      ],
      0.036,
      6,
    );
  post.pipe(
    [
      [0, HIGH + 1.1, 0],
      [ARM - 1.4, HIGH + 0.44, 0],
    ],
    0.022,
    6,
  );
  post.box([0, 1.6, 0.16], [0.2, 0.34, 0.12], 0.02);
  body.box([ARM, HIGH + 0.2, 0.08], [0.66, 0.22, 0.09], 0.05);
  dark.box([ARM, HIGH + 0.2, 0.165], [0.6, 0.175, 0.008]);
  // The one flat visor over all three.
  body.box([ARM, HIGH + 0.4, 0.27], [0.6, 0.012, 0.13]);
  // Those for the crossing street, seen from behind, and for walkers at the post.
  body.box([0.02, 2.9, -0.24], [0.16, 0.32, 0.1], 0.03);
  return [
    [post, { baseColor: [0.42, 0.42, 0.4], roughness: 0.5, metallic: 0.3 }],
    [body, { baseColor: [0.5, 0.5, 0.48], roughness: 0.45 }],
    [dark, { baseColor: [0.012, 0.012, 0.012], roughness: 0.5 }],
  ];
}
export const SIGNALS: SignalLook = {
  behind: 7,
  lamp: 0.15,
  rows: [0, 0, 0],
  across: [0.39, 0, -0.39],
  heads: [[ARM, HIGH + 0.2]],
  glass: 0.18,
  parts,
};
