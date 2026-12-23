import { expect, test } from "vite-plus/test";
import { loadSettings } from "./settings";

const stored = (value: object) => loadSettings({ getItem: () => JSON.stringify(value) });

test("opponents and skill are whole numbers in range, else the default", () => {
  expect(stored({})).toMatchObject({ opponents: 5, skill: 1 });
  expect(stored({ opponents: 0, skill: 0 })).toMatchObject({ opponents: 0, skill: 0 });
  expect(stored({ opponents: 7, skill: 2 })).toMatchObject({ opponents: 7, skill: 2 });
  for (const bad of [-1, 8, 1.5, "3", null]) {
    expect(stored({ opponents: bad, skill: bad })).toMatchObject({ opponents: 5, skill: 1 });
  }
});
