/** Westminster Bridge: seven flat arches of iron, green as the benches of the Commons, three lamps on every pier. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { type P2, type V3 } from "@vektor/shell/shape";
import { spot } from "./kit";

const HALF = 121;
const WIDE = 12.6;
/** Of the course and what street/deck.ts lays there. */
const ROAD = 7.3;
/** Heights of the roadway along the bridge, as in packages/cities/places/london.json. */
export const crown = (x: number): number => 7.6 - 4 * (x / HALF) ** 2;
/** Ends of the seven spans: the middle one is the widest. */
const PIERS = [-121, -89.5, -55, -18.5, 18.5, 55, 89.5, 121] as const;

export const WESTMINSTER_BRIDGE: Model = {
  id: "westminster-bridge",
  marks: [13],
  // +x along the bridge to the south bank, -z down the river.
  at: [-680, 0, 736.7],
  bearing: 2.9,
  far: 700,
  build(kit) {
    const s = spot(kit);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const [a, b] = [PIERS[i]! + 1.6, PIERS[i + 1]! - 1.6];
        const [mid, half] = [(a + b) / 2, (b - a) / 2];
        const under = (x: number): number =>
          1.6 + (crown(mid) - 2.7) * Math.sqrt(Math.max(0, 1 - ((x - mid) / half) ** 2));
        const n = 16;
        for (let k = 0; k < n; k++) {
          const [x0, x1] = [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n];
          const quad = (z: number, lift: number): V3[] => [
            [x0, under(x0) + lift, z],
            [x1, under(x1) + lift, z],
            [x1, crown(x1) - 0.6, z],
            [x0, crown(x0) - 0.6, z],
          ];
          // The spandrel, a rib in front of it, and six ribs below the deck.
          s.both("steelGreen").facing(quad(side * WIDE, 0), [0, 0, side]);
          s.near("steelPale").bar(
            [x0, under(x0) + 0.35, side * (WIDE + 0.12)],
            [x1, under(x1) + 0.35, side * (WIDE + 0.12)],
            0.3,
            0.7,
          );
          for (const z of [2.4, 7.4])
            s.near("steelGreen").bar(
              [x0, under(x0) + 0.4, side * z],
              [x1, under(x1) + 0.4, side * z],
              0.4,
              0.9,
            );
        }
        // Gothic rings in the corners.
        for (const end of [-1, 1])
          for (const [d, r] of [
            [2.6, 1.15],
            [5.3, 0.75],
            [7.4, 0.5],
          ] as const) {
            const x = mid + end * (half - d);
            const y = crown(x) - 1.3 - r;
            const ring = Array.from({ length: 13 }, (_, k): V3 => [
              x + Math.cos((k / 12) * Math.PI * 2) * r,
              y + Math.sin((k / 12) * Math.PI * 2) * r,
              side * (WIDE + 0.06),
            ]);
            s.near("steelPale").bars(ring, 0.14, 0.14);
          }
        for (let x = a; x < b - 1; x += 6)
          s.near("lineLampGreen").lamp([x, under(x) + 0.9, side * (WIDE + 0.35)], 0.09, 6);
      }
      // Cornice, pavement, kerb and the pierced parapet.
      const n = 42;
      for (let k = 0; k < n; k++) {
        const [x0, x1] = [-HALF + (k * 2 * HALF) / n, -HALF + ((k + 1) * 2 * HALF) / n];
        const [y0, y1] = [crown(x0), crown(x1)];
        const run = (
          z: number,
          dy: number,
          wide: number,
          high: number,
          stuff: "steelGreen" | "steelPale" | "graniteGrey" = "steelGreen",
        ): void => {
          s.near(stuff).bar([x0, y0 + dy, side * z], [x1, y1 + dy, side * z], wide, high);
        };
        run(WIDE + 0.15, -0.35, 0.7, 0.5);
        run((WIDE + ROAD) / 2 + 0.1, 0.02, WIDE - ROAD, 0.3, "graniteGrey");
        run(WIDE, 0.4, 0.3, 0.35);
        run(WIDE, 1.35, 0.36, 0.2, "steelPale");
        s.far("steelGreen").bar([x0, y0 + 0.4, side * WIDE], [x1, y1 + 0.4, side * WIDE], 0.4, 1.9);
        // Trefoils: three bars and a ring each.
        for (let j = 0; j < 5; j++) {
          const x = x0 + ((j + 0.5) * (x1 - x0)) / 5;
          s.near("steelGreen").box([x, crown(x) + 0.92, side * WIDE], [0.16, 0.75, 0.16], false);
          s.near("steelGreen").box([x, crown(x) + 1.05, side * WIDE], [0.62, 0.14, 0.12], false);
        }
      }
      for (const x of PIERS) lampPost(kit, x, side);
      for (const x of [-105, -72, -37, 0, 37, 72, 105]) lampPost(kit, x, side);
    }
    for (const x of PIERS) {
      const long = WIDE + 2.4;
      const pier: P2[] = [
        [x - 1.7, -long],
        [x, -long - 2.6],
        [x + 1.7, -long],
        [x + 1.7, long],
        [x, long + 2.6],
        [x - 1.7, long],
      ];
      s.both("graniteGrey").walls(pier, { from: -6, to: 3.4 });
      s.near("graniteGrey").walls(
        pier.map(([u, v]): P2 => [x + (u - x) * 0.7, v * 0.93]),
        { from: 3.4, to: crown(x) - 0.2 },
      );
      for (const side of [-1, 1])
        s.both("graniteGrey").box([x, crown(x) + 0.5, side * (WIDE + 0.5)], [2.6, 2.4, 1.6]);
    }
    s.both("steelDark").facing(
      [
        [-HALF, 5.2, -WIDE],
        [HALF, 5.2, -WIDE],
        [HALF, 5.2, WIDE],
        [-HALF, 5.2, WIDE],
      ].map(([x, , z]): V3 => [x!, crown(x!) - 0.7, z!]),
      [0, -1, 0],
    );
    // The banks: abutments of granite.
    for (const x of [-1, 1]) s.both("graniteGrey").box([x * 123, -1, 0], [5, 7.4, WIDE * 2 + 2]);
  },
};

function lampPost(kit: Parameters<typeof spot>[0], x: number, side: number): void {
  const s = spot(kit, [x, crown(x) + 1.4, side * (WIDE + 0.1)]);
  s.near("steelGreen").lathe(
    [0, 0, 0],
    [
      [0, 0.32],
      [0.5, 0.3],
      [0.7, 0.16],
      [3, 0.09],
      [3.1, 0.16],
      [3.3, 0.07],
      [4.1, 0.06],
    ],
    8,
  );
  s.near("steelGreen").bar([-0.75, 3.2, 0], [0.75, 3.2, 0], 0.08);
  for (const [dx, y] of [
    [-0.75, 3.3],
    [0.75, 3.3],
    [0, 4.1],
  ] as const) {
    s.near("lampWarm").lathe(
      [dx, y, 0],
      [
        [0, 0.13],
        [0.6, 0.27],
        [0.62, 0],
      ],
      6,
    );
    s.near("steelGreen").lathe(
      [dx, y + 0.6, 0],
      [
        [0, 0.32],
        [0.3, 0.08],
        [0.55, 0],
      ],
      6,
    );
  }
  s.far("lampWarm").box([0, 4, 0], [0.7, 0.7, 0.7]);
}
