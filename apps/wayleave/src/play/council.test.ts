import { readFileSync } from "node:fs";
import { loadCity, POLICIES, ROADS } from "@vektor/wayleave-wasm";
import { describe, expect, test } from "vite-plus/test";
import { TOWNS } from "../towns";
import { council, linesOf, minds, pastSeries, POLICY_TEXT, priceOf } from "./council";

const wasm = () =>
  loadCity(readFileSync(new URL(import.meta.resolve("@vektor/wayleave-wasm/sim.wasm"))));

describe("policies", () => {
  test("every policy of the sim has a name and says what it does", () => {
    for (const name of POLICIES) {
      expect(POLICY_TEXT[name].title, name).toBeTruthy();
      expect(POLICY_TEXT[name].gain, name).toMatch(/\.$/);
    }
  });
  test("says who likes it and who minds", () => {
    expect(minds([0, 3, -1, 0, -2])).toEqual({
      likes: ["flats"],
      minds: ["shops", "industry"],
    });
  });
  test("says the price for the people there are", () => {
    expect(priceOf(0.3, 1000)).toBe("Costs 300 a month");
    expect(priceOf(-0.05, 1000)).toBe("Earns 50 a month");
    expect(priceOf(0, 1000)).toBe("Costs nothing");
  });
});

describe("the council's books, from the real sim", () => {
  test("policies, loans and budgets as the sim has them", async () => {
    const city = await wasm();
    city.act({ do: "begin", scenario: 0, map: 1 });
    const facts = city.facts();
    let now = council(city, facts);
    expect(now.policies).toHaveLength(POLICIES.length);
    expect(now.policies.every((p) => !p.on)).toBe(true);
    expect(now.offers).toHaveLength(facts.loans.length);
    expect(now.loans).toEqual([]);
    expect(now.services.map((s) => s.of)).toContain(ROADS);
    city.act({ do: "policy", number: 0, on: true });
    city.act({ do: "borrow", size: 0 });
    city.act({ do: "budget", of: ROADS, percent: 150 });
    now = council(city, facts);
    expect(now.policies[0]!.on).toBe(true);
    expect(now.loans).toHaveLength(1);
    expect(now.services.find((s) => s.of === ROADS)!.percent).toBe(150);
  });
  test("the past has a point a month in each curve", async () => {
    const city = await wasm();
    city.act({ do: "begin", scenario: 0, map: 1 });
    city.act({ do: "speed", speed: 1 });
    for (let i = 0; i < 4000 && city.past().floats.length < 28; i++) city.step();
    const series = pastSeries(city.past().floats);
    expect(series.length).toBeGreaterThan(4);
    for (const s of series) expect(s.values.length).toBe(series[0]!.values.length);
    expect(series[0]!.values.length).toBeGreaterThanOrEqual(2);
  }, 120_000);
});

test("lines of buses and trams are read, changed and taken away", async () => {
  const city = await wasm();
  TOWNS.moving!(city);
  const [tram, bus] = linesOf(city);
  expect([tram!.name, bus!.name]).toEqual(["Tram 1", "Bus 2"]);
  expect([tram!.vehicles, bus!.vehicles]).toEqual([3, 6]);
  expect(bus!.about).toMatch(/^8 stops/);
  const change = (vehicles: number, fare: number) =>
    city.act({ do: "line", line: bus!.id, kind: bus!.kind, vehicles, fare, stops: [] });
  expect(change(4, 2)).toBe(0);
  expect(linesOf(city)[1]).toMatchObject({ id: bus!.id, vehicles: 4, fare: 2 });
  expect(change(0, 2)).toBe(0);
  expect(linesOf(city).map((l) => l.name)).toEqual(["Tram 1"]);
});
