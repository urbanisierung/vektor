/** The held sea and the held air: what goes on only in the light. */
import type { V3 } from "@vektor/shell";
import type { Stock } from "../kit/stock";

/** A breaker about to fall towards -z, filling a box `w` long, 2 high and 2.2 deep round the origin. */
export function breaker(water: Stock, foam: Stock, w: number, seed: number): void {
  let s = seed;
  const luck = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  // z, y round the section: up the back, over the lip, down the face.
  const section: readonly (readonly [number, number])[] = [
    [1.6, -1.05],
    [1.05, -0.55],
    [0.75, 0.1],
    [0.4, 0.66],
    [0, 0.96],
    [-0.45, 1.02],
    [-0.9, 0.84],
    [-1.12, 0.5],
    [-0.98, 0.4],
    [-0.74, 0.55],
    [-0.5, 0.42],
    [-0.55, 0.05],
    [-0.78, -0.45],
    [-1.25, -1.05],
  ];
  const n = Math.round(w / 0.3);
  const xs = Array.from({ length: n + 1 }, (_, i) => -w / 2 + (w * i) / n);
  const swell = xs.map((x) => {
    const end = Math.min(1, (w / 2 - Math.abs(x)) / 1.2);
    return (
      (0.3 + 0.7 * Math.sqrt(Math.max(0, end))) *
      (1 + 0.09 * Math.sin(x * 1.9 + seed) + 0.05 * Math.sin(x * 5.3))
    );
  });
  const at = (i: number, k: number): V3 => {
    const [z, y] = section[k]!;
    const up = swell[i]!;
    const ripple = 0.03 * Math.sin(xs[i]! * 7 + y * 11) + 0.02 * Math.sin(xs[i]! * 17 + k);
    return [xs[i]!, -1 + (y + 1) * up, z * (0.6 + 0.4 * up) + ripple];
  };
  water.grid(
    section.map((_, k) => xs.map((__, i) => at(i, k))),
    (k, i) => [xs[i]! / 2, k / 5],
  );
  // Foam along the lip, spray thrown off it, and what runs ahead on the sand.
  const fleck = (p: V3, r: number): void => {
    const q: V3[] = [
      [p[0] - r, p[1], p[2]],
      [p[0], p[1] - r * 0.4, p[2] + r],
      [p[0] + r, p[1], p[2]],
      [p[0], p[1] + r * 0.6, p[2]],
      [p[0], p[1], p[2] - r],
    ];
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 4],
      [4, 0],
    ] as const) {
      foam.face(
        [q[a]!, q[b]!, q[3]!],
        [
          [0, 0],
          [1, 0],
          [0, 1],
        ],
      );
    }
  };
  for (let i = 0; i < w * 22; i++) {
    const x = Math.floor(luck() * n);
    const k = 5 + Math.floor(luck() * 3);
    const p = at(x, k);
    fleck([p[0] + luck() * 0.3, p[1] + 0.02, p[2]], 0.03 + 0.09 * luck() * luck());
  }
  for (let i = 0; i < w * 9; i++) {
    const p = at(Math.floor(luck() * n), 7);
    fleck([p[0], p[1] + 0.35 * luck() - 0.1, p[2] - 0.5 * luck()], 0.012 + 0.025 * luck());
    fleck([(luck() - 0.5) * w, -0.96, -1.2 - luck() * 0.8], 0.05 + 0.1 * luck());
  }
}

/** Flecks of chalk in a column of warm air; the pattern repeats every `period` metres up. */
export function motes(stock: Stock, [w, h, d]: V3, period: number): void {
  let s = 11;
  const luck = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const count = 150;
  const spots = Array.from({ length: count }, () => [
    (luck() - 0.5) * (luck() + 0.3) * w * 0.75,
    luck() * period,
    (luck() - 0.5) * (luck() + 0.3) * d * 0.75,
    0.03 + 0.05 * luck(),
  ]);
  for (let y = -h / 2; y < h / 2 - period; y += period)
    for (const [x, dy, z, r] of spots as [number, number, number, number][]) {
      const p: V3 = [x, y + dy, z];
      const q: V3[] = [
        [p[0] - r, p[1], p[2]],
        [p[0], p[1], p[2] + r],
        [p[0] + r, p[1], p[2]],
        [p[0], p[1] + r * 2.4, p[2]],
      ];
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 0],
      ] as const)
        stock.face(
          [q[a]!, q[b]!, q[3]!],
          [
            [0, 0],
            [1, 0],
            [0, 1],
          ],
        );
    }
}
