/** A championship: points by place over a list of rounds. */
import { CARS } from "@vektor/formula-wasm";
import { CIRCUITS } from "../circuits";

/** By place, winner first. Our own scheme. */
export const POINTS: readonly number[] = [30, 24, 20, 17, 14, 12, 10, 8, 6, 4, 2, 1];
export const pointsFor = (place: number): number => POINTS[place] ?? 0;

/** Every circuit once, in the order of `CIRCUITS`. */
export const ROUNDS = CIRCUITS;

export interface Championship {
  level: number;
  /** The player's car. */
  own: number;
  /** For each round run: the cars by place. */
  results: readonly (readonly number[])[];
}

export const newChampionship = (level: number): Championship => ({ level, own: 0, results: [] });
export const isOver = (c: Championship): boolean => c.results.length >= ROUNDS.length;
export const addResult = (c: Championship, order: readonly number[]): Championship =>
  isOver(c) ? c : { ...c, results: [...c.results, [...order]] };

/** Most points first; equal points go to more wins, then more second places, and so on. */
export function standings(
  c: Pick<Championship, "results">,
  cars: number = CARS,
): { car: number; points: number }[] {
  const table = Array.from({ length: cars }, (_, car) => {
    const places = Array.from<number>({ length: cars }).fill(0);
    let points = 0;
    for (const order of c.results) {
      const place = order.indexOf(car);
      if (place < 0) continue;
      places[place]!++;
      points += pointsFor(place);
    }
    return { car, points, places };
  });
  table.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    const k = a.places.findIndex((n, i) => n !== b.places[i]);
    return k < 0 ? a.car - b.car : b.places[k]! - a.places[k]!;
  });
  return table.map(({ car, points }) => ({ car, points }));
}
