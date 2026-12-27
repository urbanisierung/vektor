import { expect, it } from "vite-plus/test";
import { type CardSet, PER_ISLAND } from "../cards/set";
import { settle } from "./chart";

const set = (id: string, n: number, asleep = false): CardSet => ({
  id,
  name: id,
  ask: "front",
  cards: Array.from({ length: n }, (_, i) => ({ id: `${i}`, front: `${i}`, back: `${i}` })),
  ...(asleep && { asleep }),
});

it("gives every set as many places as it needs, the nearest first", () => {
  const places = new Map<string, number[]>();
  settle([set("a", 10), set("b", PER_ISLAND + 1)], places);
  expect(places).toEqual(
    new Map([
      ["a", [0]],
      ["b", [1, 2]],
    ]),
  );
});

it("leaves islands where they are when another set goes, and fills the gap later", () => {
  const places = new Map<string, number[]>();
  settle([set("a", 10), set("b", 10), set("c", 10)], places);
  settle([set("a", 10), set("c", 10)], places);
  expect(places.get("c")).toEqual([2]);
  settle([set("a", 10), set("c", 10), set("d", 10)], places);
  expect(places.get("d")).toEqual([1]);
});

it("a sleeping set gives its place away and gets a free one when it wakes", () => {
  const places = new Map<string, number[]>();
  settle([set("a", 10), set("b", 10)], places);
  settle([set("a", 10, true), set("b", 10)], places);
  expect(places.has("a")).toBe(false);
  settle([set("a", 10), set("b", 10)], places);
  expect(places.get("a")).toEqual([0]);
});

it("mends what a broken file says: twice the same place", () => {
  const places = new Map([
    ["a", [3]],
    ["b", [3]],
  ]);
  settle([set("a", 10), set("b", 10)], places);
  expect(places.get("a")).toEqual([3]);
  expect(places.get("b")).toEqual([0]);
});

it("a set that grew keeps its first island", () => {
  const places = new Map([["a", [5]]]);
  settle([set("a", PER_ISLAND * 2)], places);
  expect(places.get("a")).toEqual([5, 0]);
});
