import { expect, test } from "vite-plus/test";
import { fromHash, HASH, toHash } from "./link";
import { type CardSet, paste } from "./set";

const set: CardSet = {
  id: "abc-1234",
  name: "Unité 4 🌊",
  ask: "both",
  exam: "2027-01-15",
  cards: paste("der Bahnhof\tstation\ndie Brücke\tbridge\tover water\n水\twater").cards,
};
const bare = (s: CardSet | null) =>
  s && { ...s, cards: s.cards.map(({ front, back, hint }) => ({ front, back, hint })) };

test("a set comes out of its link as it went in", async () => {
  const hash = await toHash(set);
  expect(hash).toMatch(/^#set=[\w-]+$/);
  expect(bare(await fromHash(hash))).toEqual(bare(set));
});

test("pictures stay at home", async () => {
  const [first, ...rest] = set.cards;
  const pictured = {
    ...set,
    cards: [{ ...first!, picture: "data:image/png;base64,AAAA" }, ...rest],
  };
  expect(await toHash(pictured)).toBe(await toHash(set));
});

test("damaged and foreign links are no sets", async () => {
  const hash = await toHash(set);
  expect(await fromHash(hash.slice(0, -9))).toBeNull();
  expect(await fromHash(`${HASH}!!`)).toBeNull();
  expect(await fromHash(HASH)).toBeNull();
  expect(await fromHash("#menu")).toBeNull();
});

test("a tiny link that unpacks to a mountain is refused", async () => {
  const cards = [{ id: "a", front: "x".repeat(9_000_000), back: "y" }];
  expect(await fromHash(await toHash({ ...set, cards }))).toBeNull();
});
