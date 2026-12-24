import { About, Now, NONE, PLAYER_WORDS } from "@vektor/football-wasm";
import { describe, expect, it } from "vite-plus/test";
import { calendar, champion, newCup, newLeague } from "../../clubs/contests";
import {
  differs,
  drills,
  eleven,
  nearest,
  order,
  queryFor,
  recordCup,
  recordLeague,
  resultFrom,
  see,
} from "./logic";
import { DEFAULTS } from "../settings";

const choice = {
  home: "spree",
  away: "farol",
  hour: 22,
  sky: "fog",
  minutes: 6,
  skill: 2,
  pads: "home,away",
  help: 1,
} as const;

describe("query of a choice", () => {
  it("names everything, so that nothing of the last match stays", () => {
    const q = queryFor(choice);
    expect(q).toMatchObject({ home: "spree", pads: "home,away", ends: "0", drill: "0", go: "1" });
    expect(q["final"]).toBe("0");
    expect(q["contest"]).toBe("");
  });
  it("knows whether the page has to load again", () => {
    const now = new URLSearchParams(queryFor(choice));
    expect(differs(now, queryFor(choice))).toBe(false);
    expect(differs(now, queryFor({ ...choice, sky: "rain" }))).toBe(true);
    expect(differs(now, queryFor({ ...choice, drill: 2 }))).toBe(true);
    expect(differs(new URLSearchParams(), queryFor(choice))).toBe(true);
  });
});

const words = (a: number, b: number, kicks: [number, number] = [0, 0], winner = NONE) => {
  const w = new Uint32Array(48 + 25 * PLAYER_WORDS);
  w.set([a, b], Now.score);
  w.set(kicks, Now.kicks);
  w[Now.winner] = winner;
  w[Now.players + About.shirt] = 0;
  return w;
};

describe("recording a played match", () => {
  it("reads score, scorers, own goals and the shootout", () => {
    const r = resultFrom(words(1, 1, [3 | (0b111 << 8), 3 | (0b001 << 8)]), "spree", "farol", [
      { side: 0, player: 9, minute: 12, own: false },
      { side: 1, player: 3, minute: 80, own: true },
    ]);
    expect(r.goals).toEqual([1, 1]);
    expect(r.penalties).toEqual([3, 1]);
    expect(r.scorers.map((g) => [g.club, g.own ?? false])).toEqual([
      ["spree", false],
      ["spree", true],
    ]);
  });
  it("advances the cup once", () => {
    const cup = newCup(3);
    const { home, away } = cup.rounds[0]![0]!;
    const played = resultFrom(words(2, 0), home, away, []);
    const next = recordCup({ club: home, cup }, 0, played);
    expect(next.cup.round).toBe(1);
    expect(next.cup.results[0]![0]!.goals).toEqual([2, 0]);
    expect(recordCup(next, 0, played)).toBe(next);
    expect(champion(next.cup)).toBeUndefined();
  });
  it("advances the league once", () => {
    const league = newLeague(5);
    const saved = { club: "spree", league };
    const played = resultFrom(words(0, 4), "spree", "farol", []);
    // Not on today: left alone.
    const wrong = recordLeague(saved, 3, played);
    expect(wrong).toBe(saved);
    const { home, away } = calendar(5)[0]![0]!;
    const next = recordLeague(saved, 0, resultFrom(words(3, 0), home, away, []));
    expect(next.league.day).toBe(1);
    expect(next.league.results).toHaveLength(8);
  });
});

describe("line-up", () => {
  it("swaps a bench player in, five at most, nobody twice", () => {
    const l = eleven();
    expect(order(l, 3, 2)).toBe(false);
    expect(order(l, 3, 12)).toBe(true);
    expect(order(l, 3, 13)).toBe(false);
    expect(order(l, 4, 12)).toBe(false);
    for (const [place, shirt] of [
      [4, 13],
      [5, 14],
      [6, 15],
      [7, 16],
    ] as const)
      expect(order(l, place, shirt)).toBe(true);
    expect(order(l, 8, 17)).toBe(false);
  });
  it("sees who has come on", () => {
    const l = eleven();
    see(
      l,
      Array.from({ length: 11 }, () => 0),
    );
    expect(l.on[5]).toBe(5);
    order(l, 3, 12);
    see(l, [0, 1, 2, 12, 4, 5, 6, 7, 8, 9, 10]);
    expect(l.ordered.size).toBe(0);
    expect(order(l, 4, 3)).toBe(false);
  });
});

describe("drills", () => {
  it("are written in sentences that begin with a capital", () => {
    for (const device of ["keys", "pad", "touch"] as const)
      for (const [, how] of drills(device, DEFAULTS))
        for (const sentence of how.split(/(?<=\.) /)) expect(sentence).toMatch(/^[A-Z]/);
  });
  it("say nothing twice", () => {
    for (const device of ["keys", "pad", "touch"] as const)
      for (const [name, how] of drills(device, DEFAULTS))
        expect(how.match(/\bAim\b/g)?.length ?? 0, name).toBeLessThanOrEqual(1);
  });
  it("tell how a shot is loaded", () => {
    const text = Object.fromEntries(drills("keys", DEFAULTS));
    expect(text["Penalties"]).toBe(
      "Aim with the arrows at a corner. Hold D to load power, then let go.",
    );
  });
  it("name the touch buttons as they are labelled", () => {
    const text = Object.fromEntries(drills("touch", DEFAULTS));
    expect(text["Crossing"]).toBe("From the wing, tap Lob to put it in the box.");
    expect(text["Defending"]).toBe(
      "Stay between him and your goal. Tap Press to press, tap Tackle to tackle, tap Switch to change player.",
    );
  });
});

const box = (left: number, top: number, width = 60, height = 40) => ({
  left,
  top,
  width,
  height,
});

describe("focus that moves by direction", () => {
  // A slider above, a row of chips, a row below.
  const slider = box(190, 200, 700, 20);
  const chips = [box(230, 370), box(300, 370), box(370, 370)];
  const below = [box(190, 420), box(260, 420)];
  const all = [slider, ...chips, ...below];
  it("stays at the end of a row instead of jumping to another", () => {
    expect(nearest(chips[2]!, all, 1, 0)).toBe(-1);
    expect(nearest(chips[0]!, all, 1, 0)).toBe(2);
  });
  it("does not pass over a wide slider", () => {
    const wide = box(190, 480, 700, 20);
    const further = box(200, 600);
    expect(nearest(below[0]!, [...all, wide, further], 0, 1)).toBe(all.length);
  });
  it("goes up and down to the nearest", () => {
    expect(nearest(chips[2]!, all, 0, 1)).toBe(5);
    expect(nearest(chips[0]!, all, 0, -1)).toBe(0);
  });
});
