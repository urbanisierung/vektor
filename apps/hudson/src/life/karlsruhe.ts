/** The life of Karlsruhe and the country around it. */
import { Area } from "@vektor/newyork";
import type { Flock } from "./birds";
import type { Waters } from "./boats";
import type { Quay } from "./places";
import type { Country } from "./records";
import { Lane, type Looks, Thing } from "./table";

/** Middle of the Rhine, from the northern edge of the map up to the barrage of Iffezheim. */
const RHINE: readonly (readonly [number, number])[] = [
  [6000, -19_860],
  [5740, -18_720],
  [5440, -18_080],
  [4680, -17_000],
  [3640, -15_880],
  [2660, -14_520],
  [2200, -13_580],
  [1940, -12_900],
  [1700, -12_040],
  [1610, -11_540],
  [1540, -10_600],
  [1460, -10_080],
  [1280, -9320],
  [800, -8080],
  [360, -7280],
  [-360, -6500],
  [-1080, -5920],
  [-1920, -5240],
  [-3400, -4040],
  [-5160, -3460],
  [-5860, -3270],
  [-6420, -2620],
  [-7240, -720],
  [-7840, 200],
  [-8700, 1340],
  [-9280, 2220],
  [-9960, 3400],
  [-10_740, 4980],
  [-11_520, 6940],
  [-12_360, 9640],
];

/** Runways from end to end, as `strips` in packages/cities/places/karlsruhe.json, and how wide the land beside them is free. */
const STRIPS = [
  [-13_804, 15_458, -15_374, 18_001, 520],
  [-6669, 14_809, -7188, 15_682, 160],
  [-5291, 6484, -4498, 5879, 160],
  [4690, -5720, 4427, -4764, 160],
] as const;
const open = (x: number, z: number): boolean =>
  STRIPS.some(([ax, az, bx, bz, free]) => {
    const [dx, dz] = [bx - ax, bz - az];
    // As far ahead of both ends as beside it.
    const long = Math.hypot(dx, dz);
    const t = Math.max(
      -free / long,
      Math.min(1 + free / long, ((x - ax) * dx + (z - az) * dz) / long / long),
    );
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < free;
  });

interface Life extends Country {
  waters: Waters;
  flocks: readonly Flock[];
  quays: readonly Quay[];
  looks: Looks;
}
export const KARLSRUHE: Life = {
  crowded: (x, z) => Math.hypot(x - 9050, z + 8850) < 600 || Math.hypot(x + 3050, z - 18_700) < 350,
  open,
  growth: [
    // Beech and oak in the plain, fir and spruce on the hills.
    { area: Area.wood, apart: 10.5, size: 60, bare: 0.12, conifers: 0.14, high: 0.72, grown: 1.4 },
    { area: Area.grass, apart: 15, size: 60, bare: 0.62, conifers: 0.02, high: 0.15 },
    { area: Area.orchard, apart: 10, size: 1, bare: 0.12, conifers: 0 },
    { area: Area.allotments, apart: 17, size: 1, bare: 0.3, conifers: 0.08 },
    { area: Area.farm, apart: 34, size: 90, bare: 0.76, conifers: 0 },
    { area: Area.marsh, apart: 14, size: 50, bare: 0.4, conifers: 0 },
    { area: Area.cemetery, apart: 14, size: 1, bare: 0, conifers: 0.3 },
  ],
  waters: {
    apart: 48,
    routes: [
      { lane: Lane.ship, line: RHINE },
      { lane: Lane.tug, line: RHINE.slice(4, 20) },
      {
        lane: Lane.sail,
        loop: true,
        line: [
          [-7420, 700],
          [-7180, 760],
          [-7050, 1250],
          [-7300, 1200],
        ],
      },
    ],
  },
  flocks: [
    // Over the market square, the station and the spa gardens; gulls at the port and the barrage.
    [9047, 45, -8820, 60, 45, Thing.pigeon],
    [8804, 45, -7230, 40, 40, Thing.pigeon],
    [-3100, 85, 18_800, 40, 45, Thing.pigeon],
    [2300, 25, -9600, 30, 120, Thing.gull],
    [-12_800, 25, 10_500, 30, 120, Thing.gull],
    [1650, 40, -11_700, 25, 110, Thing.gull],
  ],
  quays: [],
  looks: {
    cab: [0.86, 0.8, 0.64],
    // The trams of the city, which roll on along the railway, and the red trains of the region.
    trains: [
      [0.93, 0.7, 0.04],
      [0.93, 0.7, 0.04],
      [0.68, 0.04, 0.05],
    ],
    barges: true,
    // Beeches and oaks turn yellow and brown; there are few red maples.
    leaves: (tint) => (tint[0] > 1.6 * tint[1] ? [tint[0] * 0.75, tint[0] * 0.55, tint[2]] : tint),
  },
};
