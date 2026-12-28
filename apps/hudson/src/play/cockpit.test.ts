import { Aircraft, Flag, Plane } from "@vektor/hudson-wasm";
import { describe, expect, it } from "vite-plus/test";
import { elementsOf } from "../aircraft/cockpit/elements";
import type { Craft } from "../aircraft/craft";
import { LESSONS } from "../school/lessons";
import { onScreen, reading } from "./cockpit";

const view = {
  inside: true,
  eye: new Float64Array([0, 1, 0]),
  forward: new Float64Array([0, 0, -1]),
  up: new Float64Array([0, 1, 0]),
};

describe("onScreen", () => {
  const out = new Float64Array(3);
  it("puts what lies ahead in the middle, right to the right, up to the top", () => {
    expect(onScreen(out, view, [0, 1, -2], Math.PI / 2, 800, 400)).toBe(true);
    expect([...out]).toEqual([400, 200, 100].map((v) => expect.closeTo(v)));
    onScreen(out, view, [1, 1.5, -2], Math.PI / 2, 800, 400);
    expect(out[0]).toBeCloseTo(500);
    expect(out[1]).toBeCloseTo(150);
  });
  it("knows nothing of what is behind", () => {
    expect(onScreen(out, view, [0, 1, 2], 1, 800, 400)).toBe(false);
  });
});

describe("elements", () => {
  it("has everything that the lessons point at, on their aircraft", () => {
    for (const { id, aircraft, steps } of LESSONS) {
      const there = new Set(elementsOf(aircraft).map((e) => e.id));
      for (const { show = [] } of steps)
        for (const element of show) expect(there.has(element), `${id}: ${element}`).toBe(true);
    }
  });
  it("can be operated: engine, power, stick and pedals on each, flaps and brake where there are any", () => {
    for (const aircraft of [Aircraft.light, Aircraft.sea, Aircraft.heli]) {
      const uses = elementsOf(aircraft).map((e) => e.use);
      for (const use of ["press", "throttle", "stick", "pedal"] as const)
        expect(uses).toContain(use);
      expect(uses.includes("flaps")).toBe(aircraft !== Aircraft.heli);
    }
    expect(elementsOf(Aircraft.light).some((e) => e.id === "brake")).toBe(true);
  });
  it("says what a dial shows", () => {
    const floats = new Float32Array(256);
    floats[Plane.indicated] = 40;
    floats[Plane.climb] = 2;
    const craft = {
      floats,
      heading: 0,
      flags: Flag.engine,
      flaps: 0.5,
      brake: true,
      position: [0, 100, 0],
    } as unknown as Craft;
    expect(reading("airspeed", craft)).toBe("78 knots");
    expect(reading("vsi", craft)).toBe("400 feet a minute");
    expect(reading("heading", craft)).toBe("360°");
    expect(reading("altimeter", craft)).toBe("330 feet");
    expect(reading("key", craft)).toBe("On");
    expect(reading("brake", craft)).toBe("Set");
    expect(reading("flaps", craft)).toBe("50 %");
    expect(reading("trim", craft)).toBe("");
  });
});
