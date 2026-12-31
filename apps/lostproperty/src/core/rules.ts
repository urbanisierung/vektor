/** The rules: what is here, what can be done with it, and what is said then. No picture, no clock, no chance. */
import type { Beat, Block, Cond, Entry, Say, Story, Verb } from "./parse";

export interface State {
  at: string;
  /** The scene one has come from: there one stands. */
  came: string;
  facts: Set<string>;
  bag: string[];
  /** How often each block was played. */
  seen: Map<string, number>;
  /** The part of a talk one is in, "" outside. */
  node: string;
  /** Pages of the journal, in their order. */
  notes: string[];
  /** Numbers of the marbles found. */
  marbles: Set<number>;
}
export const fresh = (at = "office"): State => ({ at, came: "", facts: new Set(), bag: [], seen: new Map(), node: "", notes: [], marbles: new Set() }); // prettier-ignore
export const copy = (s: State): State => ({ ...s, facts: new Set(s.facts), bag: [...s.bag], seen: new Map(s.seen), notes: [...s.notes], marbles: new Set(s.marbles) }); // prettier-ignore

export function holds(cond: Cond, s: State): boolean {
  for (const any of cond) {
    let one = false;
    for (const t of any) {
      let is: boolean;
      if (t.kind === "fact") is = s.facts.has(t.name);
      else if (t.kind === "has") is = s.bag.includes(t.name);
      else if (t.kind === "in") is = s.at === t.name;
      else {
        let n = 0;
        for (const f of s.facts) if (f.startsWith(t.name)) n++;
        is = n >= t.least;
      }
      if (is !== t.not) one = true;
    }
    if (!one) return false;
  }
  return true;
}
/** Changes the game as a beat says; what only shows something does nothing here. */
export function apply(b: Beat, s: State): void {
  if (b.kind === "say") return;
  const [a = ""] = b.args;
  switch (b.op) {
    case "set":
      s.facts.add(a);
      break;
    case "get":
      if (!s.bag.includes(a)) s.bag.push(a);
      break;
    case "lose":
      s.bag = s.bag.filter((i) => i !== a);
      break;
    case "go":
      s.came = s.at;
      s.at = a;
      s.node = "";
      break;
    case "node":
      s.node = a === "top" ? "" : a;
      break;
    case "note":
      if (!s.notes.includes(a)) s.notes.push(a);
  }
}
/** Would it change anything that counts? */
export const changes = (b: Beat, s: State): boolean =>
  b.kind === "do" &&
  ((b.op === "set" && !s.facts.has(b.args[0]!) && !b.args[0]!.startsWith("x.")) ||
    (b.op === "get" && !s.bag.includes(b.args[0]!)) ||
    (b.op === "lose" && s.bag.includes(b.args[0]!)));

export interface Topic {
  block: Block;
  /** It was asked before. */
  old: boolean;
}
/** What one can do in one go. `topic` asks a person, `with` uses `item` on `target`. */
export interface Action {
  verb: "look" | "use" | "take" | "with" | "talk" | "topic";
  target: string;
  item: string;
}
const hash = (text: string): number => {
  let h = 7;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) >>> 0;
  return h;
};

/** What each scene has, and the people: so that not everything has to be asked where it is. */
interface Index {
  things: Map<string, Entry[]>;
  exits: Map<string, Entry[]>;
  people: Entry[];
}
const indexes = new WeakMap<Story, Index>();
function indexOf(story: Story): Index {
  let index = indexes.get(story);
  if (!index) {
    index = { things: new Map(), exits: new Map(), people: [] };
    for (const scene of story.scenes.keys()) {
      const all = [...story.all.values()].filter((e) => e.scene === scene);
      index.things.set(scene, all);
      index.exits.set(scene, all.filter((e) => e.sort === "exit")); // prettier-ignore
    }
    index.people = [...story.all.values()].filter((e) => e.sort === "person");
    indexes.set(story, index);
  }
  return index;
}

export class Game {
  constructor(
    readonly story: Story,
    public state: State = fresh(),
  ) {}
  entry(id: string): Entry {
    const e = this.story.all.get(id);
    if (!e) throw new Error(`Nothing is called ${id}`);
    return e;
  }
  /** Where somebody is now, "" for nowhere. */
  whereIs(person: string): string {
    return this.stand(person)?.what ?? "";
  }
  /** The block that says where somebody stands; its label names the spot. */
  stand(person: string): Block | undefined {
    return this.entry(person).blocks.find((b) => b.verb === "at" && holds(b.cond, this.state));
  }
  /** Is it there to be seen, in the scene where one is? */
  here(id: string, scene = this.state.at): boolean {
    const e = this.story.all.get(id);
    if (!e) return false;
    if (e.sort === "person") return this.whereIs(id) === scene;
    return e.sort !== "item" && e.scene === scene && holds(e.cond, this.state);
  }
  things(scene = this.state.at): string[] {
    const out: string[] = [];
    const index = indexOf(this.story);
    for (const e of index.things.get(scene) ?? []) if (holds(e.cond, this.state)) out.push(e.id);
    for (const e of index.people) if (this.whereIs(e.id) === scene) out.push(e.id);
    return out;
  }
  find(id: string, verb: Verb, what = ""): Block | undefined {
    const { story, state } = this;
    const entry = story.all.get(id);
    if (!entry) return undefined;
    const tags = verb === "with" ? (story.all.get(what)?.tags ?? []) : [];
    return entry.blocks.find((b) => b.verb === verb && (b.what === what || (b.what !== "" && tags.includes(b.what))) && holds(b.cond, state)); // prettier-ignore
  }
  /** What a simple click does. */
  usual(id: string): Action["verb"] {
    const { sort } = this.entry(id);
    if (sort === "person") return "talk";
    if (sort === "exit") return "use";
    const take = this.find(id, "take");
    if (take?.takes.some((t) => t.some((b) => b.kind === "do"))) return "take";
    return this.find(id, "use") ? "use" : "look";
  }
  topics(person: string): Topic[] {
    const { state } = this;
    return this.entry(person)
      .blocks.filter(
        (b) =>
          b.verb === "topic" &&
          b.node === state.node &&
          holds(b.cond, state) &&
          !(b.once && state.facts.has(`t.${person}.${b.what}`)),
      )
      .map((block) => ({ block, old: state.facts.has(`t.${person}.${block.what}`) }));
  }
  /** Lines of a block, the next of its takes; `round`: from the first again after the last. */
  private lines(id: string, takes: readonly (readonly Beat[])[], round: boolean): readonly Beat[] {
    const n = this.state.seen.get(id) ?? 0;
    this.state.seen.set(id, n + 1);
    return takes[round ? n % takes.length : Math.min(n, takes.length - 1)] ?? [];
  }
  private run(b: Block, round = false): Beat[] {
    const beats = [...this.lines(b.id, b.takes, round)];
    for (const x of beats) apply(x, this.state);
    return beats;
  }
  private pool(name: string, salt: string): Beat[] {
    const p = this.story.pools.get(name);
    if (!p) return [];
    const key = `${name}.${salt}`;
    const n = this.state.seen.get(key) ?? 0;
    this.state.seen.set(key, n + 1);
    return [...p.takes[(hash(salt) + n) % p.takes.length]!];
  }
  /** Hands over or uses an item on something that nobody has thought of: what the item is like, and what the other says to it. */
  private odd(item: string, target: string): Beat[] {
    const { sort, tags } = this.entry(target);
    const thing = this.entry(item);
    const kinds = sort === "person" ? ["person"] : sort === "exit" ? ["exit", "thing"] : sort === "item" ? ["item", "thing"] : [...tags, "thing"]; // prettier-ignore
    let mine: Beat[] = [];
    for (const kind of kinds) {
      const b = thing.blocks.find((x) => x.verb === "on" && x.what === kind);
      if (!b) continue;
      // Everybody gets another of the lines first.
      const n = this.state.seen.get(b.id) ?? 0;
      this.state.seen.set(b.id, n + 1);
      mine = [...b.takes[(n + hash(target)) % b.takes.length]!];
      break;
    }
    const other = this.find(target, "any");
    const back = other ? this.run(other, true) : [];
    return mine.length + back.length > 0 ? [...mine, ...back] : this.pool("with", `${item}.${target}`); // prettier-ignore
  }
  act({ verb, target, item }: Action): Beat[] {
    const { sort, tags } = this.entry(target);
    if (verb === "topic") {
      const topic = this.topics(target).find((t) => t.block.what === item);
      if (!topic) return [];
      this.state.facts.add(`t.${target}.${item}`);
      return this.run(topic.block);
    }
    if (verb === "talk") {
      this.state.node = "";
      const hello = this.find(target, "talk");
      return hello ? this.run(hello, true) : this.pool("talk", target);
    }
    if (verb === "with") {
      if (item === target) return this.pool("self", item);
      const block = this.find(target, "with", item) ?? (sort === "item" ? this.find(item, "with", target) : undefined); // prettier-ignore
      return block ? this.run(block, true) : this.odd(item, target);
    }
    const block = this.find(target, verb);
    if (block) return this.run(block);
    // Going through a door is what one uses it for.
    if (sort === "exit" && verb === "use") {
      const go: Beat = { kind: "do", op: "go", args: [this.entry(target).to] };
      apply(go, this.state);
      return [go];
    }
    for (const kind of [
      sort === "person" ? "person" : "",
      ...tags,
      sort === "item" ? "item" : "thing",
    ]) {
      const lines = kind ? this.pool(`${verb}.${kind}`, target) : [];
      if (lines.length > 0) return lines;
    }
    return [];
  }
  /** What is said on coming in, if anything. */
  enter(): Beat[] {
    const b = this.story.scenes.get(this.state.at)?.blocks.find((x) => x.verb === "enter" && holds(x.cond, this.state)); // prettier-ignore
    return b ? this.run(b) : [];
  }
  bye(person: string): Beat[] {
    this.state.node = "";
    const b = this.find(person, "bye");
    return b ? this.run(b, true) : [];
  }
  /** The block that an action would play, if one was written for it. */
  written({ verb, target, item }: Action): Block | undefined {
    if (verb === "topic") return this.topics(target).find((t) => t.block.what === item)?.block;
    if (verb === "with")
      return this.find(target, "with", item) ?? (this.entry(target).sort === "item" ? this.find(item, "with", target) : undefined); // prettier-ignore
    return this.find(target, verb);
  }
  /** Scenes one can walk to from here without doing anything else. */
  near(): Map<string, string[]> {
    const { state } = this;
    const at = state.at;
    const ways = new Map<string, string[]>([[at, []]]);
    const open = [at];
    while (open.length > 0) {
      const scene = open.shift()!;
      state.at = scene;
      for (const e of indexOf(this.story).exits.get(scene) ?? []) {
        if (!holds(e.cond, state)) continue;
        const block = this.find(e.id, "use");
        // A door that changes something the first time is a step of its own.
        if (block?.takes[0]!.some((b) => changes(b, state))) continue;
        const go = block ? block.takes[0]!.find((b) => b.kind === "do" && b.op === "go") : null;
        const to = block ? go?.kind === "do" && go.args[0] : e.to;
        if (!to || ways.has(to)) continue;
        ways.set(to, [...ways.get(scene)!, e.id]);
        open.push(to);
      }
    }
    state.at = at;
    return ways;
  }
  /** Everything that would change the game now, in any place one can walk to: the scene, and what to do there. */
  steps(): { scene: string; act: Action }[] {
    const { state, story } = this;
    const out: { scene: string; act: Action }[] = [];
    const at = state.at;
    const useful = (b: Block | undefined): boolean =>
      b !== undefined && b.takes.some((t) => t.some((x) => changes(x, state)));
    const put = (scene: string, act: Action): void => {
      if (useful(this.written(act))) out.push({ scene, act });
    };
    for (const scene of this.near().keys()) {
      state.at = scene;
      for (const target of this.things(scene)) {
        const { sort, blocks } = story.all.get(target)!;
        for (const verb of ["look", "use", "take", "talk"] as const)
          put(scene, { verb, target, item: "" });
        for (const item of state.bag) put(scene, { verb: "with", target, item });
        if (sort !== "person") continue;
        for (const b of blocks)
          if (b.verb === "topic" && b.node === "") {
            // Behind a question there may be a whole choice of answers.
            const leads = b.takes.some((t) => t.some((x) => x.kind === "do" && x.op === "node" && x.args[0] !== "top" && this.opens(target, x.args[0]!))); // prettier-ignore
            const act: Action = { verb: "topic", target, item: b.what };
            if (this.written(act) === b && (leads || useful(b))) out.push({ scene, act });
          }
      }
    }
    state.at = at;
    for (const target of state.bag) {
      put(at, { verb: "use", target, item: "" });
      put(at, { verb: "look", target, item: "" });
      for (const item of state.bag) if (item !== target) put(at, { verb: "with", target, item });
    }
    return out;
  }
  /** Is there something in this part of a talk that changes the game? */
  private opens(person: string, node: string, known = new Set<string>()): boolean {
    if (known.has(node)) return false;
    known.add(node);
    const { state } = this;
    return this.entry(person).blocks.some(
      (b) =>
        b.verb === "topic" &&
        b.node === node &&
        holds(b.cond, state) &&
        b.takes.some((t) => t.some((x) => changes(x, state) || (x.kind === "do" && x.op === "node" && this.opens(person, x.args[0]!, known)))), // prettier-ignore
    );
  }
  /** Hints that are true now: each names one step that can be done and gets one on. */
  hints(steps = this.steps()): Entry[] {
    return this.story.hints.filter(({ words: [verb, target, item = ""], cond }) => holds(cond, this.state) && steps.some(({ act }) => act.verb === (verb === "ask" ? "topic" : verb) && act.target === target && act.item === item)); // prettier-ignore
  }
}
/** What is written on Form Thirty-one. */
export const LINES: Readonly<Record<string, string>> = {
  crumb: "It smells of buns that can be eaten.",
  strake: "It goes somewhere. Straight.",
  tarry: "There is dancing, with whoever is nearest.",
  linger: "The sea is in it. It comes in and goes out again.",
  dot: "Somebody in it is ten.",
  dunn: "It closes at noon for skating.",
  ida: "It is on time, or it is early, to see what that is like.",
  serafina: "Somebody sings, with the window open.",
  pim: "The king has his robe on back to front.",
  founder: "IT IS SEEN FROM THE OTHER SIDE.",
  nil: "Nobody says no in it all day.",
  grote: "There are hats, and a great deal to be said about them.",
  quarrell: "There is a gate. It opens.",
  jonty: "At eleven somebody says yes.",
  count: "One can lose in it.",
  halt: "There are eggs. Two.",
  pell: "One. There are eggs. Two. Two.",
  sharpe: "It is cold, and one gets in.",
};
const MINE: Readonly<Record<string, string>> = {
  open: "At eight the office opens.",
  away: "The first train goes to where the line begins, and comes back.",
  nothing: "Somebody does nothing at all, thoroughly.",
};
/** The lines that are on the form so far. */
export function linesOf(s: State): string[] {
  const out: string[] = [];
  for (const f of s.facts) {
    if (f.startsWith("tm.") && f !== "tm.me") out.push(LINES[f.slice(3)] ?? "");
    if (f.startsWith("me.")) out.push(MINE[f.slice(3)] ?? "");
  }
  return out;
}
/** Numbers in a line that depend on the game: `${lines}`. */
export function fill(text: string, s: State): string {
  if (!text.includes("${")) return text;
  const lines = linesOf(s);
  const words: Record<string, () => string> = {
    n: () => (s.facts.has("n30") ? "thirty" : s.facts.has("n29") ? "twenty-nine" : "twenty-eight"),
    marbles: () => (s.marbles.size === 0 ? "none" : String(s.marbles.size)),
    lines: () => (lines.length === 0 ? "none" : String(lines.length)),
    read: () => (lines.length === 0 ? "Nothing. It is a very clean form." : lines.map((l) => `"${l}"`).join(" ")), // prettier-ignore
  };
  return text.replaceAll(/\$\{(\w+)\}/g, (all, name: string) => words[name]?.() ?? all);
}
export const saysOf = (beats: readonly Beat[]): Say[] => beats.filter((b) => b.kind === "say");
