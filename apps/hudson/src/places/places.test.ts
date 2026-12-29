import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { addressOf, placeOf, PLACES } from "./index";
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
  const all = source.match(/enum Place \{([^}]*)\}/)![1]!.match(/^ {4}[A-Z]\w+/gm)!;
  const names = all.map((name) => name.trim());
  const there = [...source.matchAll(/\(\s*Place::(\w+),\s*Vec3::new/g)].map(([, name]) => name);
  expect(PLACES.map((p) => p.sim)).toEqual(names.map((_, i) => i));
  for (const place of PLACES)
    expect(place.starts.map((s) => s.index)).toEqual(
      there.flatMap((name, i) => (name === names[place.sim] ? [i] : [])),
    );
});
