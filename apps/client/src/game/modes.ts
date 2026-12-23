/** What differs between the modes on screen. Rules: crates/sim/src/mode.rs. */
import { Mode } from "@vektor/sim-wasm";

export interface ModeText {
  /** In the server URL. */
  readonly key: "infected" | "king" | "escape";
  readonly title: string;
  readonly rule: string;
  /** For the cars in `Match.marked`. */
  readonly tag: string;
  /** Feed line for a car that becomes marked: after a name, and after "You". */
  readonly caught: readonly [string, string];
}

/** By `Mode`. */
export const MODES: readonly ModeText[] = [
  {
    key: "infected",
    title: "Infected",
    rule: "A touch passes the infection on. Stay clean.",
    tag: "Infected",
    caught: ["is infected", "are infected"],
  },
  {
    key: "king",
    title: "King of the Roof",
    rule: "Take the crown on the roof and keep it. It scores only up there, and a touch steals it.",
    tag: "King",
    caught: ["takes the crown", "take the crown"],
  },
  {
    key: "escape",
    title: "Escape",
    rule: "Robbers reach an open exit on the ground floor. Cops pin them until they are caught.",
    tag: "Cop",
    caught: ["joins the cops", "join the cops"],
  },
];

/** The line under the clock while playing. `me` is this player's bit. */
export function goalText(mode: number, me: number, marked: number, out: number, exit: number) {
  const mine = (marked & me) !== 0;
  if (mode === Mode.king) {
    return mine ? "Hold the roof" : marked ? "Take the crown" : "Get to the roof";
  }
  if (mode === Mode.escape) {
    if (out & me) return "You got away";
    if (mine) return exit ? `Guard exit ${exit}` : "Pin the robbers";
    return exit ? `Get to exit ${exit}` : "Dodge the cops until an exit opens";
  }
  return mine ? "You are infected" : "Stay clean";
}
