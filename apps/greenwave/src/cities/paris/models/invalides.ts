/** The dome of the Invalides, 1706: lead and twelve gilded trophies, 107 m to the point of its spire. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { columns } from "@vektor/hudson/landmarks/parts";

const ring = (n: number, r: number, y: number, turn = 0): V3[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + turn) / n) * Math.PI * 2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
/** A point of the dome, measured from its foot. */
const at = (r: number, y: number, a: number): V3 => [Math.cos(a) * r, 58.4 + y, Math.sin(a) * r];

export const invalides: Model = {
  id: "invalides",
  marks: [6],
  at: [-707.4, 39.8, 741],
  bearing: 8,
  far: 1500,
  build(kit) {
    const stone = kit.both("floodStone");
    stone.walls(rect(0, 0, 38, 38), { from: 0, to: 34 });
    kit.near("floodCream").walls(rect(0, 0, 40, 40), { from: 33, to: 34.4, bottom: true });
    stone.lathe(
      [0, 34, 0],
      [
        [0, 14.4],
        [2, 14.2],
        [2.2, 13],
        [14, 13],
        [14.3, 14.6],
        [15.4, 14.6],
        [15.6, 12.4],
        [23, 12.2],
        [23.4, 13.6],
        [24.4, 13.6],
      ],
      32,
    );
    columns(kit, ring(12, 13.8, 36, 0.14), 12, 0.62, "floodCream", 8);
    columns(kit, ring(12, 13.8, 36, -0.14), 12, 0.62, "floodCream", 8);
    for (const [r, y, h] of [
      [13.05, 42, 7],
      [12.3, 53.5, 4.6],
    ] as const)
      for (const p of ring(12, r, y, 0.5)) {
        const a = Math.atan2(p[2], p[0]);
        kit.near("warmWindow").place([p[0], y, p[2]], -a).box([0, 0, 0], [0.3, h, 2.1]);
        kit.near("warmWindow").place();
      }
    // Lead between golden ribs; the trophies are gold.
    const curve: [number, number][] = [
      [0, 12.9],
      [3, 12.7],
      [6.5, 11.9],
      [10, 10.4],
      [13, 8.4],
      [15.6, 5.9],
      [17.2, 3.9],
    ];
    kit.both("slate").lathe([0, 58.4, 0], curve, 36);
    const gold = kit.both("floodGold");
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (let k = 1; k < curve.length; k++) {
        const [p, q] = [curve[k - 1]!, curve[k]!];
        gold.bar(at(p[1] + 0.12, p[0], a), at(q[1] + 0.12, q[0], a), 1.1 - k * 0.1, 0.3);
        // A trophy fills most of the field between two ribs.
        const b = a + Math.PI / 12;
        const wide = (2 * Math.PI * (p[1] + q[1])) / 2 / 12;
        if (k > 1 && k < 6)
          kit
            .near("floodGold")
            .bar(
              at(p[1] + 0.1, p[0] + 0.3, b),
              at(q[1] + 0.1, q[0] - 0.3, b),
              wide * (k % 2 ? 0.34 : 0.52),
              0.35,
            );
      }
    }
    gold.lathe(
      [0, 75.4, 0],
      [
        [0, 4.6],
        [0.8, 4.6],
        [1, 3],
        [2, 2.9],
      ],
      16,
    );
    columns(kit, ring(8, 2.7, 77.4), 5.6, 0.34, "floodCream", 6);
    kit.both("lampWarm").lathe(
      [0, 77.4, 0],
      [
        [0, 1.5],
        [5.6, 1.5],
      ],
      8,
    );
    gold.lathe(
      [0, 83, 0],
      [
        [0, 3.3],
        [0.7, 3.3],
        [1.4, 2.2],
        [4, 1.3],
        [12, 0.5],
        [21, 0.12],
        [24, 0],
      ],
      12,
    );
  },
};
