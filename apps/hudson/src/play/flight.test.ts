import { describe, expect, it } from "vite-plus/test";
import { clearOf, type Flight, keepFlight, readFlight, turnedBack } from "./flight";

const NOW = 1_000_000_000;
const flight: Flight = {
  at: NOW,
  x: -5200,
  y: 310,
  z: 4400,
  heading: 1.2,
  aircraft: 2,
  hour: 18.5,
  sky: "fog",
  pace: 60,
  task: 1,
};

const refuse = () => {
  throw new Error("no");
};

const memory = (text: string | null = null) => ({
  getItem: () => text,
  setItem: (_key: string, value: string) => void (text = value),
});

describe("the flight to go on with", () => {
  it("comes back as it was kept", () => {
    const store = memory();
    keepFlight(store, flight);
    expect(readFlight(store, NOW + 60_000)).toEqual(flight);
  });

  it("is gone after half an hour, or from the future", () => {
    const store = memory(JSON.stringify(flight));
    expect(readFlight(store, NOW + 29 * 60_000)).not.toBeNull();
    expect(readFlight(store, NOW + 31 * 60_000)).toBeNull();
    expect(readFlight(store, NOW - 60_000)).toBeNull();
  });

  it("trusts nothing", () => {
    const bad = [null, "", "{", "null", "7", "[]", "{}"];
    const fields: Partial<Record<keyof Flight, unknown>>[] = [
      { x: "1" },
      { x: 1e9 },
      { y: null },
      { z: -1e9 },
      { heading: null },
      { aircraft: 3 },
      { aircraft: 1.5 },
      { hour: 24.5 },
      { sky: "toString" },
      { pace: -1 },
      { task: 999 },
      { task: -2 },
      { at: "now" },
    ];
    for (const text of [...bad, ...fields.map((f) => JSON.stringify({ ...flight, ...f }))])
      expect(readFlight(memory(text), NOW), String(text)).toBeNull();
  });

  it("lives without storage", () => {
    const store = { getItem: refuse, setItem: refuse };
    expect(() => keepFlight(store, flight)).not.toThrow();
    expect(readFlight(store, NOW)).toBeNull();
    expect(readFlight(undefined, NOW)).toBeNull();
  });

  it("goes on clear of the ground and the roofs", () => {
    expect(clearOf(310, 20)).toBe(310);
    expect(clearOf(12, 10)).toBe(70);
    expect(clearOf(200, 381)).toBe(441);
  });
});

it("knows when one was turned round at the end of the map", () => {
  expect(turnedBack(19_901, 500, 20_199, 500)).toBe(true);
  expect(turnedBack(-300, -19_890, -300, -20_190)).toBe(true);
  // Flying on, and a journey by the map.
  expect(turnedBack(20_190, 500, 20_199, 500)).toBe(false);
  expect(turnedBack(9100, -9000, 20_190, 500)).toBe(false);
});
