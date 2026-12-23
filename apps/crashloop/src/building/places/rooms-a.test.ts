/** Lobby, Console Hall and Customers' Wing: spots, budgets and what must stay free. */
import { createLights, type Engine } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { ALL_HOMES } from "../homes";
import { Kit, RoomKit } from "../kit";
import { hangLamps } from "../lamps";
import { areaOf, roomOf } from "../plan";
import { DESIGNS } from ".";

function furnish(id: "lobby" | "console" | "customers") {
  let next = 0;
  const parts: { write(data: Float32Array): void }[] = [];
  const meshes: number[] = [];
  const engine = {
    lights: createLights(),
    addMaterial: () => next++,
    addMesh: (mesh: { indices: Uint32Array }) => meshes.push(mesh.indices.length / 3) - 1,
    createTransforms: () => {
      const t = { write() {} };
      parts.push(t);
      return t;
    },
    addBatch: () => ({ visible: true }),
  } as unknown as Engine;
  const kit = new Kit(engine);
  const area = areaOf(id);
  const r = new RoomKit(kit, roomOf(id), area.min, area.max);
  hangLamps(r, area);
  const built = DESIGNS[id]?.build(r) ?? [];
  for (const part of built) part.update(0.016, 1.3);
  kit.flush();
  return { lamps: kit.lamps.length, triangles: meshes.reduce((a, b) => a + b, 0) };
}

for (const [id, spots, lamps] of [
  ["lobby", 10, 24],
  ["console", 10, 14],
  ["customers", 13, 14],
] as const) {
  test(`${id} is furnished, within its budgets, with new spots`, () => {
    expect(DESIGNS[id]).toBeDefined();
    expect(areaOf(id).spots.length).toBeGreaterThanOrEqual(spots);
    const got = furnish(id);
    console.log(id, got);
    expect(got.lamps).toBeLessThanOrEqual(lamps);
    expect(got.triangles).toBeGreaterThan(1000);
    expect(got.triangles).toBeLessThanOrEqual(66_000);
  });

  test(`${id} leaves the homes of the pods free`, () => {
    for (const home of ALL_HOMES.filter((h) => h.place === id))
      for (const { min, max } of DESIGNS[id]?.solids ?? []) {
        const apart =
          max[0] <= home.min[0] ||
          min[0] >= home.max[0] ||
          max[2] <= home.min[1] ||
          min[2] >= home.max[1];
        expect(apart, `${min.join()} ${max.join()}`).toBe(true);
      }
  });
}
