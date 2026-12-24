import { expect, it } from "vite-plus/test";
import { nearWanted } from "./near";

it("fetches close shapes before they show and does not flicker at the border", () => {
  expect(nearWanted(1700, 1600, false)).toBe(true);
  expect(nearWanted(2400, 1600, false)).toBe(false);
  expect(nearWanted(2400, 1600, true)).toBe(true);
  expect(nearWanted(3000, 1600, true)).toBe(false);
});
