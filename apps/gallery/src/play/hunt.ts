/** Eight small details to be found in the big pictures. */
import details from "./details.json";

export interface Detail {
  work: string;
  /** Its middle in the picture, 0 to 1 from the left and from the top, and its half size in picture heights. */
  u: number;
  v: number;
  r: number;
  text: string;
}
export const DETAILS: readonly Detail[] = details;

/** Seconds one has to look at it. */
export const LOOK = 0.7;

export interface Hunt {
  readonly found: ReadonlySet<number>;
  /** What is looked at: a work, the point in it, and the half height of what is seen of it, in picture heights. */
  look(dt: number, work: string | null, u: number, v: number, seen: number, aspect: number): number;
}

/** `look` gives the number of a detail in the moment it is found, otherwise -1. */
export function createHunt(before: Iterable<number> = []): Hunt {
  const found = new Set([...before].filter((i) => DETAILS[i]));
  let at = -1;
  let time = 0;
  return {
    found,
    look(dt, work, u, v, seen, aspect) {
      let now = -1;
      for (let i = 0; i < DETAILS.length; i++) {
        const d = DETAILS[i]!;
        if (d.work !== work || found.has(i)) continue;
        // Close enough to see it well, and it is in the middle.
        const near = Math.hypot((u - d.u) * aspect, v - d.v) < Math.max(d.r, 0.07) * 1.2;
        if (near && seen < 0.24) now = i;
      }
      time = now === at ? time + dt : 0;
      at = now;
      if (now < 0 || time < LOOK) return -1;
      found.add(now);
      return now;
    },
  };
}
