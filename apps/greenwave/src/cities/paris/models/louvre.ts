/** The glass pyramid in the court of the Louvre, 1989: 21.6 m high over a square of 35 m, lit from below, with its three small ones and the basins. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";

export const pyramid: Model = {
  id: "louvre-pyramid",
  marks: [4],
  at: [1000, 43.2, 76.3],
  bearing: 21,
  far: 900,
  build(kit) {
    const glass = kit.both("vaultGlass");
    const line = kit.near("lineFloodSteel");
    const one = (x: number, z: number, side: number, high: number, cells: number): void => {
      glass.walls(rect(x, z, side, side), { from: 0.4, to: high, into: rect(x, z, 0.02, 0.02) });
      const half = side / 2;
      for (let face = 0; face < 4; face++) {
        const turn = (across: number, up: number): V3 => {
          const out = half * (1 - up) + 0.06;
          const a = across * half * (1 - up);
          const p = [
            [a, -out],
            [out, a],
            [-a, out],
            [-out, -a],
          ][face]!;
          return [x + p[0]!, 0.4 + (high - 0.4) * up, z + p[1]!];
        };
        line.line([turn(-1, 0), turn(-1, 1)], 0.09);
        // Its panes are rhombuses: two families of bars along the edges.
        for (let k = 0; k < cells; k++) {
          const t = -1 + (2 * k) / cells;
          line.line([turn(t, 0), turn(1, (t + 1) / 2)], 0.045);
          line.line([turn(-t, 0), turn(-1, (t + 1) / 2)], 0.045);
        }
        line.line([turn(-1, 0), turn(1, 0)], 0.1);
      }
    };
    one(0, 0, 35.4, 21.6, 18);
    for (const [x, z] of [
      [-31, 0],
      [31, 0],
      [0, 31],
    ] as const)
      one(x, z, 8, 5, 5);
    kit.near("granite").walls(rect(0, 0, 38, 38), { from: -0.4, to: 0.4 });
    for (const [x, z] of [
      [-27, 18],
      [27, 18],
      [-27, -18],
      [27, -18],
    ] as const) {
      kit.near("granite").walls(rect(x, z, 19, 15), { from: -0.4, to: 0.45 });
      kit.near("water").walls(rect(x, z, 18.2, 14.2), { from: 0.4, to: 0.5 });
      kit.near("floodFall").lathe(
        [x, 0.5, z],
        [
          [0, 0.35],
          [2.2, 0.12],
          [3.4, 0],
        ],
        8,
      );
    }
  },
};
