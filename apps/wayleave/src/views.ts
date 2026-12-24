import type { Pose } from "@vektor/shell";

/** Named cameras for stills. `eye=x,y,z&at=x,y,z` looks from anywhere. */
export const VIEWS: Readonly<Record<string, Pose>> = {
  town: { eye: [-1640, 260, 330], at: [-1210, 0, -190] },
  street: { eye: [-1500, 60, 60], at: [-1330, 10, -140] },
  valley: { eye: [-2300, 900, 1900], at: [300, 0, -300] },
  // Of `town=parade`: each zone from close by, all from two sides.
  homes: { eye: [-1395, 24, -512], at: [-1372, 3, -575] },
  villas: { eye: [-1010, 30, -505], at: [-1040, 0, -575] },
  flats: { eye: [-1330, 34, -400], at: [-1275, 8, -480] },
  shops: { eye: [-1385, 26, -318], at: [-1350, 5, -378] },
  offices: { eye: [-1180, 70, -170], at: [-1110, 35, -290] },
  works: { eye: [-1330, 45, -80], at: [-1270, 4, -185] },
  sites: { eye: [-1000, 38, -385], at: [-945, 9, -442] },
  cranes: { eye: [-1080, 70, -120], at: [-950, 25, -240] },
  avenue: { eye: [-1330, 21, -353], at: [-1130, 28, -362] },
  parade: { eye: [-1300, 110, -200], at: [-1130, 10, -370] },
  // Empty and burnt ones, the same by night with lamps.
  empties: { eye: [-1448, 28, -545], at: [-1425, 19, -577] },
  // Heights and colours of the whole from afar, and from low down.
  skyline: { eye: [-1420, 30, 180], at: [-1130, 48, -300] },
  // From about 15 m.
  nearRow: { eye: [-1432, 22, -552], at: [-1424, 20.5, -574] },
  nearGarden: { eye: [-1425, 26, -612], at: [-1421, 20, -588] },
  nearCourt: { eye: [-1290, 28, -512], at: [-1284, 22, -484] },
  nearShop: { eye: [-1345, 21, -353], at: [-1333, 21, -373] },
  nearOffice: { eye: [-1200, 22, -254], at: [-1186, 25, -275] },
  nearWorks: { eye: [-1330, 25, -150], at: [-1317, 22, -175] },
  // From 600 and 2,000 m.
  far: { eye: [-1500, 330, 130], at: [-1170, 0, -360] },
  valleyward: { eye: [-2300, 900, 1050], at: [-1180, 0, -360] },
  // The whole land from four sides, for `?map=`.
  north: { eye: [0, 1500, -4600], at: [0, 0, 300] },
  east: { eye: [4600, 1500, 0], at: [-300, 0, 0] },
  south: { eye: [0, 1500, 4600], at: [0, 0, -300] },
  west: { eye: [-4600, 1500, 0], at: [300, 0, 0] },
  plan: { eye: [-1200, 900, 300], at: [-1200, 0, -200] },
};
