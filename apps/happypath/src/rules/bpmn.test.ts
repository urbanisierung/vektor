import { expect, test } from "vite-plus/test";
import { readCase } from "./bpmn";
import { caseOf, flow } from "./fixture";

test("reads nodes, what they do, and the flows between them", () => {
  const c = caseOf(
    `<bpmn:documentation>Once.</bpmn:documentation>
     <bpmn:startEvent id="s"/>
     <bpmn:userTask id="t" name="Read" happy:gives="letter" happy:takes="stamp"><bpmn:documentation>Dear Ida</bpmn:documentation></bpmn:userTask>
     <bpmn:exclusiveGateway id="g" default="f3" happy:loose="true"/>
     <bpmn:endEvent id="e" happy:needs="letter stamp"/>
     ${flow("f1", "s", "t")}${flow("f2", "t", "g", 'happy:loose="true"')}
     ${flow("f3", "g", "t")}${flow("f4", "g", "e", 'name="yes"', "letter and not(stamp)")}`,
    'happy:ink="2" happy:par="7"',
  );
  expect(c).toMatchObject({ name: "Test", story: "Once.", ink: 2, par: 7, start: "s" });
  expect(c.nodes.get("t")).toMatchObject({
    kind: "task",
    marker: "user",
    name: "Read",
    text: "Dear Ida",
    gives: ["letter"],
    takes: ["stamp"],
    pool: "you",
    scope: null,
  });
  expect(c.nodes.get("g")).toMatchObject({ kind: "xor", loose: true });
  expect(c.nodes.get("e")).toMatchObject({ kind: "end", needs: ["letter", "stamp"] });
  expect(c.flows.get("f2")).toMatchObject({ from: "t", to: "g", loose: true, when: null });
  expect(c.flows.get("f3")).toMatchObject({ fallback: true });
  expect(c.flows.get("f4")?.when).toEqual([
    { item: "letter", has: true },
    { item: "stamp", has: false },
  ]);
});

test("reads events, a subprocess with its boundary, and shapes", () => {
  const c = caseOf(
    `<bpmn:startEvent id="s"/>
     <bpmn:subProcess id="sub" name="Archive">
       <bpmn:startEvent id="is"/><bpmn:endEvent id="ie"><bpmn:errorEventDefinition/></bpmn:endEvent>
       ${flow("i1", "is", "ie")}
     </bpmn:subProcess>
     <bpmn:boundaryEvent id="b" attachedToRef="sub" happy:beats="4"><bpmn:timerEventDefinition/></bpmn:boundaryEvent>
     <bpmn:intermediateThrowEvent id="th"><bpmn:signalEventDefinition signalRef="bell"/></bpmn:intermediateThrowEvent>
     <bpmn:intermediateCatchEvent id="ca"><bpmn:messageEventDefinition/></bpmn:intermediateCatchEvent>
     ${flow("f1", "s", "sub")}`,
    "",
    `<bpmndi:BPMNDiagram xmlns:bpmndi="b" xmlns:dc="c" xmlns:di="d"><bpmndi:BPMNPlane>
      <bpmndi:BPMNShape bpmnElement="sub"><dc:Bounds x="1" y="2" width="30" height="40"/></bpmndi:BPMNShape>
      <bpmndi:BPMNEdge bpmnElement="f1"><di:waypoint x="5" y="6"/><di:waypoint x="7" y="8"/></bpmndi:BPMNEdge>
     </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>`,
  );
  expect(c.nodes.get("sub")).toMatchObject({ kind: "sub", box: { x: 1, y: 2, w: 30, h: 40 } });
  expect(c.nodes.get("ie")).toMatchObject({ kind: "end", event: "error", scope: "sub" });
  expect(c.nodes.get("b")).toMatchObject({
    kind: "boundary",
    event: "timer",
    host: "sub",
    beats: 4,
  });
  expect(c.nodes.get("th")).toMatchObject({ kind: "throw", event: "signal", signal: "bell" });
  expect(c.nodes.get("ca")).toMatchObject({ kind: "catch", event: "message" });
  expect(c.flows.get("i1")?.from).toBe("is");
  expect(c.flows.get("f1")?.points).toEqual([
    { x: 5, y: 6 },
    { x: 7, y: 8 },
  ]);
});

test("says what is wrong with a file", () => {
  expect(() => readCase("<a>")).toThrow();
  expect(() => caseOf(`<bpmn:startEvent id="s"/>${flow("f", "s", "nowhere")}`)).toThrow("nowhere");
  expect(() => caseOf(`<bpmn:task id="t"/>`)).toThrow("start event");
});
