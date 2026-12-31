/** The clubs, the season, the cups and the match of the day: who plays whom, where and by which rules. */
import { Chance, seedOf } from "./chance";
import { type BoatName, BOAT_NAMES, type TubName, TUB_NAMES, type Twist, TWIST_NAMES } from "./tuning"; // prettier-ignore
import type { Crew } from "./world";

export interface Club {
  id: string;
  name: string;
  says: string;
  home: TubName;
  /** Its colours: hull and trim. */
  hull: number;
  trim: number;
  /** Against the others of its league, 0..1. */
  good: number;
  crew: readonly [Crew, Crew, Crew];
}
const club = (id: string, name: string, says: string, home: TubName, hull: number, trim: number, good: number, ...crew: [string, BoatName][]): Club => // prettier-ignore
  ({ id, name, says, home, hull, trim, good, crew: crew.map(([n, boat]) => ({ name: n, boat })) as unknown as Club["crew"] }); // prettier-ignore
export const CLUBS: readonly Club[] = [
  club("loofah", "Loofah Rangers", "They scrub until the last second.", "rolltop", 0xe8a13a, 0x5a3a1c, 0.55, ["Pim", "sponge"], ["Orla", "tug"], ["Bas", "nut"]), // prettier-ignore
  club("backwash", "Backwash", "What you send them comes back.", "boiler", 0x2f8f83, 0xf4e3b5, 0.7, ["Ines", "sub"], ["Kofi", "wheel"], ["Lotte", "dish"]), // prettier-ignore
  club("coldtap", "Cold Tap Club", "Nobody has ever seen them shiver.", "sink", 0x3f7fd0, 0xf2f5f8, 0.8, ["Sven", "zip"], ["Aino", "duck"], ["Rune", "tug"]), // prettier-ignore
  club("grout", "Grout Town", "Narrow, grey and hard to get past.", "hotel", 0x7a7f8c, 0xffd34d, 0.62, ["Mo", "tug"], ["Greta", "sub"], ["Tibo", "wheel"]), // prettier-ignore
  club("suds", "Upper Suds", "First in the bath, last to get out.", "rolltop", 0xb58be0, 0xffffff, 0.42, ["Fleur", "dish"], ["Otis", "sponge"], ["Nell", "duck"]), // prettier-ignore
  club("lily", "Lilypad Sunday", "They play for the cake afterwards.", "pond", 0x6fae3e, 0xf3a6c0, 0.36, ["Hana", "nut"], ["Joao", "duck"], ["Wim", "dish"]), // prettier-ignore
  club("plug", "Pull the Plug", "They have never let a match run out quietly.", "sink", 0x2b2f3a, 0xe8542f, 0.9, ["Zara", "zip"], ["Ilya", "sub"], ["Dunja", "nut"]), // prettier-ignore
  club("limescale", "Limescale Old Boys", "Slow to come, impossible to get off.", "boiler", 0xe9e2cf, 0x9c5a3c, 0.5, ["Horst", "wheel"], ["Edda", "tug"], ["Leo", "sponge"]), // prettier-ignore
];
export const clubOf = (id: string): Club => CLUBS.find((c) => c.id === id) ?? CLUBS[0]!;

/** A match as it is planned; the player's own side is always team 0. */
export interface Fixture {
  tub: TubName;
  twist: Twist;
  size: 1 | 2 | 3;
  /** Of the others, and of friends at one's side. */
  skill: number;
  mate: number;
  club: string;
  seed: number;
  seconds: number;
}

// ---------------------------------------------------------------- season

export const ROUNDS = 7;
export const LEAGUES = ["Paddling Pool", "Second Tub", "First Tub", "Deep End"] as const;
export interface Season {
  seed: number;
  /** 0..3, also the skill of those who play in it. */
  league: number;
  size: 1 | 2 | 3;
  /** The seven that play there besides the player. */
  others: string[];
  round: number;
  /** Goals of each round so far: ours, theirs, and whether it took golden time. */
  results: { ours: number; theirs: number; golden: boolean }[];
}
export function newSeason(seed: number, league: number, size: 1 | 2 | 3): Season {
  const others = new Chance(seed + 3).some(CLUBS, ROUNDS).map((c) => c.id);
  return { seed, league, size, others, round: 0, results: [] };
}
export function seasonFixture(season: Season): Fixture {
  const { seed, league, size, round, others } = season;
  const opponent = clubOf(others[round]!);
  const chance = new Chance(seed + round * 71 + 9);
  // Two rounds of every season are played by other rules.
  const odd = round === 2 || round === 5;
  const rest = TWIST_NAMES.slice(1);
  return {
    tub: round % 2 === 0 ? opponent.home : TUB_NAMES[chance.below(TUB_NAMES.length)]!,
    twist: odd ? rest[chance.below(rest.length)]! : "none",
    size,
    skill: league,
    mate: Math.min(3, league + 1),
    club: opponent.id,
    seed: seed + round,
    seconds: 180,
  };
}
export interface Row {
  id: string;
  played: number;
  won: number;
  lost: number;
  scored: number;
  against: number;
  /** Three for a win, two in golden time, one for a defeat in golden time. */
  points: number;
}
/** The table after all rounds that are played; "you" is the player. */
export function table(season: Season): Row[] {
  const rows = new Map<string, Row>();
  for (const id of ["you", ...season.others]) rows.set(id, { id, played: 0, won: 0, lost: 0, scored: 0, against: 0, points: 0 }); // prettier-ignore
  const count = (a: string, b: string, ga: number, gb: number, golden: boolean): void => {
    for (const [id, mine, theirs] of [
      [a, ga, gb],
      [b, gb, ga],
    ] as const) {
      // prettier-ignore
      const row = rows.get(id)!;
      row.played++;
      row.scored += mine;
      row.against += theirs;
      if (mine > theirs) row.won++;
      else row.lost++;
      row.points += mine > theirs ? (golden ? 2 : 3) : golden ? 1 : 0;
    }
  };
  season.results.forEach((r, round) => {
    count("you", season.others[round]!, r.ours, r.theirs, r.golden);
    // The other six in pairs, each time others.
    const rest = season.others.filter((_, i) => i !== round);
    const chance = new Chance(season.seed + 500 + round * 13);
    const order = chance.some(rest, rest.length);
    for (let i = 0; i < order.length; i += 2) {
      const [a, b] = [clubOf(order[i]!), clubOf(order[i + 1]!)];
      const better = 0.5 + (a.good - b.good) * 0.8;
      const golden = chance.next() < 0.18;
      const wins = chance.next() < better;
      const least = chance.below(3);
      const most = golden ? least + 1 : least + 1 + chance.below(3);
      count(a.id, b.id, wins ? most : least, wins ? least : most, golden);
    }
  });
  return [...rows.values()].toSorted(
    (a, b) => b.points - a.points || b.scored - b.against - (a.scored - a.against) || b.scored - a.scored || (a.id < b.id ? -1 : 1), // prettier-ignore
  );
}
export const seasonOver = (season: Season): boolean => season.round >= ROUNDS;
/** Where the player stands, from 1. */
export const placeOf = (season: Season): number => table(season).findIndex((r) => r.id === "you") + 1; // prettier-ignore
/** The league of the next season: the first two go up, the last goes down. */
export function nextLeague(season: Season): number {
  const place = placeOf(season);
  if (place <= 2) return Math.min(3, season.league + 1);
  return place === ROUNDS + 1 ? Math.max(0, season.league - 1) : season.league;
}

// ---------------------------------------------------------------- cups

export interface Cup {
  id: string;
  name: string;
  says: string;
  size: 1 | 2 | 3;
  skill: number;
  /** Quarter-final, semi-final, final. */
  rounds: readonly (readonly [TubName, Twist, string])[];
}
export const STAGES = ["Quarter-final", "Semi-final", "Final"] as const;
export const CUPS: readonly Cup[] = [
  { id: "duckling", name: "Duckling Cup", says: "One against one, for beginners.", size: 1, skill: 0, rounds: [["rolltop", "none", "lily"], ["pond", "none", "suds"], ["sink", "two", "limescale"]] }, // prettier-ignore
  { id: "kettle", name: "Kettle Cup", says: "Two against two, and it gets warm.", size: 2, skill: 1, rounds: [["boiler", "none", "loofah"], ["sink", "soap", "backwash"], ["boiler", "storm", "limescale"]] }, // prettier-ignore
  { id: "neon", name: "Neon Cup", says: "After midnight, on the top floor.", size: 1, skill: 2, rounds: [["hotel", "none", "grout"], ["hotel", "suds", "suds"], ["hotel", "giant", "coldtap"]] }, // prettier-ignore
  { id: "deluge", name: "The Deluge", says: "Three against three. Whoever holds it has seen it all.", size: 3, skill: 3, rounds: [["pond", "storm", "loofah"], ["boiler", "plug", "coldtap"], ["rolltop", "none", "plug"]] }, // prettier-ignore
];
export function cupFixture(cup: Cup, round: number, seed: number): Fixture {
  const [tub, twist, id] = cup.rounds[round]!;
  return { tub, twist, size: cup.size, skill: cup.skill, mate: Math.min(3, cup.skill + 1), club: id, seed: seed + round, seconds: 180 }; // prettier-ignore
}

// ---------------------------------------------------------------- the day

/** Three short matches, the same for everybody on that day; the boat is given, too. */
export interface Day {
  boat: BoatName;
  rounds: Fixture[];
}
export function dayOf(date: string): Day {
  const chance = new Chance(seedOf(date));
  const tubs = chance.some(TUB_NAMES, 3);
  const twists = chance.some(TWIST_NAMES.slice(1), 2);
  const clubs = chance.some(CLUBS, 3);
  return {
    boat: BOAT_NAMES[chance.below(BOAT_NAMES.length)]!,
    rounds: tubs.map((tub, i) => ({
      tub,
      twist: i === 0 ? "none" : twists[i - 1]!,
      size: (i === 2 ? 2 : 1) as 1 | 2,
      skill: i,
      mate: 2,
      club: clubs[i]!.id,
      seed: chance.below(1e9),
      seconds: 90,
    })),
  };
}
/** Points of a match of the day: a win counts most, then goals. */
export const dayPoints = (ours: number, theirs: number): number =>
  (ours > theirs ? 500 : 0) + Math.max(0, 300 + (ours - theirs) * 50) + ours * 20;
