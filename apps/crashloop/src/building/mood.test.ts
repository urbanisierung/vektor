import { expect, test } from "vite-plus/test";
import { ALWAYS, NIGHT } from "./kit";
import { levelOf } from "./mood";

const burning = (...args: [Parameters<typeof levelOf>[0], boolean?]): number =>
  [0, 1, 2, 3].filter((group) => levelOf(args[0], group, args[1]) > 0).length;

test("moods switch lamps by group", () => {
  expect(burning("day")).toBe(4);
  expect(burning("night")).toBe(4);
  expect(burning("saving")).toBe(1);
  expect(burning("day", true)).toBe(2);
  expect(burning("saving", true)).toBe(1);
  expect(levelOf("saving", ALWAYS, true)).toBe(1);
  expect(levelOf("day", NIGHT)).toBe(0);
  expect(levelOf("saving", NIGHT)).toBe(1);
});
