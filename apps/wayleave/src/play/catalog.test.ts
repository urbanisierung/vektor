import { ITEMS } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import { GROUPS, kindOf, SHELVES, shelfOf } from "./catalog";

test("everything of the catalogue stands on one shelf, and every shelf has its button", () => {
  const items = SHELVES.flatMap((s) => s.things).flatMap(({ tool }) =>
    tool.do === "place" ? [tool.item] : [],
  );
  expect(items.toSorted((a, b) => a - b)).toEqual(ITEMS.map((_, i) => i));
  const buttons = GROUPS.flatMap((g) => g.offers).flatMap((o) => (o.items ? [o.name] : []));
  expect(buttons).toEqual(SHELVES.map((s) => s.name));
});
test("names", () => {
  expect(kindOf(1, 0)).toBe("Houses");
  expect(kindOf(0, ITEMS.indexOf("railway-station") + 1)).toBe("Railway station");
  expect(kindOf(0, 200)).toBe("Building");
  expect(shelfOf({ do: "place", item: 0 })?.name).toBe("Power");
  expect(shelfOf({ do: "look" })).toBeUndefined();
});
