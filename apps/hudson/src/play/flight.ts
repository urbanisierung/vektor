/** The flight a phone goes on with after it has dropped the page. */
import { TASKS } from "@vektor/hudson-wasm";
import { SKIES, type SkyKind } from "../weather";

export const FLIGHT_KEY = "hudson.flight";
const FRESH = 30 * 60_000;
/** Metres above the ground or roof at which one goes on: at cruise speed less is soon the end. */
const CLEAR = 60;

export interface Flight {
  /** When it was saved, ms. */
  at: number;
  x: number;
  y: number;
  z: number;
  /** Radians clockwise from north. */
  heading: number;
  aircraft: number;
  hour: number;
  sky: SkyKind;
  pace: number;
  /** Index in `TASKS` of the one that ran, or -1. */
  task: number;
}

type Store = Pick<Storage, "getItem" | "setItem">;

export const clearOf = (y: number, top: number): number => Math.max(y, top + CLEAR);

export function keepFlight(store: Store | undefined, flight: Flight): void {
  try {
    store?.setItem(FLIGHT_KEY, JSON.stringify(flight));
  } catch {
    // A private window: the flight starts anew.
  }
}

const within = (v: unknown, low: number, high: number): v is number =>
  typeof v === "number" && v >= low && v <= high;
const whole = (v: unknown, low: number, high: number): v is number =>
  within(v, low, high) && Number.isInteger(v);

/** From storage: anything may be in it. */
export function readFlight(store: Store | undefined, now: number): Flight | null {
  let raw: Partial<Record<keyof Flight, unknown>>;
  try {
    const value: unknown = JSON.parse(store?.getItem(FLIGHT_KEY) ?? "null");
    if (!value || typeof value !== "object") return null;
    raw = value;
  } catch {
    return null;
  }
  const { at, x, y, z, heading, aircraft, hour, sky, pace, task } = raw;
  if (
    !within(at, now - FRESH, now) ||
    !within(x, -20_000, 20_000) ||
    !within(y, 0, 4000) ||
    !within(z, -20_000, 20_000) ||
    !within(heading, -10, 10) ||
    !whole(aircraft, 0, 2) ||
    !within(hour, 0, 24) ||
    typeof sky !== "string" ||
    !Object.hasOwn(SKIES, sky) ||
    !within(pace, 0, 3600) ||
    !whole(task, -1, TASKS.length - 1)
  )
    return null;
  return { at, x, y, z, heading, aircraft, hour, sky: sky as SkyKind, pace, task };
}
