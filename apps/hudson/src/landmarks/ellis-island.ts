/**
 * Ellis Island's main building, 1900: red brick trimmed with limestone, a great hall with three tall arched windows to both sides,
 * four towers with copper domes around it and a lower wing to each side.
 */
import type { Kit, Model } from "./kit/model";
import { arch, circle, type P2, rect, type V3 } from "./kit/shape";

/** A block of brick on a base of limestone, under a cornice and a parapet. */
function block(kit: Kit, x: number, z: number, w: number, d: number, high: number): void {
  kit.both("floodStoneDim").walls(rect(x, z, w + 0.4, d + 0.4), { from: -3, to: 4 });
  kit.both("brickRed").walls(rect(x, z, w, d), { from: 4, to: high, top: false });
  kit.both("floodStoneDim").walls(rect(x, z, w + 1.4, d + 1.4), {
    from: high,
    to: high + 0.9,
    bottom: true,
  });
  kit.near("brickRed").walls(rect(x, z, w - 0.3, d - 0.3), {
    from: high + 0.9,
    to: high + 2,
    top: false,
  });
  kit.near("floodStoneDim").walls(rect(x, z, w, d), {
    from: high + 2,
    to: high + 2.4,
    bottom: true,
  });
  kit.far("brickRed").walls(rect(x, z, w - 0.3, d - 0.3), { from: high + 0.9, to: high + 2.4 });
  kit.near("roof").flat(rect(x, z, w - 0.6, d - 0.6), high + 2.5);
  kit.near("floodStoneDim").walls(rect(x, z, w + 0.5, d + 0.5), {
    from: 8.2,
    to: 8.8,
    top: true,
    bottom: true,
  });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      kit
        .near("floodStoneDim")
        .walls(rect(x + sx * (w / 2 - 0.55), z + sz * (d / 2 - 0.55), 1.4, 1.4), {
          from: 4,
          to: high,
          top: false,
        });
}

/** A tall round-headed window on a wall at `z` that looks to `out` (-1: the front). */
function tallWindow(kit: Kit, x: number, z: number, out: number, w: number, foot: number): void {
  const spring = foot + 7;
  const face = (p: readonly P2[], proud: number): V3[] =>
    p.map(([a, b]) => [a, b, z + out * proud]);
  kit
    .near("warmWindow")
    .facing(face(arch(x, foot, w, spring, spring + w / 2, 7), 0.12), [0, 0, out]);
  kit.far("warmWindow").facing(face(rect(x, foot + 5, w, 10), 0.12), [0, 0, out]);
  const rim = face(arch(x, foot, w + 1, spring, spring + w / 2 + 0.5, 7), 0.3);
  kit.near("floodStoneDim").bars(rim, 0.7, 0.9);
  kit.near("floodStoneDim").box([x, foot - 0.4, z + out * 0.35], [w + 2, 0.8, 0.9]);
  for (const dx of [-w / 6, w / 6])
    kit.near("lineDark").line(
      [
        [x + dx, foot, z + out * 0.25],
        [x + dx, spring + w / 2 - 0.3, z + out * 0.25],
      ],
      0.14,
    );
  kit.near("lineDark").line(
    [
      [x - w / 2, spring, z + out * 0.25],
      [x + w / 2, spring, z + out * 0.25],
    ],
    0.16,
  );
}

function tower(kit: Kit, x: number, z: number): void {
  const half = 3.9;
  kit.both("floodStoneDim").walls(rect(x, z, 8.2, 8.2), { from: -3, to: 4 });
  kit.both("brickRed").walls(rect(x, z, half * 2, half * 2), { from: 4, to: 28, top: false });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      kit
        .near("floodStoneDim")
        .walls(rect(x + sx * (half - 0.45), z + sz * (half - 0.45), 1.3, 1.3), {
          from: 4,
          to: 28,
          top: false,
        });
  for (const [y0, y1, grow] of [
    [21.5, 22.4, 0.45],
    [28, 28.9, 0.5],
    [28.9, 29.8, 0.9],
  ] as const)
    kit.both("floodStoneDim").walls(rect(x, z, half * 2 + grow * 2, half * 2 + grow * 2), {
      from: y0,
      to: y1,
      bottom: true,
    });
  // Little turrets of stone at the corners, each with its cap.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const at: V3 = [x + sx * (half - 0.1), 0, z + sz * (half - 0.1)];
      kit.near("floodStoneDim").lathe(
        at,
        [
          [29.8, 0.8],
          [31.6, 0.75],
        ],
        8,
      );
      kit.near("copper").lathe(
        at,
        [
          [31.6, 0.95],
          [32.3, 0.7],
          [33.4, 0.05],
        ],
        8,
      );
    }
  // The octagon with its round windows, the dome, the lantern and the spire.
  kit.both("floodStoneDim").walls(circle(x, z, 3.5, 8, Math.PI / 8), { from: 29.8, to: 33.6 });
  for (const s of [-1, 1]) {
    kit.near("warmWindow").facing(
      circle(x, 31.8, 0.9, 10).map(([a, y]): V3 => [a, y, z + s * 3.3]),
      [0, 0, s],
    );
    kit.near("warmWindow").facing(
      circle(z, 31.8, 0.9, 10).map(([a, y]): V3 => [x + s * 3.3, y, a]),
      [s, 0, 0],
    );
  }
  kit.near("floodStoneDim").walls(circle(x, z, 3.9, 8, Math.PI / 8), {
    from: 33.6,
    to: 34.2,
    bottom: true,
  });
  const dome: P2[] = [
    [34.2, 3.5],
    [35.2, 3.75],
    [36.6, 3.5],
    [38, 2.7],
    [39, 1.6],
    [39.4, 1.2],
  ];
  kit.near("copper").lathe([x, 0, z], dome, 16);
  kit.far("copper").lathe([x, 0, z], [dome[0]!, dome[2]!, dome[5]!], 8);
  kit.both("copper").lathe(
    [x, 0, z],
    [
      [39.4, 1.2],
      [40.8, 1.1],
      [41.3, 1.45],
      [42.3, 0.8],
      [44, 0.15],
      [46, 0.05],
    ],
    8,
  );
  kit.near("gold").lathe(
    [x, 0, z],
    [
      [45.6, 0.05],
      [46, 0.4],
      [46.4, 0.05],
    ],
    8,
  );
}

export const ellisIsland: Model = {
  id: "ellis-island",
  marks: [45],
  at: [-5865, 3.5, 3430],
  bearing: 225,
  build(kit) {
    // The wings.
    for (const s of [-1, 1]) {
      block(kit, s * 39, 0, 40, 50, 14);
      // Their end pavilions rise a little, under roofs of their own.
      for (const z of [-19, 19]) {
        const x = s * 53.5;
        kit.both("brickRed").walls(rect(x, z, 11.6, 12.6), { from: 16, to: 18.4, top: false });
        kit.both("floodStoneDim").walls(rect(x, z, 12.6, 13.6), {
          from: 18.4,
          to: 19.1,
          bottom: true,
        });
        kit.both("steelRed").walls(rect(x, z, 11.8, 12.8), {
          from: 19.1,
          to: 22.6,
          into: rect(x, z, 2, 3),
        });
      }
      for (const [x, z, w, d] of [
        [31, -8, 8, 12],
        [42, 9, 10, 6],
        [34, 14, 5, 5],
      ] as const)
        kit.near("roofPale").box([s * x, 17, z], [w, 1.2, d]);
    }
    // The great hall: higher, with a hipped roof of red tiles.
    kit.both("floodStoneDim").walls(rect(0, 11, 37.6, 60.4), { from: -3, to: 4 });
    kit.both("brickRed").walls(rect(0, 11, 37.2, 60), { from: 4, to: 21, top: false });
    kit.both("floodStoneDim").walls(rect(0, 11, 38.8, 61.6), { from: 21, to: 22.2, bottom: true });
    kit.both("steelRed").walls(rect(0, 11, 37, 59.8), {
      from: 22.2,
      to: 29,
      into: rect(0, 11, 9, 34),
    });
    kit.near("copper").walls(rect(0, 11, 6, 30), {
      from: 29,
      to: 30.6,
      into: rect(0, 11, 1.4, 27),
    });
    for (const [z, out] of [
      [-19, -1],
      [41, 1],
    ] as const) {
      for (const x of [-9.6, 0, 9.6]) tallWindow(kit, x, z, out, 7, 8.4);
      for (const x of [-14.6, -4.8, 4.8, 14.6])
        kit.near("floodStoneDim").box([x, 12.5, z + out * 0.2], [1.2, 17, 0.8]);
      // Doors below, and a gable of stone over the middle window.
      for (const x of [-9.6, 0, 9.6])
        kit.near("black").box([x, 2.4, z + out * 0.4], [3.4, 4.4, 0.3]);
      kit.near("floodStoneDim").plate(
        [
          [-7, 22.2],
          [7, 22.2],
          [3.2, 24.6],
          [0, 25.6],
          [-3.2, 24.6],
        ],
        [],
        [0, 0, z + out * 0.3],
        [1, 0, 0],
        [0, 1, 0],
        0.9,
      );
    }
    for (const x of [-19.3, 19.3]) for (const z of [-19, 38]) tower(kit, x, z);
    // The canopy to the ferry.
    kit.near("copper").box([0, 5, -23], [12, 0.4, 7]);
    for (const x of [-5.6, -2, 2, 5.6])
      kit.near("lineDark").line(
        [
          [x, -1, -26],
          [x, 4.8, -26],
        ],
        0.18,
      );
  },
};
