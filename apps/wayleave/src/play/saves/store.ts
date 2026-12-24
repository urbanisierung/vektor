/** Ten slots of the player's and one of the game's own, in IndexedDB or, where there is none, in memory. Nothing here throws. */

export const SLOTS = 10;
export type SlotId = number | "auto";

export interface Slot {
  slot: SlotId;
  name: string;
  day: number;
  people: number;
  money: number;
  /** Milliseconds, as `Date.now()`. */
  when: number;
  /** A data URL. */
  picture?: string;
  bytes: Uint8Array<ArrayBuffer>;
}

export interface Shelf {
  get(slot: SlotId): Promise<Slot | undefined>;
  set(save: Slot): Promise<void>;
  delete(slot: SlotId): Promise<void>;
  list(): Promise<Slot[]>;
}

export interface Store extends Shelf {
  /** False: saves are gone when the page is closed. */
  readonly lasting: boolean;
}

export function memoryShelf(): Shelf {
  const saves = new Map<SlotId, Slot>();
  return {
    get: async (slot) => saves.get(slot),
    set: async (save) => void saves.set(save.slot, save),
    delete: async (slot) => void saves.delete(slot),
    list: async () => [...saves.values()],
  };
}

const NAME = "wayleave";
const TABLE = "saves";
/** Some browsers never answer an open. Long, for a page that is busy building its first picture. */
const PATIENCE = 15_000;

export function indexedShelf(factory: IDBFactory): Promise<Shelf> {
  return new Promise((resolve, reject) => {
    const open = factory.open(NAME, 1);
    const timer = setTimeout(() => reject(new Error("IndexedDB does not answer")), PATIENCE);
    const fail = () => {
      clearTimeout(timer);
      reject(open.error ?? new Error("IndexedDB is blocked"));
    };
    open.addEventListener("error", fail);
    open.addEventListener("blocked", fail);
    open.addEventListener("upgradeneeded", () => {
      open.result.createObjectStore(TABLE, { keyPath: "slot" });
    });
    open.addEventListener("success", () => {
      clearTimeout(timer);
      const db = open.result;
      db.addEventListener("versionchange", () => db.close());
      // Resolves when the transaction is done: a write that was rolled back has failed.
      const run = <T>(mode: IDBTransactionMode, act: (table: IDBObjectStore) => IDBRequest<T>) =>
        new Promise<T>((done, failed) => {
          const tx = db.transaction(TABLE, mode);
          const request = act(tx.objectStore(TABLE));
          tx.addEventListener("complete", () => done(request.result));
          tx.addEventListener("abort", () => failed(tx.error));
        });
      resolve({
        get: (slot) => run<Slot | undefined>("readonly", (t) => t.get(slot)),
        set: async (save) => void (await run("readwrite", (t) => t.put(save))),
        delete: async (slot) => void (await run("readwrite", (t) => t.delete(slot))),
        list: () => run<Slot[]>("readonly", (t) => t.getAll()),
      });
    });
  });
}

function browserShelf(): (() => Promise<Shelf>) | undefined {
  try {
    const factory = globalThis.indexedDB;
    return factory ? () => indexedShelf(factory) : undefined;
  } catch {
    return undefined;
  }
}

const isId = (v: unknown): v is SlotId =>
  v === "auto" || (Number.isInteger(v) && (v as number) >= 0 && (v as number) < SLOTS);

/** What lies on a disk may be anything. */
function isSlot(v: unknown): v is Slot {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    isId(s["slot"]) &&
    typeof s["name"] === "string" &&
    ["day", "people", "money", "when"].every((k) => Number.isFinite(s[k])) &&
    (s["picture"] === undefined || typeof s["picture"] === "string") &&
    s["bytes"] instanceof Uint8Array
  );
}

const order = (s: Slot): number => (s.slot === "auto" ? -1 : s.slot);

export async function openStore(
  open: (() => Promise<Shelf>) | undefined = browserShelf(),
): Promise<Store> {
  let disk: Shelf | undefined;
  try {
    disk = await open?.();
  } catch {
    disk = undefined;
  }
  let lasting = disk !== undefined;
  /** What the disk would not take. */
  const spare = memoryShelf();
  const onDisk = async <T>(act: (shelf: Shelf) => Promise<T>): Promise<T | undefined> => {
    if (!disk) return undefined;
    try {
      return await act(disk);
    } catch {
      lasting = false;
      return undefined;
    }
  };
  return {
    get lasting() {
      return lasting;
    },
    async get(slot) {
      const found = (await spare.get(slot)) ?? (await onDisk((d) => d.get(slot)));
      return isSlot(found) ? found : undefined;
    },
    async set(save) {
      if (!isSlot(save)) return;
      const done = await onDisk(async (d) => {
        await d.set(save);
        return true;
      });
      await (done ? spare.delete(save.slot) : spare.set(save));
    },
    async delete(slot) {
      await spare.delete(slot);
      await onDisk((d) => d.delete(slot));
    },
    async list() {
      const all = new Map<SlotId, Slot>();
      for (const s of (await onDisk((d) => d.list())) ?? []) if (isSlot(s)) all.set(s.slot, s);
      for (const s of await spare.list()) all.set(s.slot, s);
      return [...all.values()].toSorted((a, b) => order(a) - order(b));
    },
  };
}

/** A shelf that can be used at once, while the store behind it is still opening. */
export function later(opening: Promise<Shelf>): Shelf {
  return {
    get: async (slot) => (await opening).get(slot),
    set: async (save) => (await opening).set(save),
    delete: async (slot) => (await opening).delete(slot),
    list: async () => (await opening).list(),
  };
}
