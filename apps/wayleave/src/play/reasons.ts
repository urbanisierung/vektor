/** A plain sentence for each `Reason` of the sim, and where to go about it. */
import { ITEMS, Reason, Shape, Zone } from "@vektor/wayleave-wasm";
import type { Tool } from "./hands";
import { View, VIEWS } from "./views";

export type Way = { view: number } | { tool: Tool } | { city: "money" | "policies" };

export interface Told {
  good: string;
  bad: string;
  to: Way;
  button: string;
}

const see = (view: number) => ({
  to: { view },
  button: `Show ${VIEWS[view]!.name.toLowerCase()}`,
});
const take = (tool: Tool, button: string) => ({ to: { tool }, button });
const zone = (which: number, button: string) => take({ do: "zone", zone: which }, button);
const place = (item: (typeof ITEMS)[number], button: string) =>
  take({ do: "place", item: ITEMS.indexOf(item) }, button);
const open = (city: "money" | "policies", button: string) => ({ to: { city }, button });
const told = (good: string, bad: string, go: { to: Way; button: string }): Told => ({
  good,
  bad,
  ...go,
});

export const REASONS: Readonly<Record<number, Told>> = {
  [Reason.power]: told("The power is on.", "There is not enough power here.", see(View.power)),
  [Reason.water]: told("The water runs.", "There is not enough water here.", see(View.water)),
  [Reason.sewage]: told("The drains work.", "The sewage has nowhere to go.", see(View.water)),
  [Reason.waste]: told("Rubbish is collected.", "Rubbish is not collected.", see(View.waste)),
  [Reason.heat]: told(
    "It is warm indoors.",
    "It is cold indoors.",
    place("heating-plant", "Build a heating plant"),
  ),
  [Reason.fire]: told("The fire brigade is near.", "No fire brigade is near.", see(View.fire)),
  [Reason.crime]: told("The streets are safe.", "There is too much crime.", see(View.police)),
  [Reason.health]: told("A doctor is near.", "There is no doctor near.", see(View.health)),
  [Reason.school]: told("There is a school place.", "Schools are lacking.", see(View.education)),
  [Reason.high]: told("A high school is near.", "A high school is lacking.", see(View.education)),
  [Reason.university]: told(
    "The university is within reach.",
    "There is no university within reach.",
    see(View.education),
  ),
  [Reason.leisure]: told(
    "There is something to do nearby.",
    "There is nothing to do nearby.",
    see(View.leisure),
  ),
  [Reason.culture]: told("There is culture nearby.", "Culture is lacking.", see(View.leisure)),
  [Reason.transit]: told(
    "Buses or trams are handy.",
    "No good bus or tram is near.",
    see(View.transit),
  ),
  [Reason.smoke]: told("The air is clean.", "Smoke fouls the air.", see(View.air)),
  [Reason.noise]: told("It is quiet.", "It is noisy.", see(View.noise)),
  [Reason.place]: told("This is a fine spot.", "This spot is not worth much.", see(View.landValue)),
  [Reason.tax]: told("Taxes are easy to bear.", "Taxes are too high.", open("money", "Set taxes")),
  [Reason.work]: told(
    "There is work for everyone.",
    "Too many are out of work.",
    zone(Zone.industry, "Zone industry"),
  ),
  [Reason.way]: told("The way to work is short.", "The way to work is long.", see(View.traffic)),
  [Reason.shops]: told(
    "Shops are handy.",
    "Shops are too few or too far.",
    zone(Zone.shops, "Zone shops"),
  ),
  [Reason.hands]: told(
    "There are people to hire.",
    "There are not enough people to hire.",
    zone(Zone.houses, "Zone houses"),
  ),
  [Reason.heads]: told(
    "Schooled staff are easy to find.",
    "Schooled staff are hard to find.",
    see(View.education),
  ),
  [Reason.customers]: told(
    "Customers come in.",
    "Customers are too few.",
    zone(Zone.houses, "Zone houses"),
  ),
  [Reason.trade]: told(
    "Goods find their way out.",
    "Goods cannot get out of the city.",
    place("harbour", "Build a harbour"),
  ),
  [Reason.policies]: told(
    "The council's policies suit this place.",
    "The council's policies do not suit this place.",
    open("policies", "See policies"),
  ),
  [Reason.flood]: told(
    "The ground is dry.",
    "Water stands here.",
    take({ do: "shape", how: Shape.raise }, "Raise the land"),
  ),
  [Reason.burning]: told("The fire is out.", "It is on fire!", see(View.fire)),
  [Reason.ministry]: told(
    "The city runs its own books.",
    "The ministry runs the city's books.",
    open("money", "See the books"),
  ),
  [Reason.empty]: told("Little room stands empty.", "Much room stands empty.", see(View.density)),
  [Reason.jobs]: told(
    "Work draws people here.",
    "There is little work to come for.",
    see(View.happiness),
  ),
  [Reason.settlers]: told(
    "The first settlers are keen.",
    "Settlers are wary.",
    see(View.happiness),
  ),
  [Reason.mood]: told("The city is content.", "The city is not content.", see(View.happiness)),
};

export const moodWord = (mood: number): string =>
  mood >= 60 ? "Happy" : mood >= 40 ? "So-so" : "Unhappy";
