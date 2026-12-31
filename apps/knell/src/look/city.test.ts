/** The whole city is built without a graphics card: every mesh is sound, and none is out of all proportion. */
import type { Engine, MeshData, SkinDesc } from "@vektor/engine";
import { meshProblem } from "@vektor/engine/meshes";
import { expect, test, vi } from "vite-plus/test";
import { SKILLS, Traveller } from "../core/bot";
import type { Region } from "../core/map";
import { createSim } from "../core/sim";
import { City } from "./city";
import { Kit, Model } from "./kit";
import { buildBeyond, buildLandmarks } from "./landmarks";
import { buildLights } from "./lights";
import { Props } from "./props";
import { createSigns } from "./signs";
import { createStage } from "./stage";
import { createStuff } from "./stuff";

vi.mock("@vektor/shell/surfaces", async (real) => ({
  ...(await real<object>()),
  loadLayers: async () => {},
}));

test("every body is sound, and none is built slowly", { timeout: 60_000 }, async () => {
  const skins: SkinDesc[] = [];
  const meshes: MeshData[] = [];
  const engine = {
    context: { quality: { tier: "high" } },
    lights: { data: new Float32Array(4096), count: 0 },
    effects: { emit() {} },
    createTransforms: () => ({ write() {} }),
    addMaterial: () => 0,
    addMesh: (m: MeshData) => meshes.push(m),
    addBatch() {},
    addSkin: (s: SkinDesc) => skins.push(s) - 1,
    addCharacter: (skin: number) => ({
      matrices: new Float32Array(skins[skin]!.bones * 16),
      visible: false,
    }),
  } as unknown as Engine;
  const kit = new Kit(engine);
  const sim = createSim();
  const signs = createSigns(engine, kit);
  const from = performance.now();
  const stage = await createStage(engine, kit, createStuff(kit), sim, signs);
  if (process.env["TELL"]) console.log("stage", Math.round(performance.now() - from), "ms", skins.reduce((n, s) => n + s.mesh.indices.length / 3, 0), "skinned triangles", meshes.reduce((n, m) => n + m.indices.length / 3, 0)); // prettier-ignore
  for (const s of skins) expect(meshProblem(s.mesh)).toBeNull();
  for (const m of meshes) expect(meshProblem(m)).toBeNull();
  // Somebody plays, and no matrix ever breaks.
  const pilot = new Traveller(sim.world, SKILLS.good, 3);
  for (let i = 0; i < 4000; i++) {
    pilot.think();
    sim.world.step();
    for (let e = 0; e < sim.world.eventCount; e++) stage.show(sim.world.events[e]!);
    sim.world.eventCount = 0;
    stage.update(1 / 60, i / 60);
    signs.update(sim.world, 1, 1 / 60, i / 60, [sim.world.x, 3, sim.world.z + 5]);
  }
  expect(kit.matrices.every(Number.isFinite)).toBe(true);
  expect(stage.founder.actor.matrices.every(Number.isFinite)).toBe(true);
});

const time = (name: string, run: () => void): void => {
  const from = performance.now();
  run();
  if (process.env["TELL"]) console.log(name, Math.round(performance.now() - from), "ms");
};
test("every mesh of the city is sound", { timeout: 60_000 }, () => {
  const meshes: MeshData[] = [];
  let materials = 0;
  const engine = {
    context: { quality: { tier: "high" } },
    createTransforms: () => ({ write() {} }),
    addMaterial: () => materials++,
    addMesh: (m: MeshData) => meshes.push(m),
    addBatch() {},
  } as unknown as Engine;
  const kit = new Kit(engine);
  const city = new City(kit, createStuff(kit));
  const models = new Map<string, Model>();
  const of = (r: Region): Model => {
    let m = models.get(r.district);
    if (!m) models.set(r.district, (m = new Model()));
    return m;
  };
  const props = new Props(city);
  time("city", () => {
    for (const _ of city.build(of));
  });
  time("props", () => {
    for (const _ of props.build(of));
  });
  time("lights", () => buildLights(city, of));
  time("landmarks", () => buildLandmarks(city, props, of));
  time("place", () => {
    for (const m of models.values()) kit.place(m);
  });
  time("beyond", () => buildBeyond(city));
  const triangles = meshes.reduce((sum, m) => sum + m.indices.length / 3, 0);
  if (process.env["TELL"]) console.log(`${triangles} triangles in ${meshes.length} meshes, ${materials} materials, ${city.lamps.length} lamps`); // prettier-ignore
  for (const m of meshes) expect(meshProblem(m)).toBeNull();
  expect(triangles).toBeLessThan(1_600_000);
  expect(city.lamps.length).toBeLessThan(170);
});
