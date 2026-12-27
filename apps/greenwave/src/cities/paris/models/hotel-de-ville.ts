/** The belfry of the Hôtel de Ville over its front, with the clock and those who sit beside it. The house below is the map's. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { columns, group } from "./parts";

export const hotelDeVille: Model = {
  id: "hotel-de-ville",
  at: [2175.1, 37.9, 614.7],
  bearing: 289.5,
  far: 900,
  build(kit) {
    const stone = kit.both("floodStone");
    // The clock in its gable, over the middle of the front.
    stone.walls(rect(0, -2.6, 9, 3), { from: 15, to: 31 });
    kit.near("floodCream").walls(rect(0, -2.6, 10.2, 3.8), { from: 26, to: 26.8, bottom: true });
    kit.near("floodCream").walls(rect(0, -2.6, 10, 3.6), { from: 30.6, to: 31.4, bottom: true });
    stone.plate(
      [
        [-5, 31],
        [5, 31],
        [0, 35.4],
      ],
      [],
      [0, 0, -2.6],
      [1, 0, 0],
      [0, 1, 0],
      2.6,
    );
    const dial = Array.from({ length: 28 }, (_, i): P2 => {
      const a = (i / 28) * Math.PI * 2;
      return [Math.cos(a) * 1.7, 28.7 + Math.sin(a) * 1.7];
    });
    kit.near("lampWarm").plate(dial, [], [0, 0, -4.2], [1, 0, 0], [0, 1, 0], 0.12);
    kit.near("black").bar([0, 28.7, -4.32], [0.1, 30.1, -4.32], 0.12, 0.05, true);
    kit.near("black").bar([0, 28.7, -4.32], [-0.9, 28.2, -4.32], 0.16, 0.05, true);
    for (const x of [-6.4, 6.4]) group(kit, [x, 26.8, -2.8], [3, 3.4, 1.6], 2, "floodStone");
    // Knights of bronze on the roof, the belfry of two open storeys between them.
    for (const x of [-9, 9]) group(kit, [x, 33.5, 0], [1, 3, 0.8], 1, "floodGold");
    stone.walls(rect(0, 0.6, 6, 5), { from: 30, to: 38 });
    const storey = (y: number, r: number, high: number): void => {
      const feet = Array.from({ length: 8 }, (_, i): V3 => {
        const a = ((i + 0.5) / 8) * Math.PI * 2;
        return [Math.cos(a) * r, y, 0.6 + Math.sin(a) * r];
      });
      columns(kit, feet, high, 0.32, "floodCream", 8);
      kit.near("lampWarm").lathe(
        [0, y, 0.6],
        [
          [0, r * 0.4],
          [high * 0.8, r * 0.4],
        ],
        8,
      );
      kit.both("floodCream").lathe(
        [0, y + high, 0.6],
        [
          [0, r * 0.9],
          [0.1, r + 0.7],
          [0.6, r + 0.7],
          [0.7, r * 0.8],
        ],
        16,
      );
    };
    storey(38, 2.3, 4.6);
    storey(43.4, 1.7, 3);
    kit.both("slate").lathe(
      [0, 47, 0.6],
      [
        [0, 2.1],
        [0.9, 1.9],
        [1.9, 1],
        [2.3, 0.5],
        [6.4, 0.06],
      ],
      12,
    );
    kit.near("floodGold").lathe(
      [0, 53.2, 0.6],
      [
        [0, 0.1],
        [0.3, 0.32],
        [0.6, 0],
      ],
      8,
    );
  },
};
