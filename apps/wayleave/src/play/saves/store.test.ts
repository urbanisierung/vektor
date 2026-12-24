import { describe, expect, test } from "vite-plus/test";
import { memoryShelf, openStore, type Shelf, type Slot } from "./store";

const slot = (id: Slot["slot"], name = "Ashby"): Slot => ({
  slot: id,
  name,
  day: 31,
  people: 120,
  money: 5000,
  when: 1,
  bytes: Uint8Array.of(1, 2, 3),
});

const no = async (): Promise<never> => Promise.reject(new Error("quota"));

describe("store", () => {
  test("memory shelf keeps, lists and deletes", async () => {
    const shelf = memoryShelf();
    await shelf.set(slot(3));
    expect((await shelf.get(3))?.name).toBe("Ashby");
    expect(await shelf.list()).toHaveLength(1);
    await shelf.delete(3);
    expect(await shelf.get(3)).toBeUndefined();
  });

  test("lists auto first, then by number, and refuses other slots", async () => {
    const store = await openStore(async () => memoryShelf());
    for (const id of [9, "auto", 0, 10, -1, 1.5] as const) await store.set(slot(id));
    expect((await store.list()).map((s) => s.slot)).toEqual(["auto", 0, 9]);
    expect(store.lasting).toBe(true);
  });

  test("falls back to memory without IndexedDB", async () => {
    for (const open of [undefined, async () => Promise.reject(new Error("blocked"))]) {
      const store = await openStore(open);
      expect(store.lasting).toBe(false);
      await store.set(slot(1));
      expect((await store.get(1))?.name).toBe("Ashby");
    }
  });

  test("a shelf that fails later loses nothing", async () => {
    const bad: Shelf = { get: no, set: no, delete: no, list: no };
    const store = await openStore(async () => bad);
    await store.set(slot(2));
    expect(store.lasting).toBe(false);
    expect((await store.get(2))?.name).toBe("Ashby");
    expect(await store.list()).toHaveLength(1);
    await store.delete(2);
    expect(await store.list()).toEqual([]);
  });

  test("junk on the shelf is not a save", async () => {
    const shelf = memoryShelf();
    await shelf.set({ slot: 4 } as Slot);
    const store = await openStore(async () => shelf);
    expect(await store.get(4)).toBeUndefined();
    expect(await store.list()).toEqual([]);
  });
});
