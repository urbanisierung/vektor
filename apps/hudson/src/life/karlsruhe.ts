/** The life of Karlsruhe and the country around it. */
import { Area } from "@vektor/newyork";
import { clearOf, type Life } from "./life";
import { Lane, Thing } from "./table";

/** Middle of the Rhine, from the northern edge of the map up to the barrage of Iffezheim. */
const RHINE: readonly (readonly [number, number])[] = [
  [6005, -19_855],
  [5745, -18_715],
  [5285, -17_785],
  [4545, -16_855],
  [2965, -15_015],
  [2205, -13_525],
  [1685, -11_945],
  [1655, -11_895],
  [1435, -9705],
  [705, -7805],
  [75, -6945],
  [-555, -6305],
  [-1445, -5565],
  [-3315, -4075],
  [-3475, -3985],
  [-3615, -3935],
  [-5525, -3365],
  [-5595, -3365],
  [-5895, -3215],
  [-6085, -3065],
  [-6225, -2895],
  [-6355, -2665],
  [-6415, -2615],
  [-7245, -705],
  [-8035, 505],
  [-9265, 2205],
  [-10_725, 4955],
  [-11_575, 7215],
  [-12_025, 8635],
  [-11_985, 9145],
  [-11_995, 9375],
  [-12_105, 9675],
  [-12_145, 9695],
];

/** Runways from end to end, as `strips` in packages/cities/places/karlsruhe.json, and how wide the land beside them is free. */
const STRIPS = [
  [-13_804, 15_458, -15_374, 18_001, 520],
  [-6669, 14_809, -7188, 15_682, 160],
  [-5291, 6484, -4498, 5879, 160],
  [4690, -5720, 4427, -4764, 160],
] as const;
export const KARLSRUHE: Life = {
  crowded: (x, z) => Math.hypot(x - 9050, z + 8850) < 600 || Math.hypot(x + 3050, z - 18_700) < 350,
  open: clearOf(STRIPS),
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
      { lane: Lane.tug, line: RHINE.slice(4, 17) },
      {
        lane: Lane.sail,
        loop: true,
        line: [
          [-7800, 1020],
          [-7560, 1080],
          [-7430, 1570],
          [-7680, 1520],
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
