import { expect, test } from "vite-plus/test";
import type { V3 } from "@vektor/shell";
import { CLUBS } from "../clubs/list";
import { type Banner, bannerMesh, placeBanners } from "./banners";
import { SLOGANS } from "./bannerwords";
import { Camp, type Rail } from "./seats";

const rail = (from: V3, to: V3, camp: Rail["camp"] = Camp.home, drop = 1.5): Rail => ({
  from,
  to,
  drop,
  camp,
});

const onCircle = (radius: number, turn: number): V3 => {
  const a = turn * Math.PI * 2;
  return [Math.cos(a) * radius, 1.2, Math.sin(a) * radius];
};

/** Short pieces around the pitch, as of a curved stand. */
const ring = (radius: number, pieces: number, camp: Rail["camp"]): Rail[] =>
  Array.from({ length: pieces }, (_, i) =>
    rail(onCircle(radius, i / pieces), onCircle(radius, (i + 1) / pieces), camp),
  );

const covered = (banners: Banner[]): number => banners.reduce((s, b) => s + b.to - b.from, 0);

function check(banners: Banner[], lengths: number[]): void {
  expect(banners.length).toBeLessThanOrEqual(90);
  for (const [i, b] of banners.entries()) {
    expect(b.to - b.from).toBeGreaterThanOrEqual(4 - 1e-6);
    expect(b.to - b.from).toBeLessThanOrEqual(11 + 1e-6);
    expect(b.from).toBeGreaterThanOrEqual(0);
    expect(b.to).toBeLessThanOrEqual(lengths[b.line]! + 1e-6);
    const before = banners[i - 1];
    if (before?.line === b.line) expect(b.from - before.to).toBeGreaterThanOrEqual(0.6 - 1e-6);
  }
}

test("covers the camps densely and the mixed stands thinly", () => {
  for (const [camp, share] of [
    [Camp.home, 0.65],
    [Camp.away, 0.65],
    [Camp.mixed, 0.25],
  ] as const) {
    let sum = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const banners = placeBanners([rail([-150, 1, 40], [150, 1, 40], camp)], seed);
      check(banners, [300]);
      sum += covered(banners);
      for (const b of banners) {
        expect(b.away).toBe(camp === Camp.away);
        expect(b.cloth >= 10).toBe(camp === Camp.away);
        expect(b.height).toBeCloseTo(1.1);
      }
    }
    expect(Math.abs(sum / 3000 - share)).toBeLessThan(0.07);
  }
});

test("the same seed hangs the same, and never more than 90", () => {
  const rails = [...ring(60, 200, Camp.home), ...ring(75, 300, Camp.away)];
  rails.push(rail([-900, 1, 90], [900, 1, 90]));
  const banners = placeBanners(rails, 7);
  expect(banners).toEqual(placeBanners(rails, 7));
  expect(banners.length).toBeGreaterThan(70);
  expect(banners.length).toBeLessThanOrEqual(90);
  expect(new Set(banners.map((b) => b.line)).size).toBe(3);
});

test("short pieces that continue each other are one line", () => {
  const banners = placeBanners(ring(50, 100, Camp.home), 3);
  expect(banners.length).toBeGreaterThan(20);
  for (const b of banners) expect(b.path.length).toBeGreaterThan(2);
  // A corner of 90 degrees is not followed.
  const corner = [rail([0, 1, 40], [3, 1, 40]), rail([3, 1, 40], [3, 1, 37])];
  expect(placeBanners(corner, 1)).toEqual([]);
  expect(placeBanners([rail([0, 1, 40], [30, 1, 40], Camp.home, 0.6)], 1)[0]!.height).toBe(0.6);
});

test("the mesh stays small, faces the pitch and reads from left to right", () => {
  const rails = [
    ...ring(50, 100, Camp.home),
    rail([-60, 1, -70], [60, 1, -70], Camp.away),
    rail([80, 1, 40], [80, 1, -40], Camp.home),
    rail([-80, 1, -40], [-80, 1, 40], Camp.mixed),
  ];
  const banners = placeBanners(rails, 5);
  const { vertices: v, indices } = bannerMesh(banners);
  expect(indices.length / 3).toBeLessThanOrEqual(4096);
  expect(indices.length / 3).toBeLessThanOrEqual(banners.length * 40);
  expect(v.every(Number.isFinite)).toBe(true);
  const at = (i: number): number[] => [...v.subarray(i * 8, i * 8 + 8)];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((i) => at(indices[t + i]!)) as [number[], number[], number[]];
    const e = (p: number[], o: number): number => p[o]! - a[o]!;
    const n = [0, 1, 2].map((o) => {
      const [j, k] = [(o + 1) % 3, (o + 2) % 3];
      return e(b, j) * e(c, k) - e(b, k) * e(c, j);
    });
    // Front faces and normals look back towards the middle of the pitch.
    expect(n[0]! * a[0]! + n[2]! * a[2]!).toBeLessThan(0);
    for (const p of [a, b, c]) {
      expect(Math.hypot(p[3]!, p[4]!, p[5]!)).toBeCloseTo(1);
      expect(p[3]! * p[0]! + p[5]! * p[2]!).toBeLessThan(0);
      expect(p[3]! * n[0]! + p[4]! * n[1]! + p[5]! * n[2]!).toBeGreaterThan(0);
    }
    // u grows to the right of who stands at the centre spot: right = (-z, 0, x) of the direction looked.
    const corners = [a, b, c].toSorted((p, q) => p[6]! - q[6]!);
    const [l, r] = [corners[0]!, corners[2]!];
    expect((r[0]! - l[0]!) * -l[2]! + (r[2]! - l[2]!) * l[0]!).toBeGreaterThan(0);
  }
});

test("hangs before the wall, not in it", () => {
  const banners = placeBanners([rail([-30, 2, 40], [30, 2, 40])], 2);
  const { vertices: v } = bannerMesh(banners);
  for (let i = 0; i < v.length; i += 8) {
    expect(40 - v[i + 2]!).toBeGreaterThanOrEqual(0.025 - 1e-5);
    expect(40 - v[i + 2]!).toBeLessThanOrEqual(0.065 + 1e-5);
    expect(v[i + 1]!).toBeLessThanOrEqual(2 + 1e-5);
    expect(v[i + 1]!).toBeGreaterThan(2 - 1.1 - 0.15);
  }
});

test("every club has its own short words", () => {
  for (const { id } of CLUBS) {
    const words = SLOGANS[id]!;
    expect(words.length).toBeGreaterThanOrEqual(5);
    expect(words.length).toBeLessThanOrEqual(6);
    for (const w of words) expect([...w].length, w).toBeLessThanOrEqual(26);
  }
  const all = Object.values(SLOGANS).flat();
  expect(new Set(all).size).toBe(all.length);
});
