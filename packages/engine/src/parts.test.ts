import { expect, test } from "vite-plus/test";
import { loadParts, need, type Part, PARTS } from "./parts";

test("only what is asked for is loaded, and a town brings its land", async () => {
  expect(await loadParts([])).toEqual({});
  expect(Object.keys(await loadParts(["town"])).toSorted()).toEqual(["land", "town"]);
});

test("without a list all parts come, as before there were any", async () => {
  expect(Object.keys(await loadParts()).toSorted()).toEqual([...PARTS].toSorted());
});

test("a part that does not exist is named, also one that every object has", async () => {
  await expect(loadParts(["sea" as Part])).rejects.toThrow('there is no part "sea"');
  await expect(loadParts(["toString" as Part])).rejects.toThrow('there is no part "toString"');
});

test("who calls what was left out is told how to get it", () => {
  expect(() => need(undefined, "crowd", "addCrowd")).toThrow(
    'addCrowd needs the part "crowd": createEngine({ parts: ["crowd", ...] })',
  );
  expect(need(7, "crowd", "addCrowd")).toBe(7);
});
