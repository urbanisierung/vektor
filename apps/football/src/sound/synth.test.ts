import { describe, expect, it } from "vite-plus/test";
import { recipes } from "./crowd";

describe("recipes", () => {
  it("make finite, audible sound under full scale, the same every time", () => {
    for (const [name, make] of Object.entries(recipes(8000))) {
      const stems = make();
      let peak = 0;
      for (const stem of stems) for (const v of stem) peak = Math.max(peak, Math.abs(v));
      expect(peak, name).toBeGreaterThan(0.3);
      expect(peak, name).toBeLessThanOrEqual(1);
    }
    expect(recipes(8000).kick()).toEqual(recipes(8000).kick());
  }, 60_000);
});
