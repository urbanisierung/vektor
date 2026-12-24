/** Lines of buses and trams, as query 8 tells them. */
import { type Answer, type City, Line, Service } from "@vektor/wayleave-wasm";

export interface LineState {
  id: number;
  kind: number;
  vehicles: number;
  broken: boolean;
  fare: number;
  /** A day. */
  riders: number;
  /** Above 1 people are left standing. */
  full: number;
  /** Seconds between two vehicles. */
  headway: number;
  stops: { x: number; z: number }[];
}

export function readLines({ words, floats }: Answer): LineState[] {
  const lines: LineState[] = [];
  let o = 0;
  while (o < words.length) {
    const look = words[o + Line.look]!;
    const count = words[o + Line.stops]!;
    const first = o + Line.stops + 1;
    const stops = Array.from({ length: count }, (_, i) => ({
      x: floats[first + 3 * i]!,
      z: floats[first + 3 * i + 1]!,
    }));
    lines.push({
      id: words[o + Line.id]!,
      kind: look & 255,
      vehicles: (look >> 8) & 255,
      broken: Boolean((look >> 17) & 1),
      fare: floats[o + Line.fareF]!,
      riders: floats[o + Line.ridersF]!,
      full: floats[o + Line.fullF]!,
      headway: floats[o + Line.headwayF]!,
      stops,
    });
    // The points of its way follow, which the panel does not draw.
    const way = first + 3 * count;
    o = way + 1 + 2 * words[way]!;
  }
  return lines;
}

export interface LineCard extends LineState {
  title: string;
  /** Coins for one more vehicle, as the sim's preview says. */
  addCost: number;
}

export function lineCards(city: City): LineCard[] {
  // Read out first: a preview overwrites the sim's answer.
  const lines = readLines(city.lines());
  return lines.map((l) => {
    const { floats } = city.preview({
      do: "line",
      line: l.id,
      kind: l.kind,
      vehicles: l.vehicles + 1,
      fare: l.fare,
      stops: [],
    });
    const name = l.kind === Service.tram ? "Tram" : "Bus";
    return { ...l, title: `${name} line ${l.id + 1}`, addCost: floats[0] ?? 0 };
  });
}
