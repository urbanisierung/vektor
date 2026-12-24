/** The pure part of the menus: queries, what a played match means for a contest, and the line-up. */
import { Now, SQUAD } from "@vektor/football-wasm";
import {
  type Cup,
  goalBy,
  type League,
  type MatchResult,
  playDay,
  playRound,
} from "../../clubs/contests";
import { fixtureOf } from "../../fixture";
import type { Device } from "../api";
import { buttonName } from "../hud/logic";
import type { Scored } from "../record";
import type { Action, Settings } from "../settings";

export interface Choice {
  home: string;
  away: string;
  hour: number;
  sky: string;
  minutes: number;
  skill: number;
  pads: string;
  help: number;
  ends?: number;
  drill?: number;
  final?: boolean;
  contest?: "cup" | "league";
  round?: number;
}

/** Every key, so that nothing of the last match stays in the page's query. */
export const queryFor = (c: Choice): Record<string, string> => ({
  home: c.home,
  away: c.away,
  hour: String(c.hour),
  sky: c.sky,
  minutes: String(c.minutes),
  skill: String(c.skill),
  pads: c.pads,
  help: String(c.help),
  ends: String(c.ends ?? 0),
  drill: String(c.drill ?? 0),
  final: c.final ? "1" : "0",
  contest: c.contest ?? "",
  round: String(c.round ?? 0),
  // Drills and shootouts have no walk-out.
  intro: c.drill || c.ends === 3 ? "0" : "1",
  go: "1",
});

const matchOf = (p: URLSearchParams): string =>
  JSON.stringify([
    fixtureOf(p),
    p.get("final") ?? "0",
    p.get("contest") ?? "",
    p.get("round") ?? "0",
  ]);

/** Whether the match standing in the page is another one than `changes` ask for. */
export function differs(params: URLSearchParams, changes: Record<string, string>): boolean {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) next.set(key, value);
  return matchOf(params) !== matchOf(next);
}

/** The match at its end, as the contests want it. */
export function resultFrom(
  words: Uint32Array,
  home: string,
  away: string,
  goals: readonly Scored[],
): MatchResult {
  const clubs = [home, away] as const;
  const result: MatchResult = {
    home,
    away,
    goals: [words[Now.score]!, words[Now.score + 1]!],
    scorers: goals.map((g) =>
      goalBy(clubs[g.own ? 1 - g.side : g.side]!, g.player, g.minute, g.own),
    ),
  };
  if (words[Now.half]! >= 2) result.extraTime = true;
  const kicks = [words[Now.kicks]!, words[Now.kicks + 1]!];
  if (kicks[0]! & 255) {
    const [a, b] = kicks.map((k) => (k >> 8).toString(2).split("1").length - 1);
    result.penalties = [a!, b!];
  }
  return result;
}

export interface SavedCup {
  club: string;
  cup: Cup;
}
export interface SavedLeague {
  club: string;
  league: League;
}

/** The same object when the match is not the one that is on. */
export function recordCup(saved: SavedCup, round: number, played: MatchResult): SavedCup {
  if (saved.cup.round !== round) return saved;
  try {
    return { ...saved, cup: playRound(saved.cup, played) };
  } catch {
    return saved;
  }
}
export function recordLeague(saved: SavedLeague, day: number, played: MatchResult): SavedLeague {
  if (saved.league.day !== day) return saved;
  try {
    return { ...saved, league: playDay(saved.league, played) };
  } catch {
    return saved;
  }
}

/** One team during a match: who is on by place, who was ordered on, who may not come again. */
export interface Eleven {
  on: number[];
  ordered: Map<number, number>;
  used: Set<number>;
  made: number;
}
export const eleven = (): Eleven => {
  const on = Array.from({ length: 11 }, (_, i) => i);
  return { on, ordered: new Map(), used: new Set(on), made: 0 };
};

/** `shirt` for the one at `place`, as the match accepts it: five changes, nobody twice. */
export function order(l: Eleven, place: number, shirt: number): boolean {
  if (l.made >= 5 || shirt < 0 || shirt >= SQUAD || l.used.has(shirt) || l.ordered.has(place))
    return false;
  l.ordered.set(place, shirt);
  l.used.add(shirt);
  l.made++;
  return true;
}

/** The shirts that are on the pitch now. */
export function see(l: Eleven, on: readonly number[]): void {
  // Before the first tick the match has not said who plays.
  if (new Set(on).size < 11) return;
  on.forEach((shirt, place) => {
    l.on[place] = shirt;
    l.used.add(shirt);
    if (l.ordered.get(place) === shirt) l.ordered.delete(place);
  });
}

const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

/** The six drills: name, and how to play it with what is in the hands. */
export function drills(device: Device, settings: Settings): [string, string][] {
  const say = (action: Action): string =>
    `${device === "touch" ? "tap" : "press"} ${buttonName(action, device, settings)}`;
  const aim = device === "keys" ? "Aim with the arrows" : "Aim with the stick";
  const shoot =
    device === "touch"
      ? "Swipe towards the goal, or hold Shoot; a curved swipe bends the ball."
      : `Hold to load power: ${say("shoot")}, then let go. ${aim}.`;
  // Without the ball the touch buttons say what they do then.
  const [press, tackle, change] =
    device === "touch"
      ? ["tap Press", "tap Tackle", "tap Switch"]
      : [say("pass"), say("shoot"), say("switch")];
  return [
    [
      "Passing",
      `${aim} at a free mate and ${say("pass")}. To send him into space, ${say("through")}.`,
    ],
    ["Shooting", shoot],
    ["Crossing", `From the wing, ${say("loft")} to put it in the box.`],
    [
      "Defending",
      `Stay between him and your goal. ${capital(press!)} to press, ${tackle} to tackle, ${change} to change player.`,
    ],
    ["Free kicks", `${shoot} Go over or round the wall.`],
    ["Penalties", `${aim} at a corner. ${shoot}`],
  ];
}
