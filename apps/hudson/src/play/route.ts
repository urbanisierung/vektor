/** The way from Karlsruhe to Venice: four stages, each on the map of its own place, one place a page. */
import { TASKS } from "@vektor/hudson-wasm";
import { addressOf, HERE, type Place, PLACES } from "../places";

/** In the order they are flown. */
export const STAGES: readonly Place[] = ["karlsruhe", "allgaeu", "dolomites", "venice"].map((id) =>
  PLACES.find((p) => p.id === id)!,
);
/** Which of them a place is, or -1. */
export const stageOf = (place: Place): number => STAGES.indexOf(place);

/** The task that flies a stage with an aircraft, index in `TASKS`. */
export const stageTask = (stage: number, aircraft: number): number =>
  TASKS.findIndex(
    (t) =>
      t.kind === "route" && t.place === STAGES[stage]!.sim && (t.machines & (1 << aircraft)) !== 0,
  );

const EARTH = 6371;
/** Kilometres from one stage to the next, as the crow flies. */
const between = ({ clock: a }: Place, { clock: b }: Place): number => {
  const [p, q] = [(a.latitude * Math.PI) / 180, (b.latitude * Math.PI) / 180];
  const turn = ((b.longitude - a.longitude) * Math.PI) / 180;
  return EARTH * Math.acos(Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(turn));
};
/** Kilometres from Karlsruhe, by stage, rounded to ten. */
export const KILOMETRES: readonly number[] = STAGES.map(
  (_, i) =>
    Math.round(STAGES.slice(1, i + 1).reduce((sum, p, k) => sum + between(STAGES[k]!, p), 0) / 10) *
    10,
);

/** What the way over takes of the day. */
const HOURS = 1.5;

/** What goes along to the next place. */
export interface Load {
  aircraft: number;
  hour: number;
  sky: string;
}
/** The address at which a stage begins. */
export function stageAddress(stage: number, load: Load, address: string): string {
  const url = new URL(addressOf(STAGES[stage]!, address));
  url.searchParams.set("stage", String(stage + 1));
  url.searchParams.set("aircraft", String(load.aircraft));
  url.searchParams.set("hour", String(Math.round((load.hour % 24) * 100) / 100));
  url.searchParams.set("sky", load.sky);
  return url.href;
}
export const hourAfter = (hour: number, stages = 1): number => (hour + HOURS * stages) % 24;

/** Of this page: the stage it begins with and in what, or null. */
export function stageIn(
  search: string,
  place: Place = HERE,
): { stage: number; aircraft: number } | null {
  const params = new URLSearchParams(search);
  const stage = stageOf(place);
  if (!params.has("stage") || stage < 0) return null;
  const aircraft = Number(params.get("aircraft"));
  return { stage, aircraft: aircraft === 1 || aircraft === 2 ? aircraft : 0 };
}

/** What one reads between the places. */
export const ON_THE_WAY: readonly string[] = [
  "",
  "Over the Swabian Jura and past Ulm to the edge of the Alps, where a king had his castles built.",
  "Over the valley of the Inn and the main ridge of the Alps into the Dolomites.",
  "Down the Piave, the hills fall away, and the plain runs flat to the lagoon.",
];
