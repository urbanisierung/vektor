import { readFileSync } from "node:fs";
import { loadCity, RoadKind, Zone } from "@vektor/wayleave-wasm";
import { describe, expect, it } from "vite-plus/test";
import { TALES } from "../../story";
import { createFollower, HELP_AFTER } from "./follow";
import { landKey, take, put } from "./handoff";
import { loadMedals, medalOf, recordMedal } from "./medals";
import { fill, goalText, isLocked, readKit, readTale, sentenceOf } from "./read";

const load = () =>
  loadCity(
    readFileSync(new URL("../../../../../packages/wayleave-wasm/dist/sim.wasm", import.meta.url)),
  );

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

describe("the tale, as the sim tells it", () => {
  it("reads First Street", async () => {
    const city = await load();
    city.act({ do: "begin", scenario: 1 });
    const tale = readTale(city.tale());
    expect(tale.number).toBe(1);
    expect(tale.ended).toBe(0);
    expect(tale.step).toBe(0);
    expect(tale.steps).toBe(TALES[1]!.steps.length);
    expect(tale.stepPlace?.radius).toBeGreaterThan(0);
    expect(tale.goals).toHaveLength(TALES[1]!.goals.length);
    expect(tale.goals[0]!.want[2]).toBe(1500);
    expect(tale.question).toBeNull();
    expect(tale.said).toEqual([]);
  });

  it("knows what every scenario has, and every one has its texts", async () => {
    const city = await load();
    for (let n = 1; n <= 10; n++) {
      const kit = readKit(city.kit(n));
      const texts = TALES[n]!;
      expect([kit.steps, kit.goals, kit.events, kit.questions]).toEqual([
        texts.steps.length,
        texts.goals.length,
        texts.events.length,
        texts.questions.length,
      ]);
      expect(kit.map).toBeGreaterThan(0);
    }
  });

  it("says what is locked, by the same bits as the sim", async () => {
    const city = await load();
    let seen = 0;
    for (let n = 1; n <= 10; n++) {
      city.act({ do: "begin", scenario: n });
      const { locks } = readTale(city.tale());
      for (const zone of Object.values(Zone).slice(1)) {
        const fault = city.preview({ do: "zone", zone, radius: 8, places: [[0, 0]] }).fault;
        expect(isLocked(locks, { do: "zone", zone })).toBe(fault === 10);
        seen += Number(fault === 10);
      }
      for (let item = 0; item < 40; item++) {
        const fault = city.preview({ do: "place", item, at: [0, 0] }).fault;
        expect(isLocked(locks, { do: "place", item })).toBe(fault === 10);
        seen += Number(fault === 10);
      }
      const road = city.preview({
        do: "road",
        kind: RoadKind.avenue,
        curve: [
          [0, 0],
          [50, 0],
          [100, 0],
        ],
      }).fault;
      expect(isLocked(locks, { do: "road", kind: RoadKind.avenue })).toBe(road === 10);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("fills the numbers of a goal", () => {
    expect(fill("{now} of {want} people", 1234.4, 2500)).toBe("1,234 of 2,500 people");
    expect(fill("{now}", -0, 0)).toBe("0");
    const goal = { most: true, want: [30, 20, 10], medal: 1, now: 25.2, by: 0, hold: 30 };
    expect(goalText(goal, "At most {want}, now {now}")).toBe("At most 20, now 25");
  });

  it("has a sentence for every fault", () => {
    for (let fault = 1; fault <= 11; fault++) expect(sentenceOf(fault, 500)).not.toBe("");
    expect(sentenceOf(11, 500)).toContain("500");
    expect(sentenceOf(11, 0)).not.toContain(" 0");
  });
});

const tale = (over: object) => ({
  number: 1,
  ended: 0,
  medal: 0,
  step: 0,
  said: [] as { event: number; day: number }[],
  goals: [] as { lasting: boolean }[],
  ...over,
});

describe("following the tale", () => {
  it("tells each event once, also when the same one comes again", () => {
    const follow = createFollower();
    expect(follow.step(tale({}), 0).events).toEqual([]);
    const said = [{ event: 2, day: 4 }];
    expect(follow.step(tale({ said }), 1).events).toEqual(said);
    expect(follow.step(tale({ said }), 1).events).toEqual([]);
    const again = [...said, { event: 2, day: 34 }];
    expect(follow.step(tale({ said: again }), 1).events).toEqual([{ event: 2, day: 34 }]);
  });

  it("does not repeat what a loaded city had already said or ended", () => {
    const follow = createFollower();
    const first = follow.step(tale({ said: [{ event: 0, day: 1 }], ended: 3 }), 0);
    expect(first.events).toEqual([]);
    expect(first.ending).toBe(0);
    follow.reset();
    follow.step(tale({}), 0);
    expect(follow.step(tale({ ended: 3 }), 1).ending).toBe(3);
    expect(follow.step(tale({ ended: 3 }), 1).ending).toBe(0);
  });

  it("offers help after a while on the same step", () => {
    const follow = createFollower();
    follow.step(tale({}), 0);
    expect(follow.step(tale({}), HELP_AFTER - 1).help).toBe(false);
    expect(follow.step(tale({}), 2).help).toBe(true);
    expect(follow.step(tale({ step: 1 }), 1).help).toBe(false);
  });

  it("counts a medal once it cannot be lost", () => {
    const follow = createFollower();
    expect(follow.step(tale({ medal: 1 }), 0).medal).toBe(1);
    expect(follow.step(tale({ medal: 1, goals: [{ lasting: true }] }), 0).medal).toBe(0);
    expect(follow.step(tale({ ended: 4, goals: [{ lasting: true }] }), 0).medal).toBe(3);
    expect(medalOf(1)).toBe(0);
    expect(medalOf(5)).toBe(0);
  });
});

describe("medals", () => {
  it("keeps the best, and survives rubbish", () => {
    const store = memory();
    recordMedal(2, 2, store);
    recordMedal(2, 1, store);
    recordMedal(3, 0, store);
    expect(loadMedals(store)).toEqual({ 2: 2 });
    store.setItem("wayleave.medals", "[broken");
    expect(loadMedals(store)).toEqual({});
  });
});

describe("handing a city over a reload", () => {
  it("is taken once, byte for byte", () => {
    const store = memory();
    const bytes = new Uint8Array(70_000).map((_, i) => i * 7);
    expect(put({ bytes, name: "A", opening: 2 }, store)).toBe(true);
    expect(take(store)).toEqual({ bytes, name: "A", opening: 2 });
    expect(take(store)).toBeNull();
  });

  it("says so when it cannot be kept", () => {
    const full = {
      ...memory(),
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(put({ bytes: new Uint8Array(1), name: "A", opening: 0 }, full)).toBe(false);
  });

  it("sees another land", async () => {
    const city = await load();
    city.act({ do: "begin", scenario: 0, map: 1 });
    const one = landKey(city);
    city.act({ do: "begin", scenario: 0, map: 1, rich: true });
    expect(landKey(city)).toBe(one);
    city.act({ do: "begin", scenario: 0, map: 5 });
    expect(landKey(city)).not.toBe(one);
  });
});
