import { USUAL_HELP } from "@vektor/formula-wasm";
import { expect, test } from "vite-plus/test";
import { createStore, medalFor, MEDALS } from "./store";

const memory = (start?: string) => {
  const map = new Map<string, string>(start === undefined ? [] : [["purple-sector", start]]);
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
};

test("defaults, and what was saved comes back", () => {
  const disk = memory();
  const store = createStore(disk);
  expect([store.settings.help, store.settings.camera]).toEqual([USUAL_HELP, "chase"]);
  store.settings.team = 3;
  store.save();
  store.record("spielberg", 70);
  const again = createStore(disk);
  expect(again.settings.team).toBe(3);
  expect(again.best("spielberg")).toBe(70);
});

test("bad data and no storage do no harm", () => {
  for (const bad of ["{", "null", "7", '{"v":99,"settings":{"team":3}}']) {
    expect(createStore(memory(bad)).settings.team).toBe(0);
  }
  const odd = createStore(
    memory(
      '{"v":1,"settings":{"team":99,"number":"x","text":7,"volume":-1,"camera":"sky"},"best":{"spielberg":-3},"champ":{"results":5}}',
    ),
  );
  expect(odd.settings).toMatchObject({ team: 0, number: 7, text: 1, volume: 0.8, camera: "chase" });
  expect(odd.best("spielberg")).toBe(0);
  expect(odd.champ).toBeNull();
  const none = createStore({
    getItem: () => {
      throw new Error("no");
    },
    setItem: () => {
      throw new Error("full");
    },
  });
  none.save();
  expect(none.record("spielberg", 70).best).toBe(true);
});

test("medals by lap time, told once", () => {
  expect(medalFor(0)).toBeNull();
  expect(medalFor(MEDALS.gold)).toBe("gold");
  expect(medalFor(MEDALS.gold + 0.001)).toBe("silver");
  expect(medalFor(MEDALS.bronze + 1)).toBeNull();
  const store = createStore(memory());
  expect(store.record("spielberg", MEDALS.silver)).toEqual({ best: true, medal: "silver" });
  expect(store.record("spielberg", MEDALS.bronze)).toEqual({ best: false, medal: null });
  expect(store.record("spielberg", MEDALS.silver - 0.1)).toEqual({ best: true, medal: null });
});
