import { expect, test } from "vite-plus/test";
import { LESSON } from "./learn";

test("five steps, each said for keys, pad and touch", () => {
  expect(LESSON).toHaveLength(5);
  for (const step of LESSON) {
    for (const said of [step.title, step.keys, step.pad, step.touch]) expect(said).toBeTruthy();
  }
});
