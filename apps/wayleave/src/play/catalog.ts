/** The tools in their groups, with what each costs a player to know. */
import { ITEMS, RoadKind, Service, Shape, Zone } from "@vektor/wayleave-wasm";
import type { Tool } from "./hands";

export interface Offer {
  name: string;
  /** Path of a 24 x 24 icon, stroked. */
  icon: string;
  /** What it puts into the hand; a shelf holds more than one thing, see `SHELVES`. */
  tool?: Tool;
  items?: true;
}
export interface Group {
  name: string;
  offers: readonly Offer[];
}

const HOUSE = "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6";
const BLOCK = "M5 21V3h14v18M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2";
const SHOP = "M3 9l2-5h14l2 5M3 9c0 3 4 3 4.5 0 .5 3 8.5 3 9 0 .5 3 4.5 3 4.5 0M5 12v8h14v-8";
const WORKS = "M3 21V9l6 4V9l6 4V5h6v16zM7 17h2M13 17h2";
const ROAD = "M8 3L5 21M16 3l3 18M12 4v3M12 11v3M12 18v3";
const CHANGE = "M7 21L9 9M17 21L15 9M12 13v2M12 18v3M8 6l4-4 4 4";
const ROUND = "M12 7a5 5 0 100 10 5 5 0 000-10zM12 2v5M12 17v5M2 12h5M17 12h5";
const LAND = "M2 20l6-11 4 6 3-4 7 9z";

export const GROUPS: readonly Group[] = [
  {
    name: "Look",
    offers: [{ name: "Look around", icon: "M5 3l14 8-6 2-3 6z", tool: { do: "look" } }],
  },
  {
    name: "Roads",
    offers: [
      { name: "Road", icon: ROAD, tool: { do: "road", kind: RoadKind.street } },
      { name: "Change", icon: CHANGE, tool: { do: "upgrade", kind: RoadKind.avenue } },
      { name: "Roundabout", icon: ROUND, tool: { do: "circle" } },
      { name: "Land", icon: LAND, tool: { do: "shape", how: Shape.raise } },
    ],
  },
  {
    name: "Zones",
    offers: [
      { name: "Houses", icon: HOUSE, tool: { do: "zone", zone: Zone.houses } },
      { name: "Flats", icon: BLOCK, tool: { do: "zone", zone: Zone.flats } },
      { name: "Shops", icon: SHOP, tool: { do: "zone", zone: Zone.shops } },
      { name: "Offices", icon: BLOCK, tool: { do: "zone", zone: Zone.offices } },
      { name: "Industry", icon: WORKS, tool: { do: "zone", zone: Zone.industry } },
      { name: "No zone", icon: "M5 5l14 14M19 5L5 19", tool: { do: "zone", zone: Zone.none } },
    ],
  },
  {
    name: "Services",
    offers: [
      { name: "Power", icon: "M13 2L5 14h6l-1 8 8-12h-6z", items: true },
      { name: "Water", icon: "M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z", items: true },
      { name: "Waste", icon: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14", items: true },
      { name: "Safety", icon: "M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z", items: true },
      { name: "Health", icon: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z", items: true },
      { name: "Schools", icon: "M2 9l10-5 10 5-10 5zM6 11v6c3 3 9 3 12 0v-6", items: true },
      { name: "Parks", icon: "M12 22v-6M6 16h12l-6-13z", items: true },
      { name: "Culture", icon: "M3 9l9-6 9 6zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18", items: true },
      {
        name: "Transport",
        icon: "M5 4h14v13H5zM5 11h14M8 17v3M16 17v3M8 14h1M15 14h1",
        items: true,
      },
    ],
  },
  {
    name: "Remove",
    offers: [
      { name: "Remove", icon: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14", tool: { do: "remove" } },
    ],
  },
];

/** What stands on each shelf of the services: places in `ITEMS` by name. */
const ON_SHELF: Readonly<Record<string, readonly (typeof ITEMS)[number][]>> = {
  Power: [
    "wind-turbine",
    "solar-field",
    "gas-plant",
    "coal-plant",
    "battery-hall",
    "heating-plant",
  ],
  Water: ["water-tower", "pump-station", "sewage-works"],
  Waste: ["landfill", "recycling-yard", "incinerator"],
  Safety: ["fire-house", "fire-station", "police-post", "police-station", "court"],
  Health: ["clinic", "hospital"],
  Schools: ["primary-school", "high-school", "university", "library"],
  Parks: ["small-park", "playground", "square", "big-park", "sports-ground", "pool"],
  Culture: [
    "museum",
    "theatre",
    "market-hall",
    "stadium",
    "town-hall",
    "weather-station",
    "observatory",
  ],
  Transport: ["bus-depot", "tram-depot", "railway-station", "harbour"],
};
export const nameOfItem = (item: number): string => {
  const words = ITEMS[item]!.replaceAll("-", " ");
  return words[0]!.toUpperCase() + words.slice(1);
};
export interface Shelf {
  name: string;
  things: readonly { name: string; tool: Tool }[];
}
export const SHELVES: readonly Shelf[] = Object.entries(ON_SHELF).map(([name, items]) => ({
  name,
  things: [
    ...items.map((item) => {
      const place = ITEMS.indexOf(item);
      return { name: nameOfItem(place), tool: { do: "place", item: place } as Tool };
    }),
    ...(name === "Transport"
      ? [
          { name: "Bus line", tool: { do: "line", kind: Service.bus } as Tool },
          { name: "Tram line", tool: { do: "line", kind: Service.tram } as Tool },
        ]
      : []),
  ],
}));
/** The shelf that a tool comes from. */
export const shelfOf = (tool: Tool): Shelf | undefined =>
  SHELVES.find(({ things }) => things.some((t) => same(t.tool, tool)));
export const same = (a: Tool, b: Tool): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What a building is called: by its item if placed, else by its zone. */
export const kindOf = (zone: number, item: number): string =>
  (item > 0
    ? ITEMS[item - 1] && nameOfItem(item - 1)
    : GROUPS.find((g) => g.name === "Zones")!.offers[zone - 1]?.name) ?? "Building";
