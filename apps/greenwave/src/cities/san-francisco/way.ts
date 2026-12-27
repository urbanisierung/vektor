/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way, Waypoint } from "../city";

export const WAY: Way = {
  waypoints: [
    [1907, -468], // California Street at Davis Street, and at every corner: the streets beside it are wider
    [1803, -451],
    [1700, -435],
    [1597, -418],
    [1452, -395],
    [1309, -373],
    [1174, -351], // Chinatown
    [1034, -328],
    [885, -305], // Powell Street
    [745, -282],
    [600, -259],
    [455, -235], // the top of Nob Hill
    [311, -212],
    [166, -189],
    [21, -166],
    [-123, -143],
    [-259, -121], // Van Ness Avenue
    [-470, -1325], // Lombard Street
    [-2250, -1060], // Richardson Avenue
    [-2825, -1565], // Presidio Parkway
    [-3400, -1464], // Presidio Parkway
    [-3960, -1416], // Presidio Parkway
    [-4440, -1600], // Presidio Parkway
    [-4840, -1880], // Toll plaza
    [-5310, -4450], // Golden Gate Bridge, before its north end
  ],
  links: [],
  centred: true,
  above: true,
  // The Golden Gate Bridge and the ramp before it: `deck` in packages/cities/places/san-francisco.json.
  axes: [
    [
      [-5027.9, -2080],
      [-5063.9, -2130],
      [-5080.7, -2160],
      [-5093.5, -2190],
      [-5102.7, -2220],
      [-5108.3, -2250],
      [-5112.5, -2292],
      [-5322.7, -4560],
    ],
  ],
  passages: [],
};

/** Ramps and the other carriageway where they reach into the course: with the course's own points, all of their corners, see `City.bare`. */
export const BARE: readonly Waypoint[] = [
  [-4841, -1965],
  [-4852, -1958],
  [-4863, -1952],
  [-4865, -1951],
  [-4872, -1948],
  [-4876, -1948],
  [-4880, -1949],
  [-4901, -1960],
  [-4868, -1913],
  [-4867, -1923],
  [-4867, -1929],
  [-4866, -1935],
  [-4864, -1939],
  [-4863, -1941],
  [-4862, -1943],
  [-4853, -1952],
  [-4831, -1966],
  [-4206, -1479],
  [-4234, -1489],
  [-4262, -1500],
  [-4330, -1523],
  [-4355, -1534],
  [-4368, -1539],
  [-4392, -1549],
  [-4409, -1558],
  [-4420, -1565],
  [-4430, -1573],
  [-4444, -1587],
  [-2853, -1589],
  [-2886, -1593],
  [-2900, -1593],
  [-2918, -1592],
  [-2925, -1592],
  [-2948, -1588],
  [-3018, -1573],
  [-2796, -1552],
  [-2818, -1560],
  [-2839, -1566],
  [-2860, -1569],
  [-2896, -1574],
  [-2903, -1574],
  [-2918, -1575],
  [-2925, -1575],
  [-2950, -1574],
  [-2979, -1572],
  [-3017, -1566],
];
