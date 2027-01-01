/** The long ways from Karlsruhe: four stages each, every one on the map of its own place, one place a page. */
import { TASKS } from "@vektor/hudson-wasm";
import { addressOf, HERE, type Place, PLACES } from "../places";

export interface Route {
  /** The stages are the tasks `<id>-1` to `<id>-4`. */
  id: string;
  /** Where it goes to: "to Rome", "to the Riviera". */
  name: string;
  /** In a word or two, for the menu. */
  character: string;
  /** In the order they are flown. */
  stages: readonly Place[];
  /** Kilometres from Karlsruhe, by stage, rounded to ten. */
  kilometres: readonly number[];
  /** For the menu: over what. */
  about: string;
  /** Minutes in the air, all stages, by the light aircraft. */
  minutes: number;
  /** The hour at which each stage is most beautiful. */
  hours: readonly number[];
  /** What one reads between the places, by the stage that comes. */
  onTheWay: readonly string[];
  /** What one reads at the end, after the kilometres. */
  arrived: string;
  /** The title there. */
  title: string;
}

/** As the day goes on: the first at eleven. */
const DAY = [11, 12.5, 14, 15.5];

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
  words: Pick<Route, "character" | "about" | "minutes" | "onTheWay" | "arrived"> &
    Partial<Pick<Route, "hours" | "title" | "name">>,
): Route => {
  const stages = places.map((p) => PLACES.find((place) => place.id === p)!);
  let far = 0;
  const kilometres = stages.map((p, i) => {
    if (i > 0) far += between(stages[i - 1]!, p);
    return Math.round(far / 10) * 10;
  });
  const name = words.name ?? called(stages.at(-1)!);
  return { hours: DAY, title: `Arrived in ${name}`, ...words, id, name, stages, kilometres };
};
/** Names that want an article: "on to the Dolomites". */
const REGIONS = new Set([
  "etretat",
  "allgaeu",
  "dolomites",
  "costabrava",
  "cinqueterre",
  "jungfrau",
  "matterhorn",
  "riviera",
  "loreley",
]);
export const called = ({ id, name }: Place): string => (REGIONS.has(id) ? `the ${name}` : name);

export const ROUTES: readonly Route[] = [
  route("venice", ["karlsruhe", "allgaeu", "dolomites", "venice"], {
    character: "Castles and pale rock",
    about: "Fairy-tale castles, the towers of the Dolomites, and a city in the water.",
    minutes: 50,
    onTheWay: [
      "",
      "Over the Swabian Jura and past Ulm to the edge of the Alps, where a king had his castles built.",
      "Over the valley of the Inn and the main ridge of the Alps into the Dolomites.",
      "Down the Piave, the hills fall away, and the plain runs flat to the lagoon.",
    ],
    arrived: "over the Alps, in a small aircraft. The whole lagoon is yours now.",
  }),
  route("barcelona", ["karlsruhe", "montblanc", "costabrava", "barcelona"], {
    character: "Ice and a wild coast",
    about: "Past the highest mountain of the Alps, then down to capes, coves and beaches.",
    minutes: 70,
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
    character: "Lakes and old Italy",
    about: "Lake Como between its mountains, five villages on cliffs, and the Colosseum.",
    minutes: 60,
    onTheWay: [
      "",
      "Over the Black Forest and Lake Constance, up the young Rhine and across the Splügen Pass to the south side.",
      "Over the plain of the Po and the last ridge of the Apennines, and there is the sea.",
      "Past Pisa and Elba, always along the beach, until the Tiber comes out into the sea.",
    ],
    arrived:
      "over the Alps and along the sea, in a small aircraft. All of Rome is yours now, and the coast with it.",
  }),
  route("riviera", ["karlsruhe", "jungfrau", "matterhorn", "riviera"], {
    character: "Great peaks, then palms",
    about: "The wall of the Eiger, the Matterhorn in the early sun, and the sea at Monte Carlo.",
    minutes: 60,
    // Noon, when the sun reaches into the valley of the waterfalls; a night; the first light on the Matterhorn.
    hours: [10.5, 12, 9, 15.5],
    onTheWay: [
      "",
      "Over the Black Forest and the Swiss plain, past Bern, to two lakes at the foot of the white wall.",
      "A night in the mountains, an early start, and across the Rhône to Zermatt while the light is still low.",
      "A long rest in Zermatt, then south over the Maritime Alps until the land ends and the palms begin.",
    ],
    arrived:
      "past the Eiger and round the Matterhorn, in a small aircraft. The whole blue coast is yours now.",
    title: "Arrived on the Riviera",
  }),
  route("amsterdam", ["karlsruhe", "loreley", "cologne", "amsterdam"], {
    character: "One river to the sea",
    about: "Castles over the Rhine, the cathedral of Cologne, then canals, windmills and the sea.",
    minutes: 65,
    // The gorge with the sun high enough to reach the water, and the last light over the canals and the sea.
    hours: [10, 12, 15, 17.5],
    onTheWay: [
      "",
      "Down the river past Speyer, Worms and Mainz, to where it turns into the hills and the vineyards grow steep.",
      "Past Koblenz, where the Moselle comes in, and the Seven Hills before Bonn. Ahead the land lies flat.",
      "Over the Ruhr and the wide fields of Gelderland, until there is as much water below as land.",
    ],
    arrived:
      "down the Rhine, in a small aircraft. The canals are yours now, and so are the mills and the sea.",
  }),
  route("montsaintmichel", ["karlsruhe", "iledefrance", "etretat", "montsaintmichel"], {
    character: "White cliffs and the tide",
    about: "Round the Eiffel Tower, along the chalk arches of Étretat, to an abbey in the sea.",
    minutes: 60,
    // Noon over Paris; the cliffs look west and have the sun in the afternoon; the abbey in the last light.
    hours: [10, 12.5, 16, 17.5],
    onTheWay: [
      "",
      "Over the Vosges, Lorraine and the vineyards of Champagne, and then the Marne leads into the city.",
      "Down the Seine in wide loops, past Rouen, to where the river becomes as wide as the sea.",
      "Across the bay of the Seine and over the hedges of Normandy to a coast where the tide runs in faster than one can walk.",
    ],
    arrived:
      "from the Rhine to the Atlantic tide, in a small aircraft. The Mont is yours now, and all the bay around it.",
    title: "Arrived at Mont-Saint-Michel",
    name: "Mont-Saint-Michel",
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
/** The hour at which a stage begins after one has flown there: as much later than planned as one is. */
export const hourAfter = ({ hours }: Route, stage: number, hour: number): number =>
  (hour + hours[stage]! - hours[stage - 1]! + 24) % 24;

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
