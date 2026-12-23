import { LAYOUT, Plane } from "@vektor/hudson-wasm";
import { describe, expect, it } from "vite-plus/test";
import { createWeather } from "../../weather";
import { createCraft } from "../craft";
import { createReadings, readInstruments } from "./instruments";

describe("what the dials are given", () => {
  it("speaks in knots, feet and feet per minute", () => {
    const floats = new Float32Array(LAYOUT.floats);
    floats[Plane.rot + 3] = 1;
    floats[Plane.pos + 1] = 304.8;
    floats[Plane.indicated] = 51.444;
    floats[Plane.climb] = 5.08;
    floats[Plane.turns] = 40;
    const sim = { floats, words: new Uint32Array(16) } as never;
    const { craft, read } = createCraft(sim, createWeather(new URLSearchParams("hour=9.5")));
    read(0.016, 0);
    const r = createReadings();
    readInstruments(r, craft);
    expect(r.knots).toBeCloseTo(100, 1);
    expect(r.feet).toBeCloseTo(1000, 1);
    expect(r.climb).toBeCloseTo(1000, 0);
    expect(r.rpm).toBeCloseTo(2400, 0);
    expect(r.hour).toBeCloseTo(9.5, 3);
    expect(r.amps).toBeGreaterThan(0);
    expect(r.hands[0]).toBeCloseTo(Math.PI * 2, 2);
  });
});
