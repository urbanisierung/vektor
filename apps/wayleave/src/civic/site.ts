/** A building site: fence, heaps, huts and a crane beside what rises out of the ground. */
import { circle, rect, type V3 } from "@vektor/shell/shape";
import type { Model } from "./kit/model";
import { turned } from "./kit/model";
import { container, fence, vehicle } from "./kit/parts";

/** `wide` and `deep` in metres. */
export function siteOf({ item, high }: Model, wide: number, deep: number): Model {
  const [a, b] = [wide / 2 - 0.6, deep / 2 - 0.6];
  const big = wide > 30;
  const top = Math.max(14, Math.min(high + 9, 46));
  const at: V3 = [a - 2.2, 0, b - 2.2];
  const reach = Math.min(Math.hypot(wide, deep) * 0.72, 46);
  return {
    item,
    high: top,
    ground: "sand",
    build(kit) {
      fence(
        kit,
        [
          [-3, 0, -b],
          [-a, 0, -b],
          [-a, 0, b],
          [a, 0, b],
          [a, 0, -b],
          [3, 0, -b],
        ],
        2,
      );
      const heap = (x: number, z: number, r: number): void => {
        kit.near("earth").lathe(
          [x, -0.2, z],
          [
            [0, r],
            [r * 0.35, r * 0.62],
            [r * 0.55, r * 0.2],
            [r * 0.58, 0],
          ],
          9,
        );
      };
      heap(-a + 3, b - 3, 2.6);
      if (big) {
        heap(-a + 8, b - 3.5, 3.2);
        container(kit, { at: [-a + 4, 0, -b + 3], yaw: Math.PI / 2 }, "sheetBlue");
        container(kit, { at: [-a + 4, 2.62, -b + 3], yaw: Math.PI / 2 }, "sheetWhite");
        vehicle(kit, { at: [a - 7, 0, -b + 5], yaw: 0.4 }, "steelYellow", "truck");
      }
      for (let i = 0; i < 5; i++)
        kit.near("wood").box([-a + 2.6, 0.2 + i * 0.22, 0], [1.3, 0.16, 4], false);
      // The crane's tower.
      kit.near("concrete").walls(rect(at[0], at[2], 3.2, 3.2), { from: 0, to: 0.7 });
      const post = (level: "near" | "far"): void => {
        const line = kit[level]("lineYellow");
        for (const [x, z] of circle(at[0], at[2], 1.05, 4, Math.PI / 4))
          line.line(
            [
              [x, 0.6, z],
              [x, top, z],
            ],
            0.09,
            0,
            4,
          );
      };
      post("near");
      post("far");
      const corners = circle(at[0], at[2], 1.05, 4, Math.PI / 4);
      for (let y = 0.6, i = 0; y < top - 1.4; y += 1.5, i++)
        corners.forEach(([x, z], k) => {
          const [u, w] = corners[(k + 1) % 4]!;
          kit.near("lineYellow").line(
            [
              [x, y, z],
              [u, y + 1.5, w],
            ],
            0.045,
            i % 2 ? 1.5 : 3,
          );
        });
    },
    moving: [
      {
        build(kit) {
          const line = kit.both("lineYellow");
          const [x, , z] = at;
          for (const s of [-0.5, 0.5])
            line.line(
              [
                [x + s, top, z + 7],
                [x + s, top, z - reach],
              ],
              0.08,
              0,
              4,
            );
          line.line(
            [
              [x, top + 1.1, z + 2],
              [x, top + 1.1, z - reach + 1],
            ],
            0.08,
            0,
            4,
          );
          for (let k = 0; k < reach - 2; k += 2)
            for (const s of [-0.5, 0.5])
              kit.near("lineYellow").line(
                [
                  [x + s, top, z - k],
                  [x, top + 1.1, z - k - 1],
                  [x + s, top, z - k - 2],
                ],
                0.035,
                2,
              );
          kit.near("lineYellow").line(
            [
              [x, top, z],
              [x, top + 5, z],
            ],
            0.1,
            0,
            4,
          );
          kit
            .near("lineDark")
            .line(
              [
                [x, top + 5, z],
                [x, top + 1.1, z - reach * 0.7],
              ],
              0.03,
            )
            .line(
              [
                [x, top + 5, z],
                [x, top, z + 6.5],
              ],
              0.03,
            );
          kit.both("concrete").box([x, top - 0.6, z + 6], [1.5, 1.9, 2]);
          kit.near("glass").box([x + 1.2, top - 0.9, z - 1], [1.1, 1.6, 1.4]);
          // The hook with a load of beams.
          const h = z - reach * 0.66;
          kit.near("lineDark").line(
            [
              [x, top, h],
              [x, top * 0.45, h],
            ],
            0.03,
          );
          for (const s of [-1.6, 1.6])
            kit.near("lineDark").line(
              [
                [x, top * 0.45, h],
                [x + s, top * 0.45 - 1.4, h],
              ],
              0.02,
            );
          kit.near("rust").box([x, top * 0.45 - 1.5, h], [4, 0.3, 0.4]);
          kit
            .both("lineLampRed")
            .lamp([x, top + 5.2, z], 0.25)
            .lamp([x, top + 1.3, z - reach], 0.25);
        },
        // Over the plot and back.
        move: (m, now) =>
          turned(m, "y", 0.75 + 0.62 * Math.sin(now.time * 0.13 + now.seed * 6), at),
      },
    ],
  };
}
