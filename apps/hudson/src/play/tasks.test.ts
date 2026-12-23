import { Aircraft, Plane, TASKS, TaskState } from "@vektor/hudson-wasm";
import { expect, test } from "vite-plus/test";
import { createProgress } from "./progress";
import { bestText, createOutcome, TASK_TEXTS, taskLine, tasksFor } from "./tasks";

test("every task has a name and one or two plain sentences", () => {
  expect(Object.keys(TASK_TEXTS).toSorted()).toEqual(TASKS.map((t) => t.id).toSorted());
  for (const { id } of TASKS) {
    const { name, about } = TASK_TEXTS[id]!;
    expect(name.length).toBeGreaterThan(3);
    expect(about.match(/[.!?](\s|$)/g)!.length).toBeLessThanOrEqual(2);
    expect(`${name} ${about}`).not.toMatch(/world trade|trade cent|WTC|twin towers|memorial/i);
  }
});

test("tasks are those of the chosen aircraft, with the index the sim knows", () => {
  const heli = tasksFor(Aircraft.heli);
  expect(heli.map((t) => t.id)).toContain("parcel-island");
  expect(heli.map((t) => t.id)).not.toContain("land-jfk");
  for (const t of heli) expect(TASKS[t.index]!.id).toBe(t.id);
});

test("best results and the line in flight", () => {
  expect(bestText(undefined, undefined, undefined)).toBe("");
  expect(bestText(3, 65.4, undefined)).toBe("Gold · 1:05");
  expect(bestText(1, undefined, 72.4)).toBe("Bronze · mark 72");
  expect(taskLine("run", "metric", 1234, 45, 65, 0)).toBe("1.2 km, 045° · 1:05");
  expect(taskLine("errand", "metric", 500, 5, 65, 0.6)).toBe("0.5 km, 005° · hold 60 %");
});

/** As `World.task` names it. */
const index = (id: string): number => 1 + TASKS.findIndex((t) => t.id === id);

test("an end is told and saved once", () => {
  const progress = createProgress({ getItem: () => null, setItem: () => {} });
  const outcome = createOutcome(progress);
  const floats = new Float32Array(80);
  floats.set([1, 0.5, 0.5, 1], Plane.marks);
  const run = index("bridge-run");
  expect(outcome(run, TaskState.running, 0, 10, floats)).toBeNull();
  expect(outcome(run, TaskState.done, 2, 75, floats)).toBe("Silver · 1:15");
  expect(outcome(run, TaskState.done, 2, 75, floats)).toBeNull();
  expect(progress.best("bridge-run")).toBe(75);
  expect(progress.medalOf("bridge-run")).toBe(2);
  const jfk = index("land-jfk");
  outcome(jfk, TaskState.running, 0, 0, floats);
  expect(outcome(jfk, TaskState.done, 3, 100, floats)).toBe("Gold · mark 75");
  expect(progress.mark("land-jfk")).toBe(75);
  outcome(jfk, TaskState.running, 0, 0, floats);
  expect(outcome(jfk, TaskState.failed, 0, 5, floats)).toBe("Try again");
  expect(outcome(0, TaskState.none, 0, 0, floats)).toBeNull();
});
