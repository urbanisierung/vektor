import { readFileSync } from "node:fs";
import { openRoad } from "@vektor/formula-wasm";
import { describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { readLand } from "../land/read";
import { arrange } from "./arrange";
import { lampsOf } from "./floodlights";
import { clearOf, groupsIn, heightAt, prepare, Taken } from "./ground";
import { PADDOCK_LAYOUT } from "./models/paddock-layout";
import { TRIBUNE_DEPTH } from "./places";
import { BAY, outOf, sign, spotAt, wallAt } from "./plan";

const wasm = readFileSync(
  new URL(import.meta.resolve("@vektor/formula-wasm/sim.wasm")),
) as Uint8Array<ArrayBuffer>;
describe.each(CIRCUITS.map((it, i) => [it.folder, i] as const))("%s", async (folder, index) => {
  const { instance } = await WebAssembly.instantiate(wasm, {});
  const land = readFileSync(new URL(`../../public/${folder}/land.bin`, import.meta.url));

  const file = readLand(land.buffer.slice(land.byteOffset, land.byteOffset + land.byteLength));
  // Loads the circuit first: that grows the memory.
  (instance.exports as { track_file(track: number): number }).track_file(index);
  (instance.exports as { desk(): number }).desk();
  const road = openRoad({ exports: instance.exports } as never, index);
  const { venue } = CIRCUITS[index]!;
  const before = file.heights.slice();
  const taken = prepare(road, venue, file);

  test("nothing stands inside the walls, and stands do not run into each other", () => {
    const boxes = groupsIn(file).map((g) => ({ g, wide: (g.bays * BAY) / 2 }));
    for (const { g, wide } of boxes) {
      const name = `${g.tribune.kind} at ${g.tribune.s}`;
      for (const right of [-wide, 0, wide])
        for (const back of [0, TRIBUNE_DEPTH[g.tribune.kind]]) {
          const [x, z] = outOf(g, right, back);
          expect(clearOf(road, x, z), name).toBeGreaterThan(3);
          for (const { g: other, wide: w } of boxes) {
            if (other.tribune === g.tribune) continue;
            const [dx, dz] = [x - other.x, z - other.z];
            const [c, s] = [Math.cos(other.yaw), Math.sin(other.yaw)];
            const [r, b] = [c * dx - s * dz, s * dx + c * dz];
            const inside = Math.abs(r) < w && b > 0 && b < TRIBUNE_DEPTH[other.tribune.kind];
            expect(inside, `${name} in ${other.tribune.s}`).toBe(false);
          }
        }
    }
    for (const { s, side, behind, model } of venue.things) {
      const { x, z } = spotAt(road, s, sign(side) * (wallAt(road, s, side) + behind));
      expect(clearOf(road, x, z), `${model} at ${s}`).toBeGreaterThan(2);
    }
  });

  test("the ground is level under stands and lies under the paved pits", () => {
    for (const g of groupsIn(file)) {
      const [x, z] = outOf(g, 0, TRIBUNE_DEPTH[g.tribune.kind] / 2);
      expect(Math.abs(heightAt(file, x, z) - g.y), `${g.tribune.s}`).toBeLessThan(0.4);
    }
    const { pits } = venue;
    for (let s = pits.from + 5; s < pits.to; s += 15)
      for (const d of [18, 40, 80, pits.back - 5].filter((far) => far <= pits.back - 5)) {
        const paved = spotAt(road, s, sign(pits.side) * 13);
        const { x, z } = spotAt(road, s, sign(pits.side) * d);
        const under = paved.y - heightAt(file, x, z);
        expect(under, `${s} ${d}`).toBeGreaterThan(0.1);
        expect(under, `${s} ${d}`).toBeLessThan(0.8);
      }
  });

  test.runIf(venue.pits.back < 90)("nothing in a narrow paddock floats", () => {
    const models = new Set(PADDOCK_LAYOUT.map(({ model }) => model));
    for (const [model, spots] of arrange(road, file, venue))
      if (models.has(model))
        for (const { x, y, z } of spots)
          expect(Math.abs(y - heightAt(file, x, z)), `${model} at ${x} ${z}`).toBeLessThan(1.2);
  });

  test("camp sites and car parks keep away from road and stands", () => {
    for (const { kind, at, size, yaw } of venue.fields)
      for (const right of [-0.5, -0.25, 0, 0.25, 0.5])
        for (const back of [-0.5, -0.25, 0, 0.25, 0.5]) {
          const spot = { x: at[0], y: 0, z: at[1], yaw };
          const [x, z] = outOf(spot, right * size[0], back * size[1]);
          expect(clearOf(road, x, z), `${kind} at ${at}`).toBeGreaterThan(4);
          expect(Math.max(Math.abs(x), Math.abs(z)), `${kind} at ${at}`).toBeLessThan(2040);
        }
  });

  test("within the walls the land stays under the road", () => {
    const { side, spacing, heights } = file;
    const half = ((side - 1) * spacing) / 2;
    let worst = 0;
    let where = "";
    for (let i = 0; i < heights.length; i++) {
      if (heights[i] === before[i]) continue;
      const [x, z] = [(i % side) * spacing - half, Math.floor(i / side) * spacing - half];
      const more = heights[i]! - before[i]!;
      if (more > worst && clearOf(road, x, z) < 0) [worst, where] = [more, `${x} ${z}`];
    }
    expect(worst, where).toBeLessThan(0.05);
  });

  test.runIf(venue.banks.length > 0)("people have hills to sit on", () => {
    expect(taken.filter((t) => t === Taken.people).length * 16).toBeGreaterThan(30000);
  });

  test("earth walls rise away from the road and end level with the land", () => {
    for (const { from, to, side, near, deep, high } of venue.banks) {
      if (!high) continue;
      const s = (from + to) / 2;
      const lift = (d: number): number => {
        const { x, z } = spotAt(road, s, sign(side) * (wallAt(road, s, side) + d));
        return heightAt(file, x, z) - heightAt({ ...file, heights: before }, x, z);
      };
      expect(lift(near + deep * 0.62), `crest at ${s}`).toBeGreaterThan(high * 0.8);
      expect(lift(near + deep * 0.3), `slope at ${s}`).toBeLessThan(high * 0.75);
      expect(Math.abs(lift(near)), `foot at ${s}`).toBeLessThan(0.5);
    }
  });

  test("lamps under the roofs point down at the road, few enough for the engine", () => {
    const lamps = lampsOf(file, 2);
    expect(lamps.length).toBeGreaterThan(15);
    expect(lamps.length).toBeLessThan(60);
    const met = lamps.filter(({ position: [x, y, z], direction: [a, b, c], far }) => {
      expect(b * far + y).toBeLessThan(heightAt(file, x, z) + 6);
      return clearOf(road, x + a * far, z + c * far) < 0;
    });
    // Where a stand's end turns away from a bend a beam may miss.
    expect(met.length).toBeGreaterThan(lamps.length * 0.9);
  });
});
