/** Without imports: a tool of apps/greenwave reads it, too. */
/**
 * Where apps/greenwave has the expressways, railways and footbridges over its course as a model of its own: a line and how far to
 * its sides, x and z in metres.
 */
export const OVERHEAD: readonly { reach: number; line: readonly (readonly [number, number])[] }[] =
  [
    // The expressway from Shibuya to Roppongi and beyond.
    // prettier-ignore
    { reach: 40, line: [[-2560, 270], [-2300, 165], [-1800, 125], [-1200, 65], [-640, 10], [-330, -45], [0, -215], [380, -430], [560, -540]] },
    // The one that crosses at Shiba.
    {
      reach: 14,
      line: [
        [1890, 716],
        [1944, 689],
        [1975, 672],
      ],
    },
    // The one along the canal, and both storeys that lead to the bridge.
    // prettier-ignore
    { reach: 45, line: [[2700, 1200], [2620, 1400], [2440, 1830], [2380, 1960]] },
    // prettier-ignore
    { reach: 45, line: [[2580, 1420], [2640, 1640], [2650, 2200], [2690, 2330], [2800, 2410]] },
    // prettier-ignore
    { reach: 60, line: [[3500, 2700], [3620, 2745], [3760, 2745], [4000, 2650], [4180, 2590], [4330, 2640], [4480, 2850]] },
  ];
const beside = (x: number, z: number): boolean =>
  OVERHEAD.some(({ reach, line }) =>
    line.slice(1).some(([bx, bz], i) => {
      const [ax, az] = line[i]!;
      const [dx, dz] = [bx - ax, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(ax + dx * t - x, az + dz * t - z) < reach;
    }),
  );
/** Whether the model has this piece of a road: only raised motorways. */
export const isOverhead = (kind: number, height: number, x: number, z: number): boolean =>
  kind === 1 && height !== 0 && beside(x, z);

/**
 * Low bridges over the canals where several of the map's roads meet on the course: their walls would stand across it. The game lays
 * them as flat ground (`flats` in overhead.json). x, z, how near.
 */
const FLAT: readonly (readonly [number, number, number])[] = [
  [1545, 470, 75], // Akabanebashi
  [1920, 690, 110], // Shiba
  [2590, 1325, 130], // Shibaura
  [2520, 1617, 45],
  [2455, 1830, 45],
  [2592, 2333, 6], // The other way's ramp high over the course, whose posts would stand on the lanes
];
export const isFlat = (kind: number, height: number, x: number, z: number): boolean =>
  kind >= 1 &&
  kind <= 6 &&
  height !== 0 &&
  !isOverhead(kind, height, x, z) &&
  // The expressway high over Shiba stays, three short pieces of motorway below it do not.
  (kind === 1 ? [[1929, 673, 14] as const] : FLAT).some(
    ([a, b, d]) => Math.hypot(x - a, z - b) < d,
  );

/** What hangs too low over the course, or stands in it, is left out: kind of road, a point of it, how near. */
const LEFT_OUT: readonly (readonly [number, number, number, number])[] = [
  [4, -495, -20, 150], // The flyover at Nishi-Azabu
  [9, 2650, 1960, 30], // Footbridges at the foot of the loop
  [9, 2596, 1450, 40],
  [9, 1930, 700, 30], // A footbridge at Shiba
  [9, 3560, 2718, 60], // The bridge's footpath, where the course leaves it
  [10, 2655, 2303, 2], // Tracks that run into the course at both ends of the bridge
  [10, 2647, 2303, 3], // The one over the ramp, with its posts on the lanes
  [10, 2503, 2331, 4],
  [10, 3632, 2735, 3],
];
export const isLeftOut = (kind: number, height: number, x: number, z: number): boolean =>
  height !== 0 && LEFT_OUT.some(([k, a, b, d]) => k === kind && Math.hypot(x - a, z - b) < d);
