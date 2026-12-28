/** The way of the course, for `tool/course.ts`, and what of the map stands in it. */
import type { Way } from "../city";

export const WAY: Way = {
  waypoints: [
    [-2034, 836], // Anzac Bridge
    [-1587, 1007], // Pyrmont
    [-1447, 1116], // Western Distributor
    [-1303, 1350], // Western Distributor
    [-451, 1226], // Druitt Street
    [-232, 1197], // Town Hall
    [331, 1301], // Hyde Park
    [314, 506], // Macquarie Street
    [359, 142], // Bridge Street
    [-126, 90], // George Street
    [-16, -306], // The Rocks
    [-34, -653], // Hickson Road
    [100, -760], // Dawes Point
    [-172, -702], // Walsh Bay
    [-494, -554], // Walsh Bay
    [-585, -457], // Millers Point
    [-556, 73], // Hickson Road
    [-527, 535], // Erskine Street
    [-325, 197], // York Street
    [322.5, -1420.9], // Harbour Bridge, the north end
  ],
  links: [],
  streets: [
    [
      [-135, 177],
      [-126, 90],
      [-119, 30],
    ],
    [
      [-585, -457],
      [-592, -430],
      [-595, -407],
    ],
  ],
  axes: [
    [
      [-2536, 674],
      [-2340, 735],
      [-2172, 787],
      [-1975, 849],
      [-1906, 871],
    ],
    [
      [-25.9, -733.5],
      [322.7, -1400.2],
    ],
  ],
  centred: true,
  passages: [
    [-2424.4, 638], // Anzac Bridge
    [-2357.3, 648.8],
    [-806, 1390.6], // Western Distributor
    [-610.9, 1287.1],
    [4.1, -855], // The pylons of the Harbour Bridge
    [266.1, -1355.6],
    [314.1, -1328.6],
    [315.4, -1800.4], // The way to Milsons Point
    [325.9, -1761.5],
    [349.5, -1547.9],
    [338.3, -1436.3],
    [312, -1601.1],
    [353, -1491.3],
    [322.1, -1382.4],
  ],
};
