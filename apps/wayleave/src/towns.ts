/** Towns built by commands, for stills and tests. */
import { type City, ITEMS, PLOT, type Point, Zone } from "@vektor/wayleave-wasm";
import { SIZES } from "./civic/sizes";

const road = (city: City, kind: number, a: Point, b: Point, bend: Point = [0, 0]): void => {
  const middle: Point = [(a[0] + b[0]) / 2 + bend[0], (a[1] + b[1]) / 2 + bend[1]];
  const fault = city.act({ do: "road", kind, curve: [a, middle, b] });
  if (fault) console.warn(`road ${a} to ${b}: fault ${fault}`);
};

const mapAsked = () => new URLSearchParams(location.search).get("map") ?? "8";
const rowAt = (row: number) => -700 + row * 130;

export const TOWNS: Readonly<Record<string, (city: City) => void>> = {
  /** At the end of the highway: a main street, streets across, all zones. */
  first(city) {
    road(city, 1, [-1500, -200], [-860, -200]);
    for (let i = 0; i < 7; i++)
      road(city, 0, [-1440 + 90 * i, -430], [-1440 + 90 * i, 30], [i * 4, 0]);
    road(city, 0, [-1440, -430], [-900, -430], [0, -60]);
    road(city, 0, [-1440, 30], [-900, 30], [0, 60]);
    const zones: readonly (readonly [number, Point, number])[] = [
      [Zone.houses, [-1170, -200], 420],
      [Zone.flats, [-1120, -300], 120],
      [Zone.shops, [-1170, -200], 90],
      [Zone.offices, [-960, -200], 80],
      [Zone.industry, [-1440, -60], 110],
    ];
    for (const [zone, at, radius] of zones) city.act({ do: "zone", zone, radius, places: [at] });
    city.act({ do: "place", item: 2, at: [-1080, -60] });
    city.act({ do: "place", item: 3, at: [-1350, -380] });
  },
  /** `?map=8&items=stadium,pool`: buildings with names along streets, each with money no object. Default: all. */
  civic(city) {
    const asked = new URLSearchParams(location.search).get("items")?.split(",") ?? ITEMS;
    city.act({ do: "begin", scenario: 0, map: Number(mapAsked()), rich: true });
    const [left, wide] = [-1500, 800];
    let [x, row] = [left, 0];
    let side = 1;
    const street = (z: number) => road(city, 0, [left - 20, z], [left + wide, z]);
    street(rowAt(0));
    for (const name of asked) {
      const item = ITEMS.indexOf(name as (typeof ITEMS)[number]);
      const [w] = SIZES[item]!;
      if (x + w * PLOT > left + wide - 20) {
        x = left;
        if (side < 0) street(rowAt(++row));
        side = -side;
      }
      const at: Point = [x + (w * PLOT) / 2, rowAt(row) + side * 30];
      const fault = city.act({ do: "place", item, at });
      if (fault) console.warn(`${name} at ${at}: fault ${fault}`);
      x += (w + 1) * PLOT;
    }
  },
  none() {},
};
