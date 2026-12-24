import { Aircraft } from "@vektor/hudson-wasm";
import { expect, it } from "vite-plus/test";
import { Warning } from "./display";
import { signsFor } from "./hud";

it("says nothing about a stall to a helicopter", () => {
  const all = Warning.stall | Warning.wind | Warning.low;
  expect(signsFor(all, Aircraft.heli)).toBe(Warning.wind | Warning.low);
  expect(signsFor(all, Aircraft.light)).toBe(all);
  expect(signsFor(all, Aircraft.sea)).toBe(all);
});
