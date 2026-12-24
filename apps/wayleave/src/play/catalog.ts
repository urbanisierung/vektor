/** The tools in their groups. What a thing costs, the sim says (`facts()`). */
import { ITEMS, RoadKind, Shape, Zone } from "@vektor/wayleave-wasm";
import type { Tool } from "./hands";

export interface Offer {
  name: string;
  tool: Tool;
}
export interface Group {
  name: string;
  /** Path of a 24 x 24 icon, stroked. */
  icon: string;
  offers: readonly Offer[];
}

const HOUSE = "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6";
const ROAD = "M8 3L5 21M16 3l3 18M12 4v3M12 11v3M12 18v3";

type Item = (typeof ITEMS)[number];

const named = (name: string): string => name[0]!.toUpperCase() + name.slice(1).replaceAll("-", " ");

const things = (name: string, icon: string, items: readonly Item[]): Group => ({
  name,
  icon,
  offers: items.map((item) => ({
    name: named(item),
    tool: { do: "place", item: ITEMS.indexOf(item) },
  })),
});
const offers = <T>(list: readonly (readonly [string, T])[], tool: (value: T) => Tool): Offer[] =>
  list.map(([name, value]) => ({ name, tool: tool(value) }));

const ROADS = [
  ["Street", RoadKind.street],
  ["Avenue", RoadKind.avenue],
  ["Highway", RoadKind.highway],
  ["Lane", RoadKind.lane],
  ["Tree street", RoadKind.trees],
  ["Boulevard", RoadKind.boulevard],
  ["One-way", RoadKind.oneWay],
  ["Path", RoadKind.path],
  ["Railway", RoadKind.railway],
  ["Tram street", RoadKind.tramStreet],
  ["Ramp", RoadKind.ramp],
] as const;
const ZONES = [
  ["Houses", Zone.houses],
  ["Flats", Zone.flats],
  ["Shops", Zone.shops],
  ["Offices", Zone.offices],
  ["Industry", Zone.industry],
] as const;
const LAND = [
  ["Raise", Shape.raise],
  ["Lower", Shape.lower],
  ["Level", Shape.level],
  ["Slope", Shape.slope],
] as const;

export const GROUPS: readonly Group[] = [
  {
    name: "Look",
    icon: "M5 3l14 8-6 2-3 6z",
    offers: [{ name: "Look around", tool: { do: "look" } }],
  },
  { name: "Roads", icon: ROAD, offers: offers(ROADS, (kind) => ({ do: "road", kind })) },
  { name: "Zones", icon: HOUSE, offers: offers(ZONES, (zone) => ({ do: "zone", zone })) },
  things("Power", "M13 3L5 14h6l-1 7 9-12h-6z", [
    "wind-turbine",
    "gas-plant",
    "coal-plant",
    "solar-field",
    "battery-hall",
    "heating-plant",
  ]),
  things("Water", "M12 3c4 5 5 7 5 9a5 5 0 01-10 0c0-2 1-4 5-9z", [
    "water-tower",
    "pump-station",
    "sewage-works",
    "recycling-yard",
    "landfill",
    "incinerator",
  ]),
  things("Safety", "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z", [
    "fire-house",
    "fire-station",
    "police-post",
    "police-station",
    "court",
    "clinic",
    "hospital",
  ]),
  things("Learning", "M2 9l10-5 10 5-10 5zM6 11v6c3 3 9 3 12 0v-6", [
    "primary-school",
    "high-school",
    "university",
    "library",
    "weather-station",
    "observatory",
  ]),
  things("Leisure", "M12 22v-6M6 16h12l-6-13z", [
    "small-park",
    "playground",
    "square",
    "big-park",
    "sports-ground",
    "pool",
    "stadium",
    "museum",
    "theatre",
    "market-hall",
    "town-hall",
  ]),
  things("Transport", "M6 4h12v13H6zM6 11h12M8 17v3M16 17v3", [
    "bus-depot",
    "tram-depot",
    "railway-station",
    "harbour",
  ]),
  {
    name: "Land",
    icon: "M2 19l7-11 4 6 3-4 6 9z",
    offers: offers(LAND, (how) => ({ do: "shape", how })),
  },
  {
    name: "Remove",
    icon: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14",
    offers: [{ name: "Remove", tool: { do: "remove" } }],
  },
];

/** What a building is called: by its item if placed, else by its zone. */
export const kindOf = (zone: number, item: number): string =>
  (item > 0 ? ITEMS[item - 1] && named(ITEMS[item - 1]!) : ZONES[zone - 1]?.[0]) ?? "Building";

/** The group that the tool in the hand is from. */
export const groupOf = (tool: Tool): string | undefined =>
  GROUPS.find((g) => g.offers.some((o) => JSON.stringify(o.tool) === JSON.stringify(tool)))?.name;
