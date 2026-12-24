import { readFileSync } from "node:fs";
import { loadCity, RoadKind, Service } from "@vektor/wayleave-wasm";
import { describe, expect, test } from "vite-plus/test";
import { lineCards, readLines } from "./lines";

describe("lines", () => {
  test("are read as the sim has them, changed and removed", async () => {
    const city = await loadCity(
      readFileSync(new URL(import.meta.resolve("@vektor/wayleave-wasm/sim.wasm"))),
    );
    city.act({ do: "begin", scenario: 0, map: 1 });
    expect(readLines(city.lines())).toEqual([]);
    // A street somewhere on dry and level land.
    let stops: [number, number][] | null = null;
    for (let z = -600; !stops && z <= 600; z += 100) {
      const curve = [
        [-200, z],
        [0, z],
        [200, z],
      ] as const;
      if (city.act({ do: "road", kind: RoadKind.street, curve }) === 0)
        stops = [
          [-150, z],
          [150, z],
        ];
    }
    expect(stops).not.toBeNull();
    const add = { do: "line", kind: Service.bus, vehicles: 2, fare: 1.5, stops: stops! } as const;
    expect(city.act(add)).toBe(0);
    let [line] = readLines(city.lines());
    expect(line).toMatchObject({ id: 0, kind: Service.bus, vehicles: 2, fare: 1.5 });
    expect(line!.stops).toHaveLength(2);
    const [card] = lineCards(city);
    expect(card!.title).toBe("Bus line 1");
    expect(card!.addCost).toBeGreaterThan(0);
    expect(city.act({ ...add, line: 0, vehicles: 3, stops: [] })).toBe(0);
    [line] = readLines(city.lines());
    expect(line!.vehicles).toBe(3);
    expect(city.act({ ...add, line: 0, vehicles: 0, stops: [] })).toBe(0);
    expect(readLines(city.lines())).toEqual([]);
  });
});
