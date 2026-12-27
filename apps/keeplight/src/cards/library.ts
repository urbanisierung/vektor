/** Everything a player has: sets, what is remembered, finds, settings. In IndexedDB, or in memory where there is none. */
import { HASH, isDay } from "./link";
import type { Memory } from "./memory";
import type { Memories } from "./evening";
import {
  type Ask,
  type Card,
  type CardSet,
  ISLANDS,
  islandsOf,
  keepIds,
  LONGEST,
  MOST,
  newId,
} from "./set";

export interface Settings {
  volume: number;
  typing: boolean;
  /** Up dives, as in an aeroplane. */
  invert: boolean;
  tier: "auto" | "phone" | "low" | "medium" | "high" | "ultra";
}

export interface Saved {
  version: 1;
  sets: CardSet[];
  memories: [string, Memory][];
  /** Islands whose hidden light was found, `<set>/<n>`. */
  finds: string[];
  /** Which places in the sea a set's islands have, by the set's id: an island stays where one has learned to find it. */
  places: [string, number[]][];
  evenings: number;
  settings: Settings;
  /** The first flight was explained. */
  taught: boolean;
  /** When a file was last written, and answers given since. */
  backup: { when: number; since: number };
}

export const fresh = (): Saved => ({
  version: 1,
  sets: [],
  memories: [],
  finds: [],
  places: [],
  evenings: 0,
  settings: { volume: 0.7, typing: true, invert: false, tier: "auto" },
  taught: false,
  backup: { when: 0, since: 0 },
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const text = (v: unknown, most: number): string => (typeof v === "string" ? v.slice(0, most) : "");
const count = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0;
const PICTURE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function readSet(v: unknown): CardSet | null {
  if (!isObject(v) || !Array.isArray(v["cards"])) return null;
  const cards = v["cards"].slice(0, MOST).flatMap((c: unknown): Card[] => {
    if (!isObject(c)) return [];
    const [front, back, hint] = [
      text(c["front"], LONGEST),
      text(c["back"], LONGEST),
      text(c["hint"], LONGEST),
    ];
    const picture = text(c["picture"], 2e6);
    if (!front || !back) return [];
    return [
      {
        id: text(c["id"], 16) || newId(),
        front,
        back,
        ...(hint && { hint }),
        ...(PICTURE.test(picture) && { picture }),
      },
    ];
  });
  const ask = v["ask"];
  const exam = text(v["exam"], 10);
  if (!cards.length) return null;
  return {
    id: text(v["id"], 16) || newId(),
    name: text(v["name"], 60) || "Cards",
    ask: ask === "back" || ask === "both" ? (ask as Ask) : "front",
    cards,
    ...(isDay(exam) && { exam }),
    ...(v["asleep"] === true && { asleep: true }),
  };
}

function readMemory(v: unknown): [string, Memory] | null {
  if (!Array.isArray(v) || typeof v[0] !== "string" || !isObject(v[1])) return null;
  const m = v[1];
  const [due, last, stability, difficulty] = [
    m["due"],
    m["last"],
    m["stability"],
    m["difficulty"],
  ].map(count) as [number, number, number, number];
  if (!due || !last || !stability || !difficulty) return null;
  const [reps, lapses] = [count(m["reps"]), count(m["lapses"])];
  return [v[0], { due, last, stability, difficulty, reps, lapses, held: m["held"] === true }];
}

const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/** Whatever a file or an older version holds, made whole. Null when it is nothing of ours. */
export function read(v: unknown): Saved | null {
  if (!isObject(v) || v["version"] !== 1 || !Array.isArray(v["sets"])) return null;
  const base = fresh();
  const settings = isObject(v["settings"]) ? v["settings"] : {};
  const backup = isObject(v["backup"]) ? v["backup"] : {};
  const { volume, typing, invert, tier } = settings;
  return {
    version: 1,
    sets: list(v["sets"]).flatMap((s) => readSet(s) ?? []),
    memories: list(v["memories"]).flatMap((m) => {
      const one = readMemory(m);
      return one ? [one] : [];
    }),
    finds: list(v["finds"]).filter((f) => typeof f === "string"),
    places: list(v["places"]).flatMap((p): [string, number[]][] =>
      Array.isArray(p) && typeof p[0] === "string" && Array.isArray(p[1])
        ? [[p[0], p[1].filter((n) => Number.isInteger(n) && n >= 0 && n < ISLANDS)]]
        : [],
    ),
    evenings: count(v["evenings"]),
    settings: {
      volume:
        typeof volume === "number" && volume >= 0 && volume <= 1 ? volume : base.settings.volume,
      typing: typing !== false,
      invert: invert === true,
      tier: ["phone", "low", "medium", "high", "ultra"].includes(tier as string)
        ? (tier as Settings["tier"])
        : "auto",
    },
    taught: v["taught"] === true,
    backup: { when: count(backup["when"]), since: count(backup["since"]) },
  };
}

/** Where it is kept. `get` and `set` never throw. */
export interface Shelf {
  /** False: gone when the page is closed. */
  readonly lasting: boolean;
  get(): Promise<unknown>;
  set(value: Saved): Promise<boolean>;
}

const NAME = "keeplight";
/** Some browsers never answer an open. */
const PATIENCE = 4000;

export async function openShelf(
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<Shelf> {
  const db = await new Promise<IDBDatabase | null>((resolve) => {
    if (!factory) return resolve(null);
    const timer = setTimeout(() => resolve(null), PATIENCE);
    const answer = (value: IDBDatabase | null): void => {
      clearTimeout(timer);
      resolve(value);
    };
    try {
      const open = factory.open(NAME, 1);
      open.addEventListener("upgradeneeded", () => void open.result.createObjectStore(NAME));
      open.addEventListener("success", () => answer(open.result));
      open.addEventListener("error", () => answer(null));
      open.addEventListener("blocked", () => answer(null));
    } catch {
      answer(null);
    }
  });
  if (!db) {
    let kept: unknown;
    return {
      lasting: false,
      get: async () => kept,
      async set(value) {
        kept = structuredClone(value);
        return false;
      },
    };
  }
  const run = (
    mode: IDBTransactionMode,
    act: (s: IDBObjectStore) => IDBRequest,
  ): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const t = db.transaction(NAME, mode);
      const request = act(t.objectStore(NAME));
      t.addEventListener("complete", () => resolve(request.result));
      t.addEventListener("abort", () => reject(t.error ?? new Error("not saved")));
    });
  return {
    lasting: true,
    get: () => run("readonly", (s) => s.get("all")).catch(() => undefined),
    set: (value) =>
      run("readwrite", (s) => s.put(value, "all")).then(
        () => true,
        () => false,
      ),
  };
}

export interface Library {
  readonly lasting: boolean;
  /** False once a save was refused: no room, or a private window. */
  readonly safe: boolean;
  readonly sets: readonly CardSet[];
  readonly memories: Memories;
  readonly finds: Set<string>;
  /** See `Saved.places`. */
  readonly places: Map<string, number[]>;
  readonly settings: Settings;
  evenings: number;
  taught: boolean;
  readonly backup: { when: number; since: number };
  /** Islands of all sets that are awake. */
  readonly islands: number;
  /** Adds a set, or renews the one with the same id. False: the sea has no room for its islands. */
  put(set: CardSet): boolean;
  /** Lets an island rise or sink. False: no room. */
  wake(id: string, awake: boolean): boolean;
  remove(id: string): void;
  /** Call it after every change. Saves come one after another. */
  save(): Promise<void>;
  /** Everything as text, for a file. */
  toFile(now: number): string;
  /** Joins a file with what is here: of each card the newer memory counts. Null when it is no such file, else sets that found no room. */
  fromFile(content: string): number | null;
}

const islands = (sets: readonly CardSet[]): number =>
  sets.reduce((n, s) => n + (s.asleep ? 0 : islandsOf(s.cards.length)), 0);

export async function openLibrary(shelf: Shelf, starters: () => CardSet[]): Promise<Library> {
  const stored = read(await shelf.get());
  const saved = stored ?? { ...fresh(), sets: starters() };
  const memories: Memories = new Map(saved.memories);
  const finds = new Set(saved.finds);
  const places = new Map(saved.places);
  let { sets } = saved;
  let safe = true;
  let saving: Promise<void> | null = null;
  let again = false;

  const all = (): Saved => ({
    version: 1,
    sets,
    memories: [...memories],
    finds: [...finds],
    places: [...places],
    evenings: library.evenings,
    settings: library.settings,
    taught: library.taught,
    backup: library.backup,
  });
  const change = (next: CardSet[]): boolean => {
    if (islands(next) > Math.max(ISLANDS, islands(sets))) return false;
    sets = next;
    return true;
  };
  /** Memories of cards that no set has any more. */
  const tidy = (): void => {
    const known = new Set(sets.flatMap((s) => s.cards.map((c) => `${s.id}/${c.id}`)));
    for (const key of memories.keys()) if (!known.has(key)) memories.delete(key);
  };

  const library: Library = {
    lasting: shelf.lasting,
    get safe() {
      return safe;
    },
    get sets() {
      return sets;
    },
    memories,
    finds,
    places,
    settings: saved.settings,
    evenings: saved.evenings,
    taught: saved.taught,
    backup: saved.backup,
    get islands() {
      return islands(sets);
    },
    put(set) {
      const old = sets.find((s) => s.id === set.id);
      const next = old ? { ...set, cards: keepIds(old.cards, set.cards) } : set;
      return change(old ? sets.map((s) => (s === old ? next : s)) : [...sets, next]);
    },
    wake(id, awake) {
      return change(
        sets.map((s) => {
          if (s.id !== id) return s;
          const { asleep: _, ...rest } = s;
          return awake ? rest : { ...rest, asleep: true };
        }),
      );
    },
    remove(id) {
      sets = sets.filter((s) => s.id !== id);
      for (const f of finds) if (f.startsWith(`${id}/`)) finds.delete(f);
      tidy();
    },
    save() {
      if (saving) {
        again = true;
        return saving;
      }
      saving = (async () => {
        do {
          again = false;
          safe = await shelf.set(all());
        } while (again);
        saving = null;
      })();
      return saving;
    },
    toFile(now) {
      library.backup.when = now;
      library.backup.since = 0;
      return JSON.stringify(all());
    },
    fromFile(content) {
      let other: Saved | null = null;
      try {
        other = read(JSON.parse(content));
      } catch {
        // not even JSON
      }
      if (!other) return null;
      let refused = 0;
      for (const set of other.sets) {
        const mine = sets.find((s) => s.id === set.id);
        const before = new Map(mine?.cards.map((c) => [c.front, c.id]));
        if (!library.put(set) && !library.put({ ...set, asleep: true })) {
          refused++;
          continue;
        }
        const now = new Map(sets.find((s) => s.id === set.id)!.cards.map((c) => [c.front, c.id]));
        const theirs = new Map(other.memories);
        for (const c of set.cards) {
          const memory = theirs.get(`${set.id}/${c.id}`);
          const id = before.get(c.front) ?? now.get(c.front);
          if (!memory || !id) continue;
          const key = `${set.id}/${id}`;
          const have = memories.get(key);
          if (!have || have.last < memory.last) memories.set(key, memory);
        }
      }
      for (const f of other.finds) finds.add(f);
      library.evenings = Math.max(library.evenings, other.evenings);
      library.taught ||= other.taught;
      tidy();
      return refused;
    },
  };
  return library;
}

/** The address of a page without the set that it carried. */
export const withoutSet = (href: string): string => {
  const at = href.indexOf(HASH);
  return at < 0 ? href : href.slice(0, at);
};
