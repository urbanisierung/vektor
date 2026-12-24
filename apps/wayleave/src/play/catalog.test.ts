import { ITEMS, RoadKind, Shape, Zone } from "@vektor/wayleave-wasm";
import { describe, expect, test } from "vite-plus/test";
import { GROUPS, kindOf } from "./catalog";

const tools = GROUPS.flatMap((g) => g.offers.map((o) => o.tool));
const of = (kind: string, pick: (t: (typeof tools)[number]) => number | undefined) =>
  tools.filter((t) => t.do === kind).map((t) => pick(t)!);

const sorted = (v: number[]) => v.toSorted((a, b) => a - b);

describe("catalogue", () => {
  test("has every road, zone, thing and land tool of the sim, once", () => {
    expect(sorted(of("road", (t) => (t.do === "road" ? t.kind : 0)))).toEqual(
      Object.values(RoadKind),
    );
    expect(sorted(of("zone", (t) => (t.do === "zone" ? t.zone : 0)))).toEqual([1, 2, 3, 4, 5]);
    expect(Zone.industry).toBe(5);
    expect(sorted(of("place", (t) => (t.do === "place" ? t.item : 0)))).toEqual(
      ITEMS.map((_, i) => i),
    );
    expect(of("shape", (t) => (t.do === "shape" ? t.how : 0))).toEqual(Object.values(Shape));
  });
  test("names what stands there", () => {
    expect(kindOf(0, 1 + ITEMS.indexOf("high-school"))).toBe("High school");
    expect(kindOf(Zone.shops, 0)).toBe("Shops");
    expect(kindOf(0, 0)).toBe("Building");
  });
});
