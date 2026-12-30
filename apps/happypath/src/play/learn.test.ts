import { expect, test } from "vite-plus/test";
import { loadCase } from "../cases";
import { change, go, open, type Session, undo } from "../rules/session";
import { keyGroups, lessonSteps } from "./learn";

function sitting() {
  const c = loadCase("letter");
  const g = {
    c,
    session: open(c),
    mapped: false,
    set(session: Session, mapped: boolean) {
      this.session = session;
      this.mapped = mapped;
    },
  };
  const run = (...flows: string[]): void => {
    for (const flow of flows) {
      const { session } = go(c, g.session, flow);
      expect(session, `${flow} is open`).not.toBe(g.session);
      g.session = session;
    }
  };
  const draw = (to: string): void => {
    g.session = change(c, g.session, { flow: "f4", to }) as Session;
  };
  return { g, run, draw, steps: lessonSteps(g) };
}

/** What a player does in every step, in its order. */
const deeds = ({ g, run, draw }: ReturnType<typeof sitting>): (() => void)[] => [
  () => run("f1"),
  () => run("f2"),
  () => (g.session = undo(g.session)),
  () => run("f2", "f3"),
  () => (g.mapped = true),
  () => draw("counter"),
  () => (g.mapped = false),
  () => run("f4"),
  () => run("f6", "f2", "f5", "f7", "f8", "f10"),
];

test("the lesson is the first case, played to its happy end", () => {
  const s = sitting();
  const list = deeds(s);
  expect(s.steps).toHaveLength(list.length);
  for (const [i, step] of s.steps.entries()) {
    const before = s.g.session;
    step.begin?.();
    if (i) expect(s.g.session, `${step.title} goes on from where one is`).toBe(before);
    for (let t = 0; t < 3; t++) expect(Number(step.done(1)), `${step.title} waits`).toBeLessThan(1);
    list[i]!();
    expect(Number(step.done(1)), step.title).toBe(1);
  }
  expect(s.g.session.state.over?.good).toBe(true);
});

test("every step can be begun by itself, after a skip as after a step back", () => {
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8])
    for (const from of [0, 4, 8]) {
      const s = sitting();
      s.steps[from]!.begin?.();
      const step = s.steps[i]!;
      step.begin?.();
      expect(Number(step.done(1)), `${step.title} waits`).toBeLessThan(1);
      deeds(s)[i]!();
      expect(Number(step.done(1)), step.title).toBe(1);
    }
});

test("a line at the wrong place does not count", () => {
  const s = sitting();
  s.steps[5]!.begin?.();
  s.draw("carry");
  expect(Number(s.steps[5]!.done(1))).toBeLessThan(1);
});

test("the page names a key, a button of the pad and a finger's way for running", () => {
  const rows = keyGroups().flatMap((group) => group.rows);
  expect(rows.length).toBeGreaterThan(9);
  const run = rows.find((r) => r.what.startsWith("Run"))!;
  expect(run.keys && run.pad && run.touch).toBeTruthy();
});
