/**
 * A case is a BPMN 2.0 file. What the game needs beyond BPMN (what a task gives, which lines are loose)
 * stands in attributes of the namespace `happy`, so any BPMN tool opens and keeps it.
 */
export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

export type Kind =
  | "start"
  | "end"
  | "task"
  | "xor"
  | "and"
  | "throw"
  | "catch"
  | "boundary"
  | "sub";
export type EventKind = "message" | "signal" | "timer" | "error";

export interface Node {
  id: string;
  kind: Kind;
  event: EventKind | null;
  /** The task's type: user, service, send, manual and so on. */
  marker: string;
  name: string;
  /** What is told on arrival. */
  text: string;
  box: Box;
  label: Box | null;
  pool: string;
  /** The subprocess it is in. */
  scope: string | null;
  /** The subprocess a boundary event sits on. */
  host: string | null;
  signal: string;
  /** Beats until a timer goes off. */
  beats: number;
  /** A task without what it needs does nothing; an end is the wrong one. */
  needs: string[];
  gives: string[];
  takes: string[];
  /** What a message carries, if it is there. */
  sends: string[];
  good: string;
  bad: string;
  loose: boolean;
  /** What stands there, if not what its type says: see world/props.ts. */
  scene: string;
}

export interface Term {
  item: string;
  has: boolean;
}

export interface Flow {
  id: string;
  from: string;
  to: string;
  name: string;
  when: Term[] | null;
  /** The gateway's default. */
  fallback: boolean;
  loose: boolean;
  points: Point[];
}

export interface Wire {
  id: string;
  from: string;
  to: string;
  points: Point[];
}

export interface Pool {
  id: string;
  name: string;
  box: Box | null;
}

export interface Case {
  /** The player's pool; pools of others follow. */
  pool: string;
  name: string;
  story: string;
  since: string;
  hints: string[];
  /** Lines that may be changed at the same time. */
  ink: number;
  /** Beats of the happy path. */
  par: number;
  start: string;
  pools: Pool[];
  nodes: Map<string, Node>;
  flows: Map<string, Flow>;
  wires: Wire[];
}

const KINDS: Record<string, Kind> = {
  startEvent: "start",
  endEvent: "end",
  exclusiveGateway: "xor",
  parallelGateway: "and",
  intermediateThrowEvent: "throw",
  intermediateCatchEvent: "catch",
  boundaryEvent: "boundary",
  subProcess: "sub",
};
const NOWHERE: Box = { x: 0, y: 0, w: 0, h: 0 };

const kids = (of: Element, name: string): Element[] =>
  [...of.children].filter((e) => e.localName === name);
const all = (of: Document, name: string): Element[] =>
  [...of.querySelectorAll("*")].filter((e) => e.localName === name);
const attr = (of: Element, name: string): string => of.getAttribute(name) ?? "";
const words = (of: Element, name: string): string[] =>
  attr(of, `happy:${name}`).split(/\s+/).filter(Boolean);
const number = (of: Element, name: string): number => Number(attr(of, name)) || 0;
const text = (of: Element): string =>
  (kids(of, "documentation")[0]?.textContent ?? "").replaceAll(/\s+/g, " ").trim();
const boundsOf = (of: Element | undefined): Box | null =>
  of
    ? { x: number(of, "x"), y: number(of, "y"), w: number(of, "width"), h: number(of, "height") }
    : null;

/** A condition in FEEL, as far as the cases need it: things joined by `and`, each maybe in `not()`. */
function readCondition(source: string): Term[] {
  return source
    .trim()
    .replace(/^=/, "")
    .split(/\band\b/)
    .map((part) => {
      const [, not, item] = /^\s*(not\()?\s*([\w-]+)\s*\)?\s*$/.exec(part) ?? [];
      if (!item) throw new Error(`Cannot read the condition "${source}"`);
      return { item, has: !not };
    });
}

export function readCase(xml: string): Case {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const processes = all(doc, "process");
  const main = processes[0];
  if (!main || all(doc, "parsererror").length) throw new Error("This is no BPMN file");

  const shapes = new Map(all(doc, "BPMNShape").map((e) => [attr(e, "bpmnElement"), e]));
  const edges = new Map(
    all(doc, "BPMNEdge").map((e) => [
      attr(e, "bpmnElement"),
      kids(e, "waypoint").map((p) => ({ x: number(p, "x"), y: number(p, "y") })),
    ]),
  );
  const boxOf = (id: string): Box | null => {
    const shape = shapes.get(id);
    return shape ? boundsOf(kids(shape, "Bounds")[0]) : null;
  };
  const labelOf = (id: string): Box | null => {
    const label = shapes.get(id) && kids(shapes.get(id)!, "BPMNLabel")[0];
    return label ? boundsOf(kids(label, "Bounds")[0]) : null;
  };

  const nodes = new Map<string, Node>();
  const flows = new Map<string, Flow>();
  const defaults = new Set<string>();

  const readInside = (of: Element, pool: string, scope: string | null): void => {
    for (const e of of.children) {
      const id = attr(e, "id");
      if (e.localName === "sequenceFlow") {
        const when = kids(e, "conditionExpression")[0]?.textContent;
        flows.set(id, {
          id,
          from: attr(e, "sourceRef"),
          to: attr(e, "targetRef"),
          name: attr(e, "name"),
          when: when ? readCondition(when) : null,
          fallback: false,
          loose: attr(e, "happy:loose") === "true",
          points: edges.get(id) ?? [],
        });
        continue;
      }
      const task = /^(\w*?)Task$|^task$/.exec(e.localName);
      const kind = task ? "task" : KINDS[e.localName];
      if (!kind) continue;
      if (e.hasAttribute("default")) defaults.add(attr(e, "default"));
      const definition = [...e.children].find((c) => c.localName.endsWith("EventDefinition"));
      nodes.set(id, {
        id,
        kind,
        event: (definition?.localName.replace("EventDefinition", "") as EventKind) ?? null,
        marker: task?.[1] ?? "",
        name: attr(e, "name"),
        text: text(e),
        box: boxOf(id) ?? NOWHERE,
        label: labelOf(id),
        pool,
        scope,
        host: e.getAttribute("attachedToRef"),
        signal: (definition && attr(definition, "signalRef")) ?? "",
        beats: number(e, "happy:beats"),
        needs: words(e, "needs"),
        gives: words(e, "gives"),
        takes: words(e, "takes"),
        sends: words(e, "sends"),
        good: attr(e, "happy:good"),
        bad: attr(e, "happy:bad"),
        loose: attr(e, "happy:loose") === "true",
        scene: attr(e, "happy:scene"),
      });
      if (kind === "sub") readInside(e, pool, id);
    }
  };
  for (const process of processes) readInside(process, attr(process, "id"), null);
  for (const id of defaults) {
    const flow = flows.get(id);
    if (flow) flow.fallback = true;
  }

  const wires = all(doc, "messageFlow").map((e) => {
    const id = attr(e, "id");
    return {
      id,
      from: attr(e, "sourceRef"),
      to: attr(e, "targetRef"),
      points: edges.get(id) ?? [],
    };
  });
  for (const { id, from, to } of [...flows.values(), ...wires])
    for (const end of [from, to])
      if (!nodes.has(end)) throw new Error(`"${id}" leads to "${end}", which is not there`);

  const pool = attr(main, "id");
  const start = [...nodes.values()].find((n) => n.kind === "start" && n.pool === pool && !n.scope);
  if (!start) throw new Error("The process has no start event");
  const participants = all(doc, "participant");
  return {
    pool,
    name: attr(main, "name"),
    story: text(main),
    since: attr(main, "happy:since"),
    hints: [1, 2, 3].map((n) => attr(main, `happy:hint${n}`)).filter(Boolean),
    ink: number(main, "happy:ink"),
    par: number(main, "happy:par"),
    start: start.id,
    pools: processes.map((e) => {
      const id = attr(e, "id");
      const drawn = participants.find((p) => attr(p, "processRef") === id);
      return {
        id,
        name: drawn ? attr(drawn, "name") : attr(e, "name"),
        box: drawn ? boxOf(attr(drawn, "id")) : null,
      };
    }),
    nodes,
    flows,
    wires,
  };
}
