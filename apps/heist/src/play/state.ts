/** What the display derives from the sim's floats and words. No DOM. */
import { Match, Role, Seat, SEAT_STRIDE, SEATS, TERMINALS } from "@vektor/heist-wasm";

/** Terminals that open the roof vent. */
export const NEEDED = 3;
export const LETTERS = ["A", "B", "C", "D", "E"] as const;
export const TICKS = 60;

/** "3:07", rounded up so that 0:00 means over. */
export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const two = (v: number): string => String(v).padStart(2, "0");

export function timecode(seconds: number): string {
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

export const DroneState = { absent: 0, alive: 1, down: 2, escaped: 3 } as const;

export function droneState(floats: Float32Array, words: Uint32Array, seat: number): number {
  const at = seat * SEAT_STRIDE;
  if (floats[at + Seat.role] !== Role.drone) return DroneState.absent;
  if (words[Match.escaped]! & (1 << seat)) return DroneState.escaped;
  return floats[at + Seat.alive] ? DroneState.alive : DroneState.down;
}

export function decrypted(words: Uint32Array): number {
  let n = 0;
  for (let i = 0; i < TERMINALS; i++) if (words[Match.terminals + i]! >= 100) n++;
  return n;
}

export type EventKind = "started" | "decrypted" | "down" | "escaped" | "alarm" | "vent";

/**
 * Turns changes between two frames into events: `index` is a terminal or a seat. The first frame
 * and the first one of a new round only take note.
 */
export function createWatcher(emit: (kind: EventKind, index: number) => void) {
  const terminals = new Uint32Array(TERMINALS);
  const drones = new Uint8Array(SEATS);
  let alert = 0;
  let open = false;
  let ticks = -1;
  return (floats: Float32Array, words: Uint32Array): void => {
    const left = words[Match.ticksLeft]!;
    const quiet = ticks < 0 || left > ticks;
    ticks = left;
    for (let i = 0; i < TERMINALS; i++) {
      const now = words[Match.terminals + i]!;
      const was = terminals[i]!;
      terminals[i] = now;
      if (quiet || now === was) continue;
      if (was === 0 && now < 100) emit("started", i);
      else if (now >= 100 && was < 100) emit("decrypted", i);
    }
    for (let i = 0; i < SEATS; i++) {
      const now = droneState(floats, words, i);
      const was = drones[i]!;
      drones[i] = now;
      if (quiet || was !== DroneState.alive) continue;
      if (now === DroneState.down) emit("down", i);
      else if (now === DroneState.escaped) emit("escaped", i);
    }
    const alerted = words[Match.alert]!;
    if (!quiet && alerted && !alert) emit("alarm", 0);
    alert = alerted;
    const vent = decrypted(words) >= NEEDED;
    if (!quiet && vent && !open) emit("vent", 0);
    open = vent;
  };
}

/** Drones that got out, how many there were, and how many had to. */
export function tally(floats: Float32Array, words: Uint32Array) {
  let drones = 0;
  let escaped = 0;
  for (let i = 0; i < SEATS; i++) {
    const state = droneState(floats, words, i);
    if (state !== DroneState.absent) drones++;
    if (state === DroneState.escaped) escaped++;
  }
  return { drones, escaped, needed: words[Match.needed] || Math.ceil(drones / 2) };
}
