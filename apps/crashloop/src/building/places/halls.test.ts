/** Rooftop, corridors and stairs: spots, budgets and what must stay free. */
import { createLights, type Engine } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { Kit, RoomKit } from "../kit";
import { hangLamps } from "../lamps";
import { areaOf, DOORS, roomOf } from "../plan";
import { DESIGNS } from ".";

const PLACES = { rooftop: 14, spine: 14, upper: 14, stairs: 9 } as const;
type Id = keyof typeof PLACES;
const IDS = Object.keys(PLACES) as Id[];

function furnish(id: Id) {
  let next = 0;
  const meshes: number[] = [];
  const engine = {
    lights: createLights(),
    addMaterial: () => next++,
    addMesh: (mesh: { indices: Uint32Array }) => meshes.push(mesh.indices.length / 3) - 1,
    createTransforms: () => ({ write() {} }),
    addBatch: () => ({ visible: true }),
  } as unknown as Engine;
  const kit = new Kit(engine);
  const area = areaOf(id);
  const r = new RoomKit(kit, roomOf(id), area.min, area.max);
  hangLamps(r, area);
  for (const part of DESIGNS[id]?.build(r) ?? []) part.update(0.016, 1.3);
  kit.flush();
  return { lamps: kit.lamps.length, triangles: meshes.reduce((a, b) => a + b, 0) };
}

test("each is furnished within its budget of lamps and triangles", () => {
  for (const id of IDS) {
    expect(DESIGNS[id], id).toBeDefined();
    const got = furnish(id);
    console.log(id, got);
    expect(got.lamps, id).toBeLessThanOrEqual(PLACES[id]);
    expect(got.triangles, id).toBeGreaterThan(1000);
    expect(got.triangles, id).toBeLessThanOrEqual(60_000);
  }
});

const names = (id: Id) => areaOf(id).spots.map((s) => s.name);

test("each has spots for props", () => {
  for (let i = 1; i <= 8; i++) expect(names("spine")).toContain(`wall${i}`);
  for (let i = 1; i <= 6; i++) expect(names("upper")).toContain(`wall${i}`);
  expect(areaOf("stairs").spots.length).toBeGreaterThanOrEqual(6);
  expect(areaOf("rooftop").spots.length).toBeGreaterThanOrEqual(3 + 6);
});

test("nothing stands in front of a door", () => {
  for (const id of IDS)
    for (const d of DOORS.filter((o) => o.between.includes(id))) {
      const area = areaOf(id);
      const alongX = d.at[2] <= area.min[2] || d.at[2] >= area.max[2];
      const [hx, hz] = alongX ? [d.width / 2, 1.2] : [1.2, d.width / 2];
      for (const { min, max } of DESIGNS[id]?.solids ?? []) {
        const apart =
          max[0] <= d.at[0] - hx ||
          min[0] >= d.at[0] + hx ||
          max[2] <= d.at[2] - hz ||
          min[2] >= d.at[2] + hz ||
          max[1] <= d.at[1] ||
          min[1] >= d.at[1] + 2;
        expect(apart, `${id} ${d.between.join()} ${min.join()}`).toBe(true);
      }
    }
});
