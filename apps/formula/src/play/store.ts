/** What the browser keeps: settings, best laps and the championship. Bad data and no storage do no harm. */
import type { Circuit, Medals } from "../circuits";
import { USUAL_HELP } from "@vektor/formula-wasm";
import { type Tape } from "@vektor/formula-wasm/tape";
import { DRIVERS, TEAMS } from "../names";
import type { Championship } from "./season";
import type { Settings } from "./types";

const KEY = "purple-sector";
const VERSION = 1;
/** Under keys of their own, so that a full storage loses a ghost and nothing else. */
const TAPE = `${KEY}.tape.`;
/** Bytes: the longest tape of tape.ts is 105616. */
const MOST_TAPE = 128 * 1024;

/** Time-trial lap times in seconds. The computer's lap is 72 s today, the strongest target about 66 s. */
export type Medal = keyof Medals;
const BEST_FIRST: readonly Medal[] = ["gold", "silver", "bronze"];
export const medalFor = (medals: Medals, time: number): Medal | null =>
  time > 0 ? (BEST_FIRST.find((medal) => time <= medals[medal]) ?? null) : null;

export const HELMETS = [
  "#b44cff",
  "#f4f2f8",
  "#ffd23f",
  "#ff5d5d",
  "#35d0ba",
  "#3f8cff",
  "#ff8a3d",
  "#1c1a24",
] as const;
export const TEXT_SIZES = [0.85, 1, 1.2] as const;
/** In the order of the garage, with what it says for each. */
export const CAMERA_NAMES: readonly (readonly [Settings["camera"], string])[] = [
  ["chase", "Chase"],
  ["cockpit", "Helmet"],
  ["nose", "Nose"],
  ["pod", "Overhead"],
];

export interface Store {
  /** Changed in place, then `save`. */
  readonly settings: Settings;
  save(): void;
  /** Seconds, 0 where there is none. */
  best(track: string): number;
  /** A clean time-trial lap. `medal`: one won just now that was not held before. */
  record(
    circuit: Pick<Circuit, "folder" | "medals">,
    time: number,
  ): { best: boolean; medal: Medal | null };
  champ: Championship | null;
  /** The ghost's tape of a track, or none. */
  tape(track: string): ArrayBuffer | null;
  keepTape(track: string, tape: ArrayBuffer): void;
}

type Disk = Pick<Storage, "getItem" | "setItem">;

const own = (): Disk | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

const record = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
const whole = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

function readSettings(raw: unknown): Settings {
  const from = record(raw);
  const out: Settings = {
    help: USUAL_HELP,
    team: 0,
    number: 7,
    helmet: 0,
    camera: "chase",
    calm: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
    reduced: false,
    colourBlind: false,
    text: 1,
    volume: 0.8,
  };
  if (whole(from.help, 0, 255)) out.help = from.help;
  if (whole(from.team, 0, TEAMS.length - 1)) out.team = from.team;
  if (whole(from.number, 2, 99)) out.number = from.number;
  if (whole(from.helmet, 0, HELMETS.length - 1)) out.helmet = from.helmet;
  const camera = CAMERA_NAMES.find(([id]) => id === from.camera);
  if (camera) out.camera = camera[0];
  for (const key of ["calm", "reduced", "colourBlind"] as const) {
    const v = from[key];
    if (typeof v === "boolean") out[key] = v;
  }
  if (TEXT_SIZES.some((size) => size === from.text)) out.text = from.text as number;
  const volume = from.volume;
  if (typeof volume === "number" && volume >= 0 && volume <= 1) out.volume = volume;
  return out;
}

function readChampionship(raw: unknown): Championship | null {
  const { level, own: car, results } = record(raw);
  const order = (v: unknown): boolean =>
    Array.isArray(v) && v.every((c) => whole(c, 0, DRIVERS.length - 1));
  if (typeof level !== "number" || !(level >= 0 && level <= 1)) return null;
  if (!whole(car, 0, DRIVERS.length - 1) || !Array.isArray(results) || !results.every(order)) {
    return null;
  }
  return { level, own: car, results: results as number[][] };
}

export function createStore(disk: Disk | undefined = own()): Store {
  let data: Record<string, unknown> = {};
  try {
    const read = record(JSON.parse(disk?.getItem(KEY) ?? "null"));
    if (read.v === VERSION) data = read;
  } catch {
    // Not ours, or not to be had: start anew.
  }
  const settings = readSettings(data.settings);
  const best: Record<string, number> = {};
  for (const [track, time] of Object.entries(record(data.best))) {
    if (typeof time === "number" && time > 0 && Number.isFinite(time)) best[track] = time;
  }
  let champ = readChampionship(data.champ);
  /** Also what the storage would not take, for as long as the page. */
  const tapes = new Map<string, ArrayBuffer>();
  const readTape = (track: string): ArrayBuffer | null => {
    try {
      const text = disk?.getItem(TAPE + track);
      if (!text || text.length > (MOST_TAPE * 4) / 3 + 4) return null;
      return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
    } catch {
      return null;
    }
  };

  const save = (): void => {
    try {
      disk?.setItem(KEY, JSON.stringify({ v: VERSION, settings, best, champ }));
    } catch {
      // Full or forbidden: it lasts as long as the page.
    }
  };
  return {
    settings,
    save,
    tape: (track) => tapes.get(track) ?? readTape(track),
    keepTape(track, tape) {
      if (tape.byteLength > MOST_TAPE) return;
      tapes.set(track, tape);
      let text = "";
      for (const byte of new Uint8Array(tape)) text += String.fromCharCode(byte);
      try {
        disk?.setItem(TAPE + track, btoa(text));
      } catch {
        // Full or forbidden.
      }
    },
    best: (track) => best[track] ?? 0,
    record({ folder, medals }, time) {
      const before = best[folder] ?? 0;
      if (!(time > 0) || (before > 0 && time >= before)) return { best: false, medal: null };
      best[folder] = time;
      save();
      const medal = medalFor(medals, time);
      return { best: true, medal: medal === medalFor(medals, before) ? null : medal };
    },
    get champ() {
      return champ;
    },
    set champ(next) {
      champ = next;
      save();
    },
  };
}

/**
 * The ghost of a time trial: puts the kept tape back, and then once a frame records, keeps a better
 * lap and says where the taped car is at `lapTime`.
 */
export function createGhost(tape: Tape, store: Store, track: string) {
  const kept = store.tape(track);
  if (kept) tape.open(kept);
  const at = new Float32Array(9);
  return (
    view: { delta: number; ghost: Float32Array | null },
    trial: boolean,
    lapTime: number,
  ): void => {
    if (trial && tape.update()) {
      const better = tape.save();
      if (better) store.keepTape(track, better);
    }
    view.delta = trial ? tape.delta : 0;
    view.ghost = trial && tape.at(lapTime, at) ? at : null;
  };
}
