/** Finds mistakes in talks before a player does. Used by the tests only. */
import type { FlagId, Note, Page, Talk, Voice, When } from "./types";

export const LINE = 120;
export const CHOICE = 60;
/** From here on only the story sets flags. */
const OWN = 320;

export interface Texts {
  talks: readonly Talk[];
  voices: readonly Voice[];
  notes: readonly Note[];
  pages: readonly Page[];
}

export function check({ talks, voices, notes, pages }: Texts): string[] {
  const wrong: string[] = [];
  const asked = new Set<FlagId>();
  const set = new Set<FlagId>();
  const ask = (when?: When): void => {
    for (const f of [...(when?.has ?? []), ...(when?.not ?? []), ...(when?.any ?? [])])
      asked.add(f);
    for (const [first, of] of when?.count ?? []) for (let i = 0; i < of; i++) asked.add(first + i);
  };
  const say = (where: string, lines: readonly string[]): void => {
    if (lines.length === 0) wrong.push(`${where}: says nothing`);
    for (const l of lines) if (l.length > LINE) wrong.push(`${where}: ${l.length} letters: ${l}`);
  };

  for (const talk of talks) {
    const { person, nodes, start } = talk;
    talk.spots.forEach((s) => ask(s.when));
    start.forEach((s) => ask(s.when));
    if (start.at(-1)?.when) wrong.push(`${person}: may have nothing to say`);
    const ways = new Map<string, string[]>();
    for (const [id, node] of Object.entries(nodes)) {
      const where = `${person}/${id}`;
      say(where, node.say);
      node.sets?.forEach((f) => set.add(f));
      node.choices?.forEach((c) => {
        ask(c.when);
        if (c.text.length > CHOICE) wrong.push(`${where}: choice too long: ${c.text}`);
      });
      if (node.choices && node.to) wrong.push(`${where}: choices and \`to\``);
      if (node.choices?.every((c) => c.when)) wrong.push(`${where}: may leave no choice`);
      const to = node.choices ? node.choices.map((c) => c.to ?? "") : [node.to ?? ""];
      for (const t of to) if (t && !nodes[t]) wrong.push(`${where}: no node ${t}`);
      ways.set(id, to);
    }
    const seen = new Set(start.map((s) => s.node));
    for (const id of seen) {
      if (!nodes[id]) wrong.push(`${person}: no node ${id}`);
      ways.get(id)?.forEach((t) => t && seen.add(t));
    }
    for (const id of ways.keys()) if (!seen.has(id)) wrong.push(`${person}/${id}: never reached`);
    const ends = new Set([""]);
    for (let size = 0; size !== ends.size;) {
      size = ends.size;
      for (const [id, to] of ways) if (to.some((t) => ends.has(t))) ends.add(id);
    }
    for (const id of ways.keys()) if (!ends.has(id)) wrong.push(`${person}/${id}: never ends`);
  }
  const heard = new Set<FlagId>();
  for (const v of voices) {
    const where = `voice of ${v.who}: ${v.say[0]}`;
    ask(v.when);
    say(where, v.say);
    v.sets.forEach((f) => set.add(f));
    const mark = v.sets[0]!;
    if (heard.has(mark)) wrong.push(`${where}: shares its mark ${mark}`);
    heard.add(mark);
    asked.add(mark);
  }
  for (const n of notes) {
    ask(n.when);
    say(n.id, n.say);
    n.sets?.forEach((f) => set.add(f));
  }
  for (const p of pages) {
    ask(p.done);
    for (const l of p.lines) {
      ask(l.when);
      say(p.title, [l.text]);
    }
  }
  for (const f of asked) if (f >= OWN && !set.has(f)) wrong.push(`flag ${f} is never set`);
  for (const f of set) if (f >= OWN && !asked.has(f)) wrong.push(`flag ${f} is never asked for`);
  return wrong;
}
