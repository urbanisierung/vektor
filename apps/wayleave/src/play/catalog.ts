/** The tools in their groups, with what each costs a player to know. */
import { RoadKind, Shape, Zone } from "@vektor/wayleave-wasm";
import type { Tool } from "./hands";

export interface Offer {
  name: string;
  /** Path of a 24 x 24 icon, stroked. */
  icon: string;
  tool: Tool;
  /** Coins to build and a month, where the sim has one price for it. */
  price?: number;
  upkeep?: number;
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
      {
        name: "Wind turbine",
        icon: "M12 12V3M12 12l8 5M12 12l-8 5M12 12v10",
        tool: { do: "place", item: 0 },
        price: 4000,
        upkeep: 60,
      },
      {
        name: "Water tower",
        icon: "M12 3c4 5 5 7 5 9a5 5 0 01-10 0c0-2 1-4 5-9zM12 17v5",
        tool: { do: "place", item: 1 },
        price: 3000,
        upkeep: 40,
      },
      {
        name: "Small park",
        icon: "M12 22v-6M6 16h12l-6-13z",
        tool: { do: "place", item: 2 },
        price: 1200,
        upkeep: 25,
      },
      {
        name: "Primary school",
        icon: "M2 9l10-5 10 5-10 5zM6 11v6c3 3 9 3 12 0v-6",
        tool: { do: "place", item: 3 },
        price: 9000,
        upkeep: 420,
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

/** What a building is called: by its item if placed, else by its zone. */
export const kindOf = (zone: number, item: number): string => {
  const services = GROUPS.find((g) => g.name === "Services")!.offers;
  const zones = GROUPS.find((g) => g.name === "Zones")!.offers;
  return (item > 0 ? services[item - 1]?.name : zones[zone - 1]?.name) ?? "Building";
};
