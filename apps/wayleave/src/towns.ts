/** Towns built by commands, for stills and tests. */
import { type City, type Point, Zone } from "@vektor/wayleave-wasm";

const road = (city: City, kind: number, a: Point, b: Point, bend: Point = [0, 0]): void => {
  const middle: Point = [(a[0] + b[0]) / 2 + bend[0], (a[1] + b[1]) / 2 + bend[1]];
  const fault = city.act({ do: "road", kind, curve: [a, middle, b] });
  if (fault) console.warn(`road ${a} to ${b}: fault ${fault}`);
};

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
  /** Bridges, a highway over streets, a roundabout. On map 2. */
  bridges(city) {
    city.act({ do: "begin", scenario: 0, map: 2, rich: true });
    road(city, 1, [-100, -430], [170, -430]);
    road(city, 1, [170, -430], [430, -410]);
    road(city, 1, [430, -410], [700, -410]);
    road(city, 0, [100, -600], [100, -250]);
    road(city, 0, [500, -600], [500, -200]);
    road(city, 0, [600, -600], [600, -200]);
    road(city, 2, [380, -300], [760, -290]);
    road(city, 0, [-40, -700], [660, -700]);
    city.act({ do: "circle", at: [100, -430], radius: 22 });
    city.act({ do: "zone", zone: Zone.houses, radius: 500, places: [[300, -430]] });
  },
  /** Every kind of road side by side, with junctions between them. For looking at the paint. */
  kinds(city) {
    city.act({ do: "begin", scenario: 0, map: 10, rich: true });
    // Street, avenue, lane, trees, boulevard, one way, tram street, path; from north to south.
    const rows = [0, 1, 3, 4, 5, 6, 9, 7];
    for (const [i, kind] of rows.entries())
      road(city, kind, [-300, -700 + 80 * i], [300, -700 + 80 * i]);
    road(city, 0, [-180, -760], [-180, -80]);
    road(city, 1, [0, -760], [0, -80]);
    road(city, 5, [180, -760], [180, -80]);
    road(city, 2, [-400, 60], [400, 60]);
    road(city, 0, [-200, 200], [200, 200]);
    road(city, 0, [0, 130], [0, 320]);
    city.act({ do: "circle", at: [0, 200], radius: 22 });
    city.act({ do: "zone", zone: Zone.houses, radius: 120, places: [[-90, -620]] });
    city.act({ do: "zone", zone: Zone.shops, radius: 120, places: [[90, -460]] });
    city.act({ do: "zone", zone: Zone.flats, radius: 120, places: [[-90, -300]] });
  },
  none() {},
};
