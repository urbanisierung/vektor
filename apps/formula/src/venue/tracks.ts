import type { Venue } from "./plan";

/** Where along the road people are heard, and how many, 1 for the main stand. */
export function crowdsOf(venue: Venue): (readonly [s: number, size: number])[] {
  return [
    ...venue.tribunes.map(
      ({ s, bays, kind }) => [s, Math.min(1, bays / (kind === "main" ? 16 : 9))] as const,
    ),
    ...venue.banks.map(({ from, to, crowd }) => [(from + to) / 2, crowd * 1.6] as const),
  ];
}
