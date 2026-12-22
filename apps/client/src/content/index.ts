import {
  addLight,
  compose,
  type Engine,
  LightKind,
  type Lights,
  type MaterialId,
  type Rgb,
  setLight,
} from "@vektor/engine";
import {
  Box,
  BOX_STRIDE,
  BoxKind,
  MAX_CARS,
  PARTS,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import type { Part } from "../frame";
import { box, wheel } from "./shapes";

/**
 * Everything visible: garage, cars, materials, lights. Foundation: plain boxes.
 * Owner: ws/content. Entry point and signature stay.
 */
export async function createContent(engine: Engine, sim: Sim): Promise<Part> {
  buildGarage(engine, sim);
  return buildCars(engine);
}

function buildGarage(engine: Engine, sim: Sim): void {
  const concrete = engine.addMaterial({ baseColor: [0.3, 0.3, 0.31], porosity: 1 });
  const paint = engine.addMaterial({ baseColor: [0.55, 0.4, 0.05], roughness: 0.5 });
  const materials: Record<number, MaterialId> = {
    [BoxKind.slab]: concrete,
    [BoxKind.ramp]: concrete,
    [BoxKind.pillar]: concrete,
    [BoxKind.parapet]: paint,
  };
  const matrices = new Float32Array(sim.boxCount * 16);
  const groups = new Map<number, number[]>();
  for (let i = 0; i < sim.boxCount; i++) {
    const b = sim.boxes.subarray(i * BOX_STRIDE, (i + 1) * BOX_STRIDE);
    compose(matrices, i * 16, b, b.subarray(Box.rot), b.subarray(Box.half));
    const kind = b[Box.kind] ?? 0;
    groups.set(kind, [...(groups.get(kind) ?? []), i]);
  }
  const transforms = engine.createTransforms(sim.boxCount);
  transforms.write(matrices);
  const mesh = engine.addMesh(box(1, 1, 1));
  for (const [kind, list] of groups) {
    const material = materials[kind] ?? concrete;
    engine.addBatch({ mesh, material, transforms, instances: new Uint32Array(list) });
  }
  for (let deck = 0; deck < 3; deck++) {
    for (let x = -24; x <= 24; x += 12) {
      for (const z of [-9, 0, 9]) {
        addLight(engine.lights, {
          kind: LightKind.tube,
          position: [x, deck * 3.4 + 2.95, z],
          direction: [1, 0, 0],
          color: [5.5, 6.6, 7],
          range: 13,
          halfLength: 0.7,
        });
      }
    }
  }
}

const PAINTS: Rgb[] = [
  [0.7, 0.02, 0.02],
  [0.02, 0.12, 0.6],
  [0.75, 0.35, 0.01],
  [0.02, 0.35, 0.14],
  [0.6, 0.6, 0.62],
  [0.3, 0.03, 0.45],
  [0.02, 0.4, 0.5],
  [0.03, 0.03, 0.035],
];

function buildCars(engine: Engine): Part {
  const transforms = engine.createTransforms(MAX_CARS * PARTS);
  const body = engine.addMesh(box(0.93, 0.3, 2.2));
  const cabin = engine.addMesh(offsetY(box(0.72, 0.24, 1.0), 0.5));
  const tyre = engine.addMesh(wheel(0.34, 0.13));
  const rubber = engine.addMaterial({ baseColor: [0.02, 0.02, 0.02], roughness: 0.9 });
  const glass = engine.addMaterial({ baseColor: [0.01, 0.01, 0.012], roughness: 0.1 });
  const wheels: number[] = [];
  for (let car = 0; car < MAX_CARS; car++) {
    const material = engine.addMaterial({
      baseColor: PAINTS[car] ?? [1, 1, 1],
      roughness: 0.35,
      metallic: 0.4,
      clearcoat: 1,
    });
    const instances = new Uint32Array([car * PARTS]);
    engine.addBatch({ mesh: body, material, transforms, instances });
    engine.addBatch({ mesh: cabin, material: glass, transforms, instances });
    for (let w = 1; w < PARTS; w++) wheels.push(car * PARTS + w);
  }
  engine.addBatch({
    mesh: tyre,
    material: rubber,
    transforms,
    instances: new Uint32Array(wheels),
  });

  const first = engine.lights.count;
  for (let car = 0; car < MAX_CARS; car++) {
    setLight(engine.lights, first + car, {
      kind: LightKind.spot,
      position: [0, 0, 0],
      direction: [0, 0, -1],
      color: [0, 0, 0],
      range: 40,
      inner: 0.2,
      outer: 0.5,
      castsShadow: true,
    });
  }
  return {
    update({ sim }) {
      transforms.write(sim.transforms);
      for (let car = 0; car < MAX_CARS; car++) headlight(engine.lights, first + car, sim, car);
    },
  };
}

/** Moves one car's light in place: no allocation per frame. */
function headlight(lights: Lights, index: number, sim: Sim, car: number): void {
  const m = sim.transforms;
  const from = car * PARTS * 16;
  const to = index * 16;
  const on = sim.telemetry[car * TELEMETRY_STRIDE + Tel.active] ?? 0;
  for (let i = 0; i < 3; i++) {
    const forward = -(m[from + 8 + i] ?? 0);
    lights.data[to + i] = (m[from + 12 + i] ?? 0) + forward * 2.3;
    lights.data[to + 4 + i] = on * 60;
    lights.data[to + 8 + i] = forward;
  }
}

function offsetY(mesh: ReturnType<typeof box>, y: number): ReturnType<typeof box> {
  for (let i = 1; i < mesh.vertices.length; i += 8) mesh.vertices[i] = (mesh.vertices[i] ?? 0) + y;
  return mesh;
}
