// @ts-expect-error the client has no Node types, the test runs in Node
import { readFile } from "node:fs/promises";
import { BoxKind, loadSim } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { garageKit, type GarageMaterials } from "./garage";
import { type LevelBox, levelBoxes } from "./garage-kit";
import { meshProblem } from "./mesh.check";

/** Every material its own id. */
function fakeMaterials(): GarageMaterials {
  let next = 0;
  const names = [
    "concrete",
    "floor",
    "asphalt",
    "whitePaint",
    "yellowPaint",
    "plaster",
    "galvanised",
    "redPipe",
    "whiteEnamel",
    "darkSteel",
    "rubber",
    "mirror",
    "screen",
  ];
  const all = Object.fromEntries(names.map((n) => [n, next++]));
  return { ...all, bands: [next, next + 1, next + 2, next + 3] } as unknown as GarageMaterials;
}

const sim = await loadSim(
  await readFile(new URL("../../../../packages/sim-wasm/dist/sim.wasm", import.meta.url)),
);
const boxes = levelBoxes(sim.boxes, sim.boxCount);
const started = performance.now();
const meshes = garageKit(boxes, fakeMaterials())
  .meshes()
  .map((m) => m.data);
const millis = performance.now() - started;

test("meshes are sound and within budget", () => {
  for (const m of meshes) expect(meshProblem(m)).toBe(null);
  const triangles = meshes.reduce((n, m) => n + m.indices.length / 3, 0);
  console.log(`garage: ${triangles} triangles, ${millis.toFixed(0)} ms, ${meshes.length} meshes`);
  expect(triangles).toBeLessThan(350_000);
});

/** Distance outside a level box, 0 inside. */
function distance(b: LevelBox, x: number, y: number, z: number): number {
  const [dx, dy] = [x - b.c[0], y - b.c[1]];
  const [c, s] = [Math.cos(b.angle), Math.sin(b.angle)];
  const q = [c * dx + s * dy, c * dy - s * dx, z - b.c[2]];
  return Math.hypot(...q.map((v, i) => Math.max(0, Math.abs(v) - (b.half[i] ?? 0))));
}

test("nothing stands where a car drives", () => {
  const bad: string[] = [];
  const solid = boxes.filter((b) => b.kind !== BoxKind.slab);
  for (const { vertices: v } of meshes) {
    for (let o = 0; o < v.length; o += 8) {
      const [x, y, z] = [v[o] ?? 0, v[o + 1] ?? 0, v[o + 2] ?? 0];
      if (Math.abs(x) >= 31.56 || Math.abs(z) >= 21.56) continue;
      const h = y - Math.floor((y + 0.35) / 3.4) * 3.4;
      if (h <= 0.095 || h >= 2.17) {
        // Above 2.17 m only domes and boxes tight to a pillar, else above 2.6 m.
        if (h <= 0.095 || h >= 2.59) continue;
      }
      if (solid.some((b) => distance(b, x, y, z) <= 0.121)) continue;
      bad.push([x, y, z].map((n) => n.toFixed(2)).join(","));
    }
  }
  expect(bad.slice(0, 12)).toEqual([]);
});

test("the lamp tubes have room", () => {
  let hits = 0;
  for (const { vertices: v } of meshes) {
    for (let o = 0; o < v.length; o += 8) {
      const [x, y, z] = [v[o] ?? 0, v[o + 1] ?? 0, v[o + 2] ?? 0];
      const h = y % 3.4;
      if (y > 10 || h < 2.4 || h > 3.05) continue;
      const along = Math.abs(((((x + 24) % 8) + 12) % 8) - 4);
      const across = Math.min(...[-17, -8.5, 0, 8.5, 17].map((r) => Math.abs(z - r)));
      // The ramps themselves pass through some tube positions.
      if (boxes.some((b) => b.kind === BoxKind.ramp && distance(b, x, y, z) < 0.05)) continue;
      if (Math.abs(x) < 25 && along < 0.9 && across < 0.3) hits++;
    }
  }
  expect(hits).toBe(0);
});
