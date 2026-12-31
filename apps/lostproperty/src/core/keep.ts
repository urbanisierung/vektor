/** What stays in the browser: settings, four games, the cases of the days. All of it is read as if a stranger had written it. */
import { DATE } from "./daily";
import { MARBLES } from "./marbles";
import { fresh, type State } from "./rules";
import { SCENES, STORY } from "./story";

export const SLOTS = 4;
export interface Saved {
  state: State;
  /** Seconds played. */
  time: number;
  /** When it was last played, as a date. */
  when: string;
}
export interface Solved {
  /** Jars handed over until it was the right one. */
  tries: number;
}
export interface Kept {
  sound: number;
  music: number;
  voices: number;
  /** 0 slow, 1 normal, 2 fast, 3 only on a click. */
  speed: number;
  /** 0 normal, 1 large, 2 very large. */
  size: number;
  /** The game that is being played. */
  slot: number;
  games: (Saved | null)[];
  days: Record<string, Solved>;
  /** The end has been seen. */
  ended: boolean;
}
const KEY = "lostproperty";
export const newKept = (): Kept => ({ sound: 0.8, music: 0.55, voices: 0.7, speed: 1, size: 0, slot: 0, games: Array.from({ length: SLOTS }, () => null), days: {}, ended: false }); // prettier-ignore

/** All facts that the story can set, and all blocks that can have been seen. */
const known = (): { facts: Set<string>; blocks: Set<string> } => {
  const facts = new Set<string>();
  const blocks = new Set<string>();
  const all = [...STORY.scenes.values(), ...STORY.all.values()];
  for (const e of all)
    for (const b of e.blocks) {
      blocks.add(b.id);
      if (b.verb === "topic") facts.add(`t.${e.id}.${b.what}`);
      for (const take of b.takes)
        for (const x of take) if (x.kind === "do" && x.op === "set") facts.add(x.args[0]!);
    }
  for (const m of MARBLES) facts.add(`m.${m.n}`);
  return { facts, blocks };
};
let index: ReturnType<typeof known> | null = null;
const number = (v: unknown, least: number, most: number, whole = true): number | null =>
  typeof v === "number" && v >= least && v <= most && (!whole || Number.isInteger(v)) ? v : null;
const object = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
const texts = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 3000) : [];

export const pack = ({ state: s, time, when }: Saved): unknown => ({ at: s.at, came: s.came, facts: [...s.facts], bag: s.bag, seen: [...s.seen], notes: s.notes, time: Math.round(time), when }); // prettier-ignore
export function unpack(v: unknown): Saved | null {
  const raw = object(v);
  const scenes: readonly string[] = SCENES;
  const at = raw["at"];
  if (typeof at !== "string" || !scenes.includes(at)) return null;
  index ??= known();
  const s = fresh(at);
  if (scenes.includes(raw["came"] as string)) s.came = raw["came"] as string;
  for (const f of texts(raw["facts"])) if (index.facts.has(f)) s.facts.add(f);
  for (const i of texts(raw["bag"]))
    if (STORY.all.get(i)?.sort === "item" && !s.bag.includes(i)) s.bag.push(i);
  for (const n of texts(raw["notes"]))
    if (STORY.notes.has(n) && !s.notes.includes(n)) s.notes.push(n);
  if (Array.isArray(raw["seen"]))
    for (const pair of raw["seen"].slice(0, 5000)) {
      if (!Array.isArray(pair) || typeof pair[0] !== "string") continue;
      const n = number(pair[1], 1, 1e6);
      // Lines from the pools have keys of their own.
      if (n && (index.blocks.has(pair[0]) || /^[a-z.\d]{1,60}$/.test(pair[0])))
        s.seen.set(pair[0], n);
    }
  for (const m of MARBLES) if (s.facts.has(`m.${m.n}`)) s.marbles.add(m.n);
  // Nobody is where there is no way back from: a scene of the train belongs to its act.
  return { state: s, time: number(raw["time"], 0, 1e8, false) ?? 0, when: typeof raw["when"] === "string" && DATE.test(raw["when"]) ? raw["when"] : "2000-01-01" }; // prettier-ignore
}
export const write = (kept: Kept): string => JSON.stringify({ ...kept, games: kept.games.map((g) => g && pack(g)) }); // prettier-ignore
export function read(json: string | null): Kept {
  const out = newKept();
  let raw: Record<string, unknown>;
  try {
    raw = object(JSON.parse(json ?? "{}"));
  } catch {
    return out;
  }
  for (const k of ["sound", "music", "voices"] as const) out[k] = number(raw[k], 0, 1, false) ?? out[k]; // prettier-ignore
  out.speed = number(raw["speed"], 0, 3) ?? out.speed;
  out.size = number(raw["size"], 0, 2) ?? out.size;
  out.slot = number(raw["slot"], 0, SLOTS - 1) ?? 0;
  out.ended = raw["ended"] === true;
  if (Array.isArray(raw["games"]))
    for (let i = 0; i < SLOTS; i++) out.games[i] = unpack(raw["games"][i]);
  for (const [day, v] of Object.entries(object(raw["days"])).slice(-400)) {
    const tries = number(object(v)["tries"], 1, 99);
    if (DATE.test(day) && tries) out.days[day] = { tries };
  }
  return out;
}
export function load(): Kept {
  try {
    return read(localStorage.getItem(KEY));
  } catch {
    return newKept();
  }
}
export function save(kept: Kept): void {
  try {
    localStorage.setItem(KEY, write(kept));
  } catch {
    // Private windows may refuse; the game goes on.
  }
}
/** The day where the player is. */
export const today = (now = new Date()): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
/** `n` days before a date. */
export const before = (date: string, n: number): string =>
  new Date(Date.parse(`${date}T12:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

/** The act one is in, for the list of games. */
export const chapter = (s: State): string =>
  s.facts.has("finished") ? "After the end" : s.facts.has("act5") ? "Act five" : s.facts.has("act4") ? "Act four" : s.facts.has("act3") ? "Act three" : s.facts.has("act2") ? "Act two" : "Act one"; // prettier-ignore
