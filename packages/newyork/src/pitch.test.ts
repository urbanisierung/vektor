import { describe, expect, it } from "vite-plus/test";
import { areaOf, bearing, down, longestSide, makeRoof, rectangle, roofFor, Shape } from "./pitch";

/** Clockwise seen from above with north up, as the map has them. */
const rect = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1];
const HOUSE = rect(0, 0, 64, 96);
const ELL = [0, 0, 96, 0, 96, 48, 48, 48, 48, 128, 0, 128];
const TURNED = [0, 0, 80, 60, 20, 140, -60, 80];
const CIRCLE = Array.from({ length: 12 }, (_, i) => [
  Math.round(80 * Math.cos((i * Math.PI) / 6)),
  Math.round(80 * Math.sin((i * Math.PI) / 6)),
]).flat();

const triangles = (v: readonly number[]) =>
  Array.from({ length: v.length / 9 }, (_, i) => v.slice(i * 9, i * 9 + 9));
/** Twice the signed area seen from above. */
const flatTurn = (t: number[]) =>
  (t[3]! - t[0]!) * (t[7]! - t[1]!) - (t[4]! - t[1]!) * (t[6]! - t[0]!);

/** How high the roof's and the gaps' corners lie at a place on the outline. */
function heights(v: readonly number[], x: number, z: number): number[] {
  const found: number[] = [];
  for (let i = 0; i < v.length; i += 3) if (v[i] === x && v[i + 1] === z) found.push(v[i + 2]!);
  return found;
}

const SHAPES = [
  ["gabled", Shape.gabled],
  ["hipped", Shape.hipped],
  ["pyramidal", Shape.pyramidal],
  ["round", Shape.round],
  ["dome", Shape.dome],
  ["skillion", Shape.skillion],
] as const;

/** The corners of a roof at its top. */
const ridge = (roof: NonNullable<ReturnType<typeof makeRoof>>) =>
  triangles(roof.top)
    .flatMap((t) => [0, 3, 6].map((i) => t.slice(i, i + 3)))
    .filter((p) => p[2] === 31);

describe("pitched roofs", () => {
  for (const [name, shape] of SHAPES) {
    const outlines =
      name === "dome" || name === "pyramidal" ? [HOUSE, CIRCLE] : [HOUSE, ELL, TURNED];
    it(`${name}: covers the outline, faces up and out and closes the walls`, () => {
      for (const ring of outlines) {
        const roof = makeRoof([ring], shape, null)!;
        expect(roof).not.toBeNull();
        const top = triangles(roof.top);
        const covered = top.reduce((s, t) => s + Math.abs(flatTurn(t)), 0);
        expect(Math.abs(covered / Math.abs(areaOf(ring)) - 1)).toBeLessThan(0.01);
        // Up is where x and z turn left.
        for (const t of top) expect(flatTurn(t)).toBeLessThan(0);
        for (const t of triangles(roof.gaps)) {
          expect(flatTurn(t)).toBeCloseTo(0);
          // The normal in x and z, against the outline's outward one along the edge.
          const [u, v, w] = [0, 3, 6].map((i) => t.slice(i, i + 3));
          const e = [v![0]! - u![0]!, v![2]! - u![2]!, v![1]! - u![1]!];
          const f = [w![0]! - u![0]!, w![2]! - u![2]!, w![1]! - u![1]!];
          const nx = e[1]! * f[2]! - e[2]! * f[1]!;
          const nz = e[0]! * f[1]! - e[1]! * f[0]!;
          const [mx, mz] = [(u![0]! + v![0]! + w![0]!) / 3, (u![1]! + v![1]! + w![1]!) / 3];
          expect(inside(ring, mx + Math.sign(nx) * 2, mz + Math.sign(nz) * 2)).toBe(false);
        }
        // Where a roof's corner stands on the outline above the walls' end, the gap reaches it.
        for (const t of top)
          for (let i = 0; i < 9; i += 3) {
            const [x, z, q] = [t[i]!, t[i + 1]!, t[i + 2]!];
            expect(q).toBeGreaterThanOrEqual(0);
            expect(q).toBeLessThanOrEqual(31);
            if (q > 0 && onEdge(ring, x, z)) expect(heights(roof.gaps, x, z)).toContain(q);
          }
        expect(Math.max(...top.flatMap((t) => [t[2]!, t[5]!, t[8]!]))).toBeGreaterThan(20);
      }
    });
  }

  it("is flat without a shape and fails where it cannot be", () => {
    const hole = rect(16, 16, 32, 32).toReversed();
    for (let i = 0; i < hole.length; i += 2) [hole[i], hole[i + 1]] = [hole[i + 1]!, hole[i]!];
    const flat = makeRoof([HOUSE], Shape.flat, null)!;
    expect(triangles(flat.top)).toHaveLength(2);
    expect(flat.gaps).toHaveLength(0);
    expect(makeRoof([HOUSE, hole], Shape.gabled, null)).toBeNull();
    expect(makeRoof([ELL], Shape.dome, null)).toBeNull();
  });

  it("puts the ridge along the long side and across a known way down", () => {
    expect(new Set(ridge(makeRoof([HOUSE], Shape.gabled, null)!).map((p) => p[0]))).toEqual(
      new Set([32]),
    );
    const across = makeRoof([HOUSE], Shape.gabled, down(bearing(0, 1)))!;
    expect(new Set(ridge(across).map((p) => p[1]))).toEqual(new Set([48]));
  });

  it("measures rectangles, sides and ways", () => {
    const r = rectangle(TURNED);
    expect([r.long, r.short]).toEqual([100, 100].map((v) => expect.closeTo(v, 0)));
    expect(rectangle(HOUSE).long).toBeCloseTo(96);
    expect(rectangle(HOUSE).short).toBeCloseTo(64);
    // The west side is the first of the longest and faces west.
    expect(longestSide(HOUSE)).toEqual([-1, -0]);
    for (const [x, z] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const) {
      const [dx, dz] = down(bearing(x, z));
      expect(dx).toBeCloseTo(x, 1);
      expect(dz).toBeCloseTo(z, 1);
    }
  });

  it("guesses heights of roofs", () => {
    const plain = { shape: 1, roofHeight: 0, kind: 2, seed: 5, rings: [HOUSE], walls: 200 };
    // 8 m wide: 35 % of it.
    expect(roofFor(plain)).toEqual({ shape: 1, height: 28 });
    expect(roofFor({ ...plain, shape: 5 }).height).toBe(40);
    expect(roofFor({ ...plain, shape: 6 }).height).toBe(16);
    expect(roofFor({ ...plain, walls: 40 }).height).toBe(18);
    expect(roofFor({ ...plain, shape: 0 })).toEqual({ shape: 0, height: 0 });
    expect(roofFor({ ...plain, roofHeight: 500 }).height).toBe(200);
    const shapes = [0, 0, 0];
    for (let seed = 0; seed < 1000; seed++) {
      const r = roofFor({ ...plain, shape: 0, kind: 0, seed, walls: 70 });
      shapes[r.shape]!++;
      if (r.shape) expect(r.height).toBeGreaterThanOrEqual(15);
      if (r.shape) expect(r.height).toBeLessThanOrEqual(32);
    }
    expect(shapes[1]! / 1000).toBeCloseTo(0.7, 1);
    expect(shapes[2]! / 1000).toBeCloseTo(0.2, 1);
    expect(roofFor({ ...plain, shape: 0, kind: 0, walls: 37 }).shape).toBe(0);
  });
});

function inside(ring: number[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
    if (ring[i + 1]! > z !== ring[j + 1]! > z) {
      const t = (z - ring[i + 1]!) / (ring[j + 1]! - ring[i + 1]!);
      if (x < ring[i]! + t * (ring[j]! - ring[i]!)) odd = !odd;
    }
  return odd;
}
/** On the outline, a rounding off at most. */
function onEdge(ring: number[], x: number, z: number): boolean {
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, dx, dz] = [
      ring[j]!,
      ring[j + 1]!,
      ring[i]! - ring[j]!,
      ring[i + 1]! - ring[j + 1]!,
    ];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - ax - t * dx, z - az - t * dz) < 0.75) return true;
  }
  return false;
}
