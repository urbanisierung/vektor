/** Fort Jay on Governors Island: a star of granite walls under banks of grass. Castle Williams beside it is in the map. */
import type { Model } from "./kit/model";
import { area, type P2, type V3 } from "./kit/shape";

const AT: V3 = [-3880, 10, 4290];
/** The inner wall as the map draws it, in the world's metres. */
const WALL: readonly P2[] = (
  [
    [-3832, 4296],
    [-3824, 4276],
    [-3805, 4232],
    [-3854, 4236],
    [-3868, 4197],
    [-3890, 4232],
    [-3939, 4217],
    [-3929, 4266],
    [-3929, 4307],
    [-3955, 4351],
    [-3908, 4343],
    [-3864, 4343],
    [-3821, 4366],
    [-3826, 4319],
  ] as const
).map(([x, z]) => [x - AT[0], z - AT[2]]);

/** The outline `by` metres inwards (outwards if negative), corner for corner. */
function inset(outline: readonly P2[], by: number): P2[] {
  const turn = Math.sign(area(outline));
  return outline.map((p, i): P2 => {
    const sides = [
      [outline[(i + outline.length - 1) % outline.length]!, p],
      [p, outline[(i + 1) % outline.length]!],
    ].map(([a, b]): P2 => {
      const long = Math.hypot(b![0] - a![0], b![1] - a![1]);
      return [(-(b![1] - a![1]) / long) * turn, ((b![0] - a![0]) / long) * turn];
    });
    const [u, v] = sides as [P2, P2];
    const k = by / Math.max(0.4, 1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
}

export const governorsIsland: Model = {
  id: "governors-island",
  marks: [46],
  at: AT,
  build(kit) {
    const [coping, crest, foot, ditch] = [-0.5, 4.5, 10, -15].map((d) => inset(WALL, d)) as [
      P2[],
      P2[],
      P2[],
      P2[],
    ];
    const ring = (
      a: readonly P2[],
      y: number,
      b: readonly P2[],
      top: number,
      stuff: "lawn" | "brownstone",
    ) =>
      a.forEach((p, i) => {
        const j = (i + 1) % a.length;
        kit.both(stuff).facing(
          [
            [p[0], y, p[1]],
            [a[j]![0], y, a[j]![1]],
            [b[j]![0], top, b[j]![1]],
            [b[i]![0], top, b[i]![1]],
          ],
          [0, 1, 0],
        );
      });
    kit.both("granite").walls(WALL, { from: -3, to: 5.4, top: false });
    kit.near("brownstone").walls(coping, { from: 5.4, to: 6, top: false, bottom: false });
    ring(coping, 6, WALL, 6, "brownstone");
    ring(WALL, 5.95, crest, 8, "lawn");
    ring(crest, 8, foot, 0.1, "lawn");
    // The low outer wall of the dry ditch.
    ditch.forEach((p, i) => {
      const q = ditch[(i + 1) % ditch.length]!;
      kit.both("granite").bar([p[0], 0.2, p[1]], [q[0], 0.2, q[1]], 1, 2.6, true);
    });
  },
};
