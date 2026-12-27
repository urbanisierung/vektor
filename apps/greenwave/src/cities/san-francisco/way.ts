/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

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
