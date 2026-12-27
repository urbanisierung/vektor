/** Notre-Dame: two towers of 69 m, the roof and the spire as they stand again since 2024, buttresses that fly. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { arch, type P2, rect, type V3 } from "@vektor/shell/shape";

/** Pointed: `w` wide, from `foot` to `top`. */
const pointed = (x: number, foot: number, w: number, top: number): P2[] =>
  arch(x, foot, w, top - w * 0.75, top, 6);
const disc = (x: number, y: number, r: number, n = 24): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

export const notreDame: Model = {
  id: "notre-dame",
  marks: [8],
  at: [2032.5, 29.6, 967],
  bearing: 294.8,
  far: 900,
  build(kit) {
    const stone = kit.both("floodStone");
    const pale = kit.near("floodCream");
    const mid = kit.near("floodStoneMid");
    const glass = kit.near("warmWindow");
    // The west front stands at z -66, the towers behind it.
    const [front, tower] = [-67, 14];
    const cx = 13.4;
    const doors = [-13.2, 0, 13.2];
    stone.plate(
      [
        [-20.5, 0],
        [20.5, 0],
        [20.5, 45],
        [-20.5, 45],
      ],
      [
        ...doors.map((x) => pointed(x, 0.01, x ? 6.4 : 7.4, x ? 11.5 : 13)),
        disc(0, 27, 5.6),
        pointed(-15.6, 22, 3.4, 33),
        pointed(-11.2, 22, 3.4, 33),
        pointed(11.2, 22, 3.4, 33),
        pointed(15.6, 22, 3.4, 33),
      ],
      [0, 0, front + 1.2],
      [-1, 0, 0],
      [0, 1, 0],
      2.4,
    );
    glass.box([0, 25, front + 2.6], [38, 24, 0.2]);
    kit.near("wood").box([0, 5, front + 2.4], [36, 12, 0.2]);
    // Portals step back in rings.
    for (const x of doors)
      for (let k = 0; k < 3; k++) {
        const w = (x ? 6.4 : 7.4) + k * 0.9;
        const ring = pointed(x, 0, w, (x ? 11.5 : 13) + k * 0.8);
        for (let i = 1; i < ring.length; i++)
          pale.bar(
            [ring[i - 1]![0], ring[i - 1]![1], front - 0.1 - k * 0.25],
            [ring[i]![0], ring[i]![1], front - 0.1 - k * 0.25],
            0.35,
            0.35,
          );
      }
    // Tracery of the rose.
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const p = (r: number): V3 => [Math.cos(a) * r, 27 + Math.sin(a) * r, front + 1.4];
      pale.bar(p(1), p(5.6), 0.16);
      const b = ((i + 1) / 24) * Math.PI * 2;
      for (const r of [1, 3.2, 5.6, 6.2])
        pale.bar(
          p(r),
          [Math.cos(b) * r, 27 + Math.sin(b) * r, front + 1.4 - (r > 6 ? 1.5 : 0)],
          0.2,
        );
    }
    // The gallery of kings, the open gallery between the towers.
    for (const y of [14.6, 19.4]) pale.box([0, y, front - 0.3], [41.6, 0.6, 1.4]);
    for (let i = 0; i < 28; i++) {
      const x = -19.6 + i * 1.452;
      mid.lathe(
        [x, 15, front - 0.3],
        [
          [0, 0.4],
          [1.5, 0.42],
          [2.6, 0.5],
          [2.9, 0.2],
          [3.4, 0.28],
          [3.8, 0],
        ],
        6,
      );
    }
    for (const y of [34.6, 44.8]) pale.box([0, y, front + 0.2], [42, 0.7, 2]);
    for (let i = 0; i < 24; i++) {
      const x = -20 + i * 1.74;
      pale.box([x, 39.6, front - 0.2], [0.26, 9.4, 0.26], false);
    }
    // Four buttresses run up the front.
    for (const x of [-20.2, -6.7, 6.7, 20.2]) stone.box([x, 22.4, front - 0.4], [2.6, 44.8, 2.6]);
    for (const side of [-1, 1]) {
      const x = side * cx;
      const z = front + tower / 2;
      stone.walls(rect(x, z, tower, tower), { from: 0, to: 45 });
      // The bell storey: two tall openings on each side.
      for (const [u, at] of [
        [
          [1, 0, 0],
          [x, 0, z - tower / 2 + 0.7],
        ],
        [
          [1, 0, 0],
          [x, 0, z + tower / 2 - 0.7],
        ],
        [
          [0, 0, 1],
          [x - tower / 2 + 0.7, 0, z],
        ],
        [
          [0, 0, 1],
          [x + tower / 2 - 0.7, 0, z],
        ],
      ] as const)
        stone.plate(
          [
            [-tower / 2, 45],
            [tower / 2, 45],
            [tower / 2, 66.6],
            [-tower / 2, 66.6],
          ],
          [pointed(-2.6, 46.6, 3, 63.4), pointed(2.6, 46.6, 3, 63.4)],
          at,
          u,
          [0, 1, 0],
          1.4,
        );
      kit.near("lampWarm").box([x, 47, z], [3, 0.4, 3]);
      kit.near("floodStoneDim").box([x, 55, z], [6, 17, 6]);
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const)
        stone.box([x + dx * 6.6, 56, z + dz * 6.6], [2.4, 23, 2.4]);
      kit.both("floodCream").walls(rect(x, z, 15.6, 15.6), { from: 66.4, to: 67.4, bottom: true });
      for (let i = 0; i < 12; i++)
        for (const s of [-1, 1]) {
          pale.box([x - 7.2 + i * 1.31, 68.2, z + s * 7.4], [0.3, 1.6, 0.3]);
          pale.box([x + s * 7.4, 68.2, z - 7.2 + i * 1.31], [0.3, 1.6, 0.3]);
        }
      kit.near("slate").walls(rect(x, z, 14, 14), { from: 67, to: 67.6 });
    }
    // Nave, choir and transept: high walls with windows, a steep roof of lead.
    const wall = 33;
    const ridge = 44.4;
    const roof = (z0: number, z1: number, halfWide: number): void => {
      const lead = kit.both("slate");
      for (const s of [-1, 1])
        lead.facing(
          [
            [s * halfWide, wall, z0],
            [s * halfWide, wall, z1],
            [0, ridge, z1],
            [0, ridge, z0],
          ],
          [s, 1, 0],
        );
    };
    stone.walls(rect(0, -3, 14, 100), { from: 0, to: wall });
    roof(-53, 47, 7.6);
    // The apse is round.
    stone.lathe(
      [0, 0, 47],
      [
        [0, 7],
        [wall, 7],
      ],
      16,
    );
    kit.both("slate").lathe(
      [0, wall, 47],
      [
        [0, 7.6],
        [ridge - wall, 0],
      ],
      16,
    );
    // The transept with a gable and a rose at both ends.
    stone.walls(rect(0, 0, 48, 13), { from: 0, to: wall });
    for (const s of [-1, 1]) {
      kit.both("slate").facing(
        [
          [-23.4, wall, s * 7],
          [23.4, wall, s * 7],
          [23.4, ridge, 0],
          [-23.4, ridge, 0],
        ],
        [0, 1, s],
      );
      stone.plate(
        [
          [-6.5, 0],
          [6.5, 0],
          [6.5, wall],
          [0, ridge + 1.4],
          [-6.5, wall],
        ],
        [disc(0, 21, 5.6), pointed(0, 0.01, 4, 8)],
        [s * 24.4, 0, 0],
        [0, 0, 1],
        [0, 1, 0],
        1.4,
      );
      glass.box([s * 24.05, 18, 0], [0.12, 20, 12]);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const p = (r: number, b = a): V3 => [s * 24.6, 21 + Math.sin(b) * r, Math.cos(b) * r];
        pale.bar(p(0.8), p(5.6), 0.18);
        pale.bar(p(3.2), p(3.2, a + Math.PI / 8), 0.18);
      }
      for (const z of [-7.4, 7.4]) {
        stone.box([s * 24.4, 17.5, z], [2.6, 35, 2.4]);
        kit.near("floodStone").lathe(
          [s * 24.4, 35, z],
          [
            [0, 1],
            [7, 0],
          ],
          4,
        );
      }
      // The aisles, low, with a flat roof.
      kit.both("floodStoneMid").walls(rect(s * 13.6, -30, 13.4, 44), { from: 0, to: 11 });
      kit.both("floodStoneMid").walls(rect(s * 13.6, 26, 13.4, 40), { from: 0, to: 11 });
      kit
        .near("slate")
        .walls(rect(s * 9.6, -30, 6, 44), { from: 11, to: 18, into: rect(s * 7.4, -30, 1.2, 44) });
      kit
        .near("slate")
        .walls(rect(s * 9.6, 26, 6, 40), { from: 11, to: 18, into: rect(s * 7.4, 26, 1.2, 40) });
      const flying = (z: number): void => {
        kit.near("floodStone").box([s * 20.6, 13, z], [2.4, 26, 1.3]);
        kit.near("floodStone").lathe(
          [s * 20.6, 26, z],
          [
            [0, 0.9],
            [4.6, 0],
          ],
          4,
        );
        let before: V3 = [s * 19.6, 19, z];
        for (let k = 1; k <= 6; k++) {
          const u = k / 6;
          const p: V3 = [s * (19.6 - 12.4 * u), 19 + 9.6 * Math.sin((u * Math.PI) / 2), z];
          kit.near("floodStone").bar(before, p, 0.8, 1);
          before = p;
        }
      };
      for (let z = -48; z <= 42; z += 5.6) {
        if (Math.abs(z) < 9) continue;
        flying(z);
        // High windows, those of the chapels below.
        glass.plate(
          pointed(0, 20.5, 2.9, 31.5),
          [],
          [s * 7.08, 0, z + 2.8],
          [0, 0, 1],
          [0, 1, 0],
          0.12,
        );
        glass.plate(
          pointed(0, 2.6, 2.9, 9.4),
          [],
          [s * 20.35, 0, z + 2.8],
          [0, 0, 1],
          [0, 1, 0],
          0.12,
        );
        pale.box([s * 7.2, 26, z + 2.8], [0.14, 10, 0.16]);
      }
      pale.bar([s * 7.3, 33.2, -53], [s * 7.3, 33.2, 47], 0.7, 0.7);
      pale.bar([s * 20.3, 11.2, -52], [s * 20.3, 11.2, 46], 0.5, 0.6);
    }
    // Around the apse the arches fly furthest.
    kit.both("floodStoneMid").lathe(
      [0, 0, 47],
      [
        [0, 19.6],
        [11, 19.6],
        [11.1, 14],
        [17, 7.2],
      ],
      20,
      [0, Math.PI],
    );
    for (let i = 0; i <= 8; i++) {
      const a = (Math.PI * i) / 8;
      const at = (r: number, y: number): V3 => [Math.cos(a) * r, y, 47 + Math.sin(a) * r];
      const foot = at(20.6, 0);
      kit.near("floodStone").box([foot[0], 13, foot[2]], [1.6, 26, 1.6]);
      kit.near("floodStone").lathe(
        [foot[0], 26, foot[2]],
        [
          [0, 0.9],
          [4.6, 0],
        ],
        4,
      );
      let before = at(20, 18);
      for (let k = 1; k <= 6; k++) {
        const u = k / 6;
        const p = at(20 - 12.8 * u, 18 + 10.6 * Math.sin((u * Math.PI) / 2));
        kit.near("floodStone").bar(before, p, 0.8, 1);
        before = p;
      }
      if (i < 8) {
        const b = a + Math.PI / 16;
        const [ux, uz] = [-Math.sin(b), Math.cos(b)];
        glass.plate(
          pointed(0, 20.5, 1.7, 31),
          [],
          [Math.cos(b) * 7.02, 0, 47 + Math.sin(b) * 7.02],
          [ux, 0, uz],
          [0, 1, 0],
          0.12,
        );
      }
    }
    // The spire of lead over oak, the golden cock on it.
    const lead = kit.both("steelSlate");
    lead.lathe(
      [0, 40, 0],
      [
        [0, 4],
        [5, 3.6],
        [5.2, 2.9],
        [14, 2.6],
        [14.3, 3.1],
        [15, 2.1],
      ],
      8,
    );
    lead.lathe(
      [0, 55, 0],
      [
        [0, 2],
        [2, 1.7],
        [36, 0.18],
        [38, 0],
      ],
      8,
    );
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      kit.near("steelSlate").lathe(
        [Math.cos(a) * 2.8, 54, Math.sin(a) * 2.8],
        [
          [0, 0.4],
          [6, 0],
        ],
        4,
      );
      for (let k = 0; k < 12; k++) {
        const r = 1.75 * (1 - k / 13) + 0.16;
        kit
          .near("steelSlate")
          .box([Math.cos(a) * r, 58 + k * 2.4, Math.sin(a) * r], [0.3, 0.4, 0.3]);
      }
    }
    kit.near("floodGold").box([0, 93.6, 0], [0.9, 0.7, 0.2]);
  },
};
