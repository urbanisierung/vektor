/** The long ways from Karlsruhe over the Alps: four stages each, every one on the map of its own place, one place a page. */
import { TASKS } from "@vektor/hudson-wasm";
import { addressOf, HERE, type Place, PLACES } from "../places";

export interface Route {
  /** The stages are the tasks `<id>-1` to `<id>-4`. */
  id: string;
  /** Where it goes to. */
  name: string;
  /** In the order they are flown. */
  stages: readonly Place[];
  /** Kilometres from Karlsruhe, by stage, rounded to ten. */
  kilometres: readonly number[];
  /** For the menu: how long, over what. */
  about: string;
  /** What one reads between the places, by the stage that comes. */
  onTheWay: readonly string[];
  /** What one reads at the end, after the kilometres. */
  arrived: string;
}

const EARTH = 6371;
/** Kilometres from one stage to the next, as the crow flies. */
const between = ({ clock: a }: Place, { clock: b }: Place): number => {
  const [p, q] = [(a.latitude * Math.PI) / 180, (b.latitude * Math.PI) / 180];
  const turn = ((b.longitude - a.longitude) * Math.PI) / 180;
  return EARTH * Math.acos(Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(turn));
};
const route = (
  id: string,
  places: readonly string[],
  { about, onTheWay, arrived }: Pick<Route, "about" | "onTheWay" | "arrived">,
): Route => {
  const stages = places.map((p) => PLACES.find((place) => place.id === p)!);
  let far = 0;
  const kilometres = stages.map((p, i) => {
    if (i > 0) far += between(stages[i - 1]!, p);
    return Math.round(far / 10) * 10;
  });
  return { id, name: stages.at(-1)!.name, stages, kilometres, about, onTheWay, arrived };
};
export const ROUTES: readonly Route[] = [
  route("venice", ["karlsruhe", "allgaeu", "dolomites", "venice"], {
    about: "over the Alps in four stages, about fifty minutes in all",
    onTheWay: [
      "",
      "Over the Swabian Jura and past Ulm to the edge of the Alps, where a king had his castles built.",
      "Over the valley of the Inn and the main ridge of the Alps into the Dolomites.",
      "Down the Piave, the hills fall away, and the plain runs flat to the lagoon.",
    ],
    arrived: "over the Alps, in a small aircraft. The whole lagoon is yours now.",
  }),
  route("barcelona", ["karlsruhe", "montblanc", "costabrava", "barcelona"], {
    about:
      "past the highest mountain of the Alps and down to the Mediterranean in four stages, a good hour in all",
    onTheWay: [
      "",
      "Up the Rhine to Basel, over the Jura and Lake Geneva, and ahead stands the highest mountain of the Alps.",
      "Down the Rhône, the light grows harder, and past the end of the Pyrenees lies the sea.",
      "South along the coast, and then inland to the saw teeth of Montserrat.",
    ],
    arrived:
      "past Mont Blanc and along the Mediterranean, in a small aircraft. The city is yours now, and so is the beach.",
  }),
  route("rome", ["karlsruhe", "como", "cinqueterre", "latium"], {
    about:
      "over the Alps to Lake Como and down the west coast of Italy in four stages, a good hour in all",
    onTheWay: [
      "",
      "Over the Black Forest and Lake Constance, up the young Rhine and across the Splügen Pass to the south side.",
      "Over the plain of the Po and the last ridge of the Apennines, and there is the sea.",
      "Past Pisa and Elba, always along the beach, until the Tiber comes out into the sea.",
    ],
    arrived:
      "over the Alps and along the sea, in a small aircraft. All of Rome is yours now, and the coast with it.",
  }),
];
/** Which stage of a way a place is, or -1. */
export const stageOf = ({ stages }: Route, place: Place): number => stages.indexOf(place);
/** The way that a task, index in `TASKS`, is a stage of. */
export const routeOf = (task: number): Route | undefined =>
  TASKS[task]?.kind === "route"
    ? ROUTES.find(({ id }) => TASKS[task]!.id.startsWith(`${id}-`))
    : undefined;

/** The task that flies a stage with an aircraft, index in `TASKS`. */
export const stageTask = (way: Route, stage: number, aircraft: number): number =>
  TASKS.findIndex(
    (t) => t.id.startsWith(`${way.id}-${stage + 1}`) && (t.machines & (1 << aircraft)) !== 0,
  );

/** Names that want an article: "on to the Dolomites". */
const REGIONS = new Set(["allgaeu", "dolomites", "costabrava", "cinqueterre"]);
export const called = ({ id, name }: Place): string => (REGIONS.has(id) ? `the ${name}` : name);

/** What the way over takes of the day. */
const HOURS = 1.5;

/** What goes along to the next place. */
export interface Load {
  aircraft: number;
  hour: number;
  sky: string;
}
/** The address at which a stage begins. */
export function stageAddress(way: Route, stage: number, load: Load, address: string): string {
  const url = new URL(addressOf(way.stages[stage]!, address));
  url.searchParams.set("route", way.id);
  url.searchParams.set("stage", String(stage + 1));
  url.searchParams.set("aircraft", String(load.aircraft));
  url.searchParams.set("hour", String(Math.round((load.hour % 24) * 100) / 100));
  url.searchParams.set("sky", load.sky);
  return url.href;
}
export const hourAfter = (hour: number, stages = 1): number => (hour + HOURS * stages) % 24;

/** Of this page: the stage it begins with and in what, or null. Without `route` it is the way to Venice. */
export function stageIn(
  search: string,
  place: Place = HERE,
): { way: Route; stage: number; aircraft: number } | null {
  const params = new URLSearchParams(search);
  const way = ROUTES.find(({ id }) => id === (params.get("route") ?? "venice"));
  const stage = way ? stageOf(way, place) : -1;
  if (!way || !params.has("stage") || stage < 0) return null;
  const aircraft = Number(params.get("aircraft"));
  return { way, stage, aircraft: aircraft === 1 || aircraft === 2 ? aircraft : 0 };
}
