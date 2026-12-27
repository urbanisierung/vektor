/** Admiralty Arch: the gate between the Mall and Trafalgar Square. Its middle arch is as wide here as a race needs. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { arch, type P2, type V3 } from "@vektor/shell/shape";
import { classic, column, pane, slab, spot } from "./kit";

/** By the map: two bent wings, closed around the forecourt towards the Mall (-z). */
const WINGS: readonly (readonly P2[])[] = [
  [
    [-16.4, -13],
    [-20.7, -18.8],
    [-24.5, -27.9],
    [-31.2, -27.2],
    [-41, -5],
    [-48, 16.4],
    [-45.7, 21.1],
    [-25.6, 27.9],
    [-19.9, 23.4],
    [-18.3, 12],
    [-16.4, 5],
  ],
  [
    [16.4, 5],
    [23.5, 9],
    [28.5, 14],
    [36.5, 3.7],
    [48, -7],
    [38, -17],
    [30.6, -27.4],
    [24.4, -27.9],
    [21.7, -21.4],
    [16.4, -13],
  ],
];
const FRONT = -11.5;
const BACK = 4;
const DEEP = BACK - FRONT;
const FOOT = -3;
/** The course's middle. */
export const MIDDLE = 0.4;
/** Middle, width, springing and top of the arches. */
const ARCHES = [
  [0, 12.8, 6.8, 13.2],
  [-11.4, 5, 8.4, 10.9],
  [11.4, 5, 8.4, 10.9],
] as const;

export const ADMIRALTY_ARCH: Model = {
  id: "admiralty-arch",
  marks: [1],
  at: [-1150, 7.1, 82.3],
  bearing: 236.8,
  far: 600,
  build(kit) {
    const s = spot(kit);
    for (const wing of WINGS) {
      classic(kit, wing, { from: FOOT, to: 20.6, storeys: [3.4, 8.4, 13, 17.6], bay: 3.5 });
      s.far("floodStoneMid").walls(wing, { from: FOOT, to: 21.5 });
      s.near("steelSlate").walls(wing, {
        from: 20.7,
        to: 23.6,
        into: wing.map(([x, z]): P2 => [x + (Math.sign(x) * 34 - x) * 0.3, z + -z * 0.3]),
      });
    }
    centre(kit);
  },
};

function centre(kit: Kit): void {
  const s = spot(kit);
  const half = 16.6;
  const face: P2[] = [
    [MIDDLE - half, FOOT],
    [MIDDLE + half, FOOT],
    [MIDDLE + half, 25],
    [MIDDLE - half, 25],
  ];
  // The openings reach below the ground, so that no sill stands in the road.
  const holes = ARCHES.map(([x, wide, spring, top]) =>
    arch(MIDDLE + x, FOOT + 0.02, wide, spring, top, 9),
  );
  s.both("floodStoneMid").plate(
    face,
    holes,
    [0, 0, (FRONT + BACK) / 2],
    [1, 0, 0],
    [0, 1, 0],
    DEEP,
  );
  s.near("roof").box([MIDDLE, 25.1, (FRONT + BACK) / 2], [half * 2, 0.2, DEEP]);
  for (const [yaw, z] of [
    [0, FRONT],
    [Math.PI, -BACK],
  ] as const) {
    const m = yaw ? -MIDDLE : MIDDLE;
    const w = spot(kit, [0, 0, 0], yaw);
    // Giant columns beside the great arch and at the ends.
    for (const x of [-15.6, -7.7, 7.7, 15.6]) {
      slab(w.near("floodStoneMid"), [m + x - 0.75, m + x + 0.75], [FOOT, 1.6], z, 1.1);
      column(w.near("floodStone"), [m + x, 1.6, z - 0.55], 12.6, 0.5);
    }
    slab(w.near("floodStone"), [m - half, m + half], [14.3, 15.2], z, 1.3);
    slab(w.near("floodStone"), [m - half - 0.4, m + half + 0.4], [15.2, 15.8], z, 1.7);
    // Archivolts.
    for (const [x, wide, spring, top] of ARCHES) {
      const curve = Array.from({ length: 13 }, (_, k): V3 => {
        const a = (k / 12) * Math.PI;
        return [
          m + x + Math.cos(a) * (wide / 2 + 0.33),
          spring + Math.sin(a) * (top - spring + 0.33),
          z - 0.1,
        ];
      });
      w.near("floodStone").bars(curve, 0.3, 0.66);
      slab(w.near("floodStone"), [m + x - 0.4, m + x + 0.4], [top - 0.1, top + 0.95], z, 0.6);
    }
    // The upper storeys, and the inscription as a frieze.
    for (let i = 0; i < 9; i++) {
      const x = m + (i - 4) * 3.5;
      slab(w.near("floodStone"), [x - 0.85, x + 0.85], [16.4, 19.6], z, 0.12, false);
      pane(w.near(i % 3 ? "glass" : "warmWindow"), x, 16.7, 1.2, 19.3, 19.3, z - 0.14);
      if (i < 8) slab(w.near("floodStone"), [x + 1.45, x + 2.05], [15.8, 20.6], z, 0.3, false);
    }
    slab(w.near("floodStone"), [m - half, m + half], [20.6, 21.4], z, 0.8);
    slab(w.near("floodStone"), [m - half + 1.5, m + half - 1.5], [22, 24.2], z, 0.2);
    for (let i = 0; i < 40; i++) {
      if (i === 13 || i === 26) continue;
      const x = m + (i - 19.5) * 0.66;
      slab(
        w.near("bronzeDark"),
        [x - 0.2 + (i % 3) * 0.04, x + 0.2],
        [22.75, 23.5],
        z - 0.2,
        0.03,
        false,
      );
    }
    slab(w.near("floodStone"), [m - half - 0.2, m + half + 0.2], [24.6, 25.3], z, 0.7);
    // Gates of iron, open, against the piers; lanterns in the arches.
    for (const [x, , , top] of ARCHES) {
      w.near("steelDark").box([m + x, top - 1.6, z + 4], [0.05, 2.2, 0.05]);
      w.near("lampWarm").box([m + x, top - 3.1, z + 4], [0.5, 0.9, 0.5]);
      w.near("steelDark").box([m + x, top - 2.6, z + 4], [0.62, 0.12, 0.62]);
    }
  }
  s.near("steelDark").box([MIDDLE, 31, -4], [0.16, 12, 0.16]);
}
