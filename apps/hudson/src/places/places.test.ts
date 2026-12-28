import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { addressOf, placeOf } from "./index";
import { KARLSRUHE } from "./karlsruhe";
import { NEW_YORK } from "./new-york";

test("the address says the city; anything else is New York", () => {
  expect(placeOf("?city=karlsruhe")).toBe(KARLSRUHE);
  expect(placeOf("")).toBe(NEW_YORK);
  expect(placeOf("?city=paris")).toBe(NEW_YORK);
  const there = addressOf(KARLSRUHE, "https://x.dev/play/?start=1&aircraft=2");
  expect(there).toBe("https://x.dev/play/?aircraft=2&city=karlsruhe");
  expect(addressOf(NEW_YORK, there)).toBe("https://x.dev/play/?aircraft=2");
});

test("the starts are those of place.rs", () => {
  const source = readFileSync(
    new URL("../../../../crates/hudson/src/place.rs", import.meta.url),
    "utf8",
  );
  const there = [...source.matchAll(/\(Place::(\w+), Vec3::new/g)].map(([, name]) => name);
  for (const place of [NEW_YORK, KARLSRUHE])
    expect(place.starts.map((s) => s.index)).toEqual(
      there.flatMap((name, i) => (name === place.name.replace(" ", "") ? [i] : [])),
    );
});
