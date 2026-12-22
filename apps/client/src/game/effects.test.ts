import { type Effects, ParticleKind } from "@vektor/engine";
import {
  Ev,
  EVENT_CAP,
  EVENT_STRIDE,
  EventKind,
  MAX_CARS,
  PARTS,
  type Sim,
  Tel,
  TELEMETRY_STRIDE,
} from "@vektor/sim-wasm";
import { describe, expect, test } from "vite-plus/test";
import { createEffects } from "./effects";

const DT = 1 / 60;

function fake() {
  const emitted: number[][] = [];
  const skids: number[][] = [];
  const effects: Effects = {
    emit: (...a) => void emitted.push(a),
    skid: (...a) => void skids.push(a),
  };
  const sim = {
    transforms: new Float32Array(MAX_CARS * PARTS * 16),
    telemetry: new Float32Array(MAX_CARS * TELEMETRY_STRIDE),
    events: new Float32Array(EVENT_CAP * EVENT_STRIDE),
    localSlot: 0,
  };
  const of = (kind: number) => emitted.filter((e) => e[0] === kind);
  return { emitted, skids, effects, sim: sim as unknown as Sim, of };
}

/** Puts car `c` level at (x, 0.68, 0), wheels below it. */
function place(sim: Sim, c: number, x: number, slip = 0, grounded = 0b1111) {
  for (let part = 0; part < PARTS; part++) {
    const wheel = part - 1;
    sim.transforms.set(
      // The wheels spin: their own up axis must not matter.
      [1, 0, 0, 0, 0, part ? -1 : 1, 0, 0, 0, 0, 1, 0, x, part ? 0.34 : 0.68, wheel, 1],
      (c * PARTS + part) * 16,
    );
  }
  const t = c * TELEMETRY_STRIDE;
  sim.telemetry[t + Tel.active] = 1;
  sim.telemetry.fill(slip, t + Tel.slip, t + Tel.slip + 4);
  sim.telemetry[t + Tel.grounded] = grounded;
}

/** 10 m/s along +X. */
function drive(f: ReturnType<typeof fake>, slip: number, wetness = 0, grounded = 0b1111, c = 0) {
  const effects = createEffects();
  for (let i = 0; i < 61; i++) {
    place(f.sim, c, i * 10 * DT, slip, grounded);
    effects.update(f.effects, f.sim, DT, 0, wetness);
  }
  return effects;
}

const total = (dt: number) => {
  const f = fake();
  const effects = createEffects();
  for (let i = 0; i <= Math.round(1 / dt); i++) {
    place(f.sim, 0, i * 10 * dt, 0.8);
    effects.update(f.effects, f.sim, dt, 0, 0);
  }
  return f.emitted.reduce((sum, e) => sum + e[7]!, 0);
};

const hit = (kind: number, strength: number, wetness = 0) => {
  const f = fake();
  f.sim.events.set([kind, 0, 1, 2, 3, 0, 1, 0, strength]);
  expect(f.sim.events[Ev.strength]).toBe(strength);
  createEffects().update(f.effects, f.sim, DT, 1, wetness);
  expect(f.emitted[0]!.slice(1, 4)).toEqual([1, 2, 3]);
  return [f.emitted[0]![0], f.emitted[0]![7]!] as const;
};

describe("effects", () => {
  test("sliding wheels smoke and mark the ground under them", () => {
    const f = fake();
    drive(f, 0.8, 0, 0b1111, 2);
    expect(f.of(ParticleKind.smoke).length).toBeGreaterThan(0);
    const [wheel, , y, , strength] = f.skids.at(-1)!;
    expect(wheel).toBe(2 * 4 + 3);
    expect(y).toBeCloseTo(0);
    expect(strength).toBeGreaterThan(0.5);
  });

  test("gripping, airborne or standing wheels do neither", () => {
    for (const [slip, grounded] of [
      [0, 0b1111],
      [0.8, 0],
    ] as const) {
      const f = fake();
      drive(f, slip, 0, grounded);
      expect(f.emitted).toEqual([]);
      expect(f.skids).toEqual([]);
    }
    const f = fake();
    place(f.sim, 0, 0, 0.8);
    const effects = createEffects();
    for (let i = 0; i < 5; i++) effects.update(f.effects, f.sim, DT, 0, 1);
    expect(f.emitted).toEqual([]);
    expect(f.skids).toEqual([]);
  });

  test("lifts each wheel once, also when the car disappears", () => {
    const f = fake();
    const effects = drive(f, 0.8);
    f.skids.length = 0;
    f.sim.telemetry[Tel.active] = 0;
    effects.update(f.effects, f.sim, DT, 0, 0);
    effects.update(f.effects, f.sim, DT, 0, 0);
    expect(f.skids.map((s) => [s[0], s[4]])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
  });

  test("particle amounts follow time, not the frame rate", () => {
    expect(total(1 / 30)).toBeCloseTo(total(1 / 120), 0);
  });

  test("wet ground splashes behind the rear wheels only", () => {
    const f = fake();
    drive(f, 0, 1);
    const splashes = f.of(ParticleKind.splash);
    expect(splashes.length).toBe(f.emitted.length);
    expect(splashes.length).toBeGreaterThan(0);
    expect(splashes.every((e) => e[3]! >= 1)).toBe(true);
  });

  test("contacts spark by strength, landings puff smoke or water", () => {
    expect(hit(EventKind.scrape, 2)[0]).toBe(ParticleKind.spark);
    expect(hit(EventKind.crash, 8)[1]).toBeGreaterThan(hit(EventKind.crash, 2)[1]);
    expect(hit(EventKind.land, 4)[0]).toBe(ParticleKind.smoke);
    expect(hit(EventKind.land, 4, 1)[0]).toBe(ParticleKind.splash);
  });
});
