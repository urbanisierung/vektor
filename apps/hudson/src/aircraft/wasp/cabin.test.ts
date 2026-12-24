import type { Engine, MaterialTextures, MeshData } from "@vektor/engine";
import { LAYOUT, Plane } from "@vektor/hudson-wasm";
import { describe, expect, it, vi } from "vite-plus/test";
import { createWeather } from "../../weather";
import { createCraft } from "../craft";
import { createRig } from "../rig";
import { createWasp } from ".";
import { createCabin } from "./cabin";

function world(night: boolean) {
  const meshes: MeshData[] = [];
  const writeTexture = vi.fn();
  const engine = {
    createTransforms: () => ({ write: () => {} }),
    addMesh: (data: MeshData) => meshes.push(data) - 1,
    addMaterial: (() => {
      let n = 0;
      return () => n++;
    })(),
    addBatch: () => ({ visible: true }),
    addPane: () => ({ visible: true, matrix: new Float32Array(16), look: new Float32Array(16) }),
    lights: { data: new Float32Array(256 * 16), count: 0 },
    context: { device: { queue: { writeTexture } } },
  } as unknown as Engine;
  const floats = new Float32Array(LAYOUT.floats);
  floats[Plane.rot + 3] = 1;
  floats[Plane.turns] = 6.4;
  floats[Plane.collective] = 0.4;
  const sim = { floats, words: new Uint32Array(16) } as never;
  const weather = createWeather(new URLSearchParams(night ? "hour=23" : "hour=12"));
  const { craft, read } = createCraft(sim, weather);
  const rig = createRig(engine, craft);
  const making = {
    engine,
    sim,
    city: {} as never,
    weather,
    textures: { albedo: { width: 1024, format: "rgba8unorm-srgb" } } as unknown as MaterialTextures,
    params: new URLSearchParams(),
    cover: new Uint8Array(2049 * 2049),
    craft,
    rig,
  };
  return { making, meshes, engine, writeTexture, floats, craft, read, rig };
}

function cockpit(night = false) {
  const w = world(night);
  const cabin = createCabin(w.making);
  const frame = (time: number): void => {
    w.read(1 / 60, time);
    w.craft.view.inside = true;
    w.engine.lights.count = 0;
    cabin.update();
    w.rig.update();
  };
  return { ...w, cabin, frame };
}

describe("the Wasp's cockpit", () => {
  it("stays within 60,000 triangles, with finite vertices", () => {
    const { cabin, meshes } = cockpit();
    console.log("cabin triangles", cabin.triangles);
    expect(cabin.triangles).toBeGreaterThan(25_000);
    expect(cabin.triangles).toBeLessThanOrEqual(60_000);
    for (const mesh of meshes) expect(mesh.vertices.every(Number.isFinite)).toBe(true);
  });

  it("fits on one rig with the outside", () => {
    const { making } = world(false);
    expect(createWasp(making)).toHaveLength(2);
  });

  it("moves stick, lever and pedals with the pilot", () => {
    const { cabin, frame, floats } = cockpit();
    const { stick, lever, pedals } = cabin.controls;
    frame(0);
    const low = lever.lever.angle;
    floats[Plane.stick] = 1;
    floats[Plane.stick + 1] = 1;
    floats[Plane.stick + 2] = 1;
    floats[Plane.collective] = 0.9;
    for (let i = 1; i < 30; i++) frame(i / 60);
    // Pulled: the top comes back. Right: the top goes to the right. Lever up: its grip rises.
    expect(stick.pitch.angle).toBeGreaterThan(0);
    expect(stick.roll.angle).toBeLessThan(0);
    expect(lever.lever.angle).toBeGreaterThan(low);
    expect(lever.grip.angle).toBeLessThan(0);
    // Right pedal forward.
    expect(pedals[1].shift).toBeLessThan(0);
    expect(pedals[0].shift).toBeGreaterThan(0);
  });

  it("is filled from the glass by day and lit by small lamps at night", () => {
    const day = cockpit();
    day.frame(0);
    expect(day.engine.lights.count).toBe(4);
    const night = cockpit(true);
    night.frame(0);
    expect(night.engine.lights.count).toBe(4);
    for (let i = 0; i < 4; i++) expect(night.engine.lights.data[i * 16 + 3]).toBeLessThan(1.5);
  });

  it("shows the sim's numbers and writes its map", () => {
    const { cabin, frame, floats, writeTexture } = cockpit();
    floats[Plane.fuel] = 0.5;
    for (let i = 0; i < 60; i++) frame(i / 60);
    expect(cabin.readings.fuel).toBe(0.5);
    expect(cabin.readings.rpm).toBeCloseTo(384);
    expect(writeTexture).toHaveBeenCalledTimes(4 * 4);
  });
});
