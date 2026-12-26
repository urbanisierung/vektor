import { readFileSync } from "node:fs";
import { openRoad } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { MONZA } from "../circuits/monza";
import { readLand } from "../land/read";
import { bankingIn, OVER, piecesOf } from "./banking";
import { clearOf, heightAt, prepare, Taken } from "./ground";

const wasm = readFileSync(
  new URL(import.meta.resolve("@vektor/formula-wasm/sim.wasm")),
) as Uint8Array<ArrayBuffer>;
const { instance } = await WebAssembly.instantiate(wasm, {});
const bytes = readFileSync(new URL("../../public/monza/land.bin", import.meta.url));
const land = readLand(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
(instance.exports as { track_file(track: number): number }).track_file(2);
(instance.exports as { desk(): number }).desk();
const road = openRoad({ exports: instance.exports } as never, 2);
const taken = prepare(road, MONZA.venue, land);
const banking = bankingIn(land)!;
/** Every corner of every triangle, on the computer and on the phone. */
const pieces = [false, true].map((lean) => piecesOf(banking, land, lean));

test("over the road there is room, and beside it nothing within the walls", () => {
  const surface = road.at([banking.crossing.s, 0])[1]!;
  let over = 0;
  for (const piece of pieces.flat())
    for (let i = 0; i < piece.vertices.length; i += 8) {
      const [x, y, z] = piece.vertices.subarray(i, i + 3) as unknown as [number, number, number];
      if (clearOf(road, x, z) > 0.8) continue;
      over++;
      expect(y - surface, `${x} ${z}`).toBeGreaterThan(OVER - 0.3);
    }
  expect(over).toBeGreaterThan(100);
});

test("it climbs gently, banks in the bends and lies flat between them", () => {
  const { rows } = banking;
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1]!, rows[i]!];
    expect(Math.abs(b.y - a.y) / Math.hypot(b.x - a.x, b.z - a.z), `${b.t}`).toBeLessThan(0.08);
    expect(Math.abs(b.bank - a.bank)).toBeLessThan(0.1);
  }
  expect(rows.filter((r) => r.bank > 0.95).length * 4).toBeGreaterThan(1200);
  expect(rows.filter((r) => r.bank < 0.05).length * 4).toBeGreaterThan(500);
});

test("the land carries it: below the slab, never far below, and no tree in it", () => {
  const half = ((land.side - 1) * land.spacing) / 2;
  const { from, to } = banking.crossing;
  for (const r of banking.rows) {
    if (r.t > from - 12 && r.t < to + 12) continue;
    for (const w of [1, 5, 9]) {
      const [x, z] = [r.x + r.out[0] * w, r.z + r.out[1] * w];
      const under = r.y - heightAt(land, x, z);
      expect(under, `${r.t} ${w}`).toBeGreaterThan(0);
      expect(under, `${r.t} ${w}`).toBeLessThan(1.6);
      const [i, k] = [x, z].map((v) => Math.round((v + half) / land.spacing)) as [number, number];
      expect(taken[k * land.side + i], `${r.t} ${w}`).toBe(Taken.built);
    }
  }
});

test("it stays cheap", () => {
  const triangles = pieces.map((all) => all.reduce((n, p) => n + p.indices.length / 3, 0));
  expect(triangles[0]).toBeLessThan(26000);
  expect(triangles[1]).toBeLessThan(9000);
});
