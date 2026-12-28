import { readFile } from "node:fs/promises";
import { ANSWER, LAYOUT, openRoad } from "@vektor/formula-wasm";
import { loadSim } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { sidesOf } from "./lay";
import { layMarks } from "./marks";

const wasm = await readFile(
  new URL("../../../../packages/formula-wasm/dist/sim.wasm", import.meta.url),
);

for (const [index, { folder, marks }] of CIRCUITS.entries())
  if (marks)
    test(`${folder}: arrows lie flat on the asphalt beside the road and face up`, async () => {
      const road = openRoad(await loadSim(wasm, LAYOUT), index);
      const sides = sidesOf(road);
      for (const { from, to, side, out } of marks) {
        const apron = (s: number): number =>
          sides.value(s, side === "right", "apron") - sides.value(s, side === "right", "width");
        for (let s = from; s <= to; s += 5)
          expect(apron(s), `asphalt at ${s} ${side}`).toBeGreaterThan(out[1] - 3.2);
      }
      for (const { vertices, indices } of layMarks(road, marks, 3)) {
        expect(indices.length).toBeGreaterThan(1000);
        const p = (i: number): number[] => vertices.slice(indices[i]! * 8, indices[i]! * 8 + 3);
        for (let i = 0; i < indices.length; i += 3) {
          const [a, b, c] = [p(i), p(i + 1), p(i + 2)] as [number[], number[], number[]];
          const up = (b[2]! - a[2]!) * (c[0]! - a[0]!) - (b[0]! - a[0]!) * (c[2]! - a[2]!);
          expect(up).toBeGreaterThanOrEqual(0);
        }
      }
      expect(ANSWER).toBe(8);
    });
