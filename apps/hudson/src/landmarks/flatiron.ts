/**
 * Flatiron Building, 1902. A wedge 87 m high with a rounded prow 2 m wide: three storeys of limestone, a shaft of glazed terracotta with bays
 * that swell out, columns at the top and a cornice that reaches far out.
 */
import type { Model } from "./kit/model";
import { piers } from "./kit/piers";
import { area, type Outline, type P2 } from "./kit/shape";

/** The west side lies on Fifth Avenue, the slanting one on Broadway. */
const WEST = -6.5;
const BACK = 22;
const PROW = { x: -5.2, z: -31, r: 1.3 };
const CORNER: P2 = [20.5, BACK];
const slant = Math.atan2(CORNER[0] - PROW.x - PROW.r, BACK - PROW.z);

/** Round the prow from the west side to Broadway, in `n` steps. */
const prow = (n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const a = Math.PI + (i / n) * (Math.PI - slant);
    return [PROW.x + Math.cos(a) * PROW.r, PROW.z + Math.sin(a) * PROW.r];
  });

/** A long side that swells out in two bays. */
function swell(a: P2, b: P2): P2[] {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(dx, dz);
  return [0.27, 0.67].flatMap((middle) =>
    [-4.5, -3, -1.1, 1.1, 3, 4.5].map((s): P2 => {
      const t = middle + s / long;
      const out = 1.1 * Math.cos((s / 4.5) * (Math.PI / 2));
      return [a[0] + dx * t + (dz / long) * out, a[1] + dz * t - (dx / long) * out];
    }),
  );
}

const plan = (n: number): P2[] => [[WEST, BACK], ...prow(n), CORNER];
const bayed = ((): P2[] => {
  const nose = prow(3);
  return [
    [WEST, BACK],
    ...swell([WEST, BACK], nose[0]!),
    ...nose,
    ...swell(nose.at(-1)!, CORNER),
    CORNER,
  ];
})();

/** The outline moved out by `by` metres. */
function grow(outline: Outline, by: number): P2[] {
  const turn = Math.sign(area(outline));
  const n = outline.length;
  const normal = (a: P2, b: P2): P2 => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [((b[1] - a[1]) / l) * turn, ((a[0] - b[0]) / l) * turn];
  };
  return outline.map((p, i): P2 => {
    const [u, v] = [normal(outline[(i + n - 1) % n]!, p), normal(p, outline[(i + 1) % n]!)];
    const k = by / Math.max(1 + u[0] * v[0] + u[1] * v[1], 0.4);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
}

export const flatiron: Model = {
  id: "flatiron",
  marks: [24],
  at: [-1660.7, 12, -1224.9],
  bearing: 29,
  build(kit) {
    const near = plan(4);
    const far = plan(2);
    for (const [make, outline] of [
      [kit.near, near],
      [kit.far, far],
    ] as const) {
      make("brickPale").walls(outline, { from: -3, to: 17, top: false });
      make("terracotta").walls(outline, { from: 68, to: 81, top: false });
      // The cornice and the parapet above it.
      make("limestone").walls(grow(outline, 2.3), { from: 81, to: 83.6, bottom: true });
      make("limestone").walls(grow(outline, 0.3), { from: 83.6, to: 87, top: false });
      make("roof").flat(outline, 86);
    }
    kit.far("terracotta").walls(far, { from: 17, to: 68, top: false });
    const shaft = kit.near("terracotta");
    shaft.walls(near, { from: 17, to: 24, top: false });
    shaft.walls(bayed, { from: 24, to: 57, bottom: true });
    shaft.walls(near, { from: 57, to: 68, top: false });

    /** Courses that run round the whole building. */
    const course = (outline: Outline, y: number, high: number, out: number): void => {
      kit.near("limestone").walls(grow(outline, out), {
        from: y,
        to: y + high,
        bottom: true,
      });
    };
    for (const y of [5.4, 8.8]) course(near, y, 0.35, 0.3);
    course(near, 12.6, 1, 0.8);
    course(near, 16.7, 0.8, 0.6);
    course(bayed, 56.6, 0.7, 0.4);
    course(near, 67.6, 1, 0.9);
    course(near, 77.4, 0.6, 0.5);
    course(near, 79.8, 1.2, 0.8);
    // Shop windows, the piers of the base and the columns of the top storeys.
    kit.near("glass").walls(grow(near, 0.12), { from: 0, to: 4.6, top: false });
    const stone = { bay: 2.7, every: 1 };
    piers(kit.near("limestone"), near, { ...stone, from: 0, to: 12.6, wide: 0.7, proud: 0.4 });
    piers(kit.near("floodStone"), near, { ...stone, from: 68.6, to: 77.4, wide: 0.6, proud: 0.45 });
    // Brackets under the cornice.
    const under = grow(near, 1);
    under.forEach((a, i) => {
      const b = under[(i + 1) % under.length]!;
      const count = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.8);
      for (let j = 0; j < count; j++) {
        const t = (j + 0.5) / count;
        kit
          .near("limestone")
          .box([a[0] + (b[0] - a[0]) * t, 80.6, a[1] + (b[1] - a[1]) * t], [0.6, 0.8, 0.6]);
      }
    });
  },
};
