import { expect, test } from "vite-plus/test";
import { EXAMPLE } from "./example";
import { play } from "./testing";

test("the example incident can be played to the end", async () => {
  expect((await play(EXAMPLE.incidents[0]!)).findings).toEqual([]);
});
