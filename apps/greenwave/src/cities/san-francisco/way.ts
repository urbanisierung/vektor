/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [1700, -325], // California Street at Battery Street
    [-235, -15], // Van Ness Avenue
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
  passages: [],
};
