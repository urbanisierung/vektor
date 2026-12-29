/** The Outer Castle Gate, 1824: five passages between Doric columns under a heavy attic 14.5 m high, a lower wing on each side, 74 m in all. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { columns } from "@vektor/hudson/landmarks/parts";

/** The axis and the middle of the depth. */
const [X, Z] = [1.15, -6.4];
const HALF = 14.25;
/** The faces of the gate's walls; its columns stand before them. */
const [FRONT, BACK] = [-13.6, 0.8];
const PASSAGES: readonly (readonly [x: number, w: number, high: number])[] = [
  [-10.1, 3.2, 6.6],
  [-5.1, 3.4, 7],
  [0, 4.4, 7.8],
  [5.1, 3.4, 7],
  [10.1, 3.2, 6.6],
];
const COLUMNS = [-12.6, -7.6, -2.75, 2.75, 7.6, 12.6];

export const burgtor: Model = {
  id: "burgtor",
  marks: [6],
  at: [799, 22.7, -298],
  bearing: 228,
  far: 900,
  build(kit) {
    const pale = kit.near("floodCream");
    const stone = kit.near("floodStone");
    const dark = kit.near("floodStoneDim");
    // The gate: a plate as deep as the house, with the five ways through it.
    const hole = (x: number, w: number, high: number): P2[] => [
      [X + x - w / 2, 0.02],
      [X + x + w / 2, 0.02],
      [X + x + w / 2, high],
      [X + x - w / 2, high],
    ];
    kit.both("floodStoneMid").plate(
      [
        [X - HALF, 0],
        [X + HALF, 0],
        [X + HALF, 9],
        [X - HALF, 9],
      ],
      PASSAGES.map(([x, w, high]) => hole(x, w, high)),
      [0, 0, (FRONT + BACK) / 2],
      [1, 0, 0],
      [0, 1, 0],
      BACK - FRONT,
    );
    for (const [x, w, high] of PASSAGES) {
      // Lanterns in the ways, a lintel over each.
      for (const z of [-10, -2.8]) {
        kit.near("lampWarm").box([X + x, high - 0.5, z], [0.5, 0.45, 0.5]);
        kit.near("black").bar([X + x, high, z], [X + x, high - 0.3, z], 0.08);
      }
      for (const z of [FRONT - 0.1, BACK + 0.1])
        pale.box([X + x, high + 0.3, z], [w + 0.7, 0.5, 0.3]);
    }
    for (const [z, out] of [
      [FRONT, -1],
      [BACK, 1],
    ] as const) {
      columns(
        kit,
        COLUMNS.map((x): V3 => [X + x, 0.5, z + out * 0.95]),
        8.3,
        0.68,
        "floodCream",
        12,
      );
      for (const x of COLUMNS) stone.box([X + x, 0.25, z + out * 0.95], [1.9, 0.5, 1.9]);
      for (const side of [-1, 1])
        stone.box([X + side * (HALF - 0.3), 4.5, z + out * 0.3], [1, 9, 0.6]);
    }
    // Architrave, frieze with its triglyphs, the cornice that juts out.
    const around = (w: number, d: number): P2[] => rect(X, Z, w, d);
    kit.both("floodStone").walls(around(28.8, 17.9), { from: 8.8, to: 10.3, bottom: true });
    for (let x = -13.75; x <= 14; x += 1.25)
      for (const side of [-1, 1]) pale.box([X + x, 9.85, Z + side * 9.02], [0.5, 0.85, 0.14]);
    for (let z = -7.5; z <= 8; z += 1.25)
      for (const side of [-1, 1]) pale.box([X + side * 14.47, 9.85, Z + z], [0.14, 0.85, 0.5]);
    pale.walls(around(29.8, 18.9), { from: 10.3, to: 10.85, bottom: true });
    // The attic with its panels, between them wreaths of gilded laurel.
    kit.both("floodStone").walls(around(28, 16.4), { from: 10.85, to: 13.8 });
    kit.both("floodCream").walls(around(29, 17.4), { from: 13.8, to: 14.2, bottom: true });
    kit.near("floodStoneMid").walls(around(27, 15.4), { from: 14.2, to: 14.5 });
    for (const side of [-1, 1]) {
      const face = Z + side * 8.2;
      dark.box([X, 12.3, face + side * 0.03], [13, 1.9, 0.06]);
      pale.box([X, 13.4, face + side * 0.08], [13.6, 0.18, 0.16]);
      for (let i = 0; i < 21; i++)
        stone.box([X - 6 + i * 0.6, 12.3, face + side * 0.1], [0.22, 1.2, 0.1]);
      for (const x of [-11.2, -8.4, 8.4, 11.2]) {
        const ring = Array.from({ length: 11 }, (_, i): V3 => {
          const a = (i / 10) * Math.PI * 2;
          return [X + x + Math.cos(a) * 0.85, 12.3 + Math.sin(a) * 0.85, face + side * 0.12];
        });
        kit.near("floodGold").bars(ring, 0.16);
      }
    }

    // The wings: a little lower and behind the gate, with pilasters and tall windows.
    for (const [from, to] of [
      [-35.9, -13.1],
      [15.4, 38],
    ] as const) {
      const [mid, w] = [(from + to) / 2, to - from];
      kit.both("floodStoneMid").walls(rect(mid, Z, w, 16.6), { from: 0, to: 9.8 });
      stone.walls(rect(mid, Z, w + 0.4, 17), { from: 0, to: 1.2 });
      pale.walls(rect(mid, Z, w + 1, 17.6), { from: 9.4, to: 10.2, bottom: true });
      kit.both("floodStone").walls(rect(mid, Z, w - 0.6, 16), { from: 10.2, to: 11.2 });
      pale.walls(rect(mid, Z, w - 0.2, 16.4), { from: 11.2, to: 11.5, bottom: true });
      for (const side of [-1, 1]) {
        const face = Z + side * 8.3;
        for (let i = 0; i <= 5; i++) {
          const x = from + 0.6 + (i * (w - 1.2)) / 5;
          pale.box([x, 5.3, face + side * 0.2], [1, 8.2, 0.4]);
          stone.box([x, 9.15, face + side * 0.25], [1.4, 0.45, 0.5]);
          if (i === 5) continue;
          const c = x + (w - 1.2) / 10;
          kit.near("black").box([c, 4.2, face + side * 0.03], [2, 4.6, 0.06]);
          kit.near("roomWarm").box([c, 4.2, face + side * 0.07], [0.12, 4.4, 0.02]);
          pale.box([c, 6.75, face + side * 0.12], [2.6, 0.4, 0.24]);
          dark.box([c, 7.9, face + side * 0.04], [2.2, 0.9, 0.08]);
        }
      }
    }
    // Behind: two low open halls.
    for (const [from, to, z] of [
      [-36, -13.2, 9],
      [15.2, 38, 9.4],
    ] as const) {
      const [mid, w] = [(from + to) / 2, to - from];
      pale.walls(rect(mid, (1.9 + z + 0.4) / 2, w, z + 0.4 - 1.9), {
        from: 3.3,
        to: 3.9,
        bottom: true,
      });
      columns(
        kit,
        Array.from({ length: 6 }, (_, i): V3 => [from + 0.7 + (i * (w - 1.4)) / 5, 0, z - 0.3]),
        3.3,
        0.32,
        "floodStone",
        10,
      );
    }
    for (const [from, to] of [
      [-35.9, -13.1],
      [15.4, 38],
    ] as const)
      kit.far("floodStone").box([(from + to) / 2, 5.6, Z], [to - from, 11.2, 16.6], false);
  },
};
