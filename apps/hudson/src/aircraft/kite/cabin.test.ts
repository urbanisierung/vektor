import type { Engine, MaterialTextures, MeshData } from "@vektor/engine";
import { LAYOUT, Plane } from "@vektor/hudson-wasm";
import { describe, expect, it, vi } from "vite-plus/test";
import { createWeather } from "../../weather";
import { createCraft } from "../craft";
import { createRig } from "../rig";
import { createCabin } from "./cabin";

function world(night: boolean) {
  let drawn = 0;
  const batches: { visible: boolean }[] = [];
  const meshes: MeshData[] = [];
  const writeTexture = vi.fn();
  const engine = {
    createTransforms: (n: number) => ({
      buffer: null,
      write: (m: Float32Array) => (drawn = m.length / n),
    }),
    addMesh: (data: MeshData) => meshes.push(data) - 1,
    addMaterial: (() => {
      let n = 0;
      return () => n++;
    })(),
    addBatch: () => batches[batches.push({ visible: true }) - 1]!,
    lights: { data: new Float32Array(256 * 16), count: 0 },
    context: { device: { queue: { writeTexture } } },
  } as unknown as Engine;
  const floats = new Float32Array(LAYOUT.floats);
  floats[Plane.rot + 3] = 1;
  floats[Plane.turns] = 30;
  const sim = { floats, words: new Uint32Array(16) } as never;
  const weather = createWeather(new URLSearchParams(night ? "hour=23" : "hour=12"));
  const { craft, read } = createCraft(sim, weather);
  const rig = createRig(engine, craft);
  const cabin = createCabin({
    engine,
    sim,
    city: {} as never,
    weather,
    textures: { albedo: { width: 1024, format: "rgba8unorm-srgb" } } as unknown as MaterialTextures,
    params: new URLSearchParams(),
    cover: new Uint8Array(2049 * 2049),
    craft,
    rig,
  });
  const frame = (time: number): void => {
    read(1 / 60, time);
    craft.view.inside = true;
    engine.lights.count = 0;
    cabin.update();
    rig.update();
  };
  return { cabin, frame, meshes, batches, engine, writeTexture, floats, drawn: () => drawn };
}

describe("the Kite's cabin", () => {
  it("stays within 60,000 triangles, with finite vertices", () => {
    const { cabin, meshes } = world(false);
    console.log("cabin triangles", cabin.triangles);
    expect(cabin.triangles).toBeGreaterThan(20_000);
    expect(cabin.triangles).toBeLessThanOrEqual(60_000);
    for (const mesh of meshes) expect(mesh.vertices.every(Number.isFinite)).toBe(true);
  });

  it("is filled from the windows by day and lit by small lamps at night", () => {
    const day = world(false);
    day.frame(0);
    expect(day.engine.lights.count).toBe(4);
    for (let i = 0; i < 4; i++) expect(day.engine.lights.data[i * 16 + 6]).toBeGreaterThan(0.03);
    const night = world(true);
    night.frame(0);
    expect(night.engine.lights.count).toBeGreaterThan(0);
    for (let i = 0; i < night.engine.lights.count; i++)
      expect(night.engine.lights.data[i * 16 + 3]).toBeLessThan(1);
  });

  it("writes its map four times a second, all levels", () => {
    const { frame, writeTexture } = world(false);
    for (let i = 0; i < 60; i++) frame(i / 60);
    expect(writeTexture).toHaveBeenCalledTimes(4 * 4);
  });
});
