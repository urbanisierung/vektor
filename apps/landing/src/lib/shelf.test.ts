import { expect, test } from "vite-plus/test";
import { type Game, GAMES } from "./game";
import { SHELF } from "./shelf";

test("the front page shows every game once", () => {
  expect(SHELF.map(({ game }) => game).toSorted()).toEqual(
    (Object.keys(GAMES) as Game[]).toSorted(),
  );
});

test("a card says in a few words what the game is", () => {
  for (const { game, kind, text, alt } of SHELF) {
    expect(kind.length, game).toBeGreaterThan(0);
    expect(kind.length, `${game}: fits one line on a phone`).toBeLessThanOrEqual(22);
    expect(text.length, `${game}: three lines on a card`).toBeLessThanOrEqual(110);
    expect(alt.length, game).toBeGreaterThan(20);
  }
});
