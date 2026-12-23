import { createLights, type Engine } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { ALL_HOMES } from "../homes";
import { Kit, RoomKit } from "../kit";
import { hangLamps } from "../lamps";
import { ahead, areaOf, roomOf } from "../plan";
import { DESIGNS } from "./index";

const PLACES = { desk: 4, kitchen: 4, warroom: 3, noc: 4 } as const;

function furnish(id: keyof typeof PLACES) {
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

test("each stays within its budget of lamps and triangles", () => {
  for (const id of Object.keys(PLACES) as (keyof typeof PLACES)[]) {
    const got = furnish(id);
    console.log(id, got);
    expect(got.lamps, id).toBeLessThanOrEqual(14);
    expect(got.triangles, id).toBeLessThanOrEqual(60_000);
  }
});

test("the upper floor places are furnished and have spots for props", () => {
  for (const [id, before] of Object.entries(PLACES) as [keyof typeof PLACES, number][]) {
    expect(DESIGNS[id], id).toBeDefined();
    expect(areaOf(id).spots.length, id).toBeGreaterThanOrEqual(before + 6);
  }
});

test("every table spot lies on the top of something", () => {
  for (const id of Object.keys(PLACES) as (keyof typeof PLACES)[])
    for (const s of areaOf(id).spots.filter((spot) => spot.on === "table")) {
      const [x, y, z] = ahead(s, s.up!);
      const held = DESIGNS[id]!.solids.some(
        ({ min, max }) =>
          x >= min[0] && x <= max[0] && z >= min[2] && z <= max[2] && Math.abs(max[1] - y) < 0.02,
      );
      expect(held, `${id}/${s.name}`).toBe(true);
    }
});

test("nothing stands where the machines of a namespace stand", () => {
  for (const home of ALL_HOMES)
    for (const { min, max } of DESIGNS[home.place]?.solids ?? []) {
      if (!(home.place in PLACES)) continue;
      const apart = [0, 2].some((k) => max[k]! <= home.min[k / 2]! || min[k]! >= home.max[k / 2]!);
      expect(apart, `${home.place} ${min.join()}`).toBe(true);
    }
});
