/** The rules: how tokens move through a case, one beat at a time. Knows nothing of time or pictures. */
import type { Case, Flow, Node } from "./bpmn";

export interface Token {
  id: string;
  at: string;
  /** The one flow a token born at a parallel split has to take. */
  only: string | null;
  /** Whether what it waits for at a catching event has come. */
  ready: boolean;
  /** Beats left in a subprocess with a timer. */
  clock: number | null;
}

export interface State {
  beat: number;
  /** The player's. */
  tokens: Token[];
  /** Those in other pools: they walk by themselves. */
  others: Token[];
  /** What each pool has. A process shares its data, so twins do, too. */
  bag: Record<string, string[]>;
  /** Redrawn flows and where they lead now. */
  targets: Record<string, string>;
  /** Gateways turned from exclusive to parallel or back. */
  turned: Record<string, true>;
  over: { node: string; good: boolean; text: string } | null;
  /** How many tokens there have been, for their names. */
  born: number;
}

export type Event =
  | { type: "walk"; token: string; flow: string }
  | { type: "arrive"; token: string; node: string }
  | { type: "gain" | "lose"; items: string[]; node: string; pool: string }
  | { type: "message"; wire: string; items: string[] }
  | { type: "signal"; node: string; heard: string[] }
  | { type: "snatch"; token: string; from: string; to: string }
  | { type: "split"; node: string; token: string; tokens: string[] }
  | { type: "join"; node: string; tokens: string[]; token: string }
  | { type: "born"; token: string; node: string }
  | { type: "gone"; token: string; node: string }
  | { type: "over"; node: string; good: boolean };

export interface Door {
  flow: Flow;
  to: string;
  open: boolean;
}

export type Edit = { flow: string; to: string } | { turn: string };

export const targetOf = (state: State, flow: Flow): string => state.targets[flow.id] ?? flow.to;

export const kindOf = (state: State, node: Node): Node["kind"] =>
  state.turned[node.id] ? (node.kind === "xor" ? "and" : "xor") : node.kind;

const out = (c: Case, id: string): Flow[] => [...c.flows.values()].filter((f) => f.from === id);
const into = (c: Case, s: State, id: string): number =>
  [...c.flows.values()].filter((f) => targetOf(s, f) === id).length;
const has = (bag: string[], items: string[]): boolean => items.every((i) => bag.includes(i));

/** Every way on from where the token stands, open or closed. */
export function doors(c: Case, s: State, token: Token): Door[] {
  if (s.over) return [];
  const node = c.nodes.get(token.at)!;
  const kind = kindOf(s, node);
  // The end of a subprocess leads out of it.
  const from = node.kind === "end" && node.scope ? node.scope : node.id;
  let flows = out(c, from);
  if (token.only) flows = flows.filter((f) => f.id === token.only);
  const held =
    (node.kind === "catch" && !token.ready) ||
    (kind === "and" && !token.only && into(c, s, node.id) > 1);
  const bag = s.bag[node.pool] ?? [];
  const list = flows.map((flow) => ({
    flow,
    to: targetOf(s, flow),
    open:
      !held &&
      (token.only !== null || (flow.when ?? []).every((t) => bag.includes(t.item) === t.has)),
  }));
  if (!token.only && list.some((d) => !d.flow.fallback && d.open))
    for (const door of list) if (door.flow.fallback) door.open = false;
  return list;
}

export function begin(c: Case): State {
  return {
    beat: 0,
    tokens: [{ id: "t1", at: c.start, only: null, ready: false, clock: null }],
    others: [],
    bag: Object.fromEntries(c.pools.map((p) => [p.id, []])),
    targets: {},
    turned: {},
    over: null,
    born: 1,
  };
}

/** One beat: every token with an order takes its flow if it is open, everybody else waits. */
export function step(
  c: Case,
  before: State,
  orders: Record<string, string | null>,
): { state: State; events: Event[] } {
  const s: State = {
    ...before,
    beat: before.beat + 1,
    tokens: before.tokens.map((t) => ({ ...t })),
    others: before.others.map((t) => ({ ...t })),
    bag: { ...before.bag },
  };
  const events: Event[] = [];
  const rung: Node[] = [];
  const entered = new Set<Token>();
  if (s.over) return { state: before, events };

  const put = (pool: string, node: string, items: string[]): void => {
    const fresh = items.filter((i) => !s.bag[pool]!.includes(i));
    if (!fresh.length) return;
    s.bag[pool] = [...s.bag[pool]!, ...fresh];
    events.push({ type: "gain", items: fresh, node, pool });
  };
  const drop = (pool: string, node: string, items: string[]): string[] => {
    const gone = items.filter((i) => s.bag[pool]!.includes(i));
    if (gone.length) {
      s.bag[pool] = s.bag[pool]!.filter((i) => !gone.includes(i));
      events.push({ type: "lose", items: gone, node, pool });
    }
    return gone;
  };
  const leave = (token: Token): void => {
    s.tokens = s.tokens.filter((t) => t !== token);
    s.others = s.others.filter((t) => t !== token);
    events.push({ type: "gone", token: token.id, node: token.at });
  };
  const send = (node: Node): void => {
    for (const wire of c.wires.filter((w) => w.from === node.id)) {
      const target = c.nodes.get(wire.to)!;
      const items = drop(node.pool, node.id, node.sends);
      events.push({ type: "message", wire: wire.id, items });
      if (target.kind === "start") {
        s.bag[target.pool] = [...items];
        const token = { id: `t${++s.born}`, at: target.id, only: null, ready: false, clock: null };
        s.others.push(token);
        events.push({ type: "born", token: token.id, node: target.id });
      } else {
        put(target.pool, target.id, items);
        for (const t of [...s.tokens, ...s.others]) if (t.at === target.id) t.ready = true;
      }
    }
  };
  const land = (token: Token, id: string): void => {
    const node = c.nodes.get(id)!;
    token.at = id;
    token.only = null;
    token.ready = false;
    if (!node.scope) token.clock = null;
    if (node.kind === "sub") {
      const inner = [...c.nodes.values()].find((n) => n.scope === id && n.kind === "start")!;
      const timer = [...c.nodes.values()].find((n) => n.host === id && n.event === "timer");
      token.clock = timer?.beats ?? null;
      entered.add(token);
      return land(token, inner.id);
    }
    events.push({ type: "arrive", token: token.id, node: id });
    if (node.kind === "task" && has(s.bag[node.pool]!, node.needs)) {
      drop(node.pool, id, node.takes);
      put(node.pool, id, node.gives);
    }
    if (node.event === "message" && (node.kind === "throw" || node.kind === "end")) send(node);
    if (node.event === "signal" && node.kind === "throw") rung.push(node);
    if (node.kind === "end" && node.scope) {
      token.clock = null;
      if (node.event === "error") {
        const caught = [...c.nodes.values()].find(
          (n) => n.host === node.scope && n.event === "error",
        );
        if (caught) snatch(token, caught.id);
      }
    } else if (node.kind === "end") {
      if (node.pool === c.pool) {
        const good = has(s.bag[c.pool]!, node.needs) && (node.good !== "" || !node.bad);
        s.over = { node: id, good, text: good ? node.good : node.bad };
        events.push({ type: "over", node: id, good });
      } else leave(token);
    } else if (kindOf(s, node) === "and" && into(c, s, id) < 2) split(token, node);
  };
  const snatch = (token: Token, to: string): void => {
    events.push({ type: "snatch", token: token.id, from: token.at, to });
    land(token, to);
  };
  const split = (token: Token, node: Node): void => {
    const ways = out(c, node.id);
    if (ways.length < 2) return;
    const twins = ways.map((f) => ({ ...token, id: `t${++s.born}`, only: f.id }));
    const list = s.tokens.includes(token) ? "tokens" : "others";
    s[list] = s[list].flatMap((t) => (t === token ? twins : [t]));
    events.push({ type: "split", node: node.id, token: token.id, tokens: twins.map((t) => t.id) });
  };

  const inside = new Map(s.tokens.map((t) => [t, t.clock]));
  // Everybody decides by what was so before the beat.
  const moves: [Token, Door][] = [];
  for (const token of s.tokens) {
    const door = doors(c, before, token).find((d) => d.flow.id === orders[token.id] && d.open);
    if (door) moves.push([token, door]);
  }
  for (const token of s.others) {
    const door = doors(c, before, token).find((d) => d.open);
    if (door) moves.push([token, door]);
  }
  for (const [token, door] of moves) {
    if (s.over) break;
    events.push({ type: "walk", token: token.id, flow: door.flow.id });
    land(token, door.to);
  }

  for (const node of rung) {
    const heard = [...s.tokens, ...s.others].filter((t) => {
      const at = c.nodes.get(t.at)!;
      return at.kind === "catch" && at.event === "signal" && at.signal === node.signal;
    });
    for (const t of heard) t.ready = true;
    events.push({ type: "signal", node: node.id, heard: heard.map((t) => t.id) });
  }

  for (const token of s.tokens)
    if (token.clock !== null && inside.get(token) !== null && !entered.has(token)) {
      token.clock--;
      if (token.clock <= 0) {
        const scope = c.nodes.get(token.at)!.scope;
        const timer = [...c.nodes.values()].find((n) => n.host === scope && n.event === "timer")!;
        snatch(token, timer.id);
      }
    }

  for (const node of c.nodes.values()) {
    if (kindOf(s, node) !== "and") continue;
    const needed = into(c, s, node.id);
    const here = s.tokens.filter((t) => t.at === node.id && !t.only);
    if (needed < 2 || here.length < needed) continue;
    const one: Token = { ...here[0]!, id: `t${++s.born}` };
    s.tokens = [...s.tokens.filter((t) => !here.includes(t)), one];
    events.push({ type: "join", node: node.id, tokens: here.map((t) => t.id), token: one.id });
    // Nothing is left to wait for: it goes on by any of the ways.
    const [first] = out(c, node.id);
    one.only = first?.id ?? null;
  }
  return { state: s, events };
}

export const inkLeft = (c: Case, s: State): number =>
  c.ink - Object.keys(s.targets).length - Object.keys(s.turned).length;

/** Why a flow may not lead there, or null. Drawing it where it was is always allowed. */
export function whyNot(c: Case, s: State, flow: Flow, to: string): string | null {
  if (!flow.loose) return "This line is sealed. Only loose ends can be redrawn.";
  if (to === flow.to) return null;
  const node = c.nodes.get(to);
  const from = c.nodes.get(flow.from)!;
  if (!node) return "There is nothing.";
  if (to === flow.from) return "It would lead into itself.";
  if (node.pool !== from.pool)
    return "Sequence flows stay in their pool. Only messages cross over.";
  if (node.scope !== from.scope) return "No flow crosses the border of a subprocess.";
  if (node.kind === "start") return "Nothing leads into a start event.";
  if (node.kind === "boundary") return "A boundary event only starts by itself.";
  if (!(flow.id in s.targets) && inkLeft(c, s) < 1)
    return "No ink left. Put another line back first.";
  return null;
}

/** The state with the change, or why it cannot be. */
export function redraw(c: Case, s: State, edit: Edit): State | string {
  if (s.tokens.length > 1) return "Not while there are two of you.";
  if ("turn" in edit) {
    if (!c.nodes.get(edit.turn)?.loose) return "This gateway is sealed.";
    const { [edit.turn]: was, ...turned } = s.turned;
    if (was) return { ...s, turned };
    if (inkLeft(c, s) < 1) return "No ink left. Put another line back first.";
    return { ...s, turned: { ...turned, [edit.turn]: true } };
  }
  const flow = c.flows.get(edit.flow)!;
  const reason = whyNot(c, s, flow, edit.to);
  if (reason) return reason;
  const { [flow.id]: _, ...targets } = s.targets;
  if (edit.to !== flow.to) targets[flow.id] = edit.to;
  return { ...s, targets };
}
