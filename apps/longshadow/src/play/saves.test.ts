import { expect, test } from "vite-plus/test";
import { createSaves } from "./saves";

function memory() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}
const meta = (at: number) => ({ at, place: 1, hour: 2, bells: 3, played: 60 });
const bytes = Uint8Array.from({ length: 1200 }, (_, i) => i % 256);

test("a save comes back as it was written", () => {
  const storage = memory();
  const saves = createSaves(storage);
  expect(saves.latest()).toBe(-1);
  expect(saves.write(1, bytes, meta(5))).toBe(true);
  expect([...storage.map.keys()]).toEqual(["longshadow.save.1"]);
  expect(saves.read(1)).toEqual({ bytes, meta: meta(5) });
  expect(saves.list()).toEqual([null, meta(5), null]);
  saves.write(2, bytes, meta(9));
  saves.write(0, bytes, meta(7));
  expect(saves.latest()).toBe(2);
  saves.erase(2);
  expect(saves.latest()).toBe(0);
});

test("a broken main copy falls back to the last good one", () => {
  const storage = memory();
  const saves = createSaves(storage);
  saves.write(0, bytes, meta(1));
  saves.write(0, bytes, meta(2));
  const key = "longshadow.save.0";
  const good = storage.map.get(key)!;
  for (const bad of ["{", "null", good.replace('"bells":3', '"bells":4')]) {
    storage.map.set(key, bad);
    expect(saves.read(0)?.meta.at).toBe(1);
  }
  // Writing over a broken copy keeps the good backup.
  saves.write(0, bytes, meta(3));
  storage.map.set(key, "{");
  expect(saves.read(0)?.meta.at).toBe(1);
  saves.erase(0);
  expect(storage.map.size).toBe(0);
});

const no = (): never => {
  throw new Error("quota");
};

test("a storage that refuses never throws", () => {
  for (const storage of [null, { getItem: no, setItem: no, removeItem: no }]) {
    const saves = createSaves(storage);
    expect(saves.write(0, bytes, meta(1))).toBe(false);
    expect(saves.read(0)).toBeNull();
    expect(saves.list()).toEqual([null, null, null]);
    expect(saves.latest()).toBe(-1);
    expect(() => saves.erase(0)).not.toThrow();
  }
  expect(createSaves(memory()).write(3, bytes, meta(1))).toBe(false);
});
