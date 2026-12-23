/** What there is to do, in words, and what became of it. The list itself is `TASKS` of @vektor/hudson-wasm. */
import { Plane, type TaskKind, TASKS, TaskState } from "@vektor/hudson-wasm";
import type { Units } from "./api";
import { distanceText } from "./display";
import type { createProgress, Medal } from "./progress";

export const TASK_TEXTS: Readonly<Record<string, { name: string; about: string }>> = {
  "bridge-run": {
    name: "Bridge run",
    about: "Fly under the bridges of the East River. The clock is running.",
  },
  "land-jfk": { name: "Landing at JFK", about: "Set down on a runway by Jamaica Bay." },
  "land-laguardia": {
    name: "Landing at LaGuardia",
    about: "Short runways with water around them.",
  },
  "land-newark": { name: "Landing at Newark", about: "Across the harbour and down in New Jersey." },
  "land-teterboro": {
    name: "Landing at Teterboro",
    about: "A small airfield beyond the Hudson. Take your time.",
  },
  "land-east-river": {
    name: "East River landing",
    about: "Put the floats down on the river. Watch the wind and the waves.",
  },
  "land-upper-bay": {
    name: "Upper Bay landing",
    about: "Land on the water beside the Statue of Liberty.",
  },
  "land-heliport": {
    name: "Heliport at 34th Street",
    about: "Come down gently on the pad by the East River.",
  },
  "land-roof": { name: "Rooftop landing", about: "Find a flat roof in Midtown and settle on it." },
  "photo-sunset": {
    name: "Sunset photograph",
    about: "Take a picture of the skyline from over the harbour as the sun goes down.",
  },
  "parcel-pier": { name: "Parcel to Brooklyn", about: "A parcel is due at a pier in Brooklyn." },
  "parcel-island": {
    name: "Parcel to Governors Island",
    about: "Carry it across the water and set it down there.",
  },
  "evening-tour": {
    name: "Evening tour",
    about: "Around Manhattan at dusk. Sit back; touch the stick to fly yourself.",
  },
};

export interface TaskEntry {
  /** As the sim knows it. */
  index: number;
  id: string;
  kind: TaskKind;
  name: string;
  about: string;
}

export const tasksFor = (aircraft: number): TaskEntry[] =>
  TASKS.flatMap((t, index) =>
    t.machines & (1 << aircraft) ? [{ index, id: t.id, kind: t.kind, ...TASK_TEXTS[t.id]! }] : [],
  );

const MEDALS = ["", "Bronze", "Silver", "Gold"];

export const clockText = (seconds: number): string => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Medal, best time and best mark, those there are. */
export const bestText = (
  medal: number | undefined,
  time: number | undefined,
  mark: number | undefined,
): string =>
  [
    MEDALS[medal ?? 0],
    time === undefined ? "" : clockText(time),
    mark === undefined ? "" : `mark ${Math.round(mark)}`,
  ]
    .filter(Boolean)
    .join(" · ");

/** While a task runs: where to, the time of a run, the share of a step that takes time. */
export const taskLine = (
  kind: TaskKind,
  units: Units,
  distance: number,
  bearing: number,
  time: number,
  hold: number,
): string =>
  `${distanceText(distance, units)}, ${String(Math.round(bearing) % 360).padStart(3, "0")}°` +
  (kind === "run" ? ` · ${clockText(time)}` : "") +
  (hold > 0 ? ` · hold ${Math.round(hold * 100)} %` : "");

/**
 * Watches `World.task`, `taskState` and `medal`. When a task ends it saves what counts and gives the line to show, once.
 */
export function createOutcome(progress: ReturnType<typeof createProgress>) {
  let was: number = TaskState.none;
  return (
    task: number,
    state: number,
    medal: number,
    time: number,
    floats: Float32Array,
  ): string | null => {
    if (state === was) return null;
    was = state;
    const t = TASKS[task - 1];
    if (!t) return null;
    if (state === TaskState.failed) return "Try again";
    if (state !== TaskState.done) return null;
    let mark: number | undefined;
    if (t.kind === "run") progress.bridgeTime(t.id, time);
    if (t.kind === "landing") {
      let sum = 0;
      for (let i = 0; i < 4; i++) sum += floats[Plane.marks + i]!;
      mark = Math.round(sum * 25);
      progress.landing(t.id, mark);
    }
    if (medal > 0) progress.medal(t.id, medal as Medal);
    return bestText(medal, t.kind === "run" ? time : undefined, mark) || "Done";
  };
}
