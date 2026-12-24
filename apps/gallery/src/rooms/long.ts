/** The Long Room: green silk, walnut, gold, and daylight from a ceiling of milk glass. */
import { LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { ceiling, floor, linings, ring, strip, sweep, walls } from "../build/shell";
import type { Kit } from "../look/kit";
import { onWall, roomOf } from "../plan";
import { benchesOf, leatherBench } from "./parts";

const COVE = 5.1;
const INSET = 1.75;
const TOP = 6.35;

export function buildLong(kit: Kit): void {
  const r = kit.room("long");
  const { m } = r;
  const { min, max } = roomOf("long");
  floor(r, "long", m.parquet, [
    ...ring("long", m.walnut, 0.5, 0.16),
    ...ring("long", m.walnut, 0.78, 0.05),
  ]);
  walls(r, "long", m.damask, 0.98, COVE + 0.02);
  walls(r, "long", m.walnut, 0, 0.98);
  // Dado: skirting, panels, a rail.
  strip(r, "long", m.walnut, 0, 0.2, 0.035, 0.008, 0.16);
  strip(r, "long", m.walnut, 0.2, 0.225, 0.022, 0.006, 0.16);
  strip(r, "long", m.walnut, 0.92, 0.985, 0.045, 0.012, 0.16);
  strip(r, "long", m.walnut, 0.86, 0.92, 0.02, 0.006, 0.16);
  strip(r, "long", m.gilt, 0.985, 0.997, 0.016, 0.004, 0.16);
  for (const side of ["n", "e", "s", "w"] as const) {
    const half = (side === "n" || side === "s" ? max[0] - min[0] : max[2] - min[2]) / 2;
    const n = Math.round((2 * half) / 0.98);
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [-half + (i * 2 * half) / n + 0.09, -half + ((i + 1) * 2 * half) / n - 0.09];
      const door = side === "e" ? [4.6, 7.9] : side === "n" ? [3.05, 6.0] : null;
      // On the eastern wall u grows to the south, on the northern one to the east.
      if (door && u1 > door[0]! && u0 < door[1]!) continue;
      const bar = (a: number, b: number, y0: number, y1: number): void => {
        const p = onWall("long", side, a, y0, 0.016);
        const q = onWall("long", side, b, y1, -0.01);
        r.slab(
          m.walnut,
          [Math.min(p[0], q[0]), y0, Math.min(p[2], q[2])],
          [Math.max(p[0], q[0]), y1, Math.max(p[2], q[2])],
          0.007,
        );
      };
      bar(u0, u1, 0.3, 0.335);
      bar(u0, u1, 0.765, 0.8);
      bar(u0, u0 + 0.035, 0.335, 0.765);
      bar(u1 - 0.035, u1, 0.335, 0.765);
    }
  }
  linings(r, "long", m.walnut, { casing: 0.16, out: 0.055, thick: 0.04 });

  // Cornice, cove, and the frame of the glass.
  sweep(r, "long", m.gilt, [
    [0, COVE - 0.34],
    [0.022, COVE - 0.335],
    [0.026, COVE - 0.3],
    [0.012, COVE - 0.295],
  ]);
  sweep(r, "long", m.ivory, [
    [0, COVE - 0.2],
    [0.05, COVE - 0.19],
    [0.07, COVE - 0.13],
    [0.13, COVE - 0.1],
    [0.15, COVE - 0.03],
    [0.24, COVE],
    [0.27, COVE + 0.05],
    [0.27, COVE + 0.09],
  ]);
  sweep(r, "long", m.gilt, [
    [0.27, COVE + 0.09],
    [0.3, COVE + 0.1],
    [0.3, COVE + 0.125],
    [0.24, COVE + 0.13],
  ]);
  const cove = Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * (Math.PI / 2);
    return [
      0.2 + (INSET - 0.2) * (1 - Math.cos(a)),
      COVE + 0.13 + (TOP - COVE - 0.13) * Math.sin(a),
    ] as const;
  });
  sweep(r, "long", m.white, cove);
  sweep(r, "long", m.gilt, [
    [INSET - 0.02, TOP - 0.03],
    [INSET, TOP - 0.06],
    [INSET + 0.06, TOP - 0.06],
    [INSET + 0.08, TOP - 0.02],
    [INSET + 0.08, TOP + 0.08],
  ]);
  ceiling(r, "long", m.white, TOP + 0.24, [], 0.2);
  // Milk glass that glows by itself, in a grid of brass.
  const [x0, x1, z0, z1] = [
    min[0] + INSET + 0.08,
    max[0] - INSET - 0.08,
    min[2] + INSET + 0.08,
    max[2] - INSET - 0.08,
  ];
  r.flat(r.glow([1.0, 0.95, 0.86], [0.9, 0.88, 0.84]), false, "sky").face(
    [
      [x0, TOP + 0.05, z0],
      [x1, TOP + 0.05, z0],
      [x1, TOP + 0.05, z1],
      [x0, TOP + 0.05, z1],
    ],
    [0, -1, 0],
  );
  const bar = (a: V3, b: V3): void => r.slab(m.brassDull, a, b, 0.004);
  const [nx, nz] = [8, 16];
  for (let i = 1; i < nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    const w = i % 4 === 0 ? 0.045 : 0.018;
    bar([x - w, TOP - (w > 0.03 ? 0.03 : 0), z0], [x + w, TOP + 0.06, z1]);
  }
  for (let i = 1; i < nz; i++) {
    const z = z0 + ((z1 - z0) * i) / nz;
    const w = i % 4 === 0 ? 0.045 : 0.018;
    bar([x0, TOP - (w > 0.03 ? 0.03 : 0), z - w], [x1, TOP + 0.06, z + w]);
  }
  // The light that falls out of it.
  for (const z of [-5.2, -12.4, -19.6])
    for (const x of [-19.4, -14.6])
      kit.lamp(
        {
          kind: LightKind.spot,
          position: [x, TOP - 0.1, z],
          direction: [0, -1, 0],
          color: [3.6, 3.4, 3.1],
          range: 12,
          outer: 1.25,
          inner: 0.2,
        },
        r.room,
        "glass",
      );
  for (const b of benchesOf("long")) leatherBench(r, b, m.leather, m.walnut);
  // A low rail before the giant.
  r.round(m.brass).pipe(
    [
      [-24.04, 0.4, -14.7],
      [-24.04, 0.4, -10.05],
    ],
    0.014,
    12,
  );
  for (const z of [-14.6, -12.4, -10.15]) {
    r.round(m.brass).pipe(
      [
        [-24.04, 0, z],
        [-24.04, 0.4, z],
      ],
      0.011,
      10,
    );
    r.round(m.brass).lathe(
      [
        [0.012, 0],
        [0.012, 0.045],
        [0, 0.05],
      ],
      20,
      [-24.04, 0, z],
      "y",
    );
  }
}
