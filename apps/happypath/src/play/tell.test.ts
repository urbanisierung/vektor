import { expect, test } from "vite-plus/test";
import { loadCase } from "../cases";
import { change, go, open, type Session } from "../rules/session";
import { tell } from "./tell";

const told = (id: "letter" | "house" | "dog", moves: (string | null)[], start?: Session) => {
  const c = loadCase(id);
  let s = start ?? open(c);
  let line = "";
  for (const move of moves) {
    const { session, events } = go(c, s, move);
    line = tell(c, s, session, events);
    s = session;
  }
  return line;
};

test("tells the text of the place, and what is missing there", () => {
  expect(told("letter", ["f1"])).toMatch(/Ida Maro/);
  const c = loadCase("letter");
  c.flows.get("f1")!.to = "counter";
  const { session, events } = go(c, open(c), "f1");
  expect(tell(c, open(c), session, events)).toMatch(/You lack: the letter\.$/);
});

test("tells of the split and of a bell nobody hears", () => {
  const c = loadCase("house");
  const start = change(c, open(c), { turn: "who" }) as Session;
  expect(told("house", ["f1"], start)).toMatch(/two now/);
  expect(told("house", ["f1", "a1", "a2"], start)).toMatch(/empty hall/);
});

test("tells what the dog does while one waits", () => {
  expect(told("dog", ["f1", "f2", "f4", "f6", "f7", null])).toMatch(/A whistle and no sausage/);
});
