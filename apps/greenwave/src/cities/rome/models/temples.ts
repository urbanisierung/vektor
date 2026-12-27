/** The two temples of the old cattle market by the Tiber, a few metres from the road: the round one and that of Portunus. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { shaft } from "./forum";

/** Twenty Corinthian columns around a round cella, a low roof of tiles. */
const round: Model = {
  id: "round-temple",
  marks: [8],
  at: [63.2, 11.9, 806.3],
  far: 700,
  build(kit) {
    for (const [from, to, r] of [
      [-1.5, 0.6, 9],
      [0.6, 1.2, 8.4],
      [1.2, 1.8, 7.8],
    ] as const)
      kit.both("floodStoneMid").walls(circle(0, 0, r, 24), { from, to });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const p: V3 = [Math.cos(a) * 7, 1.8, Math.sin(a) * 7];
      shaft(kit, "floodCream", p, 10.6, 0.48, "floodStone", 10);
      kit.far("floodCream").box([p[0], 7.1, p[2]], [0.9, 10.6, 0.9], false);
    }
    // The cella, warm inside the ring: blocks, a tall door and two windows.
    kit.both("floodOchre").walls(circle(0, 0, 4.6, 24), { from: 1.8, to: 12.4 });
    for (const y of [4, 6.5, 9])
      kit
        .near("floodOchreDim")
        .walls(circle(0, 0, 4.65, 24), { from: y, to: y + 0.18, top: false });
    for (const [a, w, h] of [
      [-Math.PI / 2, 2.2, 6],
      [-Math.PI / 2 + 0.85, 1, 3],
      [-Math.PI / 2 - 0.85, 1, 3],
    ] as const) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      kit
        .near("floodStoneDim")
        .bar([c * 4.68, 2, s * 4.68], [c * 4.68, 2 + h, s * 4.68], w, 0.15, true);
    }
    // Beam, eaves, the cone of tiles with its ribs and knob.
    kit.both("floodStone").walls(circle(0, 0, 7.6, 24), { from: 12.4, to: 13.3, bottom: true });
    kit.near("floodStoneDim").walls(circle(0, 0, 7.8, 24), { from: 13.3, to: 13.55, bottom: true });
    kit.both("clayRoof").lathe(
      [0, 13.55, 0],
      [
        [0, 8.5],
        [3.6, 0.5],
      ],
      24,
    );
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      kit
        .near("floodBrickDim")
        .bar(
          [Math.cos(a) * 8.45, 13.65, Math.sin(a) * 8.45],
          [Math.cos(a) * 0.5, 17.2, Math.sin(a) * 0.5],
          0.3,
          0.2,
        );
      kit.near("floodStoneMid").box([Math.cos(a) * 8.4, 13.55, Math.sin(a) * 8.4], [0.4, 0.4, 0.4]);
    }
    kit.near("floodStone").lathe(
      [0, 17.1, 0],
      [
        [0, 0.6],
        [0.5, 0.7],
        [1.1, 0],
      ],
      10,
    );
  },
};

/** Ionic, on a high podium with stairs in front: four columns across, the cella's walls with half columns behind. */
const portunus: Model = {
  id: "portunus",
  marks: [9],
  at: [75.2, 13, 751.1],
  bearing: 343,
  far: 700,
  build(kit) {
    const [W, D] = [11.2, 19.4];
    kit.both("floodStoneMid").walls(rect(0, 1.2, W, D - 2.4), { from: -2, to: 3 });
    kit.near("floodCream").box([0, 3.15, 1.2], [W + 0.7, 0.4, D - 1.7]);
    kit.near("floodCream").box([0, 0.3, 1.2], [W + 0.7, 0.5, D - 1.7]);
    // The stairs.
    for (let i = 0; i < 8; i++) {
      const y = (i + 1) * 0.375;
      kit
        .near(i % 2 ? "floodStone" : "floodStoneMid")
        .box([0, y / 2, -D / 2 - 0.3 + i * 0.32], [W - 2.6, y, 0.32], false);
    }
    for (const side of [-1, 1])
      kit.near("floodStoneMid").box([side * (W / 2 - 0.65), 1.5, -D / 2 + 1.2], [1.3, 3, 2.4]);
    const xs = [-4.8, -1.6, 1.6, 4.8];
    const at: P2[] = xs.map((x): P2 => [x, -6.8]);
    for (const z of [-3.6]) at.push([-4.8, z], [4.8, z]);
    for (const [x, z] of at) shaft(kit, "floodCream", [x, 3.3, z], 7.4, 0.45, "floodStone", 10);
    // The cella behind, its door, the half columns of its walls.
    kit.both("floodStoneMid").walls(rect(0, 3.6, 9.7, 11.6), { from: 3.3, to: 10.7 });
    kit.near("floodStoneDim").box([0, 6.2, -2.26], [3, 5.8, 0.1]);
    kit.near("floodCream").box([0, 9.4, -2.35], [3.7, 0.4, 0.3]);
    for (const side of [-1, 1]) {
      for (const z of [-0.4, 2.8, 6, 9.2])
        shaft(kit, "floodCream", [side * 4.85, 3.3, z], 7.4, 0.42, "floodStone", 8);
    }
    for (const x of xs) shaft(kit, "floodCream", [x, 3.3, 9.45], 7.4, 0.42, "floodStone", 8);
    // Beam, frieze, cornice, pediments, roof.
    kit.both("floodStone").walls(rect(0, 1.2, W - 0.6, 17), { from: 10.7, to: 11.3, bottom: true });
    kit.near("floodStoneDim").walls(rect(0, 1.2, W - 0.8, 16.8), { from: 11.3, to: 11.75 });
    kit
      .both("floodCream")
      .walls(rect(0, 1.2, W + 0.4, 18), { from: 11.75, to: 12.2, bottom: true });
    const gable: P2[] = [
      [-W / 2 - 0.2, 12.2],
      [W / 2 + 0.2, 12.2],
      [0, 14.6],
    ];
    for (const z of [-7.5, 9.9]) {
      kit.both("floodStoneMid").plate(gable, [], [0, 0, z], [1, 0, 0], [0, 1, 0], 0.5);
      for (const side of [-1, 1])
        kit.near("floodCream").bar([side * (W / 2 + 0.3), 12.3, z], [0, 14.75, z], 0.8, 0.35, true);
    }
    for (const side of [-1, 1])
      kit.both("clayRoof").facing(
        [
          [side * (W / 2 + 0.4), 12.2, -7.8],
          [side * (W / 2 + 0.4), 12.2, 10.2],
          [0, 14.8, 10.2],
          [0, 14.8, -7.8],
        ],
        [side, 3, 0],
      );
    for (const x of xs) kit.far("floodCream").box([x, 7, -6.8], [0.9, 7.4, 0.9], false);
  },
};

export const TEMPLES: readonly Model[] = [round, portunus];
