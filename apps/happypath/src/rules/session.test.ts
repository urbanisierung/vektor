import { expect, test } from "vite-plus/test";
import { caseOf, flow } from "./fixture";
import { change, go, idle, open, type Session, stuck, swap, takeOver, undo } from "./session";

// a rings at once; b needs two steps to the door, then opens a's door with the key.
const CASE = caseOf(
  `<bpmn:startEvent id="s"/><bpmn:exclusiveGateway id="split" happy:loose="true"/>
   <bpmn:intermediateThrowEvent id="bell"><bpmn:signalEventDefinition signalRef="b"/></bpmn:intermediateThrowEvent>
   <bpmn:exclusiveGateway id="door"/>
   <bpmn:task id="walk"/><bpmn:intermediateCatchEvent id="ear"><bpmn:signalEventDefinition signalRef="b"/></bpmn:intermediateCatchEvent>
   <bpmn:task id="key" happy:gives="key"/>
   <bpmn:parallelGateway id="join"/><bpmn:endEvent id="e"/>
   ${flow("f0", "s", "split")}${flow("a1", "split", "bell")}${flow("a2", "bell", "door")}${flow("a3", "door", "join", "", "key")}
   ${flow("b1", "split", "walk")}${flow("b2", "walk", "ear")}${flow("b3", "ear", "key")}${flow("b4", "key", "join")}${flow("f9", "join", "e")}`,
  'happy:ink="1"',
);

function run(from: Session, ...moves: (string | null | "swap")[]): Session {
  let s = from;
  for (const move of moves) s = move === "swap" ? swap(CASE, s) : go(CASE, s, move).session;
  return s;
}
const split = () => run(change(CASE, open(CASE), { turn: "split" }) as Session, "f0");
const where = (s: Session) => s.state.tokens.map((t) => t.at);

test("one twin walks, then time goes back and the other walks beside the recording", () => {
  let s = run(split(), null, "a1", "a2");
  expect(where(s)).toEqual(["door", "split"]);
  s = run(s, "swap");
  expect(where(s)).toEqual(["split", "split"]);
  expect(s.state.beat).toBe(1);
  s = run(s, "b1");
  expect(where(s)).toEqual(["split", "walk"]);
  s = run(s, "b2", "b3");
  expect(where(s)).toEqual(["door", "key"]);
  s = run(s, "b4", "swap");
  // Back at the moment the first recording ended.
  expect(where(s)).toEqual(["door", "key"]);
  s = run(s, "a3");
  expect(where(s)).toEqual(["join"]);
  expect(s.split).toBeNull();
  expect(run(s, "f9").state.over?.good).toBe(true);
});

test("who rings too early has to record again, from any beat", () => {
  let s = run(split(), "a1", "a2", "swap", "b1", "b2");
  expect(idle(CASE, s)).toBe(false);
  expect(stuck(CASE, s)).toBe(true);
  s = takeOver(CASE, s, s.state.tokens[0]!.id, 0);
  expect(where(s)).toEqual(["split", "split"]);
  s = run(s, null, "a1");
  expect(where(s)).toEqual(["bell", "ear"]);
  expect(stuck(CASE, s)).toBe(false);
});

test("waits by itself only while something is still moving", () => {
  let s = run(split(), null, null, "a1", "swap", "b1", "b2");
  expect(where(s)).toEqual(["split", "ear"]);
  expect(idle(CASE, s)).toBe(true);
  s = run(s, null);
  expect(idle(CASE, s)).toBe(false);
});

test("a token nobody comes for is stuck", () => {
  const s = run(open(CASE), "f0", "a1", "a2");
  expect(stuck(CASE, s)).toBe(true);
});

test("undo takes back a step, a swap or a line, and stops at the start", () => {
  const start = open(CASE);
  const drawn = change(CASE, start, { turn: "split" }) as Session;
  expect(undo(run(drawn, "f0"))).toBe(drawn);
  expect(undo(drawn)).toBe(start);
  expect(undo(start)).toBe(start);
});

test("nothing is redrawn while there are two", () => {
  expect(change(CASE, split(), { turn: "split" })).toBeTypeOf("string");
});
