/** Two columns: the admiral over his square, and the one that remembers the Great Fire. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { sides, slab, spot } from "./kit";

export const NELSON: Model = {
  id: "nelsons-column",
  marks: [7],
  at: [-1103.7, 9.1, -28.5],
  bearing: 165,
  far: 600,
  build(kit) {
    const s = spot(kit);
    for (const [wide, from, to] of [
      [25.3, -2, 1.7],
      [10.4, 1.7, 2.7],
      [8.7, 2.7, 3.7],
      [7.2, 3.7, 4.7],
    ] as const)
      s.both("graniteGrey").walls(rect(0, 0, wide, wide), { from, to });
    s.both("floodGranite").walls(rect(0, 0, 5.2, 5.2), { from: 4.7, to: 12 });
    s.both("floodGranite").walls(rect(0, 0, 6.8, 6.8), { from: 12, to: 13, bottom: true });
    sides(kit, [0, 0, 0], (w) => {
      slab(w.near("bronze"), [-2.1, 2.1], [5.6, 10.4], -2.6, 0.12);
    });
    // Four lions on their blocks.
    for (let i = 0; i < 4; i++) {
      const p = spot(kit, [0, 0, 0], Math.PI / 4 + (i * Math.PI) / 2);
      p.near("graniteGrey").box([0, 2.9, -12], [3, 2.4, 6.6]);
      const l = p.near("bronzeDark");
      l.pipe(
        [
          [0, 5, -9.6],
          [0, 5.3, -12],
          [0, 5.9, -13.6],
        ],
        0.85,
        10,
      );
      l.lathe(
        [0, 5.8, -14],
        [
          [-0.9, 0.4],
          [-0.4, 0.95],
          [0.3, 1.05],
          [0.9, 0.7],
          [1.15, 0],
        ],
        10,
      );
      for (const x of [-0.7, 0.7])
        l.box([x, 4.4, -13.9], [0.5, 0.6, 3]).box([x, 4.6, -10], [0.6, 1, 1.8]);
    }
    const flutes = 24;
    const shaft = (r: number): P2[] =>
      circle(0, 0, r, flutes * 2).map(([x, z], i): P2 => (i % 2 ? [x * 0.93, z * 0.93] : [x, z]));
    s.near("floodStone").walls(shaft(1.75), { from: 14, to: 43, into: shaft(1.45), top: false });
    s.far("floodStone").walls(circle(0, 0, 1.6, 8), { from: 14, to: 44 });
    s.near("floodStone").lathe(
      [0, 0, 0],
      [
        [13, 2.3],
        [13.5, 2.3],
        [14, 1.8],
      ],
      24,
    );
    s.near("bronze").lathe(
      [0, 0, 0],
      [
        [42.6, 1.5],
        [44.2, 1.7],
        [45.4, 2.6],
      ],
      16,
    );
    s.both("floodStone").box([0, 45.8, 0], [5, 0.8, 5]);
    s.near("floodStone").lathe(
      [0, 0, 0],
      [
        [46.2, 1.3],
        [47.6, 1.3],
        [47.7, 0.9],
      ],
      16,
    );
    // The admiral, five metres tall, his hat across.
    const m = s.near("floodStoneMid");
    m.lathe(
      [0, 47.7, 0],
      [
        [0, 0.62],
        [2, 0.55],
        [3.2, 0.75],
        [4, 0.62],
        [4.3, 0.24],
        [4.5, 0.36],
        [5, 0.34],
        [5.2, 0],
      ],
      10,
    );
    m.box([0, 52.85, 0], [1.3, 0.34, 0.45]).box([0.6, 49, -0.4], [0.1, 2.8, 0.1]);
    s.far("floodStoneMid").box([0, 50, 0], [1.2, 5, 1.2]);
  },
};

export const MONUMENT: Model = {
  id: "monument",
  marks: [8],
  at: [1805, 10.2, -293.3],
  bearing: 24,
  far: 600,
  build(kit) {
    const s = spot(kit);
    s.both("floodStoneMid").walls(rect(0, 0, 8.2, 8.2), { from: -2, to: 1.2 });
    s.both("floodStoneMid").walls(rect(0, 0, 6.4, 6.4), { from: 1.2, to: 9 });
    s.both("floodStone").walls(rect(0, 0, 7.9, 7.9), { from: 9, to: 10, bottom: true });
    sides(kit, [0, 0, 0], (w, i) => {
      slab(w.near(i ? "floodStoneDim" : "floodStone"), [-2.4, 2.4], [2.2, 8], -3.2, 0.12);
    });
    const flutes = 24;
    const shaft = (r: number): P2[] =>
      circle(0, 0, r, flutes * 2).map(([x, z], i): P2 => (i % 2 ? [x * 0.92, z * 0.92] : [x, z]));
    s.near("floodStone").lathe(
      [0, 0, 0],
      [
        [10, 3.1],
        [10.7, 3.1],
        [11.2, 2.4],
      ],
      24,
    );
    s.near("floodStone").walls(shaft(2.3), { from: 11.2, to: 47.6, into: shaft(2), top: false });
    s.far("floodStone").walls(circle(0, 0, 2.2, 8), { from: 10, to: 49 });
    s.near("floodStone").lathe(
      [0, 0, 0],
      [
        [47.6, 2.1],
        [48.6, 2.9],
      ],
      24,
    );
    s.both("floodStone").box([0, 49.1, 0], [6.6, 1, 6.6]);
    const cage = (r: number, y0: number, y1: number): void => {
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        s.near("lineDark").line(
          [
            [Math.cos(a) * r, y0, Math.sin(a) * r],
            [Math.cos(a) * r, y1, Math.sin(a) * r],
          ],
          0.03,
        );
      }
    };
    cage(2.9, 49.6, 52.6);
    s.near("floodStone").lathe(
      [0, 0, 0],
      [
        [49.6, 1.5],
        [54.4, 1.4],
        [54.5, 1.8],
        [55, 1.8],
        [55.1, 1.1],
        [56.4, 0.8],
        [57, 1.2],
      ],
      16,
    );
    // The urn with its flames of gilt bronze.
    s.both("floodGold").lathe(
      [0, 0, 0],
      [
        [57, 0.7],
        [57.6, 1.3],
        [58.8, 1.6],
        [60, 1.3],
        [61.2, 0.6],
        [62, 0],
      ],
      14,
    );
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const r = 0.5 + (i % 3) * 0.45;
      const tip: V3 = [Math.cos(a) * r * 1.5, 60.2 + (i % 4) * 0.45, Math.sin(a) * r * 1.5];
      s.near("floodGold").bar([Math.cos(a) * r, 58.8, Math.sin(a) * r], tip, 0.16);
    }
  },
};
