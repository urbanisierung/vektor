import { expect, test } from "vite-plus/test";
import { Ground, palmouth } from "./city";
import { corners, findWay, lane } from "./way";
import { JOBS } from "./story";

const city = palmouth();
const place = [...city.places.values()];
const kinds = (k: string): number => place.filter((p) => p.kind === k).length;

test("the city is the same every time", () => {
  const other = palmouth();
  expect(other.buildings.length).toBe(city.buildings.length);
  expect(other.ground).toEqual(city.ground);
  expect(other.tall).toEqual(city.tall);
});
test("it has its districts, telephones, sprayers, washes and coats", () => {
  expect(new Set(city.edges.map((e) => e.district)).size).toBeGreaterThanOrEqual(5);
  expect(kinds("phone")).toBeGreaterThanOrEqual(8);
  expect(kinds("spray")).toBeGreaterThanOrEqual(3);
  expect(kinds("wash")).toBeGreaterThanOrEqual(2);
  expect(kinds("coat")).toBeGreaterThanOrEqual(2);
  expect(city.murals).toHaveLength(12);
  expect(city.ramps).toHaveLength(6);
  expect(city.buildings.length).toBeGreaterThan(200);
});
test("every door stands on dry land with room for a person, every kerb on the street", () => {
  for (const p of place) {
    expect(city.groundAt(p.doorX, p.doorZ), `door of ${p.id}`).not.toBe(Ground.water);
    expect(city.groundAt(p.roadX, p.roadZ), `kerb of ${p.id}`).not.toBe(Ground.water);
    const i = city.near(p.doorX, p.doorZ).some((k) => {
      const o = city.solids[k]!;
      const [x, z] = [p.doorX - o.x, p.doorZ - o.z];
      return o.high > 0 && Math.abs(x * o.c - z * o.s) < o.hw - 0.1 && Math.abs(x * o.s + z * o.c) < o.hd - 0.1; // prettier-ignore
    });
    expect(i, `door of ${p.id} in a wall`).toBe(false);
  }
});
test("from everywhere there is a way to everywhere", () => {
  for (let i = 1; i < city.nodes.length; i++) expect(corners(city, 0, i).length, `corner ${i}`).toBeGreaterThan(0); // prettier-ignore
  const home = city.place("studio");
  for (const p of place) {
    const way = findWay(city, home.roadX, home.roadZ, 0, p.roadX, p.roadZ);
    expect(way.points.length, p.id).toBeGreaterThan(0);
  }
});
test("no lane leads through a wall", () => {
  const at = { x: 0, z: 0 };
  for (const e of city.edges) {
    if (e.tunnel) continue;
    for (const forward of [true, false])
      for (let s = 6; s < e.long - 6; s += 4) {
        lane(city, e, forward, s, at);
        const wall = city.solids.some((o) => {
          const [x, z] = [at.x - o.x, at.z - o.z];
          return o.high > 0 && Math.abs(x * o.c - z * o.s) < o.hw && Math.abs(x * o.s + z * o.c) < o.hd; // prettier-ignore
        });
        expect(wall, `${e.name} at ${s}`).toBe(false);
      }
  }
});
test("twenty-five jobs, each begins at a telephone that exists and has something to say", () => {
  expect(JOBS).toHaveLength(25);
  expect(new Set(JOBS.map((j) => j.id)).size).toBe(25);
  for (const j of JOBS) {
    expect(city.place(j.phone).kind, j.id).toBe("phone");
    expect(j.call.length).toBeGreaterThan(0);
    expect(j.after.length).toBeGreaterThan(0);
    expect(j.steps.length).toBeGreaterThan(1);
  }
});
