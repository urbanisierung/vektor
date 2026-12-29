/** The Arc de Triomphe, 1836: 50 m high, 45 m wide, 22 m deep, under floodlights in the middle of its square. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect } from "@vektor/shell/shape";
import { group, opening } from "@vektor/hudson/landmarks/parts";

const [WIDE, DEEP, HIGH] = [44.8, 22.2, 49.5];
/** Under the attic. */
const CORNICE = 36.2;
/** The small arches go a little way into the wall. */
const NICHE = 2.4;
const front: P2[] = [
  [-WIDE / 2 + NICHE, 0],
  [WIDE / 2 - NICHE, 0],
  [WIDE / 2 - NICHE, CORNICE],
  [-WIDE / 2 + NICHE, CORNICE],
];

export const arc: Model = {
  id: "arc",
  marks: [2],
  at: [-1989.2, 62.3, -1341.3],
  bearing: 115,
  far: 1100,
  build(kit) {
    // The walls are darker than what stands out from them, or one sees no figures from afar.
    const stone = kit.both("floodStoneMid");
    const pale = kit.near("floodStone");
    const mid = kit.both("floodStone");
    // The great vault goes straight through; its ends are the front and the back.
    stone.plate(front, [opening(0, 0.01, 14.6, 29.2, 16)], [0, 0, 0], [1, 0, 0], [0, 1, 0], DEEP);
    // Both ends, each with the smaller arch in it.
    const end: P2[] = [
      [-DEEP / 2, 0],
      [DEEP / 2, 0],
      [DEEP / 2, CORNICE],
      [-DEEP / 2, CORNICE],
    ];
    for (const side of [-1, 1]) {
      const x = side * (WIDE / 2 - NICHE / 2);
      stone.plate(end, [opening(0, 0.01, 8.4, 18.7, 12)], [x, 0, 0], [0, 0, 1], [0, 1, 0], NICHE);
      kit.near("floodStoneDim").box([side * (WIDE / 2 - NICHE - 0.05), 9.5, 0], [0.12, 19, 8.6]);
    }
    // The coffers of the vault, as ribs across it.
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * ((k + 0.5) / 9);
      const [x, y] = [Math.cos(a) * 7.05, 21.9 + Math.sin(a) * 7.05];
      pale.bar([x, y, -DEEP / 2 + 1], [x, y, DEEP / 2 - 1], 0.35, 0.35);
    }
    for (let k = -3; k <= 3; k++)
      for (let i = 0; i < 12; i++) {
        const [a, b] = [(Math.PI * i) / 12, (Math.PI * (i + 1)) / 12];
        pale.bar(
          [Math.cos(a) * 7.05, 21.9 + Math.sin(a) * 7.05, k * 3.2],
          [Math.cos(b) * 7.05, 21.9 + Math.sin(b) * 7.05, k * 3.2],
          0.3,
          0.4,
        );
      }
    // Plinth, the band where the arch springs, the cornice, the attic, its cornice.
    const band = (from: number, to: number, out: number, shape = pale): void => {
      shape.walls(rect(0, 0, WIDE + out * 2, DEEP + out * 2), { from, to, bottom: true });
    };
    for (const side of [-1, 1]) {
      const x = side * (7.3 + (WIDE / 2 - 7.3) / 2);
      for (const z of [-1, 1])
        mid.box([x, 1.1, z * (DEEP / 2 + 0.25)], [WIDE / 2 - 7.6, 2.2, 0.9], false);
      for (const z of [-1, 1]) {
        pale.box([x, 21.4, z * (DEEP / 2 + 0.2)], [WIDE / 2 - 7.6, 0.9, 0.7]);
        // The four groups on their pedestals, a relief over each.
        pale.box([x, 4.2, z * (DEEP / 2 + 1.1)], [9.4, 4.4, 2.4]);
        group(kit, [x, 6.3, z * (DEEP / 2 + 1.2)], [7.6, 11.6, 1.9], 5, "floodCream");
        pale.box([x, 26.2, z * (DEEP / 2 + 0.15)], [10.6, 5.6, 0.5]);
        for (let i = 0; i < 9; i++)
          group(
            kit,
            [x - 4.4 + i * 1.1, 23.8, z * (DEEP / 2 + 0.5)],
            [1, 3.6 + (i % 3) * 0.4, 0.5],
            1,
            "floodCream",
          );
      }
      // Winged figures over the great arch.
      for (const z of [-1, 1])
        mid.plate(
          [
            [side * 1.6, 29.6],
            [side * 7.2, 24.2],
            [side * 6.6, 30.6],
          ],
          [],
          [0, 0, z * (DEEP / 2 + 0.15)],
          [1, 0, 0],
          [0, 1, 0],
          0.4,
        );
    }
    // The keystones.
    for (const z of [-1, 1]) pale.box([0, 30.3, z * (DEEP / 2 + 0.2)], [1.9, 3, 0.8]);
    band(31.4, 31.9, 0.4);
    // The frieze of marching people.
    for (const z of [-1, 1])
      for (let i = 0; i < 52; i++)
        mid.box([-21.6 + i * 0.85, 33 + (i % 3) * 0.06, z * (DEEP / 2 + 0.12)], [0.42, 1.8, 0.4]);
    for (const x of [-1, 1])
      for (let i = 0; i < 25; i++)
        mid.box([x * (WIDE / 2 + 0.12), 33 + (i % 3) * 0.06, -10.3 + i * 0.86], [0.4, 1.8, 0.42]);
    band(34.4, 35.2, 0.7);
    kit
      .both("floodCream")
      .walls(rect(0, 0, WIDE + 3.6, DEEP + 3.6), { from: 35.2, to: 36.4, bottom: true });
    stone.walls(rect(0, 0, WIDE - 1, DEEP - 1), { from: 36.2, to: 47.4 });
    // Thirty shields around the attic, pilasters between them.
    for (const z of [-1, 1])
      for (let i = 0; i < 11; i++) {
        const x = (i - 5) * 4;
        pale.box([x, 41.6, z * (DEEP / 2 - 0.35)], [1, 8.6, 0.5]);
        if (i < 10)
          kit.near("floodCream").plate(
            Array.from({ length: 10 }, (_, k): P2 => [
              x + 2 + Math.cos((k / 10) * Math.PI * 2) * 1.15,
              42 + Math.sin((k / 10) * Math.PI * 2) * 1.5,
            ]),
            [],
            [0, 0, z * (DEEP / 2 - 0.4)],
            [1, 0, 0],
            [0, 1, 0],
            0.3,
          );
      }
    for (const x of [-1, 1])
      for (let i = 0; i < 5; i++)
        pale.box([x * (WIDE / 2 - 0.35), 41.6, (i - 2) * 4.6], [0.5, 8.6, 1]);
    band(47.2, 48.2, 0.6);
    kit.both("floodCream").walls(rect(0, 0, WIDE - 0.4, DEEP - 0.4), { from: 48.2, to: HIGH });
    kit
      .near("roofPale")
      .walls(rect(0, 0, WIDE - 4, DEEP - 4), { from: HIGH - 0.4, to: HIGH + 0.1 });
    // The flame under the vault, and the chains around the square.
    kit.near("lampWarm").lathe(
      [0, 0.2, 0],
      [
        [0, 0.5],
        [0.5, 0.35],
        [1, 0],
      ],
      8,
    );
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      kit.near("floodGranite").lathe(
        [Math.cos(a) * 44, 0, Math.sin(a) * 44],
        [
          [0, 0.32],
          [0.9, 0.24],
          [1.1, 0],
        ],
        6,
      );
    }
  },
};
