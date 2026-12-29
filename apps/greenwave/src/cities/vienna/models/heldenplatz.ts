/**
 * The curved front of the Neue Burg on Heldenplatz, 1881 to 1913: paired columns 8 m high along the curve, the balcony in the middle
 * and figures along the roof; and the two riders of the square, Prince Eugene (1865) and Archduke Charles (1860), on their plinths.
 */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { balustrade, columns, group, opening } from "@vektor/hudson/landmarks/parts";
import { horse } from "./horse";

/** The map's wall from its end to the middle, x and z of the model, both halves. */
const WINGS: readonly (readonly P2[])[] = [
  [
    [-58.6, -50.2],
    [-49.9, -42.3],
    [-43.3, -34.3],
    [-34.8, -19.4],
    [-30.6, -7.7],
    [-28.4, 3.4],
  ],
  [
    [-29, 26.6],
    [-33.1, 43.1],
    [-37, 51.6],
    [-41.8, 59.7],
    [-51, 70.8],
    [-59.3, 78.6],
  ],
];

/** Points every so many metres along a path, and the way out of the building there. */
function along(path: readonly P2[], step: number): { p: P2; out: P2; t: P2 }[] {
  const lengths = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i]![0], q[1] - path[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const count = Math.round(total / step);
  return Array.from({ length: count }, (_, k) => {
    let s = ((k + 0.5) / count) * total;
    let i = 0;
    while (i < lengths.length - 1 && s > lengths[i]!) s -= lengths[i++]!;
    const [a, b] = [path[i]!, path[i + 1]!];
    const t: P2 = [(b[0] - a[0]) / lengths[i]!, (b[1] - a[1]) / lengths[i]!];
    // The building lies towards +x.
    const out: P2 = t[1] > 0 ? [-t[1], t[0]] : [t[1], -t[0]];
    return { p: [a[0] + t[0] * s, a[1] + t[1] * s] as P2, out, t };
  });
}

/** A slab along the path from `near` to `far` metres out of the wall. */
function ledge(
  kit: Kit,
  path: readonly P2[],
  [from, to]: P2,
  far: number,
  stuff: "floodStone" | "floodStoneMid" | "floodCream",
): void {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const t: P2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const out: P2 = t[1] > 0 ? [-t[1], t[0]] : [t[1], -t[0]];
    const [s, e] = [-0.25, long + 0.25];
    const at = (d: number, o: number): P2 => [
      a[0] + t[0] * d + out[0] * o,
      a[1] + t[1] * d + out[1] * o,
    ];
    kit.both(stuff).walls([at(s, -0.1), at(e, -0.1), at(e, far), at(s, far)], {
      from,
      to,
      bottom: true,
    });
  }
}

export const neueBurg: Model = {
  id: "neue-burg",
  at: [985, 23.2, -260],
  bearing: 48,
  far: 800,
  build(kit) {
    const pale = kit.near("floodCream");
    const gold = kit.near("floodGold");
    for (const path of WINGS) {
      ledge(kit, path, [7.6, 8.6], 1.9, "floodStone");
      ledge(kit, path, [16.6, 17.5], 1.6, "floodStoneMid");
      ledge(kit, path, [17.5, 18.4], 2.1, "floodCream");
      for (const { p, out, t } of along(path, 5.4)) {
        const at = (d: number, o: number, y: number): V3 => [
          p[0] + t[0] * d + out[0] * o,
          y,
          p[1] + t[1] * d + out[1] * o,
        ];
        columns(kit, [at(-0.85, 1.15, 8.6), at(0.85, 1.15, 8.6)], 8, 0.42, "floodCream", 9);
        // What carries them, and the lamp between two pairs.
        kit.near("floodStoneMid").bar(at(0, 0, 6.9), at(0, 1.5, 6.9), 2.8, 1.4, true);
        kit.near("lampWarm").box(at(2.7, 0.5, 11.2), [0.35, 0.6, 0.35]);
      }
      // The balustrade above and who stands on it.
      const rail = along(path, 7).map(({ p, out }): V3 => [
        p[0] + out[0] * 1.6,
        18.4,
        p[1] + out[1] * 1.6,
      ]);
      for (let i = 1; i < rail.length; i++) balustrade(kit, rail[i - 1]!, rail[i]!, "floodStone");
      rail.forEach((p) => group(kit, [p[0], 19.5, p[2]], [0.9, 2.7, 0.6], 1, "floodStone"));
    }

    // The middle: a porch of columns that carries the balcony.
    const porch = [6, 9, 12.6, 16.4, 20, 23];
    columns(
      kit,
      porch.map((z): V3 => [-46.8, 0, z]),
      13.6,
      0.6,
      "floodStone",
      12,
    );
    pale.walls(rect(-46.4, 14.5, 2.2, 21), { from: 13.6, to: 14.9, bottom: true });
    gold.box([-47.52, 14.3, 14.5], [0.06, 0.14, 20.6]);
    balustrade(kit, [-47.2, 15, 4.3], [-47.2, 15, 24.7], "floodStone");
    // Over the balcony the great order before the middle block, lit arches behind it.
    const order = [5, 8.4, 12.6, 16.4, 20.6, 24];
    columns(
      kit,
      order.map((z): V3 => [-29.7, 15.4, z]),
      13,
      0.65,
      "floodCream",
      12,
    );
    for (const [z, w] of [
      [10.5, 2.4],
      [14.5, 2.8],
      [18.5, 2.4],
    ] as const) {
      kit
        .near("roomWarm")
        .plate(opening(z, 17, w, 26.6), [], [-28.55, 0, 0], [0, 0, 1], [0, 1, 0], 0.08);
      pale.box([-28.8, 21.6, z], [0.4, 0.4, w + 0.5]);
    }
    kit.both("floodStone").walls(rect(-29.4, 14.5, 2.4, 21), { from: 28.4, to: 30, bottom: true });
    pale.walls(rect(-29.6, 14.5, 3, 21.8), { from: 30, to: 30.6, bottom: true });
    kit.both("floodStoneMid").walls(rect(-29.2, 14.5, 1.8, 19), { from: 30.6, to: 33 });
    gold.box([-30.14, 31.8, 14.5], [0.06, 0.6, 12]);
    for (const z of order) group(kit, [-30, 30.6, z], [1, 3, 0.8], 1, "floodStone");
    group(kit, [-29.2, 33, 14.5], [1.6, 3.6, 6], 3, "floodStone");
    for (const z of porch) kit.far("floodStone").box([-46.8, 7.4, z], [1, 14.8, 1], false);
  },
};

/** A rider on his high plinth, facing `yaw`. */
function monument(kit: Kit, [x, z]: P2, yaw: number): void {
  const stone = kit.near("floodGranite");
  const turned = (w: number, d: number): P2[] =>
    rect(0, 0, w, d).map(([a, b]): P2 => [
      x + a * Math.cos(yaw) + b * Math.sin(yaw),
      z + b * Math.cos(yaw) - a * Math.sin(yaw),
    ]);
  const block = (w: number, d: number, from: number, to: number): void => {
    stone.walls(turned(w, d), { from, to });
  };
  block(9, 11, -0.3, 0.7);
  block(7.4, 9.4, 0.7, 1.5);
  block(5.4, 7.6, 1.5, 3);
  block(4, 6.4, 3, 7.4);
  block(4.8, 7.2, 7.4, 8.1);
  block(3.4, 5.6, 8.1, 8.8);
  kit.far("floodGranite").walls(turned(5, 7), { from: 0, to: 8.8 });
  horse(kit.near("floodCopperMid"), [x, 8.8, z], yaw, 1.55, { rear: true, rider: true });
  kit.far("floodCopper").box([x, 12, z], [1.5, 5.5, 3]);
  // Figures at the corners of the plinth.
  for (const [px, pz] of turned(5, 6.8))
    group(kit, [px, 1.5, pz], [1.1, 3.4, 0.8], 1, "floodCopperDim");
}

/** Which way the two look: at each other, from the model's middle. */
const EUGENE = Math.atan2(105, 140);

export const riders: Model = {
  id: "heldenplatz-riders",
  at: [852.5, 23, -370],
  bearing: 0,
  far: 700,
  build(kit) {
    monument(kit, [52.5, 70], EUGENE);
    monument(kit, [-52.5, -70], EUGENE - Math.PI);
  },
};
