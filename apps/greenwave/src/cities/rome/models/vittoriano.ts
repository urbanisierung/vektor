/**
 * The monument to Victor Emmanuel II, 1911: 135 m of white marble, stairs up to the king on his horse, a curved portico of sixteen columns,
 * a pavilion at each end with a winged figure in a chariot of four horses on top. Its front looks north-north-west to Piazza Venezia.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { columns, group } from "../../paris/models/parts";

type StuffName = Parameters<Kit["near"]>[0];

/** The middle line, and how far the pavilions stand from it. */
const [MID, OUT] = [25, 46.5];

/** A box from x0..x1, y0..y1, z0..z1. */
function block(kit: Kit, stuff: StuffName, [x0, x1]: P2, [y0, y1]: P2, [z0, z1]: P2): void {
  kit.near(stuff).walls(rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0), { from: y0, to: y1 });
}
/** A block with a bright crown and a shade under it, a foot, and on its front shallow pilasters. */
function terrace(kit: Kit, x: P2, y: P2, z: P2, bays = 0): void {
  block(kit, "floodMarbleDim", x, y, z);
  const wide: P2 = [x[0] - 0.5, x[1] + 0.5];
  block(kit, "floodMarble", wide, [y[1] - 0.6, y[1] + 0.15], [z[0] - 0.5, z[1]]);
  block(
    kit,
    "floodStoneDim",
    [x[0] - 0.1, x[1] + 0.1],
    [y[1] - 1.1, y[1] - 0.6],
    [z[0] - 0.12, z[1]],
  );
  block(kit, "floodMarble", wide, [y[0], y[0] + 0.7], [z[0] - 0.4, z[1]]);
  const long = x[1] - x[0];
  // The flanks, which one sees from the street: the same pilasters and panels.
  const deep = z[1] - z[0];
  const sides = bays ? Math.max(1, Math.round(deep / 6)) : -1;
  for (const [face, out] of [
    [x[0], -1],
    [x[1], 1],
  ] as const)
    for (let i = 0; i <= sides; i++) {
      const at = z[0] + 0.7 + (i / sides) * (deep - 1.4);
      const slab = (d: number): P2 => [
        Math.min(face, face + d * out),
        Math.max(face, face + d * out),
      ];
      block(kit, "floodMarble", slab(0.3), [y[0] + 0.7, y[1] - 1.1], [at - 0.45, at + 0.45]);
      if (i === sides) continue;
      const c = at + (deep - 1.4) / sides / 2;
      const [w, h] = [((deep - 1.4) / sides) * 0.26, (y[1] - y[0]) * 0.2];
      const m = (y[0] + y[1]) / 2;
      block(kit, "floodStoneDim", slab(0.06), [m - h, m + h], [c - w, c + w]);
      block(kit, "floodMarble", slab(0.25), [m + h, m + h + 0.4], [c - w - 0.2, c + w + 0.2]);
    }
  for (let i = 0; i <= (bays || -1); i++) {
    const at = x[0] + 0.7 + (i / bays) * (long - 1.4);
    block(kit, "floodMarble", [at - 0.45, at + 0.45], [y[0] + 0.7, y[1] - 1.1], [z[0] - 0.3, z[0]]);
    if (i < bays) {
      const c = at + (long - 1.4) / bays / 2;
      const [w, h] = [((long - 1.4) / bays) * 0.28, (y[1] - y[0]) * 0.2];
      const m = (y[0] + y[1]) / 2;
      block(kit, "floodStoneDim", [c - w, c + w], [m - h, m + h], [z[0] - 0.06, z[0]]);
      block(
        kit,
        "floodMarble",
        [c - w - 0.2, c + w + 0.2],
        [m + h, m + h + 0.4],
        [z[0] - 0.25, z[0]],
      );
    }
  }
}
/** A flight of steps rising to the back: bright treads, shaded risers. */
function stairs(kit: Kit, [x0, x1]: P2, [y0, y1]: P2, [z0, z1]: P2, steps: number): void {
  const [h, d] = [(y1 - y0) / steps, (z1 - z0) / steps];
  for (let i = 0; i < steps; i++) {
    const [y, z] = [y0 + i * h, z0 + i * d];
    kit.near("floodStoneMid").facing(
      [
        [x0, y, z],
        [x1, y, z],
        [x1, y + h, z],
        [x0, y + h, z],
      ],
      [0, 0, -1],
    );
    kit.near("floodMarble").facing(
      [
        [x0, y + h, z],
        [x1, y + h, z],
        [x1, y + h, z + d],
        [x0, y + h, z + d],
      ],
      [0, 1, 0],
    );
  }
  for (const x of [x0 - 0.9, x1 + 0.9])
    kit.near("floodMarble").bar([x, y0 + 0.5, z0], [x, y1 + 0.5, z1], 1.6, 1.2, true);
}

/** A horse walking or rearing towards -z, its hooves at `at`, `k` times life size. */
function horse(kit: Kit, stuff: StuffName, [x, y, z]: V3, k: number, lift: number): void {
  const s = kit.near(stuff);
  const p = (dx: number, dy: number, dz: number): V3 => [x + dx * k, y + dy * k, z + dz * k];
  s.bar(p(0, 1.25, 0.8), p(0, 1.35 + lift * 0.35, -0.7), 0.65 * k, 0.75 * k, true);
  s.bar(p(0, 1.45 + lift * 0.35, -0.55), p(0, 2.25 + lift * 0.6, -1.05), 0.3 * k, 0.55 * k, true);
  s.bar(p(0, 2.3 + lift * 0.6, -0.95), p(0, 1.95 + lift * 0.6, -1.5), 0.26 * k, 0.34 * k, true);
  s.bar(p(0, 1.4, 0.85), p(0, 0.55, 1.35), 0.22 * k, 0.3 * k);
  for (const side of [-0.22, 0.22]) {
    s.bar(p(side, 1.2, 0.7), p(side, 0, 0.8 + side), 0.17 * k, 0.22 * k);
    const up = side < 0 ? lift + 0.45 : lift;
    s.bar(p(side, 1.2 + lift * 0.35, -0.55), p(side, 0.75 + up, -1.05), 0.17 * k, 0.22 * k);
    s.bar(p(side, 0.75 + up, -1.05), p(side, up * 0.9, -0.85 - up * 0.3), 0.14 * k, 0.16 * k);
  }
}

/** The bronze on a pavilion: a chariot of four with a winged victory, its foot at `at`. */
function quadriga(kit: Kit, [x, y, z]: V3): void {
  for (let i = 0; i < 4; i++)
    horse(
      kit,
      i % 2 ? "floodCopper" : "floodCopperMid",
      [x + (i - 1.5) * 2.1, y, z - 2 - (i % 3 ? 0.4 : 0)],
      1.9,
      i === 1 || i === 2 ? 0.55 : 0.3,
    );
  const s = kit.near("floodCopper");
  s.box([x, y + 2, z + 1], [3.4, 1.6, 2]);
  for (const side of [-1.9, 1.9])
    s.lathe(
      [x + side, y + 0.2, z + 1],
      [
        [0, 0.1],
        [0.4, 1],
        [1.8, 1.2],
        [2.2, 0.1],
      ],
      8,
    );
  // Victory: body, head, a raised arm with a wreath, two great wings.
  s.lathe(
    [x, y + 2.6, z + 1],
    [
      [0, 1],
      [1.2, 0.6],
      [2.6, 0.45],
      [3.4, 0.62],
      [3.9, 0.22],
      [4.3, 0.36],
      [4.7, 0],
    ],
    8,
  );
  s.bar([x + 0.3, y + 5.8, z + 1], [x + 1.6, y + 7.6, z - 0.2], 0.24, 0.24, true);
  const wing = kit.near("floodCopperMid");
  for (const side of [-1, 1]) {
    const shape: P2[] = [
      [0.35, 5.4],
      [2.3, 8],
      [4.4, 8.8],
      [3.6, 7.2],
      [3.4, 5.8],
      [2.2, 6],
      [1.8, 4.6],
      [0.35, 4.4],
    ];
    wing.plate(
      shape.map(([a, b]): P2 => [x + side * a, y + b]),
      [],
      [0, 0, z + 1.3],
      [1, 0, 0],
      [0, 1, 0],
      0.3,
    );
  }
  kit.far("floodCopper").box([x, y + 3, z], [7, 5, 4]);
  kit.far("floodCopper").box([x, y + 7, z + 1], [6, 2.6, 0.6]);
}

/** How deep the portico bends back in its middle. */
const bend = (x: number): number => 4.5 * Math.max(0, 1 - ((x - MID) / 36) ** 2);

function portico(kit: Kit): void {
  const [x0, x1] = [MID - 35.5, MID + 35.5];
  const parts = 14;
  /** A curved band from y0 to y1, its front `out` before the columns' line, `deep` back. */
  const band = (stuff: StuffName, y0: number, y1: number, out: number, deep = 7.5): void => {
    for (let i = 0; i < parts; i++) {
      const [a, b] = [x0 + ((x1 - x0) * i) / parts, x0 + ((x1 - x0) * (i + 1)) / parts];
      const [za, zb] = [39 + bend(a) - out, 39 + bend(b) - out];
      kit.near(stuff).walls(
        [
          [a, za],
          [b, zb],
          [b, zb + deep],
          [a, za + deep],
        ],
        { from: y0, to: y1, bottom: true },
      );
    }
  };
  // Floor, the dim wall behind with its glow and doors, the ceiling's edge.
  band("floodMarble", 34.2, 35.2, 1.4, 9);
  for (let i = 0; i < parts; i++) {
    const [a, b] = [x0 + ((x1 - x0) * i) / parts, x0 + ((x1 - x0) * (i + 1)) / parts];
    const [za, zb] = [45.5 + bend(a), 45.5 + bend(b)];
    const face = (
      stuff: StuffName,
      l: number,
      r: number,
      y0: number,
      y1: number,
      out: number,
    ): void => {
      const at = (t: number, y: number): V3 => [a + (b - a) * t, y, za + (zb - za) * t - out];
      kit.near(stuff).facing([at(l, y0), at(r, y0), at(r, y1), at(l, y1)], [0, 0, -1]);
    };
    face("floodStoneDim", 0, 1, 35.2, 50, 0);
    face("floodOchreDim", 0, 1, 35.2, 39, 0.06);
    face("warmWindow", 0.3, 0.7, 35.4, 41.5, 0.12);
    face("floodStoneMid", 0, 1, 44, 45, 0.1);
  }
  const at = Array.from({ length: 16 }, (_, i): V3 => {
    const x = MID - 32.25 + i * 4.3;
    return [x, 35.2, 39 + bend(x)];
  });
  columns(kit, at, 14.8, 0.95, "floodMarble", 10);
  for (const [x, y, z] of at)
    block(kit, "floodMarble", [x - 1.3, x + 1.3], [y + 14.2, y + 14.8], [z - 1.3, z + 1.3]);
  band("floodMarble", 50, 51.2, 1.1);
  band("floodStoneMid", 51.2, 52.6, 0.8);
  band("floodMarble", 52.6, 53.8, 1.8);
  band("floodMarbleDim", 53.8, 57.4, 0.6, 6);
  band("floodMarble", 57.4, 58.4, 1.2, 6.5);
  // The attic's panels, and the statues of the sixteen regions.
  for (let i = 0; i < 16; i++) {
    const x = MID - 32.25 + i * 4.3;
    const z = 39 + bend(x) - 0.62;
    block(kit, "floodStoneDim", [x - 1.1, x + 1.1], [54.6, 56.8], [z - 0.12, z]);
    group(kit, [x, 58.4, z + 0.2], [1.5, 3.6, 1], 1, "floodCream");
  }
  kit.far("floodStoneDim").box([MID, 43, 47], [x1 - x0, 16, 2]);
  for (const [x] of at) kit.far("floodMarble").box([x, 42.6, 39 + bend(x)], [2, 15, 2], false);
  kit.far("floodMarble").box([MID, 54.5, 45], [x1 - x0, 8.5, 9]);
}

function pavilion(kit: Kit, side: -1 | 1): void {
  const x = MID + side * OUT;
  const x2 = (half: number): P2 => [x - half, x + half];
  // Its base rises from the ground; the room behind the columns.
  terrace(kit, x2(11.5), [20, 35], [28, 55], 4);
  block(kit, "floodStoneDim", x2(9), [35, 50], [34, 53]);
  block(kit, "warmWindow", x2(2.2), [35.5, 43], [33.8, 34]);
  block(kit, "floodOchre", x2(4), [35, 45.5], [33.9, 34.1]);
  // Four columns in front, two more on each side, square corners behind.
  const at: V3[] = [-8.4, -2.9, 2.9, 8.4].map((d): V3 => [x + d, 35.2, 30]);
  for (const d of [-9, 9]) for (const z of [36.5, 43]) at.push([x + d, 35.2, z]);
  columns(kit, at, 14.8, 1.05, "floodMarble", 10);
  for (const d of [-9.6, 9.6])
    block(kit, "floodMarbleDim", [x + d - 1.2, x + d + 1.2], [35, 50], [49, 54]);
  // Entablature, the pediment, the attic, and the pedestal of the bronze.
  block(kit, "floodMarble", x2(10.9), [50, 51.4], [28.4, 54.6]);
  block(kit, "floodStoneDim", x2(10.2), [51.4, 51.9], [29, 54]);
  block(kit, "floodMarbleDim", x2(10.5), [51.9, 53], [28.8, 54.3]);
  block(kit, "floodMarble", x2(11.8), [53, 54.2], [27.4, 55.4]);
  const gable: P2[] = [
    [x - 11.4, 54.2],
    [x + 11.4, 54.2],
    [x, 59],
  ];
  kit.near("floodMarbleDim").plate(gable, [], [0, 0, 29.2], [1, 0, 0], [0, 1, 0], 2);
  kit.near("floodStoneDim").facing(
    [
      [x - 8.4, 54.6, 28.1],
      [x + 8.4, 54.6, 28.1],
      [x, 58, 28.1],
    ],
    [0, 0, -1],
  );
  group(kit, [x, 54.6, 28], [9, 3, 0.3], 5, "floodCream");
  for (const i of [0, 1])
    kit
      .near("floodMarble")
      .bar([x - 11.6 * (1 - 2 * i), 54.4, 28.4], [x, 59.4, 28.4], 1.4, 0.8, true);
  block(kit, "floodMarbleDim", x2(10), [54.2, 60], [31, 52]);
  block(kit, "floodMarble", x2(10.8), [60, 61], [30.2, 52.8]);
  block(kit, "floodMarbleDim", x2(8), [61, 63.4], [34, 49]);
  block(kit, "floodMarble", x2(8.7), [63.4, 64.2], [33.3, 49.7]);
  for (const d of [-9.6, 9.6]) group(kit, [x + d, 61, 31.5], [1.6, 4, 1], 1, "floodCream");
  quadriga(kit, [x, 64.2, 40]);
  kit.far("floodStoneMid").box([x, 27.5, 42], [23, 15, 27], false);
  kit.far("floodMarbleDim").box([x, 42.5, 43], [20, 15, 20], false);
  kit.far("floodMarble").box([x, 58.5, 41], [22, 11, 24]);
}

/** Once for each side of the middle. */
const both = (f: (side: -1 | 1) => void): void => {
  f(-1);
  f(1);
};

export const vittoriano: Model = {
  id: "vittoriano",
  marks: [6],
  at: [225, 19.8, 148],
  bearing: 342,
  far: 700,
  build(kit) {
    // The railing and the steps before it all.
    stairs(kit, [MID - 17, MID + 17], [0, 6], [-70, -47], 12);
    both((s) => {
      // Gate piers with their fountains, the lower terrace.
      const x = MID + s * 19;
      block(kit, "floodMarbleDim", [x - 1.8, x + 1.8], [0, 4], [-62, -57]);
      group(kit, [x, 4, -59.5], [3, 4.5, 2], 3, "floodCream");
    });
    both((s) => terrace(kit, s < 0 ? [-12, MID - 18] : [MID + 18, 62], [0, 6], [-45, -30], 4));
    block(kit, "floodMarbleDim", [MID - 18, MID + 18], [0, 6], [-47, -30]);
    // The great wings step up to both sides of the stairs.
    both((s) => {
      const span = (a: number, b: number): P2 => (s < 0 ? [MID - b, MID - a] : [MID + a, MID + b]);
      terrace(kit, span(36, 57), [0, 8], [-37, -18], 5);
      terrace(kit, span(36, 57), [0, 14], [-20, -8], 5);
      terrace(kit, span(34, 56), [0, 16], [-9, 6], 5);
      // The winged figures on columns that flank the foot.
      const x = MID + s * 19;
      block(kit, "floodMarbleDim", [x - 1.6, x + 1.6], [6, 9], [-45, -42]);
      columns(kit, [[x, 9, -43.5]], 12, 0.7, "floodMarble", 10);
      group(kit, [x, 21, -43.5], [3, 5, 1], 1, "floodGold");
      // Big groups on the wings.
      group(kit, [MID + s * 30, 16, -1], [7, 7, 3], 5, "floodCream");
    });
    // The Altar of the Fatherland: the frieze of marchers, Rome in her niche, the tomb.
    stairs(kit, [MID - 11, MID + 11], [6, 12], [-32, -21], 10);
    terrace(kit, [MID - 17, MID + 17], [0, 20], [-20, 6]);
    block(kit, "floodStoneDim", [MID - 16, MID + 16], [13, 18.2], [-20.2, -20]);
    both((s) => {
      for (let i = 0; i < 10; i++)
        group(
          kit,
          [MID + s * (4.4 + i * 1.15), 13.2, -20.5],
          [1.1, 3.8 + (i % 3) * 0.35, 0.5],
          1,
          "floodCream",
        );
    });
    block(kit, "floodMarble", [MID - 3.6, MID + 3.6], [12, 19.6], [-20.8, -20]);
    block(kit, "floodOchre", [MID - 2.6, MID + 2.6], [12.6, 18.6], [-21, -20.8]);
    group(kit, [MID, 13, -21.6], [2.4, 5.4, 1], 1, "floodGold");
    block(kit, "floodStoneDim", [MID - 2, MID + 2], [9.5, 11.6], [-21.2, -20.8]);
    for (const s of [-1, 1]) kit.near("lampAmber").box([MID + s * 3, 11.6, -22], [0.4, 0.7, 0.4]);
    // Stairs up to both sides of the altar, on to the portico.
    both((s) => {
      const x = MID + s * 25.5;
      stairs(kit, [x - 7, x + 7], [6, 18], [-28, -8], 16);
      terrace(kit, [x - 8, x + 8], [0, 18], [-8, 8], 4);
      stairs(kit, [x - 6, x + 6], [18, 25], [-1, 8], 9);
    });
    // The high base of it all.
    terrace(kit, [-32, 82], [0, 25], [8, 32], 24);
    terrace(kit, [-45.5, -32], [0, 20], [28, 80], 3);
    terrace(kit, [82, 99.5], [0, 20], [30, 80], 4);
    block(kit, "floodMarbleDim", [-32, 82], [0, 25], [32, 84]);
    terrace(kit, [MID - 35, MID + 35], [25, 35], [31, 58], 18);
    // The king on his horse, gilded bronze, on a plinth with the cities around it.
    terrace(kit, [MID - 6, MID + 6], [20, 24], [-16, 3], 0);
    block(kit, "floodMarbleDim", [MID - 3.6, MID + 3.6], [24, 31.5], [-12, 0]);
    block(kit, "floodMarble", [MID - 4.3, MID + 4.3], [31.5, 32.4], [-12.8, 0.8]);
    for (let i = 0; i < 6; i++)
      group(kit, [MID - 3 + i * 1.2, 24.4, -12.3], [1.1, 4.2, 0.4], 1, "floodCream");
    horse(kit, "floodOchre", [MID, 32.4, -6], 5.2, 0.1);
    // The rider.
    kit.near("floodOchre").lathe(
      [MID, 40, -5.6],
      [
        [0, 1.5],
        [2.6, 1],
        [4.2, 1.35],
        [4.8, 0.45],
        [5.6, 0.75],
        [6.6, 0],
      ],
      8,
    );
    kit.near("floodGold").bar([MID + 0.4, 45.4, -6], [MID + 1.2, 47.2, -8.4], 0.3, 0.3, true);
    portico(kit);
    pavilion(kit, -1);
    pavilion(kit, 1);
    // Lamps along the foot and cauldrons on the terraces.
    both((s) => {
      for (let i = 0; i < 4; i++) {
        const x = MID + s * (20 + i * 10);
        kit.near("floodStoneMid").box([x, 7, -44], [0.8, 2, 0.8]);
        kit.near("lampAmber").box([x, 8.3, -44], [0.5, 0.6, 0.5]);
      }
    });
    // From afar.
    const far = (x: P2, y: P2, z: P2, stuff: StuffName): void => {
      kit
        .far(stuff)
        .box(
          [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
          [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
          false,
        );
    };
    far([-32, 82], [0, 25], [8, 80], "floodMarbleDim");
    far([-32, 82], [23.8, 25.2], [7.6, 80], "floodMarble");
    far([-10, 60], [25, 35], [32, 56], "floodMarbleDim");
    far([-45, 99], [0, 16], [-8, 8], "floodMarbleDim");
    far([-12, 62], [0, 6], [-46, -8], "floodMarbleDim");
    far([MID - 17, MID + 17], [6, 20], [-20, 6], "floodMarbleDim");
    far([MID - 17, MID + 17], [0, 6], [-68, -46], "floodStoneMid");
    far([MID - 4, MID + 4], [20, 32], [-12, 0], "floodMarble");
    far([MID - 1.5, MID + 1.5], [32, 46], [-13, 0], "floodOchre");
  },
};
