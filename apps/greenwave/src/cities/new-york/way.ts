/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

/**
 * Buildings of the map that one drives through: the map has them as blocks without their opening. They are left out of the city, and
 * `street/` puts up what stands there. The first point of the outline, metres.
 */
const passages: Way["passages"] = [
  [-2131, 1634], // The arch at the Manhattan Bridge.
  // Under the bridge's ramps and in its anchorages, higher in the map than the road above them.
  [-2084.6, 1758.9],
  [-2038, 1872.4],
  [-2022.5, 1816],
  [-1870.6, 2197.4],
  [-1570.3, 2974.6],
];

export const WAY: Way = {
  waypoints: [
    [-1053, -4090], // Broadway below Columbus Circle
    [-1308, -3109], // Times Square
    [-1434, -2832], // 42nd Street
    [-1029, -2576], // Fifth Avenue
    [-1232, -2043], // Empire State Building
    [-1662, -1233], // Flatiron
    [-2261, 511], // Broadway at Houston Street
    [-2691, 1222], // Canal Street
    [-2143, 1565], // Manhattan Bridge
    [-1255, 3690], // Flatbush Avenue, Brooklyn
  ],
  links: [
    // Over the Bowery, from Canal Street onto the plaza of the bridge.
    [
      [-2198, 1525],
      [-2143, 1565],
    ],
  ],
  passages,
};
