import { ITEMS, Reason } from "@vektor/wayleave-wasm";
import { describe, expect, test } from "vite-plus/test";
import { moodWord, REASONS } from "./reasons";

describe("reasons", () => {
  test("every code of the sim has two sentences and somewhere to go", () => {
    for (const [name, code] of Object.entries(Reason)) {
      if (code === Reason.none) continue;
      const reason = REASONS[code];
      expect(reason, name).toBeDefined();
      for (const s of [reason!.good, reason!.bad]) expect(s, name).toMatch(/[.!]$/);
      const { to } = reason!;
      if ("tool" in to && to.tool.do === "place") expect(ITEMS[to.tool.item], name).toBeDefined();
      expect(reason!.button.length, name).toBeGreaterThan(0);
    }
  });
  test("mood in a word", () => {
    expect([80, 50, 10].map(moodWord)).toEqual(["Happy", "So-so", "Unhappy"]);
  });
});
