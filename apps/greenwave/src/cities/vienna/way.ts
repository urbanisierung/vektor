/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [-1700, 1970], // Linke Wienzeile
    [-858, 1593], // Gürtel
    [939, 394], // Naschmarkt
    [1015, 329], // Secession
    [1186, 30], // Opera
    [903, -43], // Burgring
    [617, -390], // Parliament
    [603, -629], // Rathausplatz
    [780, -1217], // Schottentor
    [1200, -1480], // Schottenring
    [1411, -1810], // Augartenbrücke
    [1598, -2038], // Untere Augartenstraße
    [1745, -2190], // Augarten
    [1906, -2002], // Obere Augartenstraße
    [2069, -1839], // Obere Augartenstraße
    [2141, -1775], // Taborstraße
    [2255, -2131], // Heinestraße
    [2520, -1940], // Heinestraße
    [2939, -1558], // Praterstern
  ],
  links: [],
  streets: [
    [
      [2092, -1825],
      [2119, -1800],
      [2131, -1782],
      [2141, -1777],
      [2149, -1788],
      [2158, -1830],
      [2166, -1855],
    ],
    // The corner of Taborstraße and Heinestraße, a little wider.
    [
      [2238, -2094],
      [2243, -2112],
      [2248, -2124],
      [2255, -2131],
      [2263, -2132],
      [2274, -2127],
      [2290, -2115],
    ],
  ],
  centred: true,
  passages: [
    [1911.6, -1990.8], // A kiosk
  ],
};
