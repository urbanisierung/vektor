import { expect, test } from "vite-plus/test";
import type { Beat } from "../core/parse";
import { type Crew, Director, reading } from "./director";

const say = (text: string): Beat => ({ kind: "say", who: "me", text });
const todo = (op: string): Beat => ({ kind: "do", op, args: [] });
function stage(over: Partial<Crew> = {}): { log: string[]; director: Director } {
  const log: string[] = [];
  const director = new Director({
    say: (_, text) => log.push(text),
    quiet: () => log.push("."),
    act: (op) => {
      log.push(`*${op}`);
      return op === "wait" ? 1 : 0;
    },
    done: () => log.push("done"),
    seconds: () => 2,
    ...over,
  });
  return { log, director };
}
test("one line after the other, each as long as it takes", () => {
  const { log, director } = stage();
  director.play([say("a"), todo("set"), say("b")]);
  expect(log).toEqual(["a"]);
  director.update(1.9);
  expect(log).toEqual(["a"]);
  director.update(0.2);
  expect(log).toEqual(["a", ".", "*set", "b"]);
  director.skip();
  expect(log).toEqual(["a", ".", "*set", "b", ".", "done"]);
  expect(director.active).toBe(false);
});
test("nothing that changes the picture is left out when lines are skipped", () => {
  const { log, director } = stage();
  director.play([say("a"), todo("get"), todo("wait"), todo("lose"), say("b"), todo("note")]);
  for (let i = 0; i < 9; i++) director.skip();
  expect(log.filter((x) => x.startsWith("*"))).toEqual(["*get", "*wait", "*lose", "*note"]);
  expect(log.at(-1)).toBe("done");
});
test("waits for a scene to be built, whatever is clicked meanwhile", async () => {
  let built: (() => void) | null = null;
  const { log, director } = stage({
    act: () => new Promise<void>((go) => (built = go)),
  });
  director.play([todo("go"), say("there")]);
  director.skip();
  director.update(100);
  expect(log).toEqual([]);
  expect(director.active).toBe(true);
  built!();
  await Promise.resolve();
  await Promise.resolve();
  expect(log).toEqual(["there"]);
});
test("reads slowly, normally, fast, or waits", () => {
  const text = "one two three four five six seven eight nine ten";
  const times = [0, 1, 2].map((s) => reading(text, s));
  expect(times[0]).toBeGreaterThan(times[1]!);
  expect(times[1]).toBeGreaterThan(times[2]!);
  // 200 words a minute are three seconds for these.
  expect(times[1]).toBeCloseTo(3.9);
  expect(reading(text, 3)).toBe(Infinity);
});
