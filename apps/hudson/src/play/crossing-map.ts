/** What the picture between two stages shows of Europe: seas, islands and mountains, in degrees. */

/** Latitude and longitude. */
export type Degrees = readonly [latitude: number, longitude: number];

/** The coasts, and far out the edge of the picture. */
export const SEAS: readonly (readonly Degrees[])[] = [
  [
    ...([
      [39.5, -0.3],
      [40, 0.05],
      [40.7, 0.75],
      [41.1, 1.25],
      [41.35, 2.15],
    ] as const),
    ...([
      [41.65, 2.75],
      [41.95, 3.2],
      [42.25, 3.12],
      [42.32, 3.32],
      [42.5, 3.13],
    ] as const),
    ...([
      [42.9, 3.05],
      [43.3, 3.5],
      [43.55, 4],
      [43.4, 4.6],
      [43.35, 5],
      [43.25, 5.35],
    ] as const),
    ...([
      [43.1, 5.9],
      [43.15, 6.6],
      [43.5, 7],
      [43.7, 7.4],
      [43.85, 8],
      [44.2, 8.4],
    ] as const),
    ...([
      [44.4, 8.9],
      [44.25, 9.4],
      [44.1, 9.75],
      [44.04, 9.85],
      [44.05, 10],
      [43.6, 10.3],
    ] as const),
    ...([
      [43, 10.5],
      [42.4, 11.1],
      [42.1, 11.75],
      [41.75, 12.2],
      [41.25, 13],
      [40.8, 14],
    ] as const),
    ...([
      [40, 15.5],
      [35, 15],
      [35, -4],
    ] as const),
  ],
  [
    ...([
      [45.6, 13.75],
      [45.7, 13.2],
      [45.5, 12.5],
      [45.2, 12.3],
      [44.8, 12.4],
      [44.4, 12.3],
    ] as const),
    ...([
      [44, 12.65],
      [43.6, 13.5],
      [42.5, 14.2],
      [41.9, 15.2],
      [41.9, 16.2],
      [41, 17.2],
    ] as const),
    ...([
      [41, 19.5],
      [42.5, 18.3],
      [43.5, 16.3],
      [44.5, 15],
      [45.3, 14.4],
      [44.9, 13.9],
    ] as const),
    [45.2, 13.6],
  ],
  // The North Sea from the mouth of the Seine to Jutland, back along England and through the Channel, and the ocean down to Spain.
  [
    ...([
      [49.42, 0.1],
      [49.72, 0.2],
      [50.2, 1.55],
      [50.9, 1.7],
      [51.05, 2.4],
      [51.35, 3.25],
      [51.5, 3.6],
    ] as const),
    ...([
      [51.98, 4.1],
      [52.46, 4.55],
      [52.95, 4.75],
      [53.35, 5.3],
      [53.5, 6.3],
      [53.65, 7.2],
    ] as const),
    ...([
      [53.85, 8.3],
      [54.5, 8.6],
      [57, 8],
      [57, -2],
      [54.5, -1],
      [52.95, 0.4],
    ] as const),
    ...([
      [52.5, 1.75],
      [51.5, 1],
      [51.3, 1.4],
      [50.85, 0.6],
      [50.6, -1],
      [50.55, -2.4],
    ] as const),
    ...([
      [50.2, -3.7],
      [50, -5.6],
      [50, -12],
      [43.5, -12],
      [43.4, -1.8],
      [44.6, -1.25],
    ] as const),
    ...([
      [45.6, -1.1],
      [46.2, -1.3],
      [47.2, -2.3],
      [47.7, -3.4],
      [48.05, -4.7],
      [48.6, -4.6],
    ] as const),
    ...([
      [48.75, -3.5],
      [48.55, -2.6],
      [48.68, -1.95],
      [48.62, -1.55],
      [48.85, -1.6],
      [49.35, -1.8],
    ] as const),
    ...([
      [49.72, -1.9],
      [49.7, -1.25],
      [49.38, -1.1],
      [49.3, -0.3],
    ] as const),
  ],
  // What is left of the Zuiderzee.
  [
    [52.37, 5.02],
    [52.65, 5.05],
    [52.95, 5.05],
    [53.05, 5.35],
    [52.7, 5.65],
    [52.4, 5.45],
  ],
];
/** Corsica and Sardinia. */
export const ISLANDS: readonly (readonly Degrees[])[] = [
  [
    ...([
      [43, 9.4],
      [42.6, 9.5],
      [41.9, 9.4],
      [41.4, 9.2],
      [41.6, 8.8],
    ] as const),
    ...([
      [42.2, 8.6],
      [42.6, 8.8],
      [42.7, 9.3],
    ] as const),
  ],
  [
    ...([
      [41.25, 9.2],
      [40.5, 9.8],
      [39.2, 9.5],
      [38.9, 8.9],
    ] as const),
    ...([
      [39.2, 8.4],
      [40.6, 8.2],
      [40.9, 8.3],
      [41.2, 9.1],
    ] as const),
  ],
];
/** Latitude, longitude, size on the picture: the Alps, the Pyrenees, the Apennines, the hills by the Rhine. */
export const PEAKS: readonly (readonly [number, number, number])[] = [
  ...([
    [47.42, 10.98, 13],
    [47.36, 10.45, 11],
    [47.1, 11.5, 13],
    [47, 10.7, 15],
  ] as const),
  ...([
    [47.07, 12.35, 16],
    [46.96, 11.7, 14],
    [47.3, 11.6, 11],
    [46.95, 9.9, 13],
  ] as const),
  ...([
    [46.62, 12.3, 13],
    [46.43, 11.85, 14],
    [46.4, 12.6, 11],
    [46.75, 11.2, 12],
  ] as const),
  ...([
    [46.5, 10.55, 16],
    [46.6, 13.1, 10],
    [46.75, 8.9, 12],
    [46.55, 8.1, 15],
  ] as const),
  ...([
    [46.38, 9.85, 14],
    [46.1, 7.75, 16],
    [45.6, 7.2, 14],
    [45.35, 6.6, 13],
  ] as const),
  ...([
    [44.95, 6.35, 15],
    [44.5, 6.8, 12],
    [44.1, 7.3, 12],
    [44.75, 5.6, 9],
  ] as const),
  ...([
    [42.6, 2.45, 11],
    [42.6, 1.4, 13],
    [42.65, 0.6, 14],
    [42.75, -0.2, 12],
  ] as const),
  ...([
    [44.3, 10.3, 9],
    [43.95, 11.1, 9],
    [43.2, 12.7, 9],
    [42.45, 13.55, 12],
  ] as const),
  // The low hills on both sides of the Rhine.
  ...([
    [50.2, 8.25, 8],
    [49.85, 7.1, 8],
    [50.4, 6.9, 8],
    [50.68, 7.3, 6],
  ] as const),
];

/** Degrees to the 480 by 260 of the picture, turned so that the way runs from the left to the right. */
export function projection(way: readonly Degrees[]): (at: Degrees) => [number, number] {
  const [lat, lon] = way[0]!;
  const last = way.at(-1)!;
  const narrow = Math.cos((((lat + last[0]) / 2) * Math.PI) / 180);
  const flat = ([a, b]: Degrees): [number, number] => [(b - lon) * narrow, lat - a];
  const [ex, ey] = flat(last);
  const long = Math.hypot(ex, ey);
  const [cos, sin, scale] = [ex / long, ey / long, 370 / long];
  const turned = (at: Degrees): [number, number] => {
    const [x, y] = flat(at);
    return [54 + (x * cos + y * sin) * scale, (y * cos - x * sin) * scale];
  };
  const heights = way.map((at) => turned(at)[1]);
  const middle = 134 - (Math.min(...heights) + Math.max(...heights)) / 2;
  return (at) => {
    const [x, y] = turned(at);
    return [x, y + middle];
  };
}
