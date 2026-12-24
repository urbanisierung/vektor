import { Building, type City } from "@vektor/wayleave-wasm";
import { describe, expect, it, vi } from "vite-plus/test";
import { heard, sceneOf } from "./scene";

/** One chunk's buildings, the same for every chunk asked. */
function fake(entries: { zone?: number; item?: number; people?: number }[], height = 5) {
  const words = new Uint32Array(entries.length * Building.words);
  entries.forEach((e, i) => {
    const o = i * Building.words;
    words[o + Building.size] = ((e.zone ?? 0) << 24) | ((e.item ?? 0) << 16);
    words[o + Building.people] = e.people ?? 0;
  });
  return {
    buildings: () => ({ words, floats: new Float32Array(words.buffer) }),
    height: () => height,
  } as unknown as City;
}

describe("sceneOf", () => {
  it("is a quiet green place where nothing stands", () => {
    const s = sceneOf(fake([]), 0, 0, 100, 0);
    expect(s).toMatchObject({
      people: 0,
      industry: 0,
      traffic: 0,
      green: 1,
      water: 0,
      height: 100,
    });
  });
  it("hears people and works in view", () => {
    const s = sceneOf(
      fake([
        { zone: 1, people: 4 },
        { zone: 5, people: 6 << 16 },
      ]),
      0,
      0,
      80,
      0.5,
    );
    expect(s.people).toBe(4 * 9);
    expect(s.industry).toBeGreaterThan(0);
    expect(s.traffic).toBeGreaterThan(0);
    expect(s.rain).toBe(0.5);
  });
  it("hears water where the ground lies under it", () => {
    expect(sceneOf(fake([], -3), 0, 0, 100, 0).water).toBe(1);
  });
});

const acting = (fault: number) => ({ act: vi.fn(() => fault) }) as unknown as City;

describe("heard", () => {
  const zone = { do: "zone", zone: 1, radius: 40, places: [[0, 0]] } as const;

  it("plays what was built and passes the answer on", () => {
    const play = vi.fn();
    const c = acting(0);
    heard(c, play);
    expect(c.act({ do: "place", item: 0, at: [0, 0] })).toBe(0);
    expect(play).toHaveBeenLastCalledWith("build");
    c.act({
      do: "road",
      kind: 0,
      curve: [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
    });
    expect(play).toHaveBeenLastCalledWith("road");
    c.act({ do: "remove", at: [0, 0] });
    expect(play).toHaveBeenLastCalledWith("remove");
  });
  it("refuses aloud, but not a brush over what is zoned already", () => {
    const play = vi.fn();
    const full = acting(9);
    heard(full, play);
    full.act(zone);
    expect(play).not.toHaveBeenCalled();
    const poor = acting(7);
    heard(poor, play);
    poor.act(zone);
    expect(play).toHaveBeenLastCalledWith("refuse");
  });
  it("is silent about tax and speed", () => {
    const play = vi.fn();
    const c = acting(0);
    heard(c, play);
    c.act({ do: "speed", speed: 2 });
    c.act({ do: "tax", zone: 1, percent: 9 });
    expect(play).not.toHaveBeenCalled();
  });
});
