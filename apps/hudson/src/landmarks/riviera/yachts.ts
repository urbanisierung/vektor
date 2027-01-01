/** A yacht at its berth: white hull with a sharp bow, decks one over the other, or a mast. */
import type { V3 } from "@vektor/shell";
import { placed } from "../karlsruhe/parts";
import type { Kit } from "../kit/model";
import type { P2 } from "../kit/shape";

/** Its bow points along x before it is turned. */
export function yacht(kit: Kit, at: V3, yaw: number, long: number, sail: boolean): void {
  const half = long / 2;
  const wide = long < 30 ? long * 0.13 : long * 0.09;
  const hull = (k: number, stern = 1): P2[] => [
    [-half * stern, -wide * k * 0.86],
    [half * 0.35, -wide * k],
    [half * (0.9 + 0.1 * k), 0],
    [half * 0.35, wide * k],
    [-half * stern, wide * k * 0.86],
  ];
  const side = Math.max(1.3, long * 0.055);
  placed(kit.both("white"), at, yaw, (s) => {
    s.walls(hull(0.8), { from: -0.6, to: side, into: hull(1), top: false });
  });
  placed(kit.near("planks"), at, yaw, (s) => s.flat(hull(0.99), side - 0.1));
  placed(kit.near("steelBlue"), at, yaw, (s) =>
    s.walls(hull(0.83), { from: -0.1, to: side * 0.16, into: hull(0.85), top: false }),
  );
  if (sail) {
    placed(kit.near("white"), at, yaw, (s) => {
      s.box([-half * 0.1, side + 0.3, 0], [long * 0.32, 0.8, wide * 0.9]);
      s.box([half * 0.12, side + long * 0.62, 0], [0.22, long * 1.24, 0.22]);
      s.box([-half * 0.35, side + 1.9, 0], [long * 0.45, 0.4, 0.4]);
    });
    placed(kit.near("lineGrey"), at, yaw, (s) => {
      for (const x of [half * 0.96, -half * 0.95])
        s.line(
          [
            [x, side, 0],
            [half * 0.12, side + long * 1.22, 0],
          ],
          0.03,
          3,
        );
    });
    return;
  }
  const decks = long < 30 ? 1 : long < 60 ? 2 : 3;
  const high = long < 30 ? 1.7 : 2.7;
  for (let i = 0; i < decks; i++) {
    const y = side + i * high;
    const [back, front] = [-half * (0.72 - i * 0.12), half * (0.38 - i * 0.16)];
    const w = wide * (0.8 - i * 0.12);
    const body: P2[] = [
      [back, -w],
      [front, -w],
      [front + long * 0.08, 0],
      [front, w],
      [back, w],
    ];
    placed(kit.near("glass"), at, yaw, (s) =>
      s.walls(body, { from: y, to: y + high * 0.72, top: false }),
    );
    placed(kit.both("white"), at, yaw, (s) =>
      s.walls(
        body.map(([x, z]): P2 => [x * 1.05 - 0.2, z * 1.1]),
        { from: y + high * 0.7, to: y + high, bottom: true },
      ),
    );
    placed(kit.near("white"), at, yaw, (s) =>
      s.box([front - 0.4, y + high * 0.36, 0], [0.5, high * 0.72, w * 1.9]),
    );
  }
  if (long > 45) {
    placed(kit.near("white"), at, yaw, (s) => {
      const y = side + decks * high;
      s.box([-half * 0.1, y + 1.8, 0], [0.9, 3.6, wide * 0.5]);
      s.box([-half * 0.1, y + 3, 0], [1.4, 0.3, wide * 1.1]);
    });
  }
}
