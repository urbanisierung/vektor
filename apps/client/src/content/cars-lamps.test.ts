import { type BatchDesc, type Engine, LIGHT_FLOATS, MAX_LIGHTS } from "@vektor/engine";
import { MAX_CARS, PARTS, type Sim, Tel, TELEMETRY_STRIDE } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import type { GameFrame } from "../frame";
import { createCars } from "./cars";
import type { Materials } from "./materials";

function setup() {
  const writes: Float32Array[] = [];
  let next = 0;
  const lights = { data: new Float32Array(MAX_LIGHTS * LIGHT_FLOATS), count: 0 };
  const engine = {
    lights,
    addMesh: () => next++,
    addMaterial: () => next++,
    addBatch: (_: BatchDesc) => ({ visible: true }),
    createTransforms: () => {
      const slot = writes.push(new Float32Array()) - 1;
      return { write: (m: Float32Array) => (writes[slot] = m) };
    },
  } as unknown as Engine;
  const part = createCars(engine, {} as Materials, [{ at: [0, 0, 0] }]);
  const transforms = new Float32Array(MAX_CARS * PARTS * 16);
  for (const i of [0, 5, 10, 15]) transforms[i] = 1;
  const telemetry = new Float32Array(MAX_CARS * TELEMETRY_STRIDE);
  telemetry[Tel.active] = 1;
  telemetry[Tel.gear] = 1;
  const sim = { transforms, telemetry } as unknown as Sim;
  const tick = (time: number): void => part.update({ sim, dt: 1 / 144, time } as GameFrame);
  /** Channel 1 is green, 2 blue, 0 red. */
  const color = (light: number, channel: number, car = 0): number =>
    lights.data[(car * 5 + light) * LIGHT_FLOATS + 4 + channel] ?? 0;
  const lamp = (slot: number): boolean => (writes[2]?.[slot * 16 + 15] ?? 0) > 0;
  return { lights, telemetry, tick, color, lamp };
}

test("brake, reverse and headlights follow the telemetry; empty slots stay dark", () => {
  const { lights, telemetry, tick, color, lamp } = setup();
  tick(0);
  expect(lights.count).toBe(MAX_CARS * 5);
  expect(color(0, 0)).toBeGreaterThan(10);
  expect(color(0, 0, 1)).toBe(0);
  const cruising = color(2, 0);
  expect(lamp(0)).toBe(false);

  telemetry[Tel.brake] = 1;
  tick(0.01);
  expect(lamp(0)).toBe(true);
  expect(color(2, 0)).toBeGreaterThan(cruising * 3);

  telemetry[Tel.brake] = 0;
  telemetry[Tel.gear] = -1;
  tick(0.02);
  expect([lamp(0), lamp(1)]).toEqual([false, true]);
  telemetry[Tel.throttle] = 1;
  tick(0.03);
  expect(lamp(0)).toBe(true);
});

test("boost flame does not flicker on frames without a tick and dies with the car", () => {
  const { telemetry, tick, color, lamp } = setup();
  telemetry[Tel.boost] = 1;
  tick(0);
  expect(lamp(2)).toBe(false);
  for (let i = 1; i < 40; i++) {
    if (i % 3 === 0) telemetry[Tel.boost] = 1 - i * 0.01;
    tick(i / 144);
  }
  expect(lamp(2)).toBe(true);
  expect(color(4, 2)).toBeGreaterThan(1.5);
  telemetry[Tel.active] = 0;
  tick(0.3);
  expect(lamp(2)).toBe(false);
  expect(color(4, 2)).toBe(0);
});
