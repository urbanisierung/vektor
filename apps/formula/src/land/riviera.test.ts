import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { openRoad } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { CEILING, buildTunnel, carveTunnel, coverOf, planTunnel } from "../road/tunnel";
import { clearOf, heightAt, prepare } from "../venue/ground";
import { Kit, type Piece } from "../venue/kit";
import { RIVIERA as MODELS } from "../venue/models/riviera";
import { spotAt } from "../venue/plan";
import { BOATS } from "./boats";
import { berthsOf, buildQuays, readQuays } from "./harbour";
import { readCountry, readLand } from "./read";
import { buildRiviera, RIVIERA, RIVIERA_SHAPES } from "./riviera";
import { buildTerraces, layTerraces } from "./terraces";
import { builtIn } from "./walks";

const index = CIRCUITS.findIndex(({ folder }) => folder === "monaco");
const circuit = CIRCUITS[index]!;
const file = (name: string): ArrayBuffer => {
  const bytes = readFileSync(new URL(`../../public/monaco/${name}.bin`, import.meta.url));
  return new Uint8Array(bytes[0] === 0x1f ? gunzipSync(bytes) : bytes).buffer;
};
const wasm = readFileSync(
  new URL(import.meta.resolve("@vektor/formula-wasm/sim.wasm")),
) as Uint8Array<ArrayBuffer>;
const { instance } = await WebAssembly.instantiate(wasm, {});
(instance.exports as { track_file(track: number): number }).track_file(index);
(instance.exports as { desk(): number }).desk();
const road = openRoad({ exports: instance.exports } as never, index);
const ground = readLand(file("land"));
const country = readCountry(file("country"), ground.side);
prepare(road, circuit.venue, ground);
const laid = layTerraces(road, ground, circuit.terraces!);
const gallery = planTunnel(road, circuit.tunnel!);
carveTunnel(gallery, ground);

const points = function* (pieces: readonly Piece[]): Generator<[number, number, number]> {
  for (const { vertices } of pieces)
    for (let i = 0; i < vertices.length; i += 8)
      yield [vertices[i]!, vertices[i + 1]!, vertices[i + 2]!];
};
const { from, to } = circuit.tunnel!;

test("cars pass through the gallery, and nothing of the land hangs into it", () => {
  const line = gallery.rows.map((s) => gallery.at([s, 0], 0));
  for (const lean of [false, true])
    for (const [x, y, z] of points(buildTunnel(gallery, lean))) {
      const near = line.reduce((a, b) =>
        Math.hypot(a[0] - x, a[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? a : b,
      );
      if (y < near[1] + 4.6) expect(clearOf(road, x, z)).toBeGreaterThan(0.2);
    }
  for (let s = from + 4; s < to - 4; s += 3)
    for (const d of [-7, 0, 7]) {
      const { x, y, z } = spotAt(road, s, d);
      expect(heightAt(ground, x, z) - y, `${s} ${d}`).toBeLessThan(-0.05);
    }
});
test("rain stops within the gallery and nowhere else", () => {
  const cover = coverOf(gallery);
  const at = (s: number, up: number): number => {
    const [x, y, z] = gallery.at([s, 1], up);
    return cover(x, y, z);
  };
  expect(at((from + to) / 2, 1)).toBe(1);
  expect(at((from + to) / 2, CEILING + 3)).toBe(0);
  expect(at(from - 20, 1) + at(to + 20, 1) + at(300, 1)).toBe(0);
});
test("the walls that hold the hill stand behind the barriers, and the land does not come through", () => {
  for (const lean of [false, true])
    for (const [x, y, z] of points(buildTerraces(laid, lean))) {
      expect(Number.isFinite(x + y + z)).toBe(true);
      expect(clearOf(road, x, z), `${x} ${z}`).toBeGreaterThan(0.2);
    }
  for (const { rows, at, terrace } of laid)
    for (let i = 1; i < rows.length - 1; i++)
      for (let d = -terrace.behind; d < 1.2; d += 0.6) {
        const [x, , z] = at(i, d, 0);
        expect(heightAt(ground, x, z)).toBeLessThan(rows[i]!.foot + 0.25);
      }
});
test("yachts lie side by side in the water, stern to the wall", () => {
  const quays = readQuays(country.quays!);
  const berths = berthsOf(
    quays,
    circuit.look!.boats!,
    (x, z) => heightAt(ground, x, z) < country.sea! - 0.4,
  );
  expect(berths.length).toBeGreaterThan(80);
  const kinds = new Set(berths.map(({ boat }) => boat));
  expect(kinds.size).toBeGreaterThan(3);
  for (const { x, z } of berths) expect(heightAt(ground, x, z)).toBeLessThan(country.sea! - 0.4);
  for (const [x, y, z] of points(buildQuays(quays, country.sea!, false)))
    expect(Number.isFinite(x + y + z)).toBe(true);
});
test("boats and what stands around keep their budget", () => {
  for (const [name, { levels }] of Object.entries({ ...BOATS, ...MODELS }))
    levels.forEach(({ build }, level) => {
      for (const lean of [false, true]) {
        const kit = new Kit(lean);
        build(kit);
        for (const [x, y, z] of points(kit.pieces()))
          expect(Number.isFinite(x + y + z), name).toBe(true);
        expect(kit.triangles, `${name} ${level}`).toBeLessThan(
          name === "riviera-palace" ? 24_000 : level ? 1_300 : 5_000,
        );
        expect(kit.triangles, name).toBeGreaterThan(20);
      }
    });
});
test("houses reach into the slope, and thousands of plain ones are cheap", () => {
  RIVIERA_SHAPES.flat().forEach((shape) => {
    for (const level of [0, 1] as const) {
      let [low, high, triangles] = [0, 0, 0];
      for (const mesher of buildRiviera(shape, level).values()) {
        const { vertices, indices } = mesher.build([0, 0, 0]);
        expect(vertices.every(Number.isFinite)).toBe(true);
        triangles += indices.length / 3;
        for (let i = 1; i < vertices.length; i += 8) {
          low = Math.min(low, vertices[i]!);
          high = Math.max(high, vertices[i]!);
        }
      }
      expect(low).toBeLessThan(-10);
      expect(high).toBeGreaterThanOrEqual(shape.storeys * 2.8 - 0.2);
      expect(triangles).toBeLessThan(level ? 61 : 6000);
    }
  });
  RIVIERA_SHAPES.forEach((shapes, kind) => {
    for (const high of [3, 9, 30, 75])
      expect(shapes).toContain(RIVIERA.shapes[RIVIERA.shapeOf(kind, high, 12, 34, 20)]);
  });
});
test("people have places on the walls, the gallery and the boats", () => {
  const { walks } = builtIn(ground);
  expect(walks.reduce((n, { spots }) => n + spots.length, 0)).toBeGreaterThan(1500);
});
