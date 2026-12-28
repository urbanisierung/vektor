/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [-1180, 440], // Des Voeux Road Central
    [-980, 511], // Bank Street
    [-903, 576], // Queensway
    [-580, 722], // Queensway
    [-240, 781], // Hennessy Road
    [1478, 549], // Yee Wo Street
    [1814, 607], // Causeway Road
    [2609, -567], // King's Road
    [2980, -653], // North Point
    [2925, -912], // Tong Shui Road
    [2637, -883], // Island Eastern Corridor
    [2379, -711], // Island Eastern Corridor
    [1983, -78], // Island Eastern Corridor
    [1440, 302], // Gloucester Road
    [-114, 615], // Harcourt Road
    [-798, 376], // City Hall
    [-890, 50], // The wheel
  ],
  links: [],
  centred: true,
  passages: [
    [1695.0, 585.1], // A footbridge
    [-990.8, 93.8], // Edinburgh Place
    [2029.9, -287.3], // The screens of the Island Eastern Corridor
    [2185, -469.4],
    [2193.5, -461.1],
    [2227, -503],
    [2219.5, -509.6],
    [2293.3, -594],
    [2301.4, -587.3],
    [2354.8, -642.8],
    [2378.3, -667.6],
    [2437.5, -746.6],
    [2465.4, -821.8],
    [2387.9, -682.8],
    [2090.1, -360.3],
    [2054.9, -319.3],
    [2134.4, -393.4],
    [2126, -401.1],
    [2283.6, -588.9],
    // More of the same beside it, on the water: seen from here they looked like flats.
    [2239.5, -610.8],
    [2179.4, -503.4],
    [2142, -467.5],
    [2312.5, -679.3],
    [2076.5, -401.8],
    [2073.1, -403.6],
    [2124.1, -487.6],
    [2050, -355.1],
    [1968.3, -267.8],
    [2278.5, -587.6],
  ],
};
