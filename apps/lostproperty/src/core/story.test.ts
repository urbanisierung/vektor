import { expect, test } from "vite-plus/test";
import { followHints, tryAll, wordsIn } from "./bot";
import { Chance } from "./chance";
import { type Beat, type Block, OPS } from "./parse";
import { fresh, Game } from "./rules";
import { asked, begin, explore, PLAIN } from "./search";
import { SCENES, STORY } from "./story";

const all = [...STORY.all.values()];
const entries = [...all, ...STORY.scenes.values()];
const blocks = entries.flatMap((e) => e.blocks.map((b) => ({ e, b })));
const beats: { from: string; x: Beat }[] = [
  ...blocks.flatMap(({ b }) => b.takes.flat().map((x) => ({ from: b.from, x }))),
  ...[...STORY.hints, ...STORY.notes.values(), ...STORY.pools.values()].flatMap((e) => e.takes.flat().map((x) => ({ from: e.from, x }))), // prettier-ignore
];
const effects = beats.flatMap(({ from, x }) => (x.kind === "do" ? [{ from, op: x.op, args: x.args }] : [])); // prettier-ignore
const sets = new Set(effects.filter((e) => e.op === "set").map((e) => e.args[0]!));
const items = all.filter((e) => e.sort === "item").map((e) => e.id);
const people = all.filter((e) => e.sort === "person").map((e) => e.id);

test("everything that is named exists", () => {
  const wrong: string[] = [];
  const need = (ok: boolean, from: string, what: string): void => {
    if (!ok) wrong.push(`${from}: ${what}`);
  };
  need(SCENES.every((s) => STORY.scenes.has(s)) && STORY.scenes.size === SCENES.length, "", "scenes"); // prettier-ignore
  for (const { from, op, args } of effects) {
    const [a = "", b = ""] = args;
    need(op in OPS, from, op);
    if (op === "get" || op === "lose") need(items.includes(a), from, `no item ${a}`);
    if (op === "go") need(STORY.scenes.has(a), from, `no scene ${a}`);
    if (op === "note") need(STORY.notes.has(a), from, `no note ${a}`);
    if (op === "anim" || op === "face") need(people.includes(a), from, `nobody ${a}`);
    if (op === "face") need(people.includes(b), from, `nobody ${b}`);
  }
  const tags = new Set(all.flatMap((e) => e.tags));
  for (const { e, b } of blocks) {
    if (b.verb === "with") need(items.includes(b.what) || tags.has(b.what), b.from, `no item ${b.what}`); // prettier-ignore
    if (b.verb === "on") need(["person", "thing", "item", ...tags].includes(b.what), b.from, `nothing is ${b.what}`); // prettier-ignore
    if (b.verb === "at") need(STORY.scenes.has(b.what), b.from, `no scene ${b.what}`);
    if (b.node) need(e.blocks.some((x) => x.takes.flat().some((y) => y.kind === "do" && y.op === "node" && y.args[0] === b.node)), b.from, `nothing leads to ${b.node}`); // prettier-ignore
  }
  for (const e of all) if (e.sort === "exit") need(STORY.scenes.has(e.to), e.from, `no scene ${e.to}`); // prettier-ignore
  for (const h of STORY.hints) {
    const [verb, target = "", item = ""] = h.words;
    const e = STORY.all.get(target);
    need(h.takes.length === 3 && h.takes.every((t) => t.length > 0), h.from, "three steps");
    need(e !== undefined, h.from, `nothing is ${target}`);
    if (verb === "ask") need(e?.blocks.some((b) => b.verb === "topic" && b.what === item) ?? false, h.from, `no topic ${item}`); // prettier-ignore
  }
  // What a condition asks for has to be set somewhere.
  const conds = [...entries.map((e) => ({ c: e.cond, from: e.from })), ...blocks.map(({ b }) => ({ c: b.cond, from: b.from }))]; // prettier-ignore
  for (const { c, from } of conds)
    for (const t of c.flat()) {
      if (t.kind === "has") need(items.includes(t.name), from, `no item ${t.name}`);
      const topic = /^t\.(\w+)\.(\w+)$/.exec(t.name);
      if (t.kind === "fact" && !topic) need(sets.has(t.name), from, `nobody sets ${t.name}`);
    }
  expect(wrong).toEqual([]);
});
test("no block stands behind another that always holds, and nothing has two names for one thing", () => {
  const dead: string[] = [];
  for (const e of entries) {
    const open = new Set<string>();
    for (const b of e.blocks) {
      if (b.verb === "topic") continue;
      const k = `${b.verb} ${b.what}`;
      if (open.has(k)) dead.push(b.from);
      if (b.cond.length === 0) open.add(k);
    }
    const topics = e.blocks.filter((b) => b.verb === "topic").map((b) => b.what);
    if (new Set(topics).size < topics.length) dead.push(`${e.from} topics`);
  }
  expect(dead).toEqual([]);
});
test("facts that only change what is said never keep anybody from anything", () => {
  const wrong = blocks.filter(({ b }) => b.cond.flat().some((t) => t.name.startsWith("x.") && t.kind === "fact") && b.takes.flat().some((y) => y.kind === "do" && ["set", "get", "lose", "go"].includes(y.op) && !y.args[0]!.startsWith("x."))); // prettier-ignore
  expect(wrong.map(({ b }) => b.from)).toEqual([]);
});
const bad = (b: Block): boolean => b.takes.length > 1 && b.takes.slice(1).some((t) => t.some((y) => y.kind === "do" && ["set", "get", "lose"].includes(y.op) && !y.args[0]!.startsWith("x."))); // prettier-ignore
test("what is said once and changes the game is said the first time", () => {
  expect(blocks.filter(({ b }) => bad(b)).map(({ b }) => b.from)).toEqual([]);
});
test("lines are short, and nothing is missing", () => {
  const wrong: string[] = [];
  for (const { from, x } of beats)
    if (x.kind === "say" && (x.text.length > 235 || !x.text.trim())) wrong.push(`${from}: ${x.text.length}`); // prettier-ignore
  for (const e of all) {
    const has = (v: string): boolean => e.blocks.some((b) => b.verb === v && (v !== "look" || b.cond.length === 0 || e.blocks.filter((o) => o.verb === "look").length > 1)); // prettier-ignore
    if (!has("look")) wrong.push(`${e.from}: ${e.id} is not described`);
    if (e.sort === "person" && !["me", "second", "pane"].includes(e.id) && !has("any")) wrong.push(`${e.from}: ${e.id} takes nothing`); // prettier-ignore
    if ((e.sort === "thing" || e.sort === "exit") && !has("any")) wrong.push(`${e.from}: ${e.id} has no answer to things`); // prettier-ignore
    if (e.sort === "item")
      for (const kind of ["person", "thing", "item"])
        if (!e.blocks.some((b) => b.verb === "on" && b.what === kind)) wrong.push(`${e.from}: ${e.id} on ${kind}`); // prettier-ignore
  }
  expect(wrong).toEqual([]);
});
const count = (sort: string): number => all.filter((e) => e.sort === sort).length;
test("there is enough of everything", () => {
  const text = beats.reduce((n, { x }) => n + (x.kind === "say" ? x.text.split(/\s+/).length : 0), 0); // prettier-ignore
  console.log({ scenes: SCENES.length, people: count("person"), items: count("item"), things: count("thing"), hints: STORY.hints.length, topics: blocks.filter(({ b }) => b.verb === "topic").length, combined: blocks.filter(({ b }) => b.verb === "with").length, words: text }); // prettier-ignore
  expect(SCENES.length).toBeGreaterThanOrEqual(16);
  expect(count("person")).toBeGreaterThanOrEqual(28);
  expect(count("item")).toBeGreaterThanOrEqual(36);
  expect(count("thing")).toBeGreaterThanOrEqual(90);
});

const ACTS = ["act2", "act3", "act4", "act5", "finished"];
test("a search through every state finds no dead end, and a true hint in each of them", () => {
  const got = new Set<string>();
  const hinted = new Set<string>();
  // Each act begins in every state in which the one before can end.
  let from = [begin(STORY)];
  for (const act of ACTS) {
    // In the last act fourteen people can be asked in any order, which makes a hundred thousand states: `LONG=1` for all of them (some
    // minutes). Otherwise eight have been asked, and every seventh start will do.
    if (act === "finished" && !process.env["LONG"]) {
      from = from.filter((_, i) => i % 7 === 0);
      for (const s of from) for (const f of [...PLAIN].slice(0, 8)) s.facts.add(f);
    }
    const found = explore(STORY, from, act);
    console.log(act, from.length, "starts", found.states, "states");
    from = found.ends;
    expect(
      found.stuck.slice(0, 2).map((s) => s.way),
      `${act}: stuck`,
    ).toEqual([]);
    expect(
      found.silent.slice(0, 2).map((s) => s.way),
      `${act}: no hint`,
    ).toEqual([]);
    for (const g of found.got) got.add(g);
    for (const h of found.hinted) hinted.add(h);
  }
  expect(
    items.filter((i) => !got.has(i)),
    "never got",
  ).toEqual([]);
  // States that only differ in who has been asked count as one, so some of the fourteen are never seen.
  for (const f of ["tomorrow.home", ...PLAIN]) got.add(f);
  expect([...asked(STORY)].filter((f) => sets.has(f) && !got.has(f)), "never happens").toEqual([]); // prettier-ignore
  const never = STORY.hints.map((h) => h.words.join(" ")).filter((h) => !hinted.has(h));
  expect(process.env["LONG"] ? never : never.filter((h) => !h.endsWith(" plan")), "never given").toEqual([]); // prettier-ignore
}, 300_000);
test("somebody who only does what the hints say gets to the end", () => {
  const lengths: number[] = [];
  for (let seed = 1; seed <= 12; seed++) {
    const chance = new Chance(seed);
    const told = followHints(new Game(STORY, fresh()), "tomorrow.home", (n) => chance.below(n));
    lengths.push(wordsIn(told.says));
    expect(told.game.state.facts.has("tomorrow.home")).toBe(true);
    if (seed === 1) console.log(told.steps.length, "steps,", told.walks.length, "scenes,", wordsIn(told.says), "words"); // prettier-ignore
  }
  expect(Math.min(...lengths)).toBeGreaterThan(5000);
}, 60_000);
test("and so does somebody who tries whatever there is, in any order", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const chance = new Chance(seed * 77);
    const told = tryAll(new Game(STORY, fresh()), "tomorrow.home", (n) => chance.below(n));
    expect(told.game.state.facts.has("tomorrow.home"), `seed ${seed}`).toBe(true);
  }
}, 60_000);
