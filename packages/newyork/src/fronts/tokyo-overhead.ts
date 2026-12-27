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
