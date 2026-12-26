import type { Venue } from "./plan";
import { SPIELBERG } from "./spielberg";

/** By the folder of the circuit under public/. */
export const VENUES: Readonly<Record<string, Venue>> = { spielberg: SPIELBERG };

/** Where along the road people are heard, and how many, 1 for the main stand. */
export function crowdsOf(track: string): (readonly [s: number, size: number])[] {
  const venue = VENUES[track];
  if (!venue) return [];
  return [
    ...venue.tribunes.map(
      ({ s, bays, kind }) => [s, Math.min(1, bays / (kind === "main" ? 16 : 9))] as const,
    ),
    ...venue.banks.map(({ from, to, crowd }) => [(from + to) / 2, crowd * 1.6] as const),
  ];
}
