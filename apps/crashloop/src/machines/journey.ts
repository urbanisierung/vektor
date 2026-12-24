/** What a parcel goes through, from the street to the machine that answers and back to the desk. Pure. */
import type { Ref } from "@vektor/cluster";
import type { V3 } from "@vektor/shell";
import type { Trip } from "./traffic";
import { BELT, LINE, ROOT, route } from "./ways";

export type Mood = "waiting" | "good" | "bad";
export type Step =
  /** Along these points. */
  | { kind: "go"; path: readonly V3[]; mood: Mood }
  /** Through the cable from a Service to a pod, out of sight otherwise. */
  | { kind: "cable"; service: Ref; pod: Ref; ok: boolean }
  /** Lies still. A failure with `sparks` has just happened here. */
  | { kind: "rest"; at: V3; seconds: number; mood: Mood; sparks?: boolean }
  /** Back at the desk with a status. */
  | { kind: "answer" };

/** From the front wall over the entrance to the belt. */
export const INLET: readonly V3[] = [
  [-1.9, LINE, 22.2],
  [-1.9, LINE, BELT.z],
  [-1.9, BELT.y, BELT.z],
];
const OUTLET: V3 = [ROOT[0], BELT.y, ROOT[2]];

/** A failure stops this far above the machine, where one can see it. */
const SHOWN = 0.36;

export function journeyOf(
  { legs, status }: Trip,
  /** Way from the desk to the machine of a Service or of a pod, null when there is none. */
  wayOf: (ref: Ref) => readonly V3[] | null,
  hole: V3,
): Step[] {
  const failed = status === 0 || status >= 400;
  const rest: V3 = [hole[0], hole[1] + 0.1, hole[2]];
  const before: V3 = [hole[0], BELT.y, BELT.z];
  const steps: Step[] = [
    { kind: "go", path: [...INLET, before, rest], mood: "waiting" },
    { kind: "rest", at: rest, seconds: 0.5, mood: "waiting" },
  ];
  // The first leg ends at the desk. Without another one, the desk itself is to blame.
  let here: readonly V3[] = [ROOT];
  const out: V3[] = [rest, before, OUTLET];
  for (let i = 1; i < legs.length; i++) {
    const leg = legs[i]!;
    const start = i === 1 ? [ROOT] : leg.from && wayOf(leg.from);
    if (start) here = start;
    const board = leg.via && wayOf(leg.via);
    const last = i === legs.length - 1;
    if (board) {
      const path = route(here, board);
      steps.push({ kind: "go", path: i === 1 ? [...out, ...path] : path, mood: "waiting" });
      here = board;
      if (leg.to)
        steps.push({ kind: "cable", service: leg.via!, pod: leg.to, ok: !last || leg.ok });
    }
    const [x, y, z] = here.at(-1)!;
    if (last && failed)
      steps.push({ kind: "rest", at: [x, y + SHOWN, z], seconds: 0.8, mood: "bad", sparks: true });
  }
  const mood = failed ? "bad" : "good";
  if (here.length > 1)
    steps.push({ kind: "go", path: [...here.toReversed(), OUTLET, before, rest], mood });
  steps.push(
    { kind: "answer" },
    { kind: "rest", at: rest, seconds: failed ? 5 : 1, mood, sparks: failed && here.length === 1 },
  );
  return steps;
}
