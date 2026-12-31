import { beforeEach, expect, test, vi } from "vite-plus/test";
import { Game } from "../core/rules";
import { STORY } from "../core/story";
import { keyGroups, lessonState, lessonSteps } from "./learn";
import { type Counts, noCounts, phrase } from "./play";

vi.mock("@vektor/engine", () => ({}));
vi.mock("@vektor/shell", () => ({ createCoach: () => ({}) }));
vi.mock("../scene", () => ({}));

let counts: Counts;
beforeEach(() => (counts = noCounts()));
const DOES: (keyof Counts)[] = ["walked", "usual", "reveal", "look", "topic", "with", "hint"];

test("each step is over when it is done, and not before", () => {
  const steps = lessonSteps({ counts, talking: false });
  expect(steps.length).toBe(DOES.length);
  steps.forEach((step, i) => {
    step.begin!();
    expect(Number(step.done(0)), step.title).toBe(0);
    counts[DOES[i]!] += 2;
    expect(Number(step.done(0)), step.title).toBe(1);
  });
});
test("a step that is taken again wants to be done again", () => {
  const [, step] = lessonSteps({ counts, talking: false });
  counts.usual = 5;
  step!.begin!();
  expect(Number(step!.done(0))).toBe(0);
});
test("all that the lesson talks about is there", () => {
  const game = new Game(STORY, lessonState());
  for (const id of ["halt", "bell", "toshelves"]) expect(game.here(id), id).toBe(true);
  expect(game.state.bag).toEqual(["jar"]);
  expect(game.hints().length).toBeGreaterThan(0);
  game.act({ verb: "talk", target: "halt", item: "" });
  expect(game.topics("halt").length).toBeGreaterThan(1);
});
test("every key on the page of keys says what it does", () => {
  for (const { rows } of keyGroups()) for (const r of rows) expect(r.what.length).toBeGreaterThan(5);
}); // prettier-ignore
test("says in words what a click would do", () => {
  const game = new Game(STORY, lessonState());
  expect(phrase(game, "talk", "halt")).toBe("Talk to Mr Halt");
  expect(phrase(game, "with", "halt", "jar")).toBe("Give an empty jar to Mr Halt");
  expect(phrase(game, "use", "toshelves")).toBe("The door to the shelves");
});
