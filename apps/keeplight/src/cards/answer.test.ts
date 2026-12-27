import { expect, test } from "vite-plus/test";
import { check, distance, writable } from "./answer";

test.each([
  ["Station", "station", "good"],
  [" the  bridge. ", "bridge", "good"],
  ["disappear", "to disappear", "good"],
  ["ordinary", "usual, ordinary", "good"],
  ["usual / ordinary", "usual, ordinary", "good"],
  ["usual, odd", "usual, ordinary", "missed"],
  ["memory", "memory (what one keeps)", "good"],
  ["die Brücke", "die Bruecke", "good"],
  ["die Brucke", "die Brücke", "hard"],
  ["der Brücke", "die Brücke", "hard"],
  ["recieve", "receive", "hard"],
  ["cat", "car", "missed"],
  ["", "car", "missed"],
  ["56", "56", "good"],
  ["57", "56", "missed"],
  ["1000", "1,000", "good"],
  ["3.5", "3,5", "good"],
  ["35", "3,5", "missed"],
  ["-4", "−4", "good"],
  ["水", "水", "good"],
  ["火", "水", "missed"],
] as const)("%s for %s is %s", (typed, answer, result) => {
  expect(check(typed, answer)).toBe(result);
});

test("letters swapped are one slip", () => {
  expect(distance("ab", "ba")).toBe(1);
  expect(distance("kitten", "sitting")).toBe(3);
});

test("a sentence is said, not typed", () => {
  expect(writable("Paris")).toBe(true);
  expect(writable("because the earth turns around the sun")).toBe(false);
});
