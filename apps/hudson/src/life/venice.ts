/** The life of Venice: water buses on the Grand Canal, ferries to the islands, sails on the lagoon, pigeons on San Marco. */
import { Area } from "@vektor/newyork";
import { clearOf, type Life } from "./life";
import { Lane, Thing } from "./table";

type Way = readonly (readonly [number, number])[];
/** Their middles by the map. */
const GRAND_CANAL: Way = [
  [-1829, 932],
  [-1753, 1039],
  [-1622, 1233],
  [-1585, 1243],
  [-1532, 1197],
  [-1350, 977],
  [-1080, 863],
  [-864, 840],
  [-655, 921],
  [-368, 1143],
  [-327, 1187],
  [-292, 1286],
  [-360, 1384],
  [-454, 1429],
  [-828, 1616],
  [-963, 1677],
  [-1013, 1773],
  [-956, 1961],
  [-886, 2024],
  [-750, 2087],
  [-253, 2039],
  [44, 2059],
];
const GIUDECCA: Way = [
  [-2444, 2155],
  [-1649, 2233],
  [-1237, 2359],
  [-885, 2491],
  [-520, 2500],
  [-287, 2407],
  [52, 2082],
  [443, 1975],
  [1013, 2266],
  [1320, 2594],
  [1908, 3169],
];
const TO_SEA: Way = [
  [1908, 3169],
  [2160, 3130],
  [2625, 2670],
  [3160, 2012],
  [3633, 1553],
  [4271, 1543],
  [4962, 1961],
  [6400, 2900],
  [9500, 4800],
];

export const VENICE: Life = {
  crowded: (x, z) => Math.hypot(x + 60, z - 1780) < 220 || Math.hypot(x + 330, z - 1320) < 160,
  open: clearOf([
    [3433, 2631, 4234, 2046, 170],
    [-332, -5030, 1517, -7075, 420],
  ]),
  growth: [
    { area: Area.wood, apart: 10, size: 45, bare: 0.18, conifers: 0.18 },
    { area: Area.grass, apart: 15, size: 60, bare: 0.66, conifers: 0.04 },
    { area: Area.orchard, apart: 9, size: 1, bare: 0.1, conifers: 0 },
    { area: Area.farm, apart: 38, size: 110, bare: 0.8, conifers: 0 },
    { area: Area.cemetery, apart: 13, size: 1, bare: 0, conifers: 0.8 },
  ],
  waters: {
    apart: 45,
    routes: [
      { lane: Lane.smallFerry, apart: 8, line: GRAND_CANAL },
      { lane: Lane.smallFerry, line: GIUDECCA },
      // To Murano and Burano, and over to the Lido.
      {
        lane: Lane.smallFerry,
        apart: 25,
        line: [
          [705, 905],
          [1515, -525],
          [3355, -2255],
          [4245, -3325],
          [4545, -3325],
          [4785, -3115],
          [4915, -3075],
          [5305, -3295],
        ],
      },
      { lane: Lane.ferry, line: [...GIUDECCA.slice(6), [2250, 3300]] },
      { lane: Lane.ship, line: TO_SEA },
      { lane: Lane.tug, line: GIUDECCA },
      {
        lane: Lane.sail,
        loop: true,
        line: [
          [-1400, 4300],
          [-900, 5200],
          [-2300, 5600],
          [-2700, 4500],
        ],
      },
      {
        lane: Lane.sail,
        loop: true,
        line: [
          [7800, 4300],
          [9200, 3900],
          [9800, 5600],
          [8300, 6000],
        ],
      },
    ],
  },
  flocks: [
    [-110, 32, 1790, 90, 45, Thing.pigeon],
    [-330, 30, 1330, 40, 35, Thing.pigeon],
    [60, 22, 2080, 40, 110, Thing.gull],
    [-300, 25, 2380, 30, 120, Thing.gull],
    [2300, 22, 3250, 30, 100, Thing.gull],
    [5900, 20, -3500, 25, 90, Thing.gull],
  ],
  quays: [],
  looks: {
    cab: [0.85, 0.85, 0.83],
    trains: [
      [0.68, 0.04, 0.05],
      [0.75, 0.77, 0.78],
    ],
    leaves: (tint) => (tint[0] > 1.6 * tint[1] ? [tint[0] * 0.8, tint[0] * 0.6, tint[2]] : tint),
  },
};
