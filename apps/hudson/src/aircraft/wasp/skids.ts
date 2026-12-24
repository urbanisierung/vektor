/** Two skids on two bowed cross tubes, which give: each half turns at the belly, its skid with it. */
import { Mesher, type V3 } from "@vektor/shell";
import type { Joint } from "../rig";
import { steps } from "../shape";
import { revolve } from "../kite/kit";
import { type Kit, screw } from "./kit";
import { bellyAt, SKID } from "./shape";

export const CROSS = [-0.72, 0.72] as const;
/** Where a cross tube leaves the belly. */
export const ELBOW = 0.36;

export interface Skids {
  /** Right, then left. */
  sides: readonly { side: number; skid: Joint; halves: readonly Joint[] }[];
}

export function buildSkids(kit: Kit): Skids {
  const { radius: R, front, back } = SKID;
  const low = -1.35;
  const sides = ([1, -1] as const).map((side) => {
    const x = side * SKID.x;
    const skid = kit.joint([x, SKID.y, 0], [1, 0, 0]);
    const path: V3[] = [
      [x, SKID.y, back],
      [x, SKID.y, 0.4],
      [x, SKID.y, -1.15],
      [x, SKID.y + 0.012, -1.3],
      [x, SKID.y + 0.045, -1.43],
      [x, SKID.y + 0.11, -1.53],
      [x, SKID.y + 0.19, front],
    ];
    const pipe = new Mesher();
    pipe.pipe(path, R, 14);
    kit.skin("skid", skid).add(pipe, 50);
    for (const [at, axis] of [
      [path[0]!, [0, 0, 1]],
      [path.at(-1)!, [0, 0.8, -0.6]],
    ] as const)
      revolve(
        kit.skin("rubber", skid),
        [
          [-0.03, R + 0.006],
          [0.012, R + 0.004],
          [0.022, 0],
        ],
        at,
        axis,
        14,
      );
    // Shoes worn to bare metal.
    const shoes = new Mesher();
    for (const [z, half] of [
      [-0.95, 0.14],
      [-0.2, 0.2],
      [1.15, 0.24],
    ] as const) {
      shoes.box([x, low + 0.006, z], [0.024, 0.006, half], 0.004);
      for (const d of [-half + 0.025, half - 0.025])
        screw(
          kit.skin("steel", skid),
          [x + side * 0.022, low + 0.008, z + d],
          [side, -0.4, 0],
          0.007,
        );
    }
    kit.skin("alloy", skid).add(shoes, 30);
    // Lugs for the wheels that move it on the ground.
    for (const z of [0.2, 0.34]) {
      const lug = new Mesher();
      lug.pipe(
        [
          [x, SKID.y, z],
          [x + side * 0.085, SKID.y, z],
        ],
        0.014,
        10,
      );
      lug.box([x + side * 0.038, SKID.y, z], [0.008, 0.045, 0.04], 0.004);
      kit.skin("steel", skid).add(lug, 40);
      screw(kit.skin("chrome", skid), [x + side * 0.085, SKID.y, z], [side, 0, 0], 0.012);
    }

    const halves = CROSS.map((z) => {
      const half = kit.joint([side * ELBOW, -0.73, z], [0, 0, 1]);
      const leg = new Mesher();
      leg.pipe(
        [
          [side * ELBOW, -0.73, z],
          [side * 0.55, -0.775, z],
          [side * 0.74, -0.875, z],
          [side * 0.88, -1.03, z],
          [side * 0.965, -1.18, z],
          [x, SKID.y + 0.005, z],
        ],
        0.034,
        12,
      );
      kit.skin("skid", half).add(leg, 50);
      // The saddle that clamps it to the skid.
      revolve(
        kit.skin("cast", half),
        [
          [-0.075, R + 0.002],
          [-0.065, R + 0.013],
          [0.065, R + 0.013],
          [0.075, R + 0.002],
        ],
        [x, SKID.y, z],
        [0, 0, 1],
        16,
      );
      for (const d of [-0.045, 0.045])
        screw(
          kit.skin("chrome", half),
          [x + side * (R + 0.013), SKID.y, z + d],
          [side, 0, 0],
          0.01,
        );
      // The step.
      if (z < 0) {
        const tread = new Mesher();
        tread.box([side * 0.93, -0.96, z - 0.03], [0.1, 0.008, 0.13], 0.006);
        kit.skin("cast", half).add(tread, 30);
        const ribs = new Mesher();
        for (const d of steps(-0.1, 0.1, 5))
          ribs.box([side * 0.93, -0.949, z - 0.03 + d], [0.085, 0.003, 0.006]);
        kit.skin("alloy", half).add(ribs, 30);
        const arm = new Mesher();
        arm.pipe(
          [
            [side * 0.84, -0.985, z],
            [side * 0.99, -0.968, z - 0.03],
          ],
          0.012,
          8,
        );
        kit.skin("skid", half).add(arm, 40);
      }
      return half;
    });
    return { side, skid, halves };
  });

  // Their middles under the belly, and the cuffs where they come out.
  for (const z of CROSS) {
    const middle = new Mesher();
    middle.pipe(
      [
        [-ELBOW, -0.73, z],
        [ELBOW, -0.73, z],
      ],
      0.034,
      12,
    );
    kit.skin("skid").add(middle, 50);
    for (const side of [-1, 1]) {
      // The saddle that carries the tube, as deep as the belly is above it here.
      const deep = Math.max(0.03, (bellyAt(z) + 0.73) / 2 + 0.025);
      const strap = new Mesher();
      strap.box([side * 0.27, -0.73 + deep - 0.01, z], [0.035, deep, 0.055], 0.012);
      kit.skin("cast").add(strap, 40);
      revolve(
        kit.skin("alloy"),
        [
          [0, 0.046],
          [0.05, 0.048],
          [0.056, 0.036],
        ],
        [side * ELBOW, -0.73, z],
        [side, -0.08, 0],
        14,
      );
    }
  }
  return { sides };
}
