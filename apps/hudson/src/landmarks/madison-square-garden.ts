/**
 * Madison Square Garden, 1968: a round drum of pale concrete 38 m high and 130 m across, ribbed by upright fins, under a roof hung from
 * cables that dips to the middle.
 */
import type { Kit, Model } from "./kit/model";
import { circle, type P2, rank, rect, type V3 } from "./kit/shape";

const [R, TOP] = [64, 45];
/** The stair towers and entrances around the drum as the map has them: height and outline. */
const BLOCKS: readonly (readonly [number, readonly P2[]])[] = [
  [
    23,
    [
      [-34.7, -73.0],
      [-25.5, -73.0],
      [-14.3, -74.5],
      [-2.9, -74.9],
      [13.1, -74.7],
      [26.5, -73.0],
      [35.3, -73.0],
      [35.5, -64.3],
      [25.2, -68.5],
      [17.6, -70.4],
      [6.0, -72.1],
      [-1.1, -72.3],
      [-8.2, -72.0],
      [-19.7, -69.8],
      [-34.7, -64.6],
    ],
  ],
  [
    27,
    [
      [-23.2, -60.0],
      [-23.8, -68.7],
      [-14.4, -71.0],
      [-8.2, -72.0],
      [6.0, -72.1],
      [21.4, -69.7],
      [19.8, -61.2],
      [11.8, -63.3],
      [3.9, -64.2],
      [-4.1, -64.2],
      [-11.9, -63.3],
    ],
  ],
  [
    30,
    [
      [45.5, -57.3],
      [36.9, -52.6],
      [25.9, -58.9],
      [19.8, -61.2],
      [21.4, -69.7],
      [30.6, -66.7],
      [35.5, -64.3],
    ],
  ],
  [
    30,
    [
      [-23.2, -60.0],
      [-36.5, -53.1],
      [-44.7, -57.6],
      [-34.7, -64.6],
      [-23.8, -68.7],
    ],
  ],
  [
    38,
    [
      [53.2, -36.1],
      [48.3, -42.3],
      [42.6, -48.1],
      [36.9, -52.6],
      [45.5, -57.3],
      [49.8, -53.5],
      [57.3, -45.1],
    ],
  ],
  [
    38,
    [
      [55.3, 47.7],
      [49.3, 54.3],
      [45.4, 57.1],
      [36.9, 53.0],
      [43.3, 47.8],
      [48.7, 42.5],
      [53.1, 36.6],
      [57.5, 44.6],
    ],
  ],
  [
    38,
    [
      [-26.1, 58.9],
      [-15.9, 62.5],
      [-9.0, 63.9],
      [-1.8, 64.5],
      [11.0, 63.6],
      [19.1, 61.7],
      [26.1, 59.1],
      [30.4, 67.1],
      [24.7, 69.2],
      [23.3, 65.4],
      [12.8, 68.4],
      [-0.8, 69.5],
      [-14.1, 68.1],
      [-22.6, 65.5],
      [-24.0, 69.0],
      [-29.6, 67.3],
    ],
  ],
  [
    38,
    [
      [-57.3, -45.2],
      [-52.7, -50.3],
      [-44.7, -57.6],
      [-36.5, -53.1],
      [-46.0, -45.1],
      [-52.6, -37.2],
    ],
  ],
  [
    38,
    [
      [-37.1, 52.6],
      [-44.7, 57.2],
      [-53.3, 49.3],
      [-56.8, 44.9],
      [-53.0, 36.5],
      [-48.8, 41.9],
      [-43.0, 47.9],
    ],
  ],
  [
    45,
    [
      [29.7, 57.2],
      [33.9, 65.2],
      [30.4, 67.1],
      [26.1, 59.1],
    ],
  ],
  [
    45,
    [
      [-33.5, 65.4],
      [-29.7, 57.3],
      [-26.1, 58.9],
      [-29.6, 67.3],
    ],
  ],
];
/** The roof's height at a distance from the middle. */
const roofAt = (r: number): number => TOP - 1.5 - 5 * (1 - (r / R) ** 2);

function drum(kit: Kit, level: "near" | "far"): void {
  const n = level === "near" ? 96 : 24;
  const wall = kit[level]("concrete");
  // The foot set back and dark with glass, the drum over it, and the rim.
  kit[level]("curtainDark").walls(circle(0, 0, R - 3, n), { from: -3, to: 9, top: false });
  wall.walls(circle(0, 0, R, n), { from: 9, to: TOP, top: false, bottom: true });
  wall.walls(circle(0, 0, R + 1.6, n), { from: TOP - 8, to: TOP - 4.5, top: true, bottom: true });
  wall.walls(circle(0, 0, R + 0.8, n), { from: TOP - 1.2, to: TOP, top: false, bottom: true });
  // The rim's flat top, and its inner face.
  const floor = kit[level]("concrete");
  const inner = circle(0, 0, R - 2.5, n);
  floor.flat(circle(0, 0, R + 0.8, n), TOP, true, [inner]);
  wall.lathe(
    [0, 0, 0],
    [
      [TOP, R - 2.5],
      [roofAt(R - 2.5), R - 2.55],
    ],
    n,
  );
  kit[level]("white").lathe(
    [0, 0, 0],
    (level === "near" ? [1, 0.8, 0.6, 0.4, 0.2, 0.001] : [1, 0.5, 0.001]).map((t): P2 => {
      const r = t * (R - 2.5);
      return [roofAt(r), r];
    }),
    n,
  );
}

function fins(kit: Kit): void {
  for (let i = 0; i < 48; i++) {
    const a = ((i + 0.5) / 48) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (r: number, side: number): P2 => [c * r - s * side, s * r + c * side];
    kit
      .near("floodStoneDim")
      .walls([at(R - 0.4, -0.9), at(R + 1.2, -0.7), at(R + 1.2, 0.7), at(R - 0.4, 0.9)], {
        from: 9,
        to: TOP - 1.3,
        bottom: true,
      });
    // Dark slits between the fins.
    const b = (i / 48) * Math.PI * 2;
    const [p, q] = [b - 0.012, b + 0.012].map((t): P2 => [
      Math.cos(t) * (R + 0.12),
      Math.sin(t) * (R + 0.12),
    ]) as [P2, P2];
    kit.near("glass").facing(
      [
        [p[0], 12, p[1]],
        [q[0], 12, q[1]],
        [q[0], TOP - 11, q[1]],
        [p[0], TOP - 11, p[1]],
      ],
      [Math.cos(b), 0, Math.sin(b)],
    );
  }
}

/** The cables of the roof, the ring at its middle and the machines around it. */
function roofThings(kit: Kit): void {
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    kit.near("lineGrey").line(
      [R - 2.6, 40, 26, 12].map((r): V3 => [Math.cos(a) * r, roofAt(r) + 0.25, Math.sin(a) * r]),
      0.14,
      rank(i, 7),
    );
  }
  kit.near("concrete").walls(circle(0, 0, 12, 24), {
    from: roofAt(12) - 2,
    to: roofAt(12) + 1.6,
    top: true,
  });
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * 36, Math.sin(a) * 36];
    kit.near("steelGrey").walls(rect(x, z, 7, 7), { from: roofAt(33), to: roofAt(36) + 3 });
  }
  // By night a ring of light under the rim.
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    kit
      .both("lineLampBlue")
      .lamp([Math.cos(a) * (R + 1.8), TOP - 8.4, Math.sin(a) * (R + 1.8)], 0.35, rank(i, 3.3));
  }
}

export const madisonSquareGarden: Model = {
  id: "madison-square-garden",
  marks: [33],
  at: [-1979.4, 10.7, -2278.7],
  bearing: 299,
  build(kit) {
    drum(kit, "near");
    drum(kit, "far");
    fins(kit);
    roofThings(kit);
    for (const [high, outline] of BLOCKS) {
      kit.both("concrete").walls(outline, { from: -3, to: high, top: false });
      kit.both("white").flat(outline, high);
    }
    // The low base that ties them together.
    kit.both("curtainDark").walls(circle(0, 0, R + 5, 32), { from: -3, to: 6, top: false });
    kit.both("roof").flat(circle(0, 0, R + 5, 32), 6);
  },
};
