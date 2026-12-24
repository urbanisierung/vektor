import { expect, test } from "vite-plus/test";
import { settingsSections, tierChoices, tierFrom } from "./menu-layout";

test("a desktop keeps its settings as they were", () => {
  expect(settingsSections(false)).toEqual(["sound", "view", "controls", "picture", "keys"]);
  expect(tierChoices(false)).toEqual(["auto", "low", "medium", "high", "ultra"]);
});

test("a phone has graphics and sound first, no keys, and its own tier", () => {
  expect(settingsSections(true)).toEqual(["picture", "sound", "view", "controls"]);
  expect(tierChoices(true)).toEqual(["auto", "phone"]);
  expect([tierFrom("low", true), tierFrom("phone", true), tierFrom("low", false)]).toEqual([
    null,
    "phone",
    "low",
  ]);
});
