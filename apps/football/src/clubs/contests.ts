/** Floodlight Cup and league: draw, calendar, table, matches nobody plays. Pure and plain data, so that `play` can save it. */
import { CLUBS, clubOf } from "./list";
import { chance, type Position, squadOf } from "./squads";

export interface Fixture {
  home: string;
  away: string;
}
export interface Goal {
  club: string;
  /** Index in `squadOf(club)`. */
  player: number;
  name: string;
  minute: number;
  /** Own goal: `club` and `player` are who put it in, the goal counts for the other side. */
  own?: boolean;
}
export interface MatchResult extends Fixture {
  /** Home, away; with extra time, without the shootout. */
  goals: [number, number];
  scorers: Goal[];
  extraTime?: boolean;
  penalties?: [number, number];
}
export interface League {
  seed: number;
  /** The next match day, 0..15; 15: over. */
  day: number;
  results: MatchResult[];
}
export interface Cup {
  seed: number;
  /** The next round, 0..4; 4: over. */
  round: number;
  /** The draw and, as they become known, the later rounds. */
  rounds: Fixture[][];
  results: MatchResult[][];
}
export interface Row {
  club: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  for: number;
  against: number;
  points: number;
}
export interface Scorer {
  club: string;
  player: number;
  name: string;
  goals: number;
}
export type Outcome = "W" | "D" | "L";

const dice = (key: string): (() => number) => {
  let n = 0;
  return () => chance(key, n++);
};

function shuffled(key: string): string[] {
  const roll = dice(key);
  const ids = CLUBS.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  }
  return ids;
}

/** Fifteen match days: the circle method, the club in the middle being the sixteenth. */
export function calendar(seed: number): Fixture[][] {
  const ids = shuffled(`league|${seed}`);
  // Each of the fifteen on the circle is at home to the seven that follow it.
  const fixture = (a: number, b: number): Fixture => {
    const first = b === 15 ? a < 8 : (b - a + 15) % 15 <= 7;
    return first ? { home: ids[a]!, away: ids[b]! } : { home: ids[b]!, away: ids[a]! };
  };
  return Array.from({ length: 15 }, (_, day) => [
    fixture(day, 15),
    ...Array.from({ length: 7 }, (_unused, k) => fixture((day + k + 1) % 15, (day - k + 14) % 15)),
  ]);
}

const WEIGHT: Readonly<Record<Position, number>> = {
  GK: 0,
  LB: 1,
  CB: 1,
  RB: 1,
  DM: 1.2,
  CM: 2.5,
  AM: 5,
  LM: 4,
  RM: 4,
  LW: 6,
  RW: 6,
  ST: 10,
};

/** A goal as `play` records it: the name follows from club and squad index. */
export function goalBy(club: string, player: number, minute: number, own = false): Goal {
  const p = squadOf(clubOf(club))[player];
  if (!p) throw new RangeError(`no player ${player}`);
  return { club, player, name: `${p.first} ${p.name}`, minute, ...(own && { own }) };
}

function scorer(club: string, roll: () => number): number {
  const weights = squadOf(clubOf(club)).map(
    // The bench plays less.
    (p, i) => WEIGHT[p.position] * p.skills.finishing * (i < 11 ? 1 : 0.3),
  );
  let at = roll() * weights.reduce((a, b) => a + b, 0);
  const found = weights.findIndex((w) => (at -= w) < 0);
  return found < 0 ? 9 : found;
}

function poisson(mean: number, roll: () => number): number {
  const floor = Math.exp(-mean);
  let n = 0;
  for (let p = roll(); p > floor; p *= roll()) n++;
  return n;
}

function shootout(roll: () => number): [number, number] {
  const score: [number, number] = [0, 0];
  const left = [5, 5];
  // Over once the one behind cannot catch up with what they still have to shoot.
  const decided = (): boolean => score[0] > score[1] + left[1]! || score[1] > score[0] + left[0]!;
  for (let kick = 0; kick < 10 && !decided(); kick++) {
    const side = (kick % 2) as 0 | 1;
    left[side]!--;
    if (roll() < 0.75) score[side]++;
  }
  while (score[0] === score[1])
    for (const side of [0, 1] as const) if (roll() < 0.75) score[side]++;
  return score;
}

/** A match nobody plays: the same key gives the same result. */
export function simulate(key: string, home: string, away: string, knockout = false): MatchResult {
  const roll = dice(`${key}|${home}|${away}`);
  const edge = Math.exp(2.5 * (clubOf(home).strength - clubOf(away).strength));
  const means = [1.45 * edge, 1.2 / edge] as const;
  const result: MatchResult = { home, away, goals: [0, 0], scorers: [] };
  const play = (share: number, from: number, length: number): void => {
    [home, away].forEach((club, side) => {
      for (let n = poisson(means[side]! * share, roll); n > 0; n--) {
        const minute = from + 1 + Math.floor(roll() * length);
        result.goals[side]!++;
        result.scorers.push(goalBy(club, scorer(club, roll), minute));
      }
    });
  };
  play(1, 0, 90);
  if (knockout && result.goals[0] === result.goals[1]) {
    result.extraTime = true;
    play(1 / 3, 90, 30);
    if (result.goals[0] === result.goals[1]) result.penalties = shootout(roll);
  }
  result.scorers.sort((a, b) => a.minute - b.minute);
  return result;
}

/** The results of one day or round: `played` in its place, the rest simulated. */
function settle(
  key: string,
  fixtures: readonly Fixture[],
  knockout: boolean,
  played?: MatchResult,
): MatchResult[] {
  const is = (f: Fixture): boolean => f.home === played?.home && f.away === played.away;
  if (played && !fixtures.some(is)) {
    throw new RangeError(`${played.home} against ${played.away} is not on now`);
  }
  return fixtures.map((f) => (is(f) ? played! : simulate(key, f.home, f.away, knockout)));
}

export const newLeague = (seed: number): League => ({ seed, day: 0, results: [] });

export function playDay(league: League, played?: MatchResult): League {
  const fixtures = calendar(league.seed)[league.day];
  if (!fixtures) throw new RangeError("the season is over");
  const results = settle(`league|${league.seed}|${league.day}`, fixtures, false, played);
  return { ...league, day: league.day + 1, results: [...league.results, ...results] };
}

const pair = (ids: readonly string[]): Fixture[] =>
  Array.from({ length: ids.length / 2 }, (_, i) => ({ home: ids[2 * i]!, away: ids[2 * i + 1]! }));

export const newCup = (seed: number): Cup => ({
  seed,
  round: 0,
  rounds: [pair(shuffled(`cup|${seed}`))],
  results: [],
});

const winner = (r: MatchResult): string => {
  const [a, b] = r.goals[0] === r.goals[1] ? (r.penalties ?? r.goals) : r.goals;
  if (a === b) throw new RangeError("a cup match needs a winner");
  return a > b ? r.home : r.away;
};

export function playRound(cup: Cup, played?: MatchResult): Cup {
  const fixtures = cup.rounds[cup.round];
  if (!fixtures || cup.results.length > cup.round) throw new RangeError("the cup is over");
  const results = settle(`cup|${cup.seed}|${cup.round}`, fixtures, true, played);
  const through = results.map(winner);
  return {
    ...cup,
    round: cup.round + 1,
    rounds: through.length > 1 ? [...cup.rounds, pair(through)] : cup.rounds,
    results: [...cup.results, results],
  };
}

export function champion(cup: Cup): string | undefined {
  const final = cup.results[3]?.[0];
  return final && winner(final);
}

function tally(results: readonly MatchResult[], ids: readonly string[]): Map<string, Row> {
  const rows = new Map(
    ids.map((club): [string, Row] => [
      club,
      { club, played: 0, won: 0, drawn: 0, lost: 0, for: 0, against: 0, points: 0 },
    ]),
  );
  const add = (row: Row, scored: number, conceded: number): void => {
    row.played++;
    row.for += scored;
    row.against += conceded;
    row[scored > conceded ? "won" : scored < conceded ? "lost" : "drawn"]++;
    row.points = 3 * row.won + row.drawn;
  };
  for (const r of results) {
    const home = rows.get(r.home);
    const away = rows.get(r.away);
    if (!home || !away) continue;
    add(home, r.goals[0], r.goals[1]);
    add(away, r.goals[1], r.goals[0]);
  }
  return rows;
}

const better = (a: Row, b: Row): number =>
  b.points - a.points || b.for - b.against - (a.for - a.against) || b.for - a.for;

/** Points, goal difference, goals, the meetings of those still level, name. */
export function table(results: readonly MatchResult[]): Row[] {
  const all = [
    ...tally(
      results,
      CLUBS.map((c) => c.id),
    ).values(),
  ];
  const among = new Map<string, Row>();
  for (const row of all) {
    const level = all.filter((other) => better(row, other) === 0).map((r) => r.club);
    among.set(row.club, tally(results, level).get(row.club)!);
  }
  return all.toSorted(
    (a, b) =>
      better(a, b) ||
      better(among.get(a.club)!, among.get(b.club)!) ||
      clubOf(a.club).name.localeCompare(clubOf(b.club).name, "en"),
  );
}

export function topScorers(results: readonly MatchResult[], limit = 10): Scorer[] {
  const found = new Map<string, Scorer>();
  for (const { club, player, name, own } of results.flatMap((r) => r.scorers)) {
    if (own) continue;
    const key = `${club}|${player}`;
    const entry = found.get(key) ?? { club, player, name, goals: 0 };
    entry.goals++;
    found.set(key, entry);
  }
  return [...found.values()]
    .toSorted((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, "en"))
    .slice(0, limit);
}

/** The last five of a club, the latest last; `results` in the order played. A shootout counts as a draw. */
export function form(results: readonly MatchResult[], club: string): Outcome[] {
  return results
    .filter((r) => r.home === club || r.away === club)
    .slice(-5)
    .map((r) => {
      const lead = (r.goals[0] - r.goals[1]) * (r.home === club ? 1 : -1);
      return lead > 0 ? "W" : lead < 0 ? "L" : "D";
    });
}
