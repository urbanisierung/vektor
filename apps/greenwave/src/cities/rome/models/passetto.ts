/** The Passetto: the walled way on brick arches from the palace to the Castel. The map's own is left out, see `way.ts`. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { arch, type P2, type V3 } from "@vektor/shell/shape";

/** Its middle line as the map has it, from the palace to the Castel: x, z, and the ground there. */
const LINE: readonly (readonly [number, number, number])[] = [
  [-1942, -822.6, 23.4],
  [-1904, -822.2, 21.8],
  [-1890, -815, 21.3],
  [-1840, -813.2, 19.8],
  [-1781, -804, 18.9],
  [-1745, -797, 18.7],
  [-1716, -792.5, 18.7],
  [-1677, -790, 18.6],
  [-1645, -790, 18.6],
  [-1601, -800, 18.5],
  [-1575, -804.5, 18.4],
  [-1515, -812, 18.3],
  [-1423, -821, 18.2],
  [-1369, -821, 18.1],
  [-1314, -818.9, 18],
  // Over the course.
  [-1285, -819.2, 18],
  [-1228, -821, 18],
  [-1195, -823, 17.4],
];
/** Where it begins: over the course. */
const AT: V3 = [-1299.5, 0, -819];
/** Streets go through it here, metres west to east. */
const STREETS = [-1918, -1402, -1214];
const HIGH = 9;
const THICK = 2.8;

type Stuff = Parameters<Kit["near"]>[0];

/** One stretch of wall from a to b with one arch: open for a street, else walled up in the shade. */
function bay(kit: Kit, a: V3, b: V3, number: number): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const u: V3 = [(b[0] - a[0]) / long, 0, (b[2] - a[2]) / long];
  const open = STREETS.some((x) => Math.abs((a[0] + b[0]) / 2 + AT[0] - x) < long / 2);
  const w = open ? long - 1.2 : long - 2.4;
  const top = open ? 6.4 : 5.6;
  const y = Math.min(a[1], b[1]) - 0.3;
  const slope = b[1] - a[1];
  const wall: P2[] = [
    [0, -1],
    [long, -1 + slope],
    [long, HIGH + slope],
    [0, HIGH],
  ];
  const hole = arch(long / 2, open ? -0.6 : 0.2, w, Math.max(1.5, top - w / 2), top, 4).map(
    ([s, h]): P2 => [s, h + (s / long) * slope],
  );
  const stuff: Stuff = number % 3 === 1 ? "floodBrickDim" : "floodBrick";
  kit.near(stuff).plate(wall, [hole], a, u, [0, 1, 0], THICK);
  // The ring of the arch in other brick.
  const nz: V3 = [-u[2], 0, u[0]];
  for (const side of [-1, 1]) {
    const p = ([s, h]: P2): V3 => [
      a[0] + u[0] * s + nz[0] * side * (THICK / 2 + 0.05),
      a[1] + h,
      a[2] + u[2] * s + nz[2] * side * (THICK / 2 + 0.05),
    ];
    // Flat, for nobody sees how thick it is and there are hundreds.
    const middle: P2 = [long / 2, top - w / 2];
    const outer = hole.map(([s, h]): P2 => {
      const [ds, dh] = [s - middle[0], h - middle[1]];
      const k = 1 + 0.5 / Math.hypot(ds, dh);
      return h < middle[1] - 0.5
        ? [s + Math.sign(ds) * 0.5, h]
        : [middle[0] + ds * k, middle[1] + dh * k];
    });
    for (let i = 2; i < hole.length; i++)
      kit
        .near("floodOchreDim")
        .facing(
          [p(hole[i - 1]!), p(hole[i]!), p(outer[i]!), p(outer[i - 1]!)],
          [nz[0] * side, 0, nz[2] * side],
        );
    if (!open) {
      const inner = hole.map(([s, h]): P2 => [s, h]);
      const points = inner.map(([s, h]): V3 => {
        const q = p([s, h]);
        return [q[0] - nz[0] * side * 0.9, q[1], q[2] - nz[2] * side * 0.9];
      });
      kit.near("floodStoneDim").facing(points, [nz[0] * side, 0, nz[2] * side]);
    }
  }
  if (number % 4 === 2)
    kit
      .near("lampAmber")
      .box([(a[0] + b[0]) / 2, y + top + 1, (a[2] + b[2]) / 2], [0.3, 0.35, THICK + 0.5]);
}

/** The walk on top: a moulding, and battlements on both sides of it. */
function walk(kit: Kit, a: V3, b: V3): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const nz: V3 = [-(b[2] - a[2]) / long, 0, (b[0] - a[0]) / long];
  const at = (t: number, side: number, h: number): V3 => [
    a[0] + (b[0] - a[0]) * t + nz[0] * side,
    a[1] + (b[1] - a[1]) * t + h,
    a[2] + (b[2] - a[2]) * t + nz[2] * side,
  ];
  kit.near("floodStoneMid").bar(at(0, 0, HIGH + 0.2), at(1, 0, HIGH + 0.2), THICK + 0.7, 0.45);
  for (const side of [-THICK / 2, THICK / 2]) {
    kit.near("floodBrick").bar(at(0, side, HIGH + 0.8), at(1, side, HIGH + 0.8), 0.4, 0.8);
    const count = Math.floor(long / 2.8);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const half = 0.75 / long;
      kit
        .near("floodBrick")
        .bar(at(t - half, side, HIGH + 1.6), at(t + half, side, HIGH + 1.6), 0.45, 0.8, true);
    }
  }
}

export const PASSETTO: Model = {
  id: "passetto",
  at: AT,
  far: 400,
  build(kit) {
    let number = 0;
    for (let i = 1; i < LINE.length; i++) {
      const [p, q] = [LINE[i - 1]!, LINE[i]!];
      const at = (t: number): V3 => [
        p[0] + (q[0] - p[0]) * t - AT[0],
        p[2] + (q[2] - p[2]) * t,
        p[1] + (q[1] - p[1]) * t - AT[2],
      ];
      // Far away a plain wall; over the race only its upper part.
      const over = p[0] === -1314;
      const [low, high] = [over ? 9 : -0.5, over ? 11 : HIGH + 0.5];
      kit
        .far("floodBrick")
        .bar(
          [at(0)[0], p[2] + (low + high) / 2, at(0)[2]],
          [at(1)[0], q[2] + (low + high) / 2, at(1)[2]],
          THICK,
          high - low,
        );
      // The great arch over the race: flat, high, from side to side of the way.
      if (over) {
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const u: V3 = [(q[0] - p[0]) / long, 0, (q[1] - p[1]) / long];
        const curve = Array.from({ length: 13 }, (_, k): P2 => {
          const s = k / 6 - 1;
          return [long / 2 + s * (long / 2 - 1), 7 + 1.8 * (1 - s * s)];
        });
        const outline: P2[] = [
          [-1, -1],
          [1, -1],
          ...curve,
          [long - 1, -1],
          [long + 1, -1],
          [long + 1, 11],
          [-1, 11],
        ];
        kit.near("floodBrick").plate(outline, [], at(0), u, [0, 1, 0], THICK + 0.4);
        const nz: V3 = [-u[2], 0, u[0]];
        for (const side of [-1, 1]) {
          const point = ([s, h]: P2): V3 => [
            at(0)[0] + u[0] * s + nz[0] * side * (THICK / 2 + 0.3),
            at(0)[1] + h,
            at(0)[2] + u[2] * s + nz[2] * side * (THICK / 2 + 0.3),
          ];
          for (let k = 1; k < curve.length; k++)
            kit.near("floodStone").bar(point(curve[k - 1]!), point(curve[k]!), 0.3, 0.7);
          for (const s of [0.2, long - 0.2])
            kit.near("floodStone").bar(point([s, -0.5]), point([s, 7]), 0.3, 1.2, true);
        }
        for (const s of [long * 0.25, long * 0.75])
          kit
            .near("lampAmber")
            .box([at(0)[0] + u[0] * s, at(0)[1] + 7.9, at(0)[2] + u[2] * s], [0.5, 0.4, 0.5]);
        const lift = (t: number): V3 => [at(t)[0], at(t)[1] + 1.8, at(t)[2]];
        walk(kit, lift(0), lift(1));
        continue;
      }
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const count = Math.max(1, Math.round(long / 7));
      for (let k = 0; k < count; k++) bay(kit, at(k / count), at((k + 1) / count), number++);
      walk(kit, at(0), at(1));
    }
  },
};
