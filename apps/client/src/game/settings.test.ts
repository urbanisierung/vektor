import { expect, test } from "vite-plus/test";
import { loadSettings } from "./settings";

const stored = (value: object) => loadSettings({ getItem: () => JSON.stringify(value) });

test("the mode is one of the three, else Infected", () => {
  expect(stored({ mode: 2 }).mode).toBe(2);
  for (const bad of [3, -1, "1"]) expect(stored({ mode: bad }).mode).toBe(0);
});

test("opponents and skill are whole numbers in range, else the default", () => {
  expect(stored({})).toMatchObject({ opponents: 5, skill: 1 });
  expect(stored({ opponents: 0, skill: 0 })).toMatchObject({ opponents: 0, skill: 0 });
  expect(stored({ opponents: 7, skill: 2 })).toMatchObject({ opponents: 7, skill: 2 });
  for (const bad of [-1, 8, 1.5, "3", null]) {
    expect(stored({ opponents: bad, skill: bad })).toMatchObject({ opponents: 5, skill: 1 });
  }
});

test("the phone tier is remembered, an unknown one is not", () => {
  expect(stored({ tier: "phone" }).tier).toBe("phone");
  expect(stored({ tier: "toaster" }).tier).toBe(null);
});
