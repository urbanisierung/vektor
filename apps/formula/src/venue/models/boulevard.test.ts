import { expect, test } from "vite-plus/test";
import { Kit } from "../kit";
import { ARCH, BOULEVARD } from "./boulevard";
import { strokesOf } from "./neon";

const made = (name: string, level: number, lean = false): Kit => {
  const kit = new Kit(lean);
  BOULEVARD[name]!.levels[level]!.build(kit);
  return kit;
};
const pointsOf = (name: string): [number, number, number][] =>
  made(name, 0)
    .pieces()
    .flatMap(({ vertices }) =>
      Array.from({ length: vertices.length / 8 }, (_, i): [number, number, number] => [
        vertices[i * 8]!,
        vertices[i * 8 + 1]!,
        vertices[i * 8 + 2]!,
      ]),
    );
const hotels = Object.keys(BOULEVARD).filter((name) => name.startsWith("hotel-"));

test("ten hotels, high, of finite size, cheap from afar and on phones", () => {
  expect(hotels.length).toBe(10);
  for (const name of Object.keys(BOULEVARD)) {
    const all = pointsOf(name);
    expect(all.length, name).toBeGreaterThan(20);
    expect(
      all.every((p) => p.every(Number.isFinite)),
      name,
    ).toBe(true);
    BOULEVARD[name]!.levels.forEach((_, level) => {
      const [full, lean] = [made(name, level).triangles, made(name, level, true).triangles];
      expect(lean, name).toBeLessThanOrEqual(full);
      expect(full, `${name} ${level}`).toBeLessThan([9000, 3600, 2000][level]!);
    });
  }
  for (const name of hotels) {
    const all = pointsOf(name);
    expect(Math.max(...all.map((p) => p[1])), name).toBeGreaterThan(90);
    expect(Math.min(...all.map((p) => p[1])), name).toBeLessThan(-0.9);
    // The canopy reaches out to the road, nothing further.
    expect(Math.min(...all.map((p) => p[2])), name).toBeGreaterThan(-14);
  }
});

test("walls look outwards", () => {
  // Of every hotel the panes on its front half look at the road more often than away from it.
  for (const name of hotels) {
    let [towards, away] = [0, 0];
    const glass = made(name, 1)
      .pieces()
      .filter(({ stuff }) => stuff.windows);
    const zs = glass.flatMap(({ vertices }) =>
      Array.from({ length: vertices.length / 8 }, (_, i) => vertices[i * 8 + 2]!),
    );
    const front = Math.min(...zs) + (Math.max(...zs) - Math.min(...zs)) * 0.2;
    for (const { vertices, indices } of glass)
      for (let i = 0; i < indices.length; i += 3) {
        const p = [0, 1, 2].map((k) => indices[i + k]! * 8);
        if (p.some((o) => vertices[o + 2]! > front)) continue;
        // By the winding, which is what the engine draws.
        const [a, b, c] = p.map((o) => vertices.subarray(o, o + 3)) as [
          Float32Array,
          Float32Array,
          Float32Array,
        ];
        const nz = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
        if (nz < -1e-3) towards++;
        else if (nz > 1e-3) away++;
      }
    expect(towards, name).toBeGreaterThan(0);
    expect(away, name).toBe(0);
  }
});

test("the arch leaves the road and what is thrown over it free", () => {
  for (const [x, y] of pointsOf("light-arch")) if (Math.abs(x) < 20) expect(y).toBeGreaterThan(20);
  expect(ARCH.half).toBeGreaterThan(30);
});

test("words are as high as asked and stand in the middle", () => {
  const all = strokesOf("RIFT", 6).flat();
  const xs = all.map((p) => p[0]);
  expect(Math.max(...xs)).toBeCloseTo(-Math.min(...xs), 5);
  expect(Math.max(...all.map((p) => p[1]))).toBe(6);
  expect(() => strokesOf("?", 1)).toThrow();
});
