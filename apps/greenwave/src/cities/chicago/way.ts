/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [-240, -3480], // Lake Shore Drive
    [44, -2386], // North Avenue
    [226, -1201], // Oak Street
    [234, -749], // Michigan Avenue
    [239, -282], // Michigan Avenue
    [210, 201], // Wacker Drive
    [-89, 339], // State Street
    [-457, 342], // LaSalle Street
    [-826, 474], // Lake Street
    [-461, 473], // Lake Street
    [59, 471], // Wabash Avenue
    [75, 1304], // Jackson
    [77, 1446], // Van Buren Street
    [224, 1870], // Michigan Avenue at Balbo
    [531, 1864], // Columbus Drive
    [802, 1860], // Lake Shore Drive
    [1050, -211], // Grand Avenue
  ],
  links: [],
  centred: true,
  // Between the posts of the elevated railway.
  narrow: [
    { from: [-790, 473], to: [60, 471], half: 7.1 },
    { from: [60, 471], to: [80, 1640], half: 7.1 },
  ],
  passages: [
    [-580.3, 465], // Huts of its signalmen below the elevated railway
    [-611.1, 465.6],
    [74.1, 1487.3],
    [-323.3, 463.8], // Stations of the elevated trains
    [64.9, 896.3],
    [72.8, 774.4],
    [66.5, 1202.6],
    [1045.1, 245.4], // Lake Shore Drive
    [1045.5, 238.1],
    [1088.9, 208.6],
    [1052.1, 135.1],
  ],
};
