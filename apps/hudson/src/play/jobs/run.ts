/** A job while it is flown: what is next, how the guests feel, how late it is, and what it was worth in the end. */
import type { Units } from "../api";
import type { Job, Stop } from "./job";

/** What the job hears each frame. Reused: do not keep it. */
export interface Moment {
  dt: number;
  x: number;
  y: number;
  z: number;
  /** On the seat, in g. */
  load: number;
  /** Radians. */
  bank: number;
  /** The flight has just ended somewhere hard. */
  scare: boolean;
  /** Stands after a landing: metres per second at the touch and the mean of its marks, 0..1; else null. */
  landed: { sink: number; mark: number } | null;
  /** How good the picture just taken is, 0..1; null: none was taken. */
  picture: number | null;
}
export interface Row {
  name: string;
  /** What it was, in words. */
  says: string;
  /** 0..1 */
  share: number;
}
export interface Result {
  rows: Row[];
  /** 0..100 */
  score: number;
  /** 0 none, 1 bronze, 2 silver, 3 gold. */
  medal: 0 | 1 | 2 | 3;
  seconds: number;
}
export type News =
  | { kind: "stop"; text: string }
  | { kind: "note"; text: string }
  | { kind: "done"; result: Result };

/** Points of a hundred that a scare costs. */
const SCARE = 15;
/** A picture has to be this good to count. */
const GOOD = 0.45;
/** Radians at which a turn begins to frighten guests, and what a g more or less than usual does not. */
const STEEP = 0.62;
const EVEN = 0.16;

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
export const minutes = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** What a second of this costs of the guests' comfort, 0..1. */
export const unrest = (load: number, bank: number): number =>
  Math.max(0, Math.abs(load - 1) - EVEN) * 0.16 + Math.max(0, Math.abs(bank) - STEEP) * 0.12;
/** What a touch-down costs. */
export const jolt = (sink: number): number => Math.max(0, sink - 0.9) * 0.14;

/** What one says after a landing: how fast it still sank. */
export const landingText = (sink: number, units: Units): string => {
  const how =
    sink < 0.4
      ? "Nobody has noticed."
      : sink < 0.9
        ? "Soft."
        : sink < 1.8
          ? "Firm."
          : sink < 3
            ? "Hard, but it holds."
            : "The springs have worked for that one.";
  const fast =
    units === "aviation"
      ? `${Math.round((sink * 196.85) / 10) * 10} ft/min`
      : `${sink.toFixed(1)} m/s`;
  return `Landed with ${fast}. ${how}`;
};

export const moodText = (share: number): string =>
  share > 0.9
    ? "at ease"
    : share > 0.7
      ? "holding hands"
      : share > 0.45
        ? "rather quiet"
        : "holding on tight";

/**
 * How good a picture is. `off`: radians between the middle of the picture and the thing; `large`: its height as a share of
 * the picture's; `tilt`: radians that the horizon hangs; `half`: half the picture's height, radians.
 */
export function pictureOf(off: number, large: number, tilt: number, half: number): number {
  if (off > half * 1.25) return 0;
  const middle = 1 - clamp((off / half - 0.25) / 1);
  const size = clamp(large / 0.16);
  const level = 1 - 0.5 * clamp((Math.abs(tilt) - 0.12) / 0.6);
  return middle * (0.25 + 0.75 * size) * level;
}

export const medalFor = (score: number): Result["medal"] =>
  score >= 90 ? 3 : score >= 75 ? 2 : score >= 55 ? 1 : 0;

export function createRun(job: Job) {
  let at = 0;
  let seconds = 0;
  let comfort = 1;
  let scares = 0;
  let landings = 0;
  let marks = 0;
  let pictures = 0;
  /** The thing has been seen: from then on one knows where it is. */
  let near = false;

  const finish = (): Result => {
    const rows: Row[] = [];
    let sum = 0;
    let weight = 0;
    const row = (name: string, says: string, share: number, by: number): void => {
      rows.push({ name, says, share });
      sum += share * by;
      weight += by;
    };
    if (job.seconds > 0) {
      const late = seconds - job.seconds;
      const share = clamp(1 - late / (job.seconds * 0.4));
      row(
        "Time",
        late > 0
          ? `${minutes(seconds)}, ${minutes(late)} late`
          : `${minutes(seconds)} of ${minutes(job.seconds)}`,
        share,
        job.kind === "express" ? 3 : 2,
      );
    }
    if (job.comfort > 0)
      row(
        "Guests",
        `${moodText(comfort)}, ${Math.round(comfort * 100)} % at ease, ${Math.round(job.comfort * 100)} wanted`,
        comfort >= job.comfort
          ? 0.75 + (0.25 * (comfort - job.comfort)) / (1 - job.comfort)
          : (0.6 * comfort) / job.comfort,
        3,
      );
    if (landings > 0) {
      const mark = marks / landings;
      row(landings > 1 ? "Landings" : "Landing", `mark ${Math.round(mark * 100)}`, mark, 2);
    }
    if (job.kind === "photos") {
      const mean = pictures / job.stops.length;
      row("Pictures", `mark ${Math.round(mean * 100)}`, mean, 3);
    }
    if (scares > 0)
      rows.push({
        name: scares > 1 ? "Scares" : "A scare",
        says: `${scares * SCARE} points`,
        share: 0,
      });
    const score = Math.max(0, Math.round((100 * sum) / (weight || 1)) - scares * SCARE);
    return { rows, score, medal: medalFor(score), seconds };
  };
  const next = (text: string): News => {
    at++;
    near = false;
    return at < job.stops.length ? { kind: "stop", text } : { kind: "done", result: finish() };
  };

  return {
    job,
    /** What is to do now. */
    get stop(): Stop {
      return job.stops[Math.min(at, job.stops.length - 1)]!;
    },
    get step(): number {
      return at;
    },
    get seconds(): number {
      return seconds;
    },
    get comfort(): number {
      return comfort;
    },
    /** Where the stop is, is known: else only its area. */
    get seen(): boolean {
      return near || !job.stops[Math.min(at, job.stops.length - 1)]!.area;
    },
    /** Once per frame while it flies; allocates only when there is news. */
    hear(now: Moment): News | null {
      if (at >= job.stops.length) return null;
      const stop = job.stops[at]!;
      seconds += now.dt;
      if (job.comfort > 0) comfort = clamp(comfort - unrest(now.load, now.bank) * now.dt);
      if (now.scare) {
        scares++;
        comfort = clamp(comfort - 0.25);
        return { kind: "note", text: "That was close. The job goes on." };
      }
      if (now.landed && job.comfort > 0) comfort = clamp(comfort - jolt(now.landed.sink));
      const dx = now.x - stop.x;
      const dz = now.z - stop.z;
      const away = dx * dx + dz * dz;
      const inside = away < stop.radius * stop.radius;
      switch (stop.kind) {
        case "land":
          if (!now.landed) return null;
          if (!inside)
            return { kind: "note", text: `Well landed, but ${stop.name} is somewhere else.` };
          landings++;
          marks += now.landed.mark;
          return next(`${stop.name}: done. Next: ${job.stops[at + 1]?.name ?? ""}`);
        case "pass":
          return inside ? next(`${stop.name}. The guests look out.`) : null;
        case "find":
          if (!near && away < 700 * 700) {
            near = true;
            return { kind: "note", text: "There, something orange. Go down and have a look." };
          }
          return inside && now.y - stop.y < 160 ? next("Found.") : null;
        case "photo": {
          if (now.picture === null) return null;
          if (!inside)
            return { kind: "note", text: `${stop.name} is still too far away for a picture.` };
          if (now.picture <= 0)
            return { kind: "note", text: `${stop.name} is not in the picture.` };
          if (now.picture < GOOD)
            return { kind: "note", text: "Too small or too far to the side. Once more." };
          pictures += now.picture;
          return next(
            now.picture > 0.85
              ? "A beautiful one."
              : now.picture > 0.65
                ? "A good one."
                : "That will do.",
          );
        }
      }
    },
  };
}
export type JobRun = ReturnType<typeof createRun>;
