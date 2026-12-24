/** Towns built by commands, for stills and tests. */
import { type City, ITEMS, type Point, Zone } from "@vektor/wayleave-wasm";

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
  /** The first town, rich, with buses, trams and those who come when something happens. */
  moving(city) {
    city.act({ do: "begin", scenario: 0, map: 1, rich: true });
    TOWNS.first!(city);
    const place = (name: (typeof ITEMS)[number], at: Point) => {
      const fault = city.act({ do: "place", item: ITEMS.indexOf(name), at });
      if (fault) console.warn(`${name}: fault ${fault}`);
    };
    place("police-station", [-1310, -385]);
    place("recycling-yard", [-1400, -10]);
    place("clinic", [-1220, 0]);
    const stops = (points: readonly Point[], kind: number, vehicles: number) => {
      const fault = city.act({ do: "line", kind, vehicles, fare: 1, stops: points });
      if (fault) console.warn(`line: fault ${fault}`);
    };
    stops(
      [
        [-1400, -200],
        [-1300, -200],
        [-1130, -200],
        [-950, -200],
      ],
      1,
      3,
    );
    stops(
      [
        [-1440, -330],
        [-1300, -440],
        [-1100, -450],
        [-900, -330],
        [-900, -100],
        [-1100, 50],
        [-1300, 45],
        [-1440, -100],
        [-1440, -330],
      ],
      0,
      6,
    );
  },
  /** The town of the second scenario: one bridge, and everybody wants over it. */
  rush(city) {
    city.act({ do: "begin", scenario: 2 });
  },
  none() {},
};
