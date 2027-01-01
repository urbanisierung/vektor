/** Where a job can land: the places that the tasks land at, which the sim's autopilot has proven for every aircraft that may. */
import { type Site, TASKS } from "@vektor/hudson-wasm";
import type { Place } from "../../places";
import { TASK_TEXTS } from "../tasks";

export interface Field extends Site {
  /** Index in `TASKS`. */
  task: number;
  name: string;
}

/** As in "Mail to …". */
const NAMES: Readonly<Record<string, string>> = {
  "land-jfk": "JFK",
  "land-laguardia": "LaGuardia",
  "land-newark": "Newark",
  "land-teterboro": "Teterboro",
  "land-east-river": "the East River",
  "land-upper-bay": "the Upper Bay",
  "land-heliport": "the heliport at 34th Street",
  "land-roof": "a roof in Midtown",
  "parcel-pier": "a pier in Brooklyn",
  "parcel-island": "Governors Island",
  "land-fkb": "Baden Airport",
  "land-baldenau": "the grass field at Rastatt",
  "land-rhine": "the Rhine at Karlsruhe",
  "land-goldkanal": "the Goldkanal",
  "land-turmberg": "the Turmberg",
  "parcel-clinic": "the clinic",
  "parcel-merkur": "the Merkur",
  "parcel-rheinstetten": "Rheinstetten",
  "land-reutte": "Reutte",
  "land-plansee": "the Plansee",
  "land-zugspitze": "the Zugspitze plateau",
  "land-drei-zinnen": "the Drei Zinnen",
  "land-marco-polo": "Marco Polo",
  "land-lagoon": "the lagoon",
  "land-sant-elena": "Sant'Elena",
  "land-emosson": "the lake of Emosson",
  "land-mer-de-glace": "the Mer de Glace",
  "land-empuriabrava": "Empuriabrava",
  "land-roses": "the bay of Roses",
  "land-montgri": "the castle of Montgrí",
  "land-el-prat": "El Prat",
  "land-beach": "Barceloneta",
  "land-montjuic": "Montjuïc",
  "land-bellagio": "Bellagio",
  "land-como": "Como",
  "land-magreglio": "Magreglio",
  "land-sarzana": "Sarzana",
  "land-gulf": "the gulf of La Spezia",
  "land-palmaria": "Palmaria",
  "land-fiumicino": "Fiumicino",
  "land-ostia": "the sea at Ostia",
  "land-vatican": "the Vatican gardens",
  "land-reichenbach": "Reichenbach",
  "land-brienz": "Lake Brienz",
  "land-lauterbrunnen": "Lauterbrunnen",
  "land-mattmark": "the lake of Mattmark",
  "land-theodul": "the Theodul Glacier",
  "land-nice": "Nice",
  "land-villefranche": "the bay of Villefranche",
  "land-monaco": "the heliport of Monaco",
  "land-nannhausen": "Nannhausen",
  "land-braubach": "the Rhine at Braubach",
  "land-loreley": "the top of the Loreley",
  "land-cologne-bonn": "Cologne Bonn",
  "land-wesseling": "the Rhine at Wesseling",
  "land-poll": "the meadows of Poll",
  "land-schiphol": "Schiphol",
  "land-ijmeer": "the IJmeer",
  "land-museumplein": "Museum Square",
  "land-le-bourget": "Le Bourget",
  "land-seine": "the Seine at Argenteuil",
  "land-issy": "the heliport of Issy",
  "land-octeville": "Octeville",
  "land-etretat": "the sea at Étretat",
  "land-aval": "the cliff of Étretat",
  "land-granville": "Granville",
  "land-tombelaine": "the bay at Tombelaine",
  "land-salt-meadow": "the salt meadows",
};
const nameOf = (id: string): string =>
  NAMES[id] ?? (TASK_TEXTS[id]?.name ?? id).replace(/^Landing (?:at|on|in) /, "");

/** Tasks of a place that end with a landing which an aircraft can do, by their index. Known without the place's land. */
export const landingsOf = (place: Place, aircraft: number): number[] =>
  TASKS.flatMap((t, i) =>
    t.place === place.sim &&
    (t.kind === "landing" || t.id.startsWith("parcel-")) &&
    (t.machines & (1 << aircraft)) !== 0
      ? [i]
      : [],
  );

export const fieldsOf = (
  place: Place,
  aircraft: number,
  site: (task: number) => Site | null,
): Field[] =>
  landingsOf(place, aircraft).flatMap((task) => {
    const at = site(task);
    return at ? [{ ...at, task, name: nameOf(TASKS[task]!.id) }] : [];
  });
