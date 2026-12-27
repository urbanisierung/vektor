/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [-2650, 7.5], // The foot of Dogenzaka
    [-2526, 2], // The crossing
    [-2354, -6], // Below the railway
    [-2136, -52], // Miyamasuzaka
    [-2029, -71],
    [-1947, 118], // Down to Roppongi-dori
    [-1100, 60], // Roppongi-dori
    [-480, -20], // Nishi-Azabu
    [362, -409], // Roppongi crossing
    [1274, -7], // Iikura
    [1685, 116], // Tokyo Tower
    [1548, 481], // Akabanebashi
    [1936, 609], // Shiba
    [1985, 1060], // Shiba 5-chome
    [2232, 1142], // Tamachi
    [2574, 1348], // Shibaura
    [2641, 2005], // The loop
    [2505, 2338], // Rainbow Bridge, the lower deck
    [3630, 2742], // The way down to Odaiba
  ],
  links: [],
  centred: true,
  passages: [
    [2491.6, 1290.9],
    [2468, 1281.1],
    [2459, 1826.4],
    [2747.1, 2406.1],
    [2672.4, 2377.8],
  ],
};
