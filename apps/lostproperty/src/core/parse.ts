/**
 * Reads the story: scenes, things, people, items, talks, hints and notes, as they are written in `story/*.txt`.
 *
 *   scene office: The office            thing bell: the bell #metal if !stolen       exit out: the door -> platform
 *   person halt: Mr Halt                item jar: an empty jar #vessel               hint with boiler temper
 *     at office if !act2                  look                                       note first: The first day
 *     topic job "What do I do?" once if x   A line of the clerk.                     pool look
 *       halt: What a person says.           ---   (the next time)
 *       * set fact                        with boiler if !warm
 *
 * Blocks are indented by two, lines by four. The first block whose condition holds is played. `---` separates what is said the first, the
 * second, the third time. `~` is said by nobody. `*` does something, see `OPS`.
 */
export type Verb = "look" | "use" | "take" | "with" | "any" | "talk" | "topic" | "bye" | "enter" | "on" | "at"; // prettier-ignore
export interface Say {
  kind: "say";
  /** `me` is the clerk, "" nobody. */
  who: string;
  text: string;
}
export interface Do {
  kind: "do";
  op: string;
  args: readonly string[];
}
export type Beat = Say | Do;
/** One part of a condition: any of the alternatives has to hold. */
export interface Test {
  not: boolean;
  kind: "fact" | "has" | "count" | "in";
  name: string;
  least: number;
}
export type Cond = readonly (readonly Test[])[];
export interface Block {
  id: string;
  verb: Verb;
  /** What `with`, `on` and `at` are about, or the name of a topic. */
  what: string;
  label: string;
  cond: Cond;
  /** A topic that is over once it was asked. */
  once: boolean;
  /** The part of a talk that a topic belongs to. */
  node: string;
  /** What is said the first time, the second time, and from then on. */
  takes: readonly (readonly Beat[])[];
  /** File and line, for messages. */
  from: string;
}
export type Sort = "thing" | "exit" | "person" | "item" | "scene" | "hint" | "note" | "pool";
export interface Entry {
  sort: Sort;
  id: string;
  name: string;
  tags: readonly string[];
  cond: Cond;
  /** The scene of a thing or an exit. */
  scene: string;
  /** Where an exit leads. */
  to: string;
  blocks: Block[];
  /** Lines without a block: of hints, notes and pools. */
  takes: (readonly Beat[])[];
  /** A hint's verb, target and item or topic. */
  words: readonly string[];
  from: string;
}
export interface Story {
  scenes: Map<string, Entry>;
  /** Things, exits, people and items by name. */
  all: Map<string, Entry>;
  hints: Entry[];
  notes: Map<string, Entry>;
  pools: Map<string, Entry>;
}
/** What `*` can do, and how many words it takes at least. The first five change the game, the others only show something. */
export const OPS: Readonly<Record<string, number>> = {
  set: 1,
  get: 1,
  lose: 1,
  go: 1,
  node: 1,
  end: 0,
  note: 1,
  anim: 2,
  face: 2,
  walk: 2,
  sound: 1,
  fx: 1,
  wait: 1,
  card: 1,
  shake: 0,
};

export function parseCond(text: string, from = ""): Cond {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((part) =>
      part.split("|").map((one): Test => {
        const not = one.startsWith("!");
        const word = not ? one.slice(1) : one;
        const count = /^#([\w.]+)>=(\d+)$/.exec(word);
        if (count) return { not, kind: "count", name: count[1]!, least: Number(count[2]) };
        const has = /^(has|in):([\w.]+)$/.exec(word);
        if (has) return { not, kind: has[1] as "has" | "in", name: has[2]!, least: 1 };
        if (!/^[\w.]+$/.test(word)) throw new Error(`${from}: no condition "${one}"`);
        return { not, kind: "fact", name: word, least: 1 };
      }),
    );
}
const WHERE = /\s+if\s+(.+)$/;
const cutCond = (text: string, from: string): [string, Cond] => {
  const found = WHERE.exec(text);
  return found
    ? [text.slice(0, found.index).trim(), parseCond(found[1]!, from)]
    : [text.trim(), []];
};
const VERBS = new Set<string>(["look", "use", "take", "with", "any", "talk", "topic", "bye", "enter", "on", "at"]); // prettier-ignore
const SORTS = new Set<string>(["thing", "exit", "person", "item", "scene", "hint", "note", "pool"]);

export function parse(files: Readonly<Record<string, string>>): Story {
  const story: Story = {
    scenes: new Map(),
    all: new Map(),
    hints: [],
    notes: new Map(),
    pools: new Map(),
  };
  const rows: { text: string; from: string }[] = [];
  const people = new Set<string>(["me"]);
  for (const [file, text] of Object.entries(files))
    for (const [i, line] of text.split("\n").entries()) {
      if (!line.trim() || line.trim().startsWith("//")) continue;
      rows.push({ text: line.trimEnd(), from: `${file}:${i + 1}` });
      const person = /^person (\w+):/.exec(line);
      if (person) people.add(person[1]!);
    }
  let scene = "";
  let entry: Entry | null = null;
  let block: Block | null = null;
  let takes: Beat[][] | null = null;
  const beat = (text: string, from: string): Beat => {
    if (text.startsWith("* ")) {
      const [op = "", ...args] = text.slice(2).trim().split(/\s+/);
      if (!(op in OPS)) throw new Error(`${from}: nothing does "${op}"`);
      if (args.length < OPS[op]!) throw new Error(`${from}: "${op}" needs more`);
      return { kind: "do", op, args };
    }
    if (text.startsWith("~ ")) return { kind: "say", who: "", text: text.slice(2) };
    const said = /^(\w+): (.+)$/.exec(text);
    if (said && people.has(said[1]!)) return { kind: "say", who: said[1]!, text: said[2]! };
    return { kind: "say", who: "me", text };
  };
  for (const { text, from } of rows) {
    const deep = text.length - text.trimStart().length;
    const line = text.trim();
    if (deep === 0) {
      const [, sort = "", rest = ""] = /^(\w+)\s+(.+)$/.exec(line) ?? [];
      if (!SORTS.has(sort)) throw new Error(`${from}: "${line}"`);
      const [head, cond] = cutCond(rest, from);
      block = null;
      if (sort === "hint" || sort === "pool") {
        const words = head.split(/\s+/);
        entry = { sort, id: words.join("."), name: "", tags: [], cond, scene, to: "", blocks: [], takes: [[]], words, from }; // prettier-ignore
        if (sort === "hint") story.hints.push(entry);
        else story.pools.set(entry.id, entry);
      } else {
        const [, id = "", more = ""] = /^([\w.]+):\s*(.*)$/.exec(head) ?? [];
        if (!id) throw new Error(`${from}: "${line}" has no name`);
        const [title = "", to = ""] = more.split("->");
        const tags = [...title.matchAll(/#(\w+)/g)].map((m) => m[1]!);
        const name = title.replaceAll(/#\w+/g, "").trim();
        if (sort === "scene") scene = id;
        entry = { sort: sort as Sort, id, name, tags, cond, scene: sort === "thing" || sort === "exit" ? scene : "", to: to.trim(), blocks: [], takes: [[]], words: [], from }; // prettier-ignore
        const book = sort === "scene" ? story.scenes : sort === "note" ? story.notes : story.all;
        if (book.has(id)) throw new Error(`${from}: ${id} is there twice`);
        book.set(id, entry);
      }
      takes = entry.takes as Beat[][];
      continue;
    }
    if (!entry || !takes) throw new Error(`${from}: a line of nothing`);
    if (deep === 2 && !["hint", "note", "pool"].includes(entry.sort)) {
      // What is asked may have an "if" of its own.
      const label = /"(.+)"/.exec(line)?.[1] ?? "";
      const [head, cond] = cutCond(line.replace(/".+"/, ""), from);
      const [verb = "", ...words] = head.split(/\s+/).filter(Boolean);
      if (!VERBS.has(verb)) throw new Error(`${from}: no verb "${verb}"`);
      const once = words.includes("once");
      const at = words.indexOf("in");
      const node = at < 0 ? "" : words[at + 1]!;
      const what = words.find((w, i) => w !== "once" && (at < 0 || (i !== at && i !== at + 1))) ?? ""; // prettier-ignore
      const made: Beat[][] = [[]];
      block = { id: `${entry.id}.${verb}${what ? `.${what}` : ""}.${entry.blocks.length}`, verb: verb as Verb, what, label, cond, once, node, takes: made, from }; // prettier-ignore
      if (verb === "topic" && (!what || !label)) throw new Error(`${from}: a topic needs a name and what is asked`); // prettier-ignore
      entry.blocks.push(block);
      takes = made;
      continue;
    }
    if (line === "---") takes.push([]);
    else takes.at(-1)!.push(beat(line, from));
  }
  return story;
}
