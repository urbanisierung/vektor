/** St Mary's Cathedral beside Hyde Park with its two spires, and St Andrew's behind the Town Hall. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { gable, spire } from "../../san-francisco/models/parts";

const WALL = "floodSandstoneDim";
const TRIM = "floodSandstone";

/** Pointed windows with light behind them between buttresses, along z on both sides at `x`. */
function bays(
  kit: Kit,
  x: number,
  [from, to]: P2,
  n: number,
  [foot, high]: P2,
  wide: number,
  deep: number,
): void {
  const each = (to - from) / n;
  for (const s of [-1, 1])
    for (let i = 0; i <= n; i++) {
      const z = from + each * i;
      const b = kit.near(TRIM);
      b.walls(rect(s * (x + deep / 2), z, deep, 1.1), {
        from: 0,
        to: high * 0.98 + foot * 0.2,
        into: rect(s * (x + deep / 4), z, deep / 2, 0.9),
      });
      spire(kit, "floodSandstoneBright", [s * (x + deep / 4), high + foot * 0.2, z], 1.1, 3.4);
      if (i === n) continue;
      const mid = z + each / 2;
      const shape = arch(0, foot, wide, high * 0.62, high * 0.86, 4);
      kit.near((i * 5) % 7 === 3 ? "leadedBlue" : "leadedAmber").facing(
        shape.map(([u, v]): V3 => [s * (x + 0.07), v, mid + u]),
        [s, 0, 0],
      );
      kit.near(TRIM).bar([s * (x + 0.12), foot, mid], [s * (x + 0.12), high * 0.8, mid], 0.2, 0.18);
      for (let k = 1; k < shape.length - 2; k++)
        kit
          .near("floodSandstoneBright")
          .bar(
            [s * (x + 0.15), shape[k]![1] + 0.15, mid + shape[k]![0] * 1.12],
            [s * (x + 0.15), shape[k + 1]![1] + 0.15, mid + shape[k + 1]![0] * 1.12],
            0.35,
            0.3,
          );
    }
}
/** A square tower with buttresses at its corners, belfry windows, four pinnacles and, if wanted, a spire of stone. */
function tower(kit: Kit, [x, z]: P2, w: number, high: number, tall: number, small = 1): void {
  kit.both(WALL).walls(rect(x, z, w, w), { from: -5, to: high });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [px, pz] = [x + (sx * w) / 2, z + (sz * w) / 2];
      kit.near(TRIM).walls(rect(px, pz, 2.6 * small, 2.6 * small), {
        from: -5,
        to: high + 1.5,
        into: rect(px, pz, 1.7 * small, 1.7 * small),
      });
      spire(kit, "floodSandstoneBright", [px, high + 1.5, pz], 1.9 * small, 7 * small);
    }
  const step = high / 4;
  for (let y = step; y < high; y += step)
    kit.near("floodSandstoneBright").box([x, y, z], [w + 0.6, 0.5, w + 0.6]);
  for (const s of [-1, 1])
    for (const dx of [-w * 0.18, w * 0.18]) {
      const lancet = arch(dx, high * 0.77, w * 0.2, high * 0.9, high * 0.97, 4);
      kit.near("leadedAmber").facing(
        lancet.map(([u, v]): V3 => [x + u, v, z + s * (w / 2 + 0.07)]),
        [0, 0, s],
      );
      kit.near("leadedAmber").facing(
        lancet.map(([u, v]): V3 => [x + s * (w / 2 + 0.07), v, z + u]),
        [s, 0, 0],
      );
      const low = arch(dx, high * 0.52, w * 0.16, high * 0.62, high * 0.7, 4);
      kit.near("glass").facing(
        low.map(([u, v]): V3 => [x + u, v, z + s * (w / 2 + 0.07)]),
        [0, 0, s],
      );
      kit.near("glass").facing(
        low.map(([u, v]): V3 => [x + s * (w / 2 + 0.07), v, z + u]),
        [s, 0, 0],
      );
    }
  // Battlements.
  for (let i = -2; i <= 2; i++)
    for (const s of [-1, 1]) {
      kit.near(TRIM).box([x + (i * w) / 5.4, high + 0.6, z + (s * w) / 2], [w * 0.1, 1.3, 0.5]);
      kit.near(TRIM).box([x + (s * w) / 2, high + 0.6, z + (i * w) / 5.4], [0.5, 1.3, w * 0.1]);
    }
  if (tall <= high) return;
  const foot = circle(x, z, w * 0.46, 8, Math.PI / 8);
  const tip = circle(x, z, 0.12, 8, Math.PI / 8);
  const cut = (t: number): P2[] =>
    foot.map(([a, b], i) => [a + (tip[i]![0] - a) * t, b + (tip[i]![1] - b) * t]);
  // Lighter and darker faces would need the sun: bands of both instead, and ribs.
  for (let i = 0; i < 6; i++) {
    const [a, b] = [i / 6, (i + 1) / 6];
    kit.near(i % 2 ? WALL : TRIM).walls(cut(a), {
      from: high + (tall - high) * a,
      to: high + (tall - high) * b,
      into: cut(b),
    });
  }
  kit.far(TRIM).walls(foot, { from: high, to: tall, into: tip });
  for (const [a, b] of foot)
    kit.near("floodSandstoneBright").bar([a, high, b], [x, tall, z], 0.26, 0.26);
  for (const s of [-1, 1]) {
    // Lucarnes.
    kit.near(TRIM).box([x, high + 3, z + s * w * 0.4], [1.5, 4.4, 1.2]);
    kit.near(TRIM).box([x + s * w * 0.4, high + 3, z], [1.2, 4.4, 1.5]);
  }
  kit.near("floodSandstoneBright").bar([x, tall - 0.4, z], [x, tall + 2.6, z], 0.16, 0.16);
  kit
    .near("floodSandstoneBright")
    .bar([x - 0.7, tall + 1.7, z], [x + 0.7, tall + 1.7, z], 0.16, 0.16);
}

function rose(kit: Kit, y: number, z: number, r: number): void {
  kit.near("leadedAmber").facing(
    circle(0, y, r, 18).map(([u, v]): V3 => [u, v, z - 0.1]),
    [0, 0, -1],
  );
  const ring = circle(0, y, r, 18);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 18]!;
    kit.near("floodSandstoneBright").bar([...p, z - 0.18] as V3, [...q, z - 0.18] as V3, 0.5, 0.4);
    if (i % 2 === 0) kit.near(TRIM).bar([0, y, z - 0.16], [...p, z - 0.16] as V3, 0.18, 0.18);
  });
  const small = circle(0, y, r * 0.42, 12);
  small.forEach((p, i) =>
    kit
      .near(TRIM)
      .bar([...p, z - 0.18] as V3, [...small[(i + 1) % 12]!, z - 0.18] as V3, 0.22, 0.2),
  );
}

export const saintMarys: Model = {
  id: "st-marys",
  marks: [8],
  at: [407, 25.6, 1027],
  // The spires stand at the south end.
  bearing: 187,
  far: 800,
  build(kit) {
    const [a, b] = [-50, 53];
    kit.near("floodSandstoneDim").walls(rect(0, 1, 40, 110), { from: -5, to: 0.8 });
    // Aisles, nave, transepts.
    kit.both(WALL).walls(rect(0, 3, 25, 100), { from: -4, to: 10.5 });
    kit.both(WALL).walls(rect(0, 3, 13, 100), { from: 10, to: 21 });
    gable(kit, "slate", [0, 21, 3], 14, 101, 8);
    for (const s of [-1, 1])
      kit.near("slate").facing(
        [
          [s * 12.9, 10.4, a],
          [s * 12.9, 10.4, b],
          [s * 6.4, 14, b],
          [s * 6.4, 14, a],
        ],
        [s, 1, 0],
      );
    bays(kit, 12.5, [-38, 6], 7, [2.6, 10.5], 2.6, 2);
    bays(kit, 12.5, [22, 50], 4, [2.6, 10.5], 2.6, 2);
    bays(kit, 6.5, [-40, 6], 7, [14.6, 21], 2.4, 0.8);
    kit.both(WALL).walls(rect(0, 14, 48, 14), { from: -4, to: 20 });
    gable(kit, "slate", [0, 20, 14], 15, 49, 8, "x");
    for (const s of [-1, 1]) {
      const window = arch(0, 5, 7, 14, 21, 6);
      kit.near("leadedAmber").facing(
        window.map(([u, v]): V3 => [s * 24.1, v, 14 + u]),
        [s, 0, 0],
      );
      for (const u of [-1.8, 0, 1.8])
        kit.near(TRIM).bar([s * 24.2, 5, 14 + u], [s * 24.2, 17, 14 + u], 0.3, 0.3);
      for (const [p, q] of window.slice(1, -2).map((c, i) => [c, window[i + 2]!] as const))
        kit
          .near("floodSandstoneBright")
          .bar([s * 24.3, p[1], 14 + p[0] * 1.06], [s * 24.3, q[1], 14 + q[0] * 1.06], 0.5, 0.5);
      for (const z of [7, 21]) {
        kit.near(TRIM).walls(rect(s * 24, z, 2.8, 2.8), { from: -4, to: 23 });
        spire(kit, "floodSandstoneBright", [s * 24, 23, z], 2.6, 7);
      }
    }
    tower(kit, [0, 14], 13, 42, 0);
    // The south front: portals, the rose, two towers with spires.
    for (const x of [-12.5, 12.5]) tower(kit, [x, -50], 9.4, 43, 75);
    kit.both(WALL).walls(rect(0, -50.5, 16, 5), { from: -4, to: 22 });
    kit.near(TRIM).plate(
      [
        [-8, 22],
        [8, 22],
        [0, 31],
      ],
      [],
      [0, 0, -52],
      [1, 0, 0],
      [0, 1, 0],
      1.4,
    );
    rose(kit, 16.5, -53, 4.4);
    for (const [x, w, high] of [
      [0, 6, 9.5],
      [-12.5, 3.6, 7],
      [12.5, 3.6, 7],
    ] as const) {
      const z = x ? -54.8 : -53.1;
      kit.near("leadedAmber").facing(
        arch(x, 1, w * 0.62, high * 0.5, high * 0.8, 5).map(([u, v]): V3 => [u, v, z - 0.08]),
        [0, 0, -1],
      );
      for (const k of [1, 1.25, 1.5]) {
        const outline = arch(x, 1, w * 0.62 * k, high * 0.5, high * (0.72 + 0.1 * k), 5);
        for (let i = 0; i < outline.length - 1; i++)
          kit
            .near(k > 1.3 ? "floodSandstoneBright" : TRIM)
            .bar(
              [...outline[i]!, z - k * 0.4 + 0.25] as V3,
              [...outline[i + 1]!, z - k * 0.4 + 0.25] as V3,
              0.45,
              0.45,
            );
      }
    }
    for (let i = 0; i < 9; i++)
      kit.near("floodSandstoneDim").box([0, -2.2 + i * 0.34, -65 + i], [38, 0.35, 2]);
  },
};

export const saintAndrews: Model = {
  id: "st-andrews",
  marks: [7],
  at: [-254, 18.4, 1322],
  bearing: 277,
  far: 500,
  build(kit) {
    // 1868: small, with two tall towers at the west front.
    kit.both(WALL).walls(rect(0, 2, 19, 46), { from: -4, to: 8 });
    kit.both(WALL).walls(rect(0, 2, 9, 46), { from: 8, to: 15 });
    gable(kit, "slate", [0, 15, 2], 10, 47, 5);
    kit.both(WALL).walls(rect(0, 4, 30, 8), { from: -4, to: 14 });
    gable(kit, "slate", [0, 14, 4], 9, 31, 5, "x");
    bays(kit, 9.5, [-18, 24], 8, [2, 8], 1.8, 1.4);
    bays(kit, 4.5, [-18, 24], 8, [10.2, 15], 1.5, 0.6);
    for (const x of [-7.6, 7.6]) tower(kit, [x, -21], 5.6, 31, 0, 0.8);
    rose(kit, 11, -21, 2.2);
  },
};
