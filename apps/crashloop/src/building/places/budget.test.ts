import { createLights, type Engine } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { Kit, RoomKit } from "../kit";
import { hangLamps } from "../lamps";
import { createMoods } from "../mood";
import { AREAS } from "../plan";
import { DESIGNS } from "./index";

test("lamps and triangles stay within the budget, place by place and together", () => {
  let next = 0;
  let triangles = 0;
  const engine = {
    camera: { position: new Float32Array([24, 5.6, 7]) },
    environment: { sun: { direction: [0, 1, 0], color: [0, 0, 0] }, ambient: [], fogColor: [] },
    lights: createLights(),
    addMaterial: () => next++,
    addMesh: (mesh: { indices: Uint32Array }) => (triangles += mesh.indices.length / 3),
    createTransforms: () => ({ write() {} }),
    addBatch: () => ({ visible: true }),
  } as unknown as Engine;
  const kit = new Kit(engine);
  AREAS.forEach((area, room) => {
    const lamps = kit.lamps.length;
    triangles = 0;
    const r = new RoomKit(kit, room, area.min, area.max);
    hangLamps(r, area);
    for (const part of DESIGNS[area.id]!.build(r) ?? []) part.update(0.016, 1.3);
    kit.flush();
    expect(kit.lamps.length - lamps, area.id).toBeLessThanOrEqual(24);
    expect(triangles, area.id).toBeLessThanOrEqual(62_000);
  });
  const moods = createMoods(kit);
  moods.start();
  moods.ring(1);
  moods.update(0.1, 0.1);
  // What is left of the engine's 256 is for machines and props.
  expect(kit.lamps.length).toBe(engine.lights.count);
  expect(kit.lamps.length).toBeLessThanOrEqual(232);
});
