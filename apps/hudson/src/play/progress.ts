/** What has been found and achieved, kept in the browser. */
export const PROGRESS_KEY = "hudson.progress";

export type Medal = 1 | 2 | 3;

export interface Progress {
  found: string[];
  /** Best seconds per run, less is better. */
  times: Record<string, number>;
  /** Best landing mark per place, 0..100. */
  marks: Record<string, number>;
  /** 1 bronze, 2 silver, 3 gold, per task. */
  medals: Record<string, Medal>;
  /** Lessons flown to their end. */
  lessons: string[];
}

type Store = Pick<Storage, "getItem" | "setItem">;

const isName = (k: string) => k.length > 0 && k.length <= 64 && !(k in Object.prototype);
const isTime = (v: unknown): v is number => typeof v === "number" && v > 0 && v < 86_400;
const isMark = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= 100;
const isMedal = (v: unknown): v is Medal => v === 1 || v === 2 || v === 3;

function table<T>(from: unknown, good: (v: unknown) => v is T): Record<string, T> {
  const out: Record<string, T> = {};
  if (from && typeof from === "object" && !Array.isArray(from))
    for (const [k, v] of Object.entries(from)) if (isName(k) && good(v)) out[k] = v;
  return out;
}

const names = (from: unknown): string[] =>
  Array.isArray(from)
    ? [...new Set(from.filter((v): v is string => typeof v === "string" && isName(v)))]
    : [];

/** From storage: anything may be in it. */
export function parseProgress(text: string | null): Progress {
  let raw: Partial<Record<keyof Progress, unknown>> = {};
  try {
    const value: unknown = JSON.parse(text ?? "{}");
    if (value && typeof value === "object") raw = value;
  } catch {
    // Start anew.
  }
  return {
    found: names(raw.found),
    times: table(raw.times, isTime),
    marks: table(raw.marks, isMark),
    medals: table(raw.medals, isMedal),
    lessons: names(raw.lessons),
  };
}

const own = <T>(of: Record<string, T>, id: string): T | undefined =>
  Object.hasOwn(of, id) ? of[id] : undefined;

function browserStore(): Store | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

export function createProgress(store: Store | undefined = browserStore()) {
  let text: string | null = null;
  try {
    text = store?.getItem(PROGRESS_KEY) ?? null;
  } catch {
    // Without storage it lasts as long as the page.
  }
  const data = parseProgress(text);
  const found = new Set(data.found);
  const save = () => {
    try {
      store?.setItem(PROGRESS_KEY, JSON.stringify(data));
    } catch {
      // As above.
    }
  };
  /** Keeps `value` if it is good and beats what is there. */
  const keep = <T extends number>(
    of: Record<string, T>,
    id: string,
    value: T,
    good: (v: unknown) => v is T,
    beats: (a: T, b: T) => boolean,
  ): boolean => {
    const old = own(of, id);
    if (!isName(id) || !good(value) || (old !== undefined && !beats(value, old))) return false;
    of[id] = value;
    save();
    return true;
  };
  return {
    data: data as Readonly<Progress>,
    found: (id: string): boolean => found.has(id),
    /** True when it is new. */
    find(id: string): boolean {
      if (!isName(id) || found.has(id)) return false;
      found.add(id);
      data.found.push(id);
      save();
      return true;
    },
    learned: (lesson: string): boolean => data.lessons.includes(lesson),
    learn(lesson: string): void {
      if (!isName(lesson) || data.lessons.includes(lesson)) return;
      data.lessons.push(lesson);
      save();
    },
    best: (run: string) => own(data.times, run),
    /** True for a new best. */
    bridgeTime: (run: string, seconds: number) =>
      keep(data.times, run, seconds, isTime, (a, b) => a < b),
    mark: (place: string) => own(data.marks, place),
    landing: (place: string, mark: number) =>
      keep(data.marks, place, mark, isMark, (a, b) => a > b),
    medalOf: (task: string) => own(data.medals, task),
    medal: (task: string, rank: Medal) => keep(data.medals, task, rank, isMedal, (a, b) => a > b),
  };
}
