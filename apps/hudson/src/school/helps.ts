/** The instructor's hands on single controls. A help is honest: it is what the instructor would do, on that one control. */
import type { Doing } from "./demo";

/** `steady`: easy flight, where the stick asks for bank and climb; without it the controls are the rudders. */
export type Help = "pedals" | "power" | "nose" | "wings" | "steady";

/** What the card calls them. */
export const HELPS: Readonly<Record<Help, string>> = {
  pedals: "pedals",
  power: "power and flaps",
  nose: "nose",
  wings: "wings",
  steady: "steadying",
};
/** What is given first when something goes wrong, and taken back last. */
export const ORDER: readonly Help[] = ["steady", "power", "pedals", "nose", "wings"];

interface Hands {
  roll: number;
  pitch: number;
  rudder: number;
}

/** The held controls go where the instructor wants them; levers are left to whoever moves them. */
export function hold(hands: Hands, doing: Doing, helps: ReadonlySet<Help>): void {
  if (helps.has("wings")) hands.roll = doing.roll;
  if (helps.has("nose")) hands.pitch = doing.pitch;
  if (helps.has("pedals")) hands.rudder = doing.rudder;
}

/** "the power and the pedals" */
export function list(helps: Iterable<Help>): string {
  const all = [...helps].map((h) => `the ${HELPS[h]}`);
  return all.length < 2 ? (all[0] ?? "") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
}
