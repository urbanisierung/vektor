import { describe, expect, it } from "vite-plus/test";

import { SIGHTS as OF_KARLSRUHE } from "./karlsruhe/list";
import { SIGHTS as OF_NEW_YORK } from "./list";

describe.each([
  ["New York", OF_NEW_YORK],
  ["Karlsruhe", OF_KARLSRUHE],
] as const)("sights of %s", (_, SIGHTS) => {
  it("has unique kebab-case ids", () => {
    const ids = SIGHTS.map((sight) => sight.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it.each(SIGHTS)("$id is inside the map, told in two sentences and seen from afar", (sight) => {
    const [x, y, z] = sight.view;
    for (const metres of [sight.x, sight.z, x, z]) expect(Math.abs(metres)).toBeLessThan(20480);
    expect(sight.text.match(/[.?](\s|$)/g)).toHaveLength(2);
    expect(sight.text).not.toContain("!");
    expect(sight.text.length).toBeLessThan(260);
    expect(Math.hypot(x - sight.x, y, z - sight.z)).toBeGreaterThan(150);
  });
});
