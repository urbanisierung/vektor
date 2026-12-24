/** Towns built by commands, for stills and tests. */
import {
  Building,
  type City,
  CHUNK,
  CHUNKS,
  ITEMS,
  PLOT,
  type Point,
  WORLD,
  Zone,
} from "@vektor/wayleave-wasm";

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
    for (let x = -1480; x < -860; x += 45) city.act({ do: "upgrade", kind: 5, at: [x, -200] });
    const place = (name: (typeof ITEMS)[number], at: Point) => {
      const fault = city.act({ do: "place", item: ITEMS.indexOf(name), at });
      if (fault) console.warn(`${name}: fault ${fault}`);
    };
    /** Where there is room: along the streets, from the south-west. */
    const fit = (name: (typeof ITEMS)[number]) => {
      for (let z = 60; z > -470; z -= 15)
        for (let x = -1500; x < -850; x += 15)
          if (!city.act({ do: "place", item: ITEMS.indexOf(name), at: [x, z] })) return;
      console.warn(`no room for ${name}`);
    };
    place("police-station", [-1310, -385]);
    for (const name of [
      "gas-plant",
      "sewage-works",
      "water-tower",
      "water-tower",
      "recycling-yard",
      "primary-school",
      "fire-house",
      "clinic",
      "small-park",
    ] as const)
      fit(name);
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
  /** Not grown: every zone at every level, side by side along five streets, for judging how houses look. */
  parade(city) {
    const [x0, z0] = [-1500, -560];
    const lots = [
      { zone: Zone.houses, sizes: [2, 3, 2, 3], deep: 4, floors: [1, 2, 2, 2, 2] },
      { zone: Zone.flats, sizes: [3, 5, 2, 4], deep: 5, floors: [4, 5, 5, 6, 7] },
      { zone: Zone.shops, sizes: [1, 2, 4, 3], deep: 4, floors: [2, 2, 3, 3, 4] },
      { zone: Zone.offices, sizes: [3, 4, 5, 4], deep: 5, floors: [5, 8, 13, 20, 34] },
      { zone: Zone.industry, sizes: [4, 6, 3, 7], deep: 5, floors: [1, 1, 2, 2, 2] },
    ];
    const tables = new Map<number, number[]>();
    const bits = new Float32Array(1);
    const word = new Uint32Array(bits.buffer);
    const f = (v: number) => ((bits[0] = v), word[0]!);
    let id = 1;
    for (const [row, { zone, sizes, deep, floors }] of lots.entries()) {
      const z = z0 + row * 100;
      const end = x0 + 640;
      for (let x = x0; x < end; x += 320) road(city, row > 1 ? 1 : 0, [x, z], [x + 320, z]);
      const street = (row > 1 ? 17 : 9) / 2 + 4;
      for (const side of [-1, 1]) {
        let x = x0 + 24;
        for (let n = 0; x < end - 60; n++) {
          const wide = sizes[n % 4]!;
          const level = Math.min(4, Math.floor(((x - x0) / 640) * 5));
          // The last lots of the lower side are still being built.
          const built = side > 0 && x > end - 200 ? ((n * 2) % 6) / 6 + 0.05 : 1;
          const [mx, mz] = [x + (wide * PLOT) / 2, z + side * (street + (deep * PLOT) / 2)];
          const chunk =
            Math.floor((mz + WORLD) / CHUNK) * CHUNKS + Math.floor((mx + WORLD) / CHUNK);
          const list = tables.get(chunk) ?? [];
          tables.set(chunk, list);
          const at = list.length;
          for (let i = 0; i < Building.words; i++) list.push(0);
          list[at + Building.id] = id;
          list[at + Building.xF] = f(mx);
          list[at + Building.yF] = f(city.height(mx, mz));
          list[at + Building.zF] = f(mz);
          list[at + Building.backF] = f(0);
          list[at + Building.backF + 1] = f(side);
          list[at + Building.size] = wide | (deep << 8) | (zone << 24);
          list[at + Building.look] =
            (level + 1) | (floors[level]! << 8) | (((id * 40503) & 0xffff) * 65536);
          list[at + Building.builtF] = f(built);
          list[at + Building.people] = 4;
          // Every 160 m another street, so that several characters show.
          list[at + Building.road] = row * 8 + Math.floor((x - x0) / 160);
          id++;
          x += wide * PLOT + (n % 5 === 4 ? 24 : 0);
        }
      }
    }
    city.buildings = (chunk) => {
      const words = Uint32Array.from(tables.get(chunk) ?? []);
      return { words, floats: new Float32Array(words.buffer) };
    };
  },
  /** Between the canals of map 8: where a city stands at the water, it has quays. */
  quay(city) {
    road(city, 1, [-1300, 1160], [-520, 1160]);
    road(city, 0, [-520, 1160], [-520, 800]);
    road(city, 0, [-520, 1160], [-520, 1540]);
    for (const zone of [Zone.shops, Zone.flats])
      city.act({
        do: "zone",
        zone,
        radius: zone === Zone.shops ? 120 : 420,
        places: [[-520, 1160]],
      });
  },
  none() {},
};
