import { expect, test, vi } from "vite-plus/test";
import { createTrouble, report } from "./trouble";

test("the first error opens the box, further ones are written into it, repeats are not", () => {
  const write = vi.fn();
  const open = vi.fn(() => write);
  const trouble = createTrouble(true, open);
  trouble.add("a");
  trouble.add("a");
  trouble.add("b");
  expect(open).toHaveBeenCalledTimes(1);
  expect(write).toHaveBeenCalledTimes(1);
  expect(trouble.messages).toEqual(["a", "b"]);
});

test("an error every frame does not fill the memory", () => {
  const trouble = createTrouble(false);
  for (let i = 0; i < 100; i++) trouble.add(`error ${i}`);
  expect(trouble.messages).toHaveLength(6);
});

test("the report says which browser it was and cuts long shaders", () => {
  const text = report(["x".repeat(5000)], "Safari");
  expect(text.length).toBeLessThan(500);
  expect(text).toContain("Safari");
});

test("of a translated shader only the compiler's words are kept", () => {
  const text = report([`Failed\n${"float x;\n".repeat(900)}a.metal:7: error: no array here\n`], "");
  expect(text).toContain("Failed\na.metal:7: error: no array here");
  expect(text).not.toContain("float x");
});
