/** What there is to do, in words, and what became of it. The list itself is `TASKS` of @vektor/hudson-wasm. */
import { Plane, type TaskKind, TASKS, TaskState } from "@vektor/hudson-wasm";
import { HERE, type Place } from "../places";
import { heavens, type Weather } from "../weather";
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
  "murg-run": {
    name: "Murg valley run",
    about:
      "Follow the river Murg into the Black Forest, round the Merkur and down to Baden-Baden. The clock is running.",
  },
  "land-fkb": {
    name: "Landing at Baden Airport",
    about: "Three kilometres of runway between the Rhine and the hills.",
  },
  "land-baldenau": {
    name: "Landing on grass",
    about: "A glider field beside Rastatt. It is a thousand metres long and a little bumpy.",
  },
  "land-rhine": {
    name: "Rhine landing",
    about: "Put the floats down on the river below Karlsruhe. Keep an eye on the banks.",
  },
  "land-goldkanal": {
    name: "Lake landing",
    about: "The Goldkanal is a long lake beside the Rhine, calm on most days.",
  },
  "land-turmberg": {
    name: "Turmberg landing",
    about: "Set down on the terrace below the old tower, high over Durlach.",
  },
  "parcel-clinic": {
    name: "Samples for the clinic",
    about: "The laboratory waits for them. The pad lies in the west of the city.",
  },
  "parcel-merkur": {
    name: "Parcel to the Merkur",
    about:
      "From the spa gardens up to the meadow beside the tower, almost half a kilometre higher.",
  },
  "parcel-rheinstetten": {
    name: "Parcel to Rheinstetten",
    about: "A short hop to the grass strip beside the trade fair.",
  },
  "photo-palace": {
    name: "Photograph of the fan",
    about: "Take a picture of the palace and its avenues from the north.",
  },
  "karlsruhe-tour": {
    name: "Tour of the fan city",
    about:
      "Round Karlsruhe and over the first hills in the evening light. Sit back; touch the stick to fly yourself.",
  },
  "venice-1": {
    name: "To Venice, stage 1: Karlsruhe",
    about:
      "Over the palace and the Turmberg, then south-east along the Black Forest. It flies by itself; touch the stick to fly yourself.",
  },
  "venice-2": {
    name: "To Venice, stage 2: Allgäu Alps",
    about:
      "Past Neuschwanstein, along the Plansee and below the Zugspitze to the Fern Pass. It flies by itself; touch the stick to fly yourself.",
  },
  "venice-3": {
    name: "To Venice, stage 3: Dolomites",
    about:
      "Round the Drei Zinnen, over Cortina and the Giau Pass, past Monte Pelmo. It flies by itself; touch the stick to fly yourself.",
  },
  "venice-4": {
    name: "To Venice, stage 4: Venice",
    about:
      "Over the Grand Canal and San Marco, then down on the grass of the Lido. It flies by itself; touch the stick to fly yourself.",
  },
  "venice-4-water": {
    name: "To Venice, stage 4: on the water",
    about:
      "Over the Grand Canal and San Marco, then down on the lagoon. It flies by itself; touch the stick to fly yourself.",
  },
  "land-reutte": {
    name: "Landing between mountains",
    about: "A short strip of grass in the valley of the Lech. The Alps begin at both sides of it.",
  },
  "land-plansee": {
    name: "Plansee landing",
    about: "Down the long lake between the slopes, almost a thousand metres above the sea.",
  },
  "land-zugspitze": {
    name: "Below the summit",
    about: "Set down on the high plateau under the top of the Zugspitze. The air is thin there.",
  },
  "land-drei-zinnen": {
    name: "At the Drei Zinnen",
    about: "A meadow by three small lakes, before the north walls of the three peaks.",
  },
  "land-marco-polo": {
    name: "Landing at Marco Polo",
    about: "A long runway at the edge of the lagoon, the city off to the right.",
  },
  "land-lagoon": {
    name: "Lagoon landing",
    about: "Calm water, a little deeper than one can stand. Mind the boats.",
  },
  "land-sant-elena": {
    name: "Landing at Sant'Elena",
    about: "Set down on the playing field at the eastern tip of the old city.",
  },
};

export interface TaskEntry {
  /** As the sim knows it. */
  index: number;
  id: string;
  kind: TaskKind;
  /** Bits `1 << Aircraft.light` and so on. */
  machines: number;
  name: string;
  about: string;
}

const entry = (t: (typeof TASKS)[number], index: number): TaskEntry => ({
  index,
  id: t.id,
  kind: t.kind,
  machines: t.machines,
  ...TASK_TEXTS[t.id]!,
});
/** Those of a city, the page's own if none is said. */
export const allTasks = (place: Place = HERE): TaskEntry[] =>
  TASKS.map(entry).filter((t) => TASKS[t.index]!.place === place.sim);

const MACHINES = ["Kite", "Heron", "Wasp"];

/** Null when `aircraft` can do it, else one that can, and the words that say so. */
export function needs(task: TaskEntry, aircraft: number) {
  if (task.machines & (1 << aircraft)) return null;
  const able = MACHINES.flatMap((_, i) => (task.machines & (1 << i) ? [i] : []));
  return {
    aircraft: able[0]!,
    text: `Needs ${able.map((i) => `the ${MACHINES[i]}`).join(" or ")}`,
  };
}

export const tasksFor = (aircraft: number): TaskEntry[] =>
  allTasks().filter((t) => !needs(t, aircraft));

/** Hours before sunset at which a task that goes by the evening light begins. */
const BEFORE_SUNSET: Readonly<Record<string, number>> = {
  "photo-sunset": 0.5,
  "evening-tour": 0.25,
  "karlsruhe-tour": 1,
};

/** Hours at which the stages to Venice begin; an hour and a half passes between two. */
const STAGE_HOURS: Readonly<Record<string, number>> = {
  "venice-1": 11,
  "venice-2": 12.5,
  "venice-3": 14,
  "venice-4": 15.5,
  "venice-4-water": 15.5,
};

/** The hour to set when the task is chosen, or null to leave the clock as it is. */
export function hourFor(id: string, weather: Weather): number | null {
  const fixed = STAGE_HOURS[id];
  if (fixed !== undefined) return fixed;
  const before = BEFORE_SUNSET[id];
  if (before === undefined) return null;
  const probe: Weather = { ...weather, sun: [0, 1, 0], moon: [0, -1, 0] };
  // The sun only sinks between noon and midnight.
  let up = 12;
  let down = 24;
  for (let i = 0; i < 20; i++) {
    probe.hour = (up + down) / 2;
    heavens(probe);
    if (probe.sun[1] > 0) up = probe.hour;
    else down = probe.hour;
  }
  return up - before;
}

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
    /** The autopilot flew: nothing is marked. */
    alone = false,
  ): string | null => {
    if (state === was) return null;
    was = state;
    const t = TASKS[task - 1];
    if (!t) return null;
    if (state === TaskState.failed) return "Try again";
    if (state !== TaskState.done) return null;
    let mark: number | undefined;
    if (t.kind === "run") progress.bridgeTime(t.id, time);
    if (alone) return "Done";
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
