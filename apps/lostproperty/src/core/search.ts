/** Every state that a player can reach, as far as it matters for getting on: the proof that nobody can get stuck. */
import type { Cond, Story } from "./parse";
import { type Action, copy, fresh, Game, type State } from "./rules";

/** Facts that some condition asks for, without those that only change what is said (`x.`). */
export function asked(story: Story): Set<string> {
  const out = new Set<string>();
  const read = (cond: Cond): void => {
    for (const any of cond) for (const t of any) if (t.kind === "fact") out.add(t.name);
  };
  for (const e of [...story.all.values(), ...story.hints]) {
    read(e.cond);
    for (const b of e.blocks) read(b.cond);
  }
  // What the clerk has in mind for tomorrow is as good as anything else.
  for (const f of out) if (f.startsWith("x.") || f.startsWith("me.")) out.delete(f);
  return out;
}
/** Lines for the form that open nothing else. Each can be asked for at any time from then on, so only their number counts. */
export const PLAIN = new Set(["crumb", "strake", "tarry", "linger", "dunn", "ida", "serafina", "pim", "founder", "nil", "grote", "quarrell", "jonty", "count"].map((n) => `tm.${n}`)); // prettier-ignore

export interface Found {
  states: number;
  /** Every different state in which `until` holds. */
  ends: State[];
  /** States from which the end cannot be reached, with the way to one of them. */
  stuck: { state: State; way: string[] }[];
  /** States with nothing to do, or without a hint although there is something to do. */
  silent: { state: State; way: string[] }[];
  /** Hints that were given somewhere. */
  hinted: Set<string>;
  /** Things and facts that somebody has got. */
  got: Set<string>;
}
export const wordsOf = (a: Action): string => `${a.verb} ${a.target}${a.item ? ` ${a.item}` : ""}`;

/** From any of `starts` until `until` holds. */
export function explore(
  story: Story,
  starts: readonly State[],
  until: string,
  most = 400_000,
): Found {
  const relevant = asked(story);
  const game = new Game(story);
  const key = (s: State): string => {
    let plain = 0;
    const facts: string[] = [];
    for (const f of s.facts)
      if (PLAIN.has(f)) plain++;
      else if (relevant.has(f)) facts.push(f);
    // Ten of them are enough for everything that asks for a number.
    return `${facts.toSorted().join(" ")}/${Math.min(plain, 10)}/${s.bag.toSorted().join(" ")}`;
  };
  interface Node {
    state: State;
    from: number;
    by: string;
    next: number[];
    end: boolean;
  }
  const nodes: Node[] = [];
  const known = new Map<string, number>();
  const add = (state: State, from: number, by: string): number => {
    const k = key(state);
    const old = known.get(k);
    if (old !== undefined) return old;
    known.set(k, nodes.length);
    nodes.push({ state, from, by, next: [], end: state.facts.has(until) });
    return nodes.length - 1;
  };
  for (const s of starts) add(copy(s), -1, "");
  const found: Found = {
    states: 0,
    ends: [],
    stuck: [],
    silent: [],
    hinted: new Set(),
    got: new Set(),
  };
  const wayTo = (i: number): string[] => {
    const way: string[] = [];
    for (let n = i; n >= 0; n = nodes[n]!.from) way.unshift(nodes[n]!.by);
    return way;
  };
  for (let i = 0; i < nodes.length; i++) {
    if (nodes.length > most) throw new Error(`more than ${most} states`);
    const node = nodes[i]!;
    for (const f of [...node.state.facts, ...node.state.bag]) found.got.add(f);
    if (node.end) continue;
    game.state = copy(node.state);
    const steps = game.steps();
    const hints = game.hints(steps);
    for (const h of hints) found.hinted.add(h.words.join(" "));
    if (steps.length === 0 || hints.length === 0) found.silent.push({ state: node.state, way: wayTo(i) }); // prettier-ignore
    for (const { scene, act } of steps) {
      // Each step with all that can be said in the talk that it opens.
      const talks: { state: State; by: string }[] = [];
      game.state = copy(node.state);
      game.state.at = scene;
      game.act(act);
      const inside = new Set<string>();
      const open = [{ state: game.state, by: wordsOf(act) }];
      while (open.length > 0) {
        const one = open.pop()!;
        const k = `${key(one.state)}/${one.state.node}`;
        if (inside.has(k)) continue;
        inside.add(k);
        // One may always leave a talk.
        talks.push(one);
        if (!one.state.node) continue;
        game.state = one.state;
        for (const { block } of game.topics(act.target)) {
          game.state = copy(one.state);
          game.act({ verb: "topic", target: act.target, item: block.what });
          open.push({ state: game.state, by: `${one.by}, ${block.what}` });
        }
      }
      for (const { state, by } of talks) {
        state.node = "";
        node.next.push(add(state, i, by));
      }
    }
  }
  found.states = nodes.length;
  found.ends = nodes.filter((n) => n.end).map((n) => n.state);
  // Backwards from every end.
  const before: number[][] = nodes.map(() => []);
  nodes.forEach((n, i) => {
    for (const k of n.next) before[k]!.push(i);
  });
  const good = new Uint8Array(nodes.length);
  const open = nodes.flatMap((n, i) => (n.end ? [i] : []));
  for (const i of open) good[i] = 1;
  while (open.length > 0)
    for (const k of before[open.pop()!]!)
      if (!good[k]) {
        good[k] = 1;
        open.push(k);
      }
  nodes.forEach((n, i) => {
    if (!good[i]) found.stuck.push({ state: n.state, way: wayTo(i) });
  });
  return found;
}
export const begin = (story: Story): State => {
  const game = new Game(story, fresh());
  game.enter();
  return game.state;
};
