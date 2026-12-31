import { expect, test } from "vite-plus/test";
import { Chance } from "./chance";
import { caseOf, fits, fitting, weekday } from "./daily";
import { before, newKept, read, today, unpack, write } from "./keep";
import { MARBLES, pick, thought } from "./marbles";
import { CUSTOMERS, customer, inWords, say, THINGS, thingOf } from "./people";
import { PLACES } from "./places";
import { fresh, Game } from "./rules";
import { STORY } from "./story";
import { Floor } from "./walk";
import { followHints } from "./bot";

test("a game comes back from the browser as it was", () => {
  const c = new Chance(4);
  const { game } = followHints(new Game(STORY, fresh()), "act3", (n) => c.below(n));
  pick(game.state, 3);
  const kept = newKept();
  kept.games[2] = { state: game.state, time: 100, when: "2026-05-04" };
  kept.days["2026-05-04"] = { tries: 2 };
  kept.slot = 2;
  const back = read(write(kept));
  expect({ ...back.games[2]!.state, node: "" }).toEqual({ ...game.state, node: "" });
  expect(back.days).toEqual(kept.days);
  // And one can finish it from there.
  followHints(new Game(STORY, back.games[2]!.state), "finished", (n) => c.below(n));
}, 60_000);

test("what a stranger wrote does no harm", () => {
  for (const bad of ["", "{", "null", "[]", '"x"', '{"games":7,"days":[1]}']) expect(read(bad)).toEqual(newKept()); // prettier-ignore
  const s = read('{"sound":7,"speed":1.5,"size":-1,"slot":9,"games":[{"at":"moon"},{"at":"office","bag":["sword","jam",3],"facts":["win",{}],"seen":[["<b>",2],["a",-1],7],"notes":["x"]}],"days":{"2026-1-1":{"tries":1},"2026-01-02":{"tries":-3}}}'); // prettier-ignore
  expect([s.sound, s.speed, s.size, s.slot, s.days]).toEqual([0.8, 1, 0, 0, {}]);
  expect(s.games[0]).toBeNull();
  expect(s.games[1]!.state).toEqual(fresh("office"));
  expect(unpack(undefined)).toBeNull();
});

test("days are counted from the calendar", () => {
  expect(today(new Date(2026, 0, 9))).toBe("2026-01-09");
  expect(before("2026-03-01", 1)).toBe("2026-02-28");
  expect([weekday("2026-01-05"), weekday("2026-01-11")]).toEqual([1, 7]);
});

test("every case of six years can be solved, in one way, and needs all that is said", () => {
  let date = "2032-01-01";
  const seen = new Set<string>();
  for (let i = 0; i < 2192; i++, date = before(date, 1)) {
    const c = caseOf(date, CUSTOMERS.length, THINGS.length);
    expect(fitting(c.jars, c.clues), date).toEqual([c.answer]);
    for (const clue of c.clues) {
      expect(fitting(c.jars, c.clues.filter((x) => x !== clue)).length, date).toBeGreaterThan(1); // prettier-ignore
      expect(fits(c.jars, c.answer, clue)).toBe(true);
      expect(say(clue).length).toBeGreaterThan(5);
    }
    expect(new Set(c.jars.map(inWords)).size).toBe(c.jars.length);
    seen.add(`${customer(c).name} ${thingOf(c)}`);
  }
  expect(seen.size).toBeGreaterThan(600);
  expect(caseOf("2026-02-03", 20, 40)).toEqual(caseOf("2026-02-03", 20, 40));
});

test("all marbles can be found, also after the end, and nobody has to climb for them", () => {
  expect(MARBLES.length).toBe(31);
  const c = new Chance(9);
  const { game } = followHints(new Game(STORY, fresh()), "finished", (n) => c.below(n));
  game.state.at = "office";
  const ways = game.near();
  for (const m of MARBLES) {
    expect(ways.has(m.scene), m.scene).toBe(true);
    const floor = new Floor(PLACES[m.scene]);
    const [x, z] = floor.nearest(m.at[0], m.at[2]);
    expect(Math.hypot(x - m.at[0], z - m.at[2]), `${m.scene} ${m.at.join(" ")}`).toBeLessThan(1.6);
    expect(pick(game.state, m.n)).toBe(true);
    expect(pick(game.state, m.n)).toBe(false);
    expect(thought(m.n + 1)).not.toContain("undefined");
  }
  const bag = game.find("marblebag", "look")!;
  expect(JSON.stringify(bag.takes[0])).toContain("All here");
}, 60_000);
