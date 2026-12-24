/** Progress in the browser. What is read back is not trusted. */
import { RIGHTS } from "./badges";
import type { Save, Score } from "./view";

export interface Stored {
  story?: Save;
  pages: string[];
  lessons: string[];
}

const KEY = "crashloop.save";
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];

function score(value: unknown): Score | null {
  if (!record(value)) return null;
  const numbers = ["hints", "commands", "par", "seconds"].map((k) => value[k]);
  if (!numbers.every((n) => typeof n === "number" && n >= 0)) return null;
  const [hints, commands, par, seconds] = numbers as [number, number, number, number];
  return { hints, commands, par, seconds, harmed: texts(value["harmed"]) };
}

export function parse(raw: string | null): Stored {
  const out: Stored = { pages: [], lessons: [] };
  let value: unknown;
  try {
    value = JSON.parse(raw ?? "null");
  } catch {
    return out;
  }
  if (!record(value)) return out;
  out.pages = texts(value["pages"]);
  out.lessons = texts(value["lessons"]);
  const story = value["story"];
  if (!record(story)) return out;
  const save: Save = { done: {}, current: null, errands: {}, badges: [] };
  for (const [id, s] of Object.entries(record(story["done"]) ? story["done"] : {})) {
    const good = score(s);
    if (good) save.done[id] = good;
  }
  for (const [id, n] of Object.entries(record(story["errands"]) ? story["errands"] : {}))
    if (Number.isInteger(n) && (n as number) >= 0) save.errands[id] = n as number;
  const badges = texts(story["badges"]);
  save.badges = RIGHTS.filter((right) => badges.includes(right));
  const current = story["current"];
  if (record(current) && typeof current["incident"] === "string") {
    const good = score(current["score"]);
    const problem = current["problem"];
    if (good && Number.isInteger(problem) && (problem as number) >= 0)
      save.current = { incident: current["incident"], problem: problem as number, score: good };
  }
  out.story = save;
  return out;
}

export function load(): Stored {
  try {
    return parse(localStorage.getItem(KEY));
  } catch {
    return parse(null);
  }
}

export function store(stored: Stored | null): void {
  try {
    if (stored) localStorage.setItem(KEY, JSON.stringify(stored));
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode or a full quota: play on without remembering.
  }
}
