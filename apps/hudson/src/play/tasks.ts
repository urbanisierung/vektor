/** What there is to do, in words, and what became of it. The list itself is `TASKS` of @vektor/hudson-wasm. */
import { Plane, type TaskKind, TASKS, TaskState } from "@vektor/hudson-wasm";
import { HERE, type Place } from "../places";
import { heavens, type Weather } from "../weather";
import type { Units } from "./api";
import { distanceText } from "./display";
import type { createProgress, Medal } from "./progress";
import { routeOf } from "./route";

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
  "barcelona-1": {
    name: "To Barcelona, stage 1: Karlsruhe",
    about:
      "Over the palace, then south along the Rhine and the Black Forest. It flies by itself; touch the stick to fly yourself.",
  },
  "barcelona-2": {
    name: "To Barcelona, stage 2: Mont Blanc",
    about:
      "Up the Mer de Glace between the needles, past the highest mountain of the Alps, down over Chamonix. It flies by itself; touch the stick to fly yourself.",
  },
  "barcelona-3": {
    name: "To Barcelona, stage 3: Costa Brava",
    about:
      "Round Cap de Creus, over white Cadaqués and the long bay to the Medes islands. It flies by itself; touch the stick to fly yourself.",
  },
  "barcelona-4": {
    name: "To Barcelona, stage 4: Barcelona",
    about:
      "Along Montserrat, over the hills to the Sagrada Família, then down beside the sea. It flies by itself; touch the stick to fly yourself.",
  },
  "barcelona-4-water": {
    name: "To Barcelona, stage 4: on the water",
    about:
      "Along Montserrat, over the hills to the Sagrada Família, then down before the beach. It flies by itself; touch the stick to fly yourself.",
  },
  "rome-1": {
    name: "To Rome, stage 1: Karlsruhe",
    about:
      "Over the palace, then south along the Black Forest. It flies by itself; touch the stick to fly yourself.",
  },
  "rome-2": {
    name: "To Rome, stage 2: Lake Como",
    about:
      "Down the whole lake between the mountains, past Bellagio and the old villas. It flies by itself; touch the stick to fly yourself.",
  },
  "rome-3": {
    name: "To Rome, stage 3: Cinque Terre",
    about:
      "Low over the sea along five villages on the cliffs, then round to Portovenere. It flies by itself; touch the stick to fly yourself.",
  },
  "rome-4": {
    name: "To Rome, stage 4: Rome",
    about:
      "In from the sea at the mouth of the Tiber, up to the Colosseum and St Peter's, then down at the coast. It flies by itself; touch the stick to fly yourself.",
  },
  "rome-4-water": {
    name: "To Rome, stage 4: on the water",
    about:
      "In from the sea at the mouth of the Tiber, up to the Colosseum and St Peter's, then down on the sea. It flies by itself; touch the stick to fly yourself.",
  },
  "riviera-1": {
    name: "To the Riviera, stage 1: Karlsruhe",
    about:
      "Over the palace, then up the valley of the Alb into the Black Forest. It flies by itself; touch the stick to fly yourself.",
  },
  "riviera-2": {
    name: "To the Riviera, stage 2: Jungfrau",
    about:
      "Along the wall of the Eiger, over the pass to the great glacier, then down into the valley of the waterfalls. It flies by itself; touch the stick to fly yourself.",
  },
  "riviera-3": {
    name: "To the Riviera, stage 3: Matterhorn",
    about:
      "Over the roofs of Zermatt and the ice before Monte Rosa, then once around the Matterhorn. It flies by itself; touch the stick to fly yourself.",
  },
  "riviera-4": {
    name: "To the Riviera, stage 4: Riviera",
    about:
      "Down from the mountains to Monte Carlo, round Cap Ferrat and along the bay to a runway by the sea. It flies by itself; touch the stick to fly yourself.",
  },
  "riviera-4-water": {
    name: "To the Riviera, stage 4: on the water",
    about:
      "Down from the mountains to Monte Carlo, round Cap Ferrat and down on the bay before Nice. It flies by itself; touch the stick to fly yourself.",
  },
  "amsterdam-1": {
    name: "To Amsterdam, stage 1: Karlsruhe",
    about:
      "Over the palace to the harbour, then north with the Rhine. It flies by itself; touch the stick to fly yourself.",
  },
  "amsterdam-2": {
    name: "To Amsterdam, stage 2: Middle Rhine",
    about:
      "Through the gorge, bend after bend: twenty castles, the Loreley and the great loop of Boppard. It flies by itself; touch the stick to fly yourself.",
  },
  "amsterdam-3": {
    name: "To Amsterdam, stage 3: Cologne",
    about:
      "Over the bridges of the Rhine and once around the cathedral. It flies by itself; touch the stick to fly yourself.",
  },
  "amsterdam-4": {
    name: "To Amsterdam, stage 4: Amsterdam",
    about:
      "Over the rings of canals and the mills on the Zaan to the beach, then down on a runway below the sea. It flies by itself; touch the stick to fly yourself.",
  },
  "amsterdam-4-water": {
    name: "To Amsterdam, stage 4: on the water",
    about:
      "Over the rings of canals and the mills on the Zaan, and down on the North Sea off the beach. It flies by itself; touch the stick to fly yourself.",
  },
  "montsaintmichel-1": {
    name: "To Mont-Saint-Michel, stage 1: Karlsruhe",
    about:
      "Over the palace and across the Rhine to the vineyards of the Palatinate. It flies by itself; touch the stick to fly yourself.",
  },
  "montsaintmichel-2": {
    name: "To Mont-Saint-Michel, stage 2: Paris",
    about:
      "Over the castle of Vincennes to Notre-Dame, down the Seine, once around the Eiffel Tower and out by the Grande Arche. It flies by itself; touch the stick to fly yourself.",
  },
  "montsaintmichel-3": {
    name: "To Mont-Saint-Michel, stage 3: Alabaster Coast",
    about:
      "Over the two bridges at the mouth of the Seine, past Le Havre and along the white cliffs to the arches of Étretat. It flies by itself; touch the stick to fly yourself.",
  },
  "montsaintmichel-4": {
    name: "To Mont-Saint-Michel, stage 4: Bay of the Mont",
    about:
      "Past Granville and its cliffs into the bay, around the Mont at high tide, then down at Avranches. It flies by itself; touch the stick to fly yourself.",
  },
  "montsaintmichel-4-water": {
    name: "To Mont-Saint-Michel, stage 4: on the water",
    about:
      "Past Granville and its cliffs into the bay, around the Mont at high tide, and down on the water before it. It flies by itself; touch the stick to fly yourself.",
  },
  "land-le-bourget": {
    name: "Landing at Le Bourget",
    about:
      "Here a crowd waited for Charles Lindbergh in May 1927. The stadium goes by on the left.",
  },
  "land-seine": {
    name: "Landing on the Seine",
    about:
      "Down between the bridges of Argenteuil, where the painters kept their boats. Mind the barges.",
  },
  "land-issy": {
    name: "Landing at Issy",
    about:
      "The heliport of Paris, beside the river. Some of the first flights in Europe took off from this field.",
  },
  "land-octeville": {
    name: "Landing at Octeville",
    about:
      "In from the sea and over the edge of the cliff. The runway lies ninety metres above the waves.",
  },
  "land-etretat": {
    name: "Étretat landing",
    about: "Down on the sea before the beach, with the arches on both sides.",
  },
  "land-aval": {
    name: "On the cliff of Étretat",
    about: "On the grass above the Porte d'Aval, with the whole Channel in front of you.",
  },
  "land-granville": {
    name: "Landing at Granville",
    about: "A short runway behind the beach, and it slopes down to the land.",
  },
  "land-tombelaine": {
    name: "Landing on the bay",
    about: "At high tide, past the islet of Tombelaine, with the Mont ahead.",
  },
  "land-salt-meadow": {
    name: "In the salt meadows",
    about: "Beside the causeway to the Mont, where the sheep graze between two tides.",
  },
  "land-nannhausen": {
    name: "Landing at Nannhausen",
    about: "A short runway high on the Hunsrück, between fields and woods.",
  },
  "land-braubach": {
    name: "Braubach landing",
    about: "Down on the Rhine, past the Marksburg. Mind the barges and the hills on both sides.",
  },
  "land-loreley": {
    name: "On the Loreley",
    about: "Set down on top of the rock. Nobody combs her hair today.",
  },
  "land-cologne-bonn": {
    name: "Landing at Cologne Bonn",
    about: "A runway almost four kilometres long, in over the heath.",
  },
  "land-wesseling": {
    name: "Wesseling landing",
    about: "A straight stretch of the Rhine above Cologne. The barges have been here longer.",
  },
  "land-poll": {
    name: "On the meadows of Poll",
    about: "Grass on the right bank, where the city flies its kites.",
  },
  "land-schiphol": {
    name: "Landing at Schiphol",
    about: "The runway in the polder, on what was the bottom of a lake.",
  },
  "land-ijmeer": {
    name: "IJmeer landing",
    about: "Open water east of the city. Mind the sails.",
  },
  "land-museumplein": {
    name: "On Museum Square",
    about: "A lawn behind the Rijksmuseum, with trams and trees around it.",
  },
  "land-reichenbach": {
    name: "Landing at Reichenbach",
    about: "A short runway in a green valley. The mountains stand close, so come in low and slow.",
  },
  "land-brienz": {
    name: "Brienz landing",
    about: "Down on the lake that the glaciers colour. Keep clear of the steamer.",
  },
  "land-lauterbrunnen": {
    name: "Between the waterfalls",
    about: "Down into the valley with walls on both sides, to the pad on its floor.",
  },
  "land-mattmark": {
    name: "Mattmark landing",
    about: "A narrow lake over two thousand metres up. The air is thin, and the dam comes first.",
  },
  "land-theodul": {
    name: "On the snow",
    about: "Set down on the glacier above Zermatt, the Matterhorn across from you.",
  },
  "land-nice": {
    name: "Landing at Nice",
    about: "A long runway by the sea, in over the water with the coast on your left.",
  },
  "land-villefranche": {
    name: "Villefranche landing",
    about: "A deep bay between two capes. Mind the yachts and the hills behind.",
  },
  "land-monaco": {
    name: "Landing at Monaco",
    about: "To the pads on the water's edge, below the rock with the palace.",
  },
  "land-emosson": {
    name: "Emosson landing",
    about: "A lake behind a dam, almost two thousand metres up, with Mont Blanc across the valley.",
  },
  "land-mer-de-glace": {
    name: "On the glacier",
    about: "Set down on the ice of the Mer de Glace. The air is thin and the walls are close.",
  },
  "land-empuriabrava": {
    name: "Landing at Empuriabrava",
    about: "A short runway beside a town of canals, the sea just behind it.",
  },
  "land-roses": {
    name: "Roses landing",
    about: "The bay lies calm behind the cape. Mind the sails.",
  },
  "land-montgri": {
    name: "Landing at the castle",
    about:
      "Set down on the bare hill beside the castle of Montgrí, three hundred metres over the plain.",
  },
  "land-el-prat": {
    name: "Landing at El Prat",
    about: "A long runway by the sea, the city off to the right.",
  },
  "land-beach": {
    name: "Before the beach",
    about: "Put the floats down off Barceloneta. Keep clear of the harbour wall.",
  },
  "land-montjuic": {
    name: "Landing on Montjuïc",
    about: "Set down on the grass beside the castle, high over the harbour.",
  },
  "land-bellagio": {
    name: "Bellagio landing",
    about: "Where the three arms of the lake meet. Mind the ferries.",
  },
  "land-como": {
    name: "Landing at Como",
    about: "Down to the end of the lake, where seaplanes have landed for a hundred years.",
  },
  "land-magreglio": {
    name: "On the pass",
    about: "A meadow high between the two arms of the lake, beside the chapel of the cyclists.",
  },
  "land-sarzana": {
    name: "Landing at Sarzana",
    about: "A runway beside the river Magra, the marble mountains behind it.",
  },
  "land-gulf": {
    name: "Landing in the gulf",
    about: "Calm water behind the islands, the port of La Spezia ahead.",
  },
  "land-palmaria": {
    name: "On the island",
    about: "Set down on top of Palmaria, across the strait from Portovenere.",
  },
  "land-fiumicino": {
    name: "Landing at Fiumicino",
    about: "Long runways on the flat land by the sea.",
  },
  "land-ostia": {
    name: "Ostia landing",
    about: "Before the beach of Rome. There is a little swell.",
  },
  "land-vatican": {
    name: "Behind the dome",
    about: "Set down in the gardens behind St Peter's, where the Pope's helicopter lands.",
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

/** The hour to set when the task is chosen, or null to leave the clock as it is. */
export function hourFor(id: string, weather: Weather): number | null {
  const way = routeOf(TASKS.findIndex((t) => t.id === id));
  if (way) return way.hours[Number(id.slice(way.id.length + 1, way.id.length + 2)) - 1]!;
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
