import { describe, expect, it } from "vite-plus/test";
import type { Engine } from "@vektor/engine";
import { Aircraft, FLOAT_STRIDE, LEG_STRIDE, Plane } from "@vektor/hudson-wasm";
import { Area } from "@vektor/newyork";
import type { Craft } from "../craft";
import { DENSITY, flecks } from "./flecks";
import { createFoam } from "./foam";
import { createEffects, dusty } from ".";

function fake() {
  const writes: Float32Array[] = [];
  const emitted: { kind: number; y: number; n: number }[] = [];
  const batches: { visible: boolean }[] = [];
  let made = 0;
  const engine = {
    context: { quality: { tier: "high" } },
    effects: {
      emit: (kind: number, ...a: number[]) => emitted.push({ kind, y: a[1]!, n: a[6]! }),
    },
    createTransforms: () => ({ write: (data: Float32Array) => writes.push(data) }),
    addMesh: () => made++,
    addMaterial: () => made++,
    addBatch: () => {
      made++;
      const batch = { visible: true };
      batches.push(batch);
      return batch;
    },
  } as unknown as Engine;
  return { engine, writes, emitted, batches, made: () => made };
}

function craftOf(kind: number) {
  return {
    kind,
    dt: 1 / 60,
    height: 1.6,
    surface: Area.water as number,
    position: new Float64Array([0, 1.6, 0]),
    velocity: new Float64Array([0, 0, -20]),
    axes: new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
    floats: new Float32Array(512),
    weather: { lamps: 0 },
  };
}

function fly(craft: ReturnType<typeof craftOf>, seconds: number) {
  const f = fake();
  const effects = createEffects(f.engine, craft as unknown as Craft);
  const run = (s: number): void => {
    for (let i = 0; i < s * 60; i++) {
      craft.position[2]! += craft.velocity[2]! * craft.dt;
      effects.update();
    }
  };
  run(seconds);
  return { ...f, effects, run };
}

const wetFloats = (craft: ReturnType<typeof craftOf>, depth: number): void => {
  for (let side = 0; side < 2; side++)
    craft.floats.set([depth, 0.9, 0.6], Plane.floats + side * FLOAT_STRIDE);
};

describe("foam", () => {
  it("counts its strips, ages them out and reuses the oldest", () => {
    const f = fake();
    const foam = createFoam(f.engine, [0, 1, 2, 3, 4, 5] as never, {
      room: 8,
      life: 1,
      flakes: 4,
      size: [0.1, 0.1],
    });
    for (let i = 0; i < 12; i++) foam.stretch(foam.add(i, 0, 1, 0, 1, 0), i + 1, 0);
    expect(foam.alive).toBe(8);
    foam.write(0.1);
    const data = f.writes.at(-1)!;
    const drawn = () => data.filter((_, i) => i % 16 === 15 && data[i] === 1).length;
    expect(drawn()).toBe(8);
    foam.write(0.6);
    // Each is in one stage's place only.
    expect(drawn()).toBe(8);
    foam.write(2);
    expect(foam.alive).toBe(0);
    expect(drawn()).toBe(0);
    expect(f.batches.every((b) => !b.visible)).toBe(true);
  });

  it("only loses flakes as it ages", () => {
    const sizes = DENSITY.map((_, s) => flecks(1, 200, s, [0.05, 0.05]).indices.length);
    expect(sizes).toEqual(sizes.toSorted((a, b) => b - a));
    expect(sizes.at(-1)).toBeGreaterThan(0);
  });
});

describe("effects", () => {
  it("lays a wake and throws spray while the floats are wet", () => {
    const craft = craftOf(Aircraft.sea);
    wetFloats(craft, 0.1);
    const { effects, emitted, made, writes, run } = fly(craft, 2);
    expect(effects.wake.alive).toBeGreaterThan(20);
    expect(effects.drops.alive).toBeGreaterThan(100);
    expect(emitted.length).toBeGreaterThan(0);
    // Nothing new is made in flight: the same buffers, written again.
    const before = made();
    const buffers = new Set(writes).size;
    run(3);
    expect(made()).toBe(before);
    expect(new Set(writes).size).toBe(buffers);
  });

  it("does nothing high up", () => {
    for (const kind of [Aircraft.light, Aircraft.sea, Aircraft.heli]) {
      const craft = craftOf(kind);
      craft.height = craft.position[1] = 300;
      const { effects, emitted, writes } = fly(craft, 2);
      expect(emitted).toEqual([]);
      expect(writes).toEqual([]);
      expect(effects.wake.alive + effects.drops.alive + effects.debris.alive).toBe(0);
    }
  });

  it("holds still when time does", () => {
    const craft = craftOf(Aircraft.sea);
    wetFloats(craft, 0.1);
    craft.dt = 0;
    const { emitted, writes } = fly(craft, 1);
    expect(emitted).toEqual([]);
    expect(writes).toEqual([]);
  });

  it("stirs water with foam and land with dust and leaves", () => {
    const craft = craftOf(Aircraft.heli);
    craft.velocity[2] = 0;
    craft.floats[Plane.wash] = 1;
    craft.height = craft.position[1] = 4;
    const water = fly(craft, 1);
    expect(water.effects.ripples.alive).toBeGreaterThan(50);
    expect(water.effects.debris.alive).toBe(0);
    craft.surface = Area.grass;
    const land = fly(craft, 1);
    expect(land.effects.debris.alive).toBeGreaterThan(20);
    expect(land.effects.ripples.alive).toBe(0);
    expect(dusty(Area.paved)).toBeLessThan(dusty(Area.grass));
  });

  it("smokes once where a wheel comes down on tar", () => {
    const craft = craftOf(Aircraft.light);
    craft.surface = Area.runway;
    craft.height = 1.35;
    const { emitted, run } = fly(craft, 1);
    expect(emitted).toEqual([]);
    craft.floats[Plane.legs + LEG_STRIDE + 1] = 0.5;
    run(1);
    expect(emitted.length).toBe(1);
  });
});
