import { expect, test } from "vite-plus/test";
import { caseOf, flow } from "./fixture";
import { begin, doors, inkLeft, redraw, type State, step } from "./play";
import type { Case } from "./bpmn";

const at = (s: State): string[] => s.tokens.map((t) => t.at);
/** Walks flows one beat each; every token but the first waits. */
function walk(c: Case, s: State, ...ids: string[]): State {
  let now = s;
  for (const id of ids) now = step(c, now, { [now.tokens[0]!.id]: id }).state;
  return now;
}
const openOf = (c: Case, s: State, n = 0): string[] =>
  doors(c, s, s.tokens[n]!)
    .filter((d) => d.open)
    .map((d) => d.flow.id);

const LETTER = caseOf(
  `<bpmn:startEvent id="s"/><bpmn:task id="read" happy:gives="letter"/>
   <bpmn:exclusiveGateway id="g" default="no"/><bpmn:task id="back"/><bpmn:task id="desk" happy:needs="letter" happy:gives="stamp"/>
   <bpmn:endEvent id="e" happy:needs="stamp" happy:good="Yes." happy:bad="No."/>
   ${flow("a", "s", "read")}${flow("b", "read", "g")}${flow("no", "g", "back")}
   ${flow("yes", "g", "e", "", "stamp")}${flow("loop", "back", "read", 'happy:loose="true"')}${flow("d", "desk", "g", 'happy:loose="true"')}`,
  'happy:ink="1"',
);

test("a door opens for what the token carries, the default only when no other does", () => {
  let s = walk(LETTER, begin(LETTER), "a", "b");
  expect(s.bag["you"]).toEqual(["letter"]);
  expect(openOf(LETTER, s)).toEqual(["no"]);
  s = { ...s, bag: { you: ["letter", "stamp"] } };
  expect(openOf(LETTER, s)).toEqual(["yes"]);
});

test("a closed door is not walked through", () => {
  const s = walk(LETTER, begin(LETTER), "a", "b");
  expect(at(walk(LETTER, s, "yes"))).toEqual(["g"]);
});

test("a redrawn flow leads elsewhere, costs ink, and gives it back", () => {
  let s = walk(LETTER, begin(LETTER), "a", "b", "no");
  s = redraw(LETTER, s, { flow: "loop", to: "desk" }) as State;
  expect(inkLeft(LETTER, s)).toBe(0);
  expect(redraw(LETTER, s, { flow: "d", to: "e" })).toMatch(/ink/);
  const back = redraw(LETTER, s, { flow: "loop", to: "read" }) as State;
  expect(inkLeft(LETTER, back)).toBe(1);
  s = walk(LETTER, s, "loop", "d", "yes");
  expect(s.over).toEqual({ node: "e", good: true, text: "Yes." });
});

test("an end without what it needs is the wrong end", () => {
  let s = walk(LETTER, begin(LETTER), "a", "b", "no");
  s = redraw(LETTER, s, { flow: "loop", to: "e" }) as State;
  expect(walk(LETTER, s, "loop").over).toEqual({ node: "e", good: false, text: "No." });
});

test("only loose flows can be redrawn, and only to where BPMN lets them go", () => {
  const s = begin(LETTER);
  expect(redraw(LETTER, s, { flow: "a", to: "e" })).toMatch(/sealed/);
  expect(redraw(LETTER, s, { flow: "loop", to: "s" })).toMatch(/start/i);
  expect(redraw(LETTER, s, { flow: "loop", to: "back" })).toMatch(/itself/);
});

const ARCHIVE = caseOf(
  `<bpmn:startEvent id="s"/>
   <bpmn:subProcess id="sub"><bpmn:startEvent id="is"/><bpmn:task id="one"/><bpmn:task id="two" happy:gives="tape"/>
     <bpmn:endEvent id="ie"/><bpmn:endEvent id="alarm"><bpmn:errorEventDefinition/></bpmn:endEvent>
     ${flow("i1", "is", "one")}${flow("i2", "one", "two")}${flow("i3", "two", "ie")}${flow("i4", "one", "alarm")}</bpmn:subProcess>
   <bpmn:boundaryEvent id="clock" attachedToRef="sub" happy:beats="3"><bpmn:timerEventDefinition/></bpmn:boundaryEvent>
   <bpmn:boundaryEvent id="caught" attachedToRef="sub"><bpmn:errorEventDefinition/></bpmn:boundaryEvent>
   <bpmn:task id="out"/><bpmn:task id="done"/>
   ${flow("f1", "s", "sub")}${flow("f2", "sub", "done")}${flow("f3", "clock", "out", 'happy:loose="true"')}${flow("f4", "caught", "out")}`,
  'happy:ink="1"',
);

test("a subprocess is entered at its start and left from its end", () => {
  let s = walk(ARCHIVE, begin(ARCHIVE), "f1");
  expect(at(s)).toEqual(["is"]);
  s = walk(ARCHIVE, s, "i1", "i2", "i3");
  expect(at(s)).toEqual(["ie"]);
  expect(at(walk(ARCHIVE, s, "f2"))).toEqual(["done"]);
});

test("the clock throws out whoever is still inside, waiting counts", () => {
  let s = walk(ARCHIVE, begin(ARCHIVE), "f1", "i1");
  expect(s.tokens[0]!.clock).toBe(2);
  s = step(ARCHIVE, s, {}).state;
  const last = step(ARCHIVE, s, { [s.tokens[0]!.id]: "i2" });
  expect(at(last.state)).toEqual(["clock"]);
  expect(last.state.tokens[0]!.clock).toBeNull();
  expect(last.state.bag["you"]).toEqual(["tape"]);
  expect(last.events).toContainEqual({
    type: "snatch",
    token: s.tokens[0]!.id,
    from: "two",
    to: "clock",
  });
});

test("an error is caught at the boundary", () => {
  expect(at(walk(ARCHIVE, begin(ARCHIVE), "f1", "i1", "i4"))).toEqual(["caught"]);
});

test("flows do not cross the border of a subprocess", () => {
  expect(redraw(ARCHIVE, begin(ARCHIVE), { flow: "f3", to: "two" })).toMatch(/subprocess/);
  expect(redraw(ARCHIVE, begin(ARCHIVE), { flow: "f3", to: "sub" })).toBeTypeOf("object");
});

const TWINS = caseOf(
  `<bpmn:startEvent id="s"/><bpmn:exclusiveGateway id="split" happy:loose="true"/>
   <bpmn:intermediateThrowEvent id="bell"><bpmn:signalEventDefinition signalRef="b"/></bpmn:intermediateThrowEvent>
   <bpmn:intermediateCatchEvent id="ear"><bpmn:signalEventDefinition signalRef="b"/></bpmn:intermediateCatchEvent>
   <bpmn:parallelGateway id="join"/><bpmn:endEvent id="e"/>
   ${flow("f0", "s", "split")}${flow("a1", "split", "bell")}${flow("a2", "bell", "join")}
   ${flow("b1", "split", "ear")}${flow("b2", "ear", "join")}${flow("f9", "join", "e")}`,
  'happy:ink="1"',
);

test("a loose gateway can be turned; the parallel one splits the token", () => {
  let s = redraw(TWINS, begin(TWINS), { turn: "split" }) as State;
  expect(inkLeft(TWINS, s)).toBe(0);
  s = walk(TWINS, s, "f0");
  expect(at(s)).toEqual(["split", "split"]);
  expect(openOf(TWINS, s, 0)).toEqual(["a1"]);
  expect(openOf(TWINS, s, 1)).toEqual(["b1"]);
});

test("a signal is heard only by who stands there, the join opens for both", () => {
  let s = walk(TWINS, redraw(TWINS, begin(TWINS), { turn: "split" }) as State, "f0");
  const [a, b] = s.tokens.map((t) => t.id) as [string, string];
  const early = step(TWINS, step(TWINS, s, { [a]: "a1" }).state, { [b]: "b1" }).state;
  expect(openOf(TWINS, early, 1)).toEqual([]);
  s = step(TWINS, s, { [a]: "a1", [b]: "b1" }).state;
  expect(openOf(TWINS, s, 1)).toEqual(["b2"]);
  s = step(TWINS, s, { [a]: "a2" }).state;
  expect(openOf(TWINS, s, 0)).toEqual([]);
  s = step(TWINS, s, { [b]: "b2" }).state;
  expect(at(s)).toEqual(["join"]);
  expect(walk(TWINS, s, "f9").over?.good).toBe(true);
});

test("one token at a parallel join waits for ever", () => {
  const s = walk(TWINS, begin(TWINS), "f0", "a1", "a2");
  expect(at(s)).toEqual(["join"]);
  expect(openOf(TWINS, s)).toEqual([]);
});

const DOG = caseOf(
  `<bpmn:startEvent id="s"/><bpmn:task id="pack" happy:gives="sausage"/>
   <bpmn:intermediateThrowEvent id="call" happy:sends="sausage whistle"><bpmn:messageEventDefinition/></bpmn:intermediateThrowEvent>
   <bpmn:intermediateCatchEvent id="answer"><bpmn:messageEventDefinition/></bpmn:intermediateCatchEvent>
   <bpmn:endEvent id="e" happy:needs="dog"/>
   ${flow("f1", "s", "pack")}${flow("f2", "pack", "call", 'happy:loose="true"')}${flow("f3", "call", "answer")}${flow("f4", "answer", "e")}`,
  "",
  `<bpmn:process id="dog"><bpmn:startEvent id="ds"><bpmn:messageEventDefinition/></bpmn:startEvent>
   <bpmn:exclusiveGateway id="dg" default="d3"/><bpmn:task id="come" happy:gives="dog"/>
   <bpmn:endEvent id="woof" happy:sends="dog"><bpmn:messageEventDefinition/></bpmn:endEvent>
   ${flow("d1", "ds", "dg")}${flow("d2", "dg", "come", "", "sausage")}${flow("d3", "dg", "woof")}${flow("d4", "come", "woof")}</bpmn:process>
   <bpmn:collaboration id="c"><bpmn:participant id="p1" processRef="you"/><bpmn:participant id="p2" name="Dog" processRef="dog"/>
   <bpmn:messageFlow id="m1" sourceRef="call" targetRef="ds"/><bpmn:messageFlow id="m2" sourceRef="woof" targetRef="answer"/></bpmn:collaboration>`,
);

test("a message takes things to another pool, which acts by itself and answers", () => {
  let s = walk(DOG, begin(DOG), "f1", "f2");
  expect(s.bag).toEqual({ you: [], dog: ["sausage"] });
  expect(s.others.map((t) => t.at)).toEqual(["ds"]);
  s = walk(DOG, s, "f3");
  expect(openOf(DOG, s)).toEqual([]);
  s = step(DOG, step(DOG, s, {}).state, {}).state;
  expect(s.others).toEqual([]);
  expect(s.bag["you"]).toEqual(["dog"]);
  expect(walk(DOG, s, "f4").over?.good).toBe(true);
});

test("sequence flows stay in their pool", () => {
  expect(redraw(DOG, begin(DOG), { flow: "f2", to: "come" })).toMatch(/pool/);
});
