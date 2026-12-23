/**
 * Woolworth Building, 1913. A gothic tower of cream terracotta on a U-shaped base, its green copper pyramid with a lantern and four turrets
 * reaching 241 m; the crown floodlit at night. The tower stands on the Broadway side, the court opens to the west.
 */
import type { Kit, Model } from "./kit/model";
import { piers } from "./kit/piers";
import { arch, circle, type Outline, type P2, rect, type V3 } from "./kit/shape";

/** The middle of the tower, in x; in z it is 0. */
const X = 14.2;
const BASE: readonly P2[] = [
  [-29, -22],
  [29.1, -22],
  [29.1, 22],
  [-29, 22],
  [-29, 6],
  [-0.5, 6],
  [-0.5, -6],
  [-29, -6],
];
const TIERS: readonly (readonly [number, number, Outline])[] = [
  [-3, 112, BASE],
  [112, 120, rect(X, 0, 30, 36)],
  [120, 170, rect(X, 0, 29, 29.6)],
  [170, 194, rect(X, 0, 24.2, 24.4)],
];

/** A pointed pinnacle: a square shaft and a steep cap. */
function pinnacle(kit: Kit, x: number, y: number, z: number, r: number, high: number): void {
  kit
    .near("floodCream")
    .walls(rect(x, z, r * 1.4, r * 1.4), { from: y, to: y + high * 0.45, top: false });
  kit.near("floodCream").lathe(
    [x, y, z],
    [
      [high * 0.45, r],
      [high, 0],
    ],
    4,
  );
}

/** Buttresses that end in pinnacles, and a gable with a pointed window in the middle of every side. */
function tracery(kit: Kit, y: number, w: number, d: number): void {
  for (let q = 0; q < 4; q++) {
    const [along, out] = q % 2 ? [d, w] : [w, d];
    const yaw = (q * Math.PI) / 2;
    const at: V3 = [X, y, 0];
    const stone = kit.near("floodCream").place(at, yaw);
    stone.plate(
      [
        [-5, -1],
        [5, -1],
        [5, 2],
        [0, 9],
        [-5, 2],
      ],
      [arch(0, 0, 3.4, 2.5, 5.5, 5)],
      [0, 0, -out / 2 - 0.3],
      [1, 0, 0],
      [0, 1, 0],
      0.5,
    );
    stone.place();
    for (const t of [-0.3, -0.17, 0.17, 0.3]) {
      const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
      const [x, z] = [t * along, -out / 2 - 0.4];
      pinnacle(kit, X + c * x + s * z, y - 1, c * z - s * x, 0.8, 6);
    }
  }
}

function crown(kit: Kit): void {
  const at: V3 = [X, 0, 0];
  // Four eight-cornered turrets at the corners of both upper storeys.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      for (const [dx, dz, from, to, tip, r] of [
        [13.4, 13.6, 118, 176, 187, 2.3],
        [9.2, 9.3, 192, 210, 222, 2.6],
      ] as const) {
        const [x, z] = [X + sx * dx, sz * dz];
        kit.both("floodCream").walls(circle(x, z, r, 8, Math.PI / 8), { from, to, top: false });
        for (const y of [from + 6, to - 0.8])
          kit
            .near("floodCream")
            .walls(circle(x, z, r + 0.45, 8, Math.PI / 8), { from: y, to: y + 0.8, bottom: true });
        for (const [shape, sides] of [
          [kit.near("floodCopper"), 8],
          [kit.far("floodCopper"), 4],
        ] as const)
          shape.lathe(
            [x, 0, z],
            [
              [to, r + 0.2],
              [to + (tip - to) * 0.35, r * 0.62],
              [tip, 0],
            ],
            sides,
          );
        kit.both("lineLamp").lamp([x, tip + 0.3, z], 0.3);
      }
    }
  // The pyramid of copper, the lantern and the spire.
  const eight = Math.PI / 8;
  for (const shape of [kit.near("floodCopper"), kit.far("floodCopper")]) {
    shape.walls(circle(X, 0, 11, 8, eight), {
      from: 194,
      to: 200,
      into: circle(X, 0, 9.4, 8, eight),
      top: false,
    });
    shape.walls(circle(X, 0, 9.4, 8, eight), {
      from: 200,
      to: 223,
      into: circle(X, 0, 3.6, 8, eight),
    });
    shape.walls(circle(X, 0, 3.4, 8, eight), {
      from: 230,
      to: 241,
      into: circle(X, 0, 0.15, 8, eight),
    });
  }
  kit.both("glass").walls(circle(X, 0, 2.3, 8, eight), { from: 223, to: 229, top: false });
  for (const [x, z] of circle(X, 0, 2.8, 8, eight))
    kit.near("floodCream").walls(rect(x, z, 0.55, 0.55), { from: 223, to: 229, top: false });
  kit.far("floodCream").walls(circle(X, 0, 2.6, 4), { from: 223, to: 230 });
  kit.near("floodCream").walls(circle(X, 0, 3.8, 8, eight), { from: 229, to: 230, bottom: true });
  // Ridges and small gabled windows on the pyramid.
  for (let i = 0; i < 8; i++) {
    const a = eight + (i * Math.PI) / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    kit.near("floodCopper").bars(
      [
        [X + c * 11, 194, s * 11],
        [X + c * 9.4, 200, s * 9.4],
        [X + c * 3.6, 223, s * 3.6],
      ],
      0.5,
    );
  }
  for (const [y, r] of [
    [201, 8.5],
    [208, 6.8],
    [215, 5],
  ] as const)
    for (let i = 0; i < 4; i++) {
      const dormer = kit.near("floodCream").place(at, (i * Math.PI) / 2);
      dormer.plate(
        [
          [-1, 0],
          [1, 0],
          [1, 1.6],
          [0, 3.2],
          [-1, 1.6],
        ],
        [],
        [0, y, -r],
        [1, 0, 0],
        [0, 1, 0],
        1.6,
      );
      kit.near("glass").place(at, (i * Math.PI) / 2);
      kit.near("glass").box([0, y + 1, -r - 0.85], [0.8, 1.5, 0.1]);
      kit.near("glass").place();
      dormer.place();
    }
  kit.both("lineLampRed").lamp([X, 241.4, 0], 0.35);
}

export const woolworth: Model = {
  id: "woolworth",
  marks: [53],
  at: [-3233.8, 10.5, 1948.5],
  bearing: 31.5,
  build(kit) {
    TIERS.forEach(([from, to, outline], i) => {
      kit.both("decoCream").walls(outline, { from, to, top: false });
      kit.both("roof").flat(outline, to);
      const stuff = i === 0 ? "marble" : "floodCream";
      const strips = { from: Math.max(from, 0), to: to + 1.6, proud: 0.35 };
      piers(kit.near(stuff), outline, { ...strips, every: 2, wide: 0.7 });
      piers(kit.far(stuff), outline, { ...strips, every: 8, wide: 2.6 });
      outline.forEach((a, j) => {
        const b = outline[(j + 1) % outline.length]!;
        kit.near(stuff).bar([a[0], to, a[1]], [b[0], to, b[1]], 1.2, 1.3, true);
        // Bands between the groups of storeys.
        for (let y = from + 24; y < to - 10; y += 24)
          kit.near(stuff).bar([a[0], y, a[1]], [b[0], y, b[1]], 0.9, 0.7, true);
      });
    });
    // Pinnacles round the roof of the base.
    BASE.forEach(([x, z], j) => {
      const [u, v] = BASE[(j + 1) % BASE.length]!;
      const n = Math.max(1, Math.round(Math.hypot(u - x, v - z) / 9.6));
      for (let k = 0; k < n; k++)
        pinnacle(kit, x + ((u - x) * k) / n, 112, z + ((v - z) * k) / n, 1.1, 9);
    });
    tracery(kit, 170, 29, 29.6);
    tracery(kit, 194, 24.2, 24.4);
    // The great arch over the entrance on Broadway.
    kit.near("marble").plate(
      [
        [-9, 0],
        [9, 0],
        [9, 16],
        [0, 22],
        [-9, 16],
      ],
      [arch(0, 0.5, 9, 10, 16, 6)],
      [29.8, 0, 0],
      [0, 0, -1],
      [0, 1, 0],
      0.6,
    );
    kit.near("glass").box([29.45, 7.5, 0], [0.2, 15, 10]);
    crown(kit);
  },
};
