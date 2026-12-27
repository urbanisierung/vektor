import { expect, test } from "vite-plus/test";
import { answered } from "./memory";
import { openLibrary, openShelf, read, type Saved, type Shelf } from "./library";
import { type CardSet, paste } from "./set";

const NOW = Date.UTC(2027, 0, 4);
const setOf = (id: string, n: number): CardSet => ({
  id,
  name: id,
  ask: "front",
  cards: paste(Array.from({ length: n }, (_, i) => `q${i}\ta${i}`).join("\n")).cards,
});

const shelf = (): Shelf & { value: unknown } => {
  const s = {
    lasting: true,
    value: undefined as unknown,
    get: async () => s.value,
    async set(v: Saved) {
      s.value = structuredClone(v);
      return true;
    },
  };
  return s;
};

test("what was saved is there again; starters come only once", async () => {
  const s = shelf();
  const one = await openLibrary(s, () => [setOf("start", 3)]);
  const key = `start/${one.sets[0]!.cards[0]!.id}`;
  one.memories.set(key, answered(undefined, "good", NOW));
  one.remove("nothing");
  one.settings.volume = 0.2;
  await one.save();
  const two = await openLibrary(s, () => [setOf("other", 3)]);
  expect(two.sets.map((x) => x.id)).toEqual(["start"]);
  expect(two.memories.get(key)).toEqual(one.memories.get(key));
  expect(two.settings.volume).toBe(0.2);
  two.remove("start");
  await two.save();
  expect((await openLibrary(s, () => [setOf("other", 3)])).sets).toEqual([]);
  expect(two.memories.size).toBe(0);
});

test("two saves at once: the later state is what stays", async () => {
  const s = shelf();
  const l = await openLibrary(s, () => []);
  const first = l.save();
  l.evenings = 5;
  void l.save();
  await first;
  expect((s.value as Saved).evenings).toBe(5);
});

test("the sea has room for sixteen islands; a sunken set makes room", async () => {
  const l = await openLibrary(shelf(), () => []);
  expect(l.put(setOf("a", 400))).toBe(true);
  expect(l.put(setOf("b", 240))).toBe(true);
  expect(l.islands).toBe(16);
  expect(l.put(setOf("c", 1))).toBe(false);
  l.wake("a", false);
  expect(l.put(setOf("c", 1))).toBe(true);
  expect(l.wake("a", true)).toBe(false);
});

test("a set that comes a second time keeps what is known", async () => {
  const l = await openLibrary(shelf(), () => [setOf("a", 2)]);
  const id = l.sets[0]!.cards[1]!.id;
  l.put({ ...setOf("a", 3), name: "new name" });
  expect(l.sets).toHaveLength(1);
  expect(l.sets[0]!.cards[1]!.id).toBe(id);
  expect(l.sets[0]!.cards).toHaveLength(3);
});

test("a file moves everything to another device, and the newer memory of a card wins", async () => {
  const a = await openLibrary(shelf(), () => [setOf("s", 2)]);
  const [x, y] = a.sets[0]!.cards.map((c) => `s/${c.id}`) as [string, string];
  a.memories.set(x, answered(undefined, "good", NOW));
  a.memories.set(y, answered(undefined, "good", NOW + 9000));
  const file = a.toFile(NOW);

  const empty = await openLibrary(shelf(), () => []);
  expect(empty.fromFile(file)).toBe(0);
  expect(empty.memories.size).toBe(2);

  a.memories.set(x, answered(undefined, "missed", NOW + 5000));
  a.memories.set(y, answered(undefined, "missed", NOW + 5000));
  a.fromFile(file);
  expect(a.memories.get(x)!.held).toBe(false);
  expect(a.memories.get(y)!.held).toBe(true);
});

test("the same link on two devices, then a file: cards meet by their questions", async () => {
  const [a, b] = (await Promise.all(
    [0, 1].map(() => openLibrary(shelf(), () => [setOf("s", 2)])),
  )) as [Awaited<ReturnType<typeof openLibrary>>, Awaited<ReturnType<typeof openLibrary>>];
  a.memories.set(`s/${a.sets[0]!.cards[0]!.id}`, answered(undefined, "good", NOW));
  b.fromFile(a.toFile(NOW));
  expect(b.memories.has(`s/${b.sets[0]!.cards[0]!.id}`)).toBe(true);
});

test("foreign files are refused, broken parts left out", async () => {
  const l = await openLibrary(shelf(), () => []);
  expect(l.fromFile("hello")).toBeNull();
  expect(l.fromFile('{"version":2}')).toBeNull();
  const odd = read({
    version: 1,
    sets: [{ cards: [{ front: "a", back: "b", picture: "javascript:x" }, { front: 3 }] }, 7],
    memories: [["a/b", { due: "x" }], null],
    settings: { volume: 9 },
  })!;
  expect(odd.sets[0]!.cards).toHaveLength(1);
  expect(odd.sets[0]!.cards[0]).not.toHaveProperty("picture");
  expect(odd.memories).toEqual([]);
  expect(odd.settings.volume).toBe(0.7);
});

test("without IndexedDB it plays on, and says so", async () => {
  const s = await openShelf(undefined);
  expect(s.lasting).toBe(false);
});
