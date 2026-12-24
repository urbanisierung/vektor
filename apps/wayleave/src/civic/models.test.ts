/** Every building keeps to its plot and to its triangles. One alone: `npx vp test run src/civic -t stadium`. */
import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { ITEMS } from "@vektor/wayleave-wasm";
import { make, triangles } from "./kit/model";
import { MODELS } from "./models";
import { SIZES } from "./sizes";

const SMALL = new Set([
  "police-post",
  "pump-station",
  "water-tower",
  "playground",
  "small-park",
  "square",
  "wind-turbine",
  "weather-station",
]);

test.each(ITEMS.map((item, i) => [item, i] as const))("%s", (item, i) => {
  const model = MODELS[i]!;
  expect(model, "not made yet").not.toBeNull();
  const parts = make(model, false);
  const [wide, deep] = SIZES[i]!;
  const [x, z] = [wide * 4, deep * 4];
  let top = 0;
  let farTop = 0;
  for (const [k, pieces] of parts.entries())
    for (const { vertices, level, stuff } of pieces)
      for (let v = 0; v < vertices.length; v += 8) {
        const [px, py, pz] = [vertices[v]!, vertices[v + 1]!, vertices[v + 2]!];
        if (!Number.isFinite(px + py + pz)) throw new Error(`${stuff}: not a number`);
        // What turns may reach over the fence while it stands in its first place.
        if (k > 0) continue;
        if (Math.abs(px) > x + 0.05 || Math.abs(pz) > z + 0.05 || py < -1.5)
          throw new Error(
            `${stuff} ${level} leaves the plot at ${[px, py, pz].map((n) => n.toFixed(1)).join(", ")}`,
          );
        if (level === "far" || level === "both") farTop = Math.max(farTop, py);
        else if (!stuff.startsWith("line")) top = Math.max(top, py);
      }
  expect(farTop, "the far shape is as high as the near one").toBeGreaterThan(top * 0.75 - 2);
  const [near, , far] = triangles(parts);
  expect(near).toBeGreaterThan(SMALL.has(item) ? 1000 : 4000);
  expect(near).toBeLessThan(22_000);
  expect(far).toBeLessThan(item === "wind-turbine" ? 320 : 450);
  for (const { ring } of model.yard ?? [])
    for (const [px, pz] of ring) {
      expect(Math.abs(px), "yard").toBeLessThanOrEqual(x);
      expect(Math.abs(pz), "yard").toBeLessThanOrEqual(z);
    }
  for (const [px, pz] of model.trees ?? []) {
    expect(Math.abs(px), "tree").toBeLessThan(x - 1);
    expect(Math.abs(pz), "tree").toBeLessThan(z - 1);
  }
  expect(model.lamps?.length ?? 0).toBeLessThanOrEqual(4);
  expect(model.moving?.length ?? 0, "something moves").toBeGreaterThan(0);
  const m = new Float32Array(16);
  const now = {
    time: 7,
    seed: 0.4,
    hour: 9.3,
    lamps: 0,
    windTurn: 1,
    wind: 5,
    sun: new Float32Array([0.5, 0.7, -0.5]),
    open: 1,
  };
  for (const part of model.moving ?? []) {
    m.fill(0);
    m[0] = m[5] = m[10] = m[15] = 1;
    part.move(m, now);
    expect(m.every(Number.isFinite), "movement").toBe(true);
    expect(m[15]).toBe(1);
  }
});

test("sizes are those of the sim", () => {
  const url = new URL("../../../../crates/wayleave/src/buildings.rs", import.meta.url);
  const rows = readFileSync(url, "utf8").matchAll(/ item\(\s*"([\w-]+)",\s*(\d+),\s*(\d+)/g);
  const catalogue = [...rows].map(([, name, wide, deep]) => [name, Number(wide), Number(deep)]);
  expect(catalogue).toEqual(ITEMS.map((item, i) => [item, ...SIZES[i]!]));
});
