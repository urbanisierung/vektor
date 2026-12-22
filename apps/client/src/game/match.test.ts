import { Phase } from "@vektor/sim-wasm";
import { expect, test } from "vite-plus/test";
import { createMatchLog, type Note } from "./match";

const scores = (...s: number[]) => new Uint32Array([0, 0, 0, 0, ...s, 0, 0, 0, 0, 0, 0, 0, 0]);

function log() {
  const notes: Note[] = [];
  const m = createMatchLog((n, slot) => notes.push(`${n}${slot}` as Note));
  return { m, notes };
}

test("joins, leaves and infections come from mask changes", () => {
  const { m, notes } = log();
  m.update(Phase.lobby, 0b001, 0, scores(), 0);
  expect(notes).toEqual([]);
  m.update(Phase.playing, 0b011, 0, scores(), 0);
  m.update(Phase.playing, 0b011, 0b010, scores(), 0);
  m.update(Phase.playing, 0b010, 0b010, scores(), 0);
  expect(notes).toEqual(["join1", "infected1", "left0"]);
});

test("the last victim wins when nobody is left clean", () => {
  const { m } = log();
  m.update(Phase.playing, 0b111, 0b001, scores(30, 1, 1), 0);
  m.update(Phase.playing, 0b111, 0b101, scores(30, 1, 1), 0);
  m.update(Phase.results, 0b111, 0b111, scores(30, 1, 1), 0);
  expect(m.winner).toBe(1);
});

test("a survivor wins when time runs out, the highest score of several", () => {
  const { m } = log();
  m.update(Phase.playing, 0b111, 0b001, scores(50, 3, 9), 0);
  m.update(Phase.results, 0b111, 0b001, scores(50, 3, 9), 0);
  expect(m.winner).toBe(2);
});

test("joining during results knows no winner", () => {
  const { m } = log();
  m.update(Phase.results, 0b11, 0b11, scores(), 0);
  expect(m.winner).toBe(-1);
});

test("a late joiner is not announced as infected and never wins", () => {
  const { m, notes } = log();
  m.update(Phase.playing, 0b011, 0b001, scores(), 0);
  m.update(Phase.playing, 0b111, 0b101, scores(), 0);
  m.update(Phase.results, 0b111, 0b111, scores(), 0);
  expect(notes).toEqual(["join2", "infected1"]);
  expect(m.winner).toBe(1);
});
