/** What was learned when, how it went, and the licences. Kept in the browser beside `play/progress.ts`, which knows only "done". */
import { type Training, usualTraining, DISTANCES, WINDS, LEVELS } from "./trainer";

export const LOGBOOK_KEY = "hudson.school";

export interface Entry {
  /** Times flown to the end. */
  times: number;
  /** Day of the last time, `2026-12-31`. */
  day: string;
  /** Steps at which it went wrong the last time. */
  rough: number[];
}
export interface Logbook {
  lessons: Record<string, Entry>;
  /** By lesson of the check: day and place. */
  licences: Record<string, { day: string; place: string }>;
  training: Training;
  /** Of the trainer, by aircraft: landings, the level of help now, points of the last one. */
  landings: Record<string, { count: number; level: number; last: number }>;
  /** The first flight was offered and answered. */
  greeted: boolean;
}

type Store = Pick<Storage, "getItem" | "setItem">;
type Raw = Record<string, unknown>;
const object = (v: unknown): Raw =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const isName = (k: string): boolean => k.length <= 40 && !(k in Object.prototype);
const count = (v: unknown, most = 1e6): number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= most ? v : 0;
const day = (v: unknown): string => (typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : "");

/** From storage: anything may be in it. */
export function parseLogbook(text: string | null): Logbook {
  let raw: Raw = {};
  try {
    raw = object(JSON.parse(text ?? "null"));
  } catch {
    // Start anew.
  }
  const book: Logbook = {
    lessons: {},
    licences: {},
    training: usualTraining(),
    landings: {},
    greeted: raw["greeted"] === true,
  };
  for (const [id, value] of Object.entries(object(raw["lessons"]))) {
    const v = object(value);
    if (!isName(id) || !count(v["times"])) continue;
    const rough = Array.isArray(v["rough"]) ? v["rough"] : [];
    book.lessons[id] = {
      times: count(v["times"]),
      day: day(v["day"]),
      rough: rough.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 50),
    };
  }
  for (const [id, value] of Object.entries(object(raw["licences"]))) {
    const v = object(value);
    if (!isName(id) || !day(v["day"])) continue;
    const place = typeof v["place"] === "string" ? v["place"].slice(0, 60) : "";
    book.licences[id] = { day: day(v["day"]), place };
  }
  for (const [id, value] of Object.entries(object(raw["landings"]))) {
    const v = object(value);
    if (isName(id))
      book.landings[id] = {
        count: count(v["count"]),
        level: count(v["level"], LEVELS.length - 1),
        last: count(v["last"], 100),
      };
  }
  const t = object(raw["training"]);
  if (Object.hasOwn(DISTANCES, String(t["distance"])))
    book.training.distance = t["distance"] as Training["distance"];
  if (Object.hasOwn(WINDS, String(t["wind"]))) book.training.wind = t["wind"] as Training["wind"];
  const help = t["help"];
  if (typeof help === "number" && Object.hasOwn(LEVELS, help)) book.training.help = help;
  return book;
}

const two = (n: number): string => String(n).padStart(2, "0");

/** In the pilot's own time zone. */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

function browserStore(): Store | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

export function createLogbook(store: Store | undefined = browserStore()) {
  let text: string | null = null;
  try {
    text = store?.getItem(LOGBOOK_KEY) ?? null;
  } catch {
    // Without storage it lasts as long as the page.
  }
  const book = parseLogbook(text);
  const save = (): void => {
    try {
      store?.setItem(LOGBOOK_KEY, JSON.stringify(book));
    } catch {
      // As above.
    }
  };
  return {
    book: book as Readonly<Logbook>,
    save,
    /** A lesson was flown to its end. A refresher of one part clears only that part. */
    flown(id: string, rough: Iterable<number>, only?: number): void {
      const before = Object.hasOwn(book.lessons, id) ? book.lessons[id]! : null;
      const now = new Set(only === undefined ? [] : (before?.rough ?? []));
      if (only !== undefined) now.delete(only);
      for (const step of rough) now.add(step);
      book.lessons[id] = {
        times: (before?.times ?? 0) + 1,
        day: today(),
        rough: [...now].toSorted((a, b) => a - b),
      };
      save();
    },
    licence(id: string, place: string): void {
      if (Object.hasOwn(book.licences, id)) return;
      book.licences[id] = { day: today(), place };
      save();
    },
    /** What went badly, the lesson flown longest ago first: at most `most`. */
    refresh(ids: readonly string[], most = 2): { id: string; step: number }[] {
      return ids
        .filter((id) => (Object.hasOwn(book.lessons, id) ? book.lessons[id]!.rough.length : 0) > 0)
        .toSorted((a, b) => book.lessons[a]!.day.localeCompare(book.lessons[b]!.day))
        .slice(0, most)
        .map((id) => ({ id, step: book.lessons[id]!.rough[0]! }));
    },
    landings(aircraft: number) {
      return (book.landings[String(aircraft)] ??= { count: 0, level: 0, last: 0 });
    },
    greet(): void {
      book.greeted = true;
      save();
    },
  };
}
export type LogbookKeeper = ReturnType<typeof createLogbook>;
