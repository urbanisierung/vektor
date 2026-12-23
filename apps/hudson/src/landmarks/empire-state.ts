/**
 * Empire State Building, 1931. Limestone with chrome-nickel mullions; setbacks at the 6th, 21st, 25th, 30th, 72nd, 81st and 86th floor; the
 * mooring mast with its winged buttresses; 381 m to the roof, 443 m with the antenna. Floodlit white from the 72nd floor up.
 */
import type { Kit, Model } from "./kit/model";
import { piers } from "./kit/piers";
import { circle, type Outline, type P2, rank, rect, type V3 } from "./kit/shape";

/** The middle of the shaft and the mast, in z. */
const MID = 2.5;
/** A rectangle from x = -w to w whose middle bays, `n` to each side, lie `deep` back at the front and the rear. */
const notched = (w: number, front: number, back: number, n: number, deep: number): P2[] => [
  [-w, front],
  [-n, front],
  [-n, front + deep],
  [n, front + deep],
  [n, front],
  [w, front],
  [w, back],
  [n, back],
  [n, back - deep],
  [-n, back - deep],
  [-n, back],
  [-w, back],
];
/** Both halves from the right one, front to back. */
const both = (right: readonly P2[]): P2[] => [
  ...right,
  ...right.toReversed().map(([x, z]): P2 => [-x, z]),
];

const TIERS: readonly (readonly [number, number, Outline])[] = [
  [-3, 23, rect(0, 0, 129.4, 59.6)],
  [
    23,
    78,
    both([
      [14, -18],
      [14, -22.5],
      [35.5, -22.5],
      [35.5, -18],
      [47, -18],
      [47, 23],
      [35.5, 23],
      [35.5, 28],
      [14, 28],
      [14, 23],
    ]),
  ],
  [
    78,
    92,
    both([
      [14, -18],
      [14, -22.5],
      [35.5, -22.5],
      [35.5, -4.5],
      [34, -4.5],
      [34, 10],
      [35.5, 10],
      [35.5, 28],
      [14, 28],
      [14, 23],
    ]),
  ],
  [
    92,
    116,
    both([
      [28, -18],
      [28, -12],
      [34, -12],
      [34, 17],
      [28, 17],
      [28, 23],
    ]),
  ],
  [116, 256, notched(28, -18, 23, 9, 6)],
  [256, 291, notched(26, -16, 21, 11, 4)],
  [
    291,
    320,
    both([
      [20.3, -12],
      [22.5, -10],
      [22.5, 15],
      [20.5, 17],
    ]),
  ],
];

function edge(kit: Kit, stuff: "limestone" | "floodWhite", outline: Outline, y: number): void {
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    kit.near(stuff).bar([a[0], y, a[1]], [b[0], y, b[1]], 0.7, 1.6, true);
  });
}

function mast(kit: Kit): void {
  const at = (y: number): V3 => [0, y, MID];
  // Observatory on the 86th floor and the foot of the mast.
  const room = rect(0, MID, 33, 19);
  kit.near("glass").walls(room, { from: 320, to: 325, top: false });
  piers(kit.near("floodWhite"), room, { from: 320, to: 325, every: 2, wide: 0.6, proud: 0.12 });
  kit.both("floodWhite").walls(rect(0, MID, 34, 20), { from: 325, to: 327, bottom: true });
  kit.both("floodWhite").walls(rect(0, MID, 22, 16), { from: 327, to: 333 });
  const rail = rect(0, MID, 44, 28);
  for (let i = 0; i < 4; i++) {
    const [a, b] = [rail[i]!, rail[(i + 1) % 4]!];
    kit.near("lineGrey").line(
      [
        [a[0], 323, a[1]],
        [b[0], 323, b[1]],
      ],
      0.08,
    );
    for (let j = 0; j < 14; j++) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * j) / 14, a[1] + ((b[1] - a[1]) * j) / 14];
      kit.near("lineGrey").line(
        [
          [x, 320, z],
          [x, 323, z],
        ],
        0.05,
        rank(j, 3),
      );
    }
  }

  // The shaft with its tall glass fronts.
  const shaft = rect(0, MID, 11.6, 11.6);
  kit.near("floodWhite").walls(shaft, { from: 333, to: 368 });
  kit.far("floodWhite").walls(rect(0, MID, 13, 13), { from: 333, to: 368 });
  for (let q = 0; q < 4; q++) {
    const yaw = (q * Math.PI) / 2;
    const glass = kit.near("glass").place(at(0), yaw);
    const chrome = kit.near("chrome").place(at(0), yaw);
    glass.face([
      [3.6, 334, -5.9],
      [-3.6, 334, -5.9],
      [-3.6, 363, -5.9],
      [3.6, 363, -5.9],
    ]);
    const lit = kit.near("floodWhite").place(at(0), yaw);
    for (const x of [-3.6, -1.2, 1.2, 3.6]) lit.box([x, 349, -6], [0.5, 30, 0.3]);
    for (const y of [340, 347, 354, 363]) chrome.box([0, y, -6], [7.5, 0.3, 0.2]);
    glass.place();
    chrome.place();
    lit.place();
  }
  // Winged buttresses at the four corners, stepping in as they rise.
  const wing: P2[] = [
    [6, 327],
    [15, 327],
    [15, 337],
    [12.5, 340],
    [12.5, 349],
    [10.5, 352],
    [10.5, 361],
    [8.8, 364],
    [8.8, 369],
    [6, 372],
  ];
  for (let q = 0; q < 4; q++) {
    const a = Math.PI / 4 + (q * Math.PI) / 2;
    const u: V3 = [Math.cos(a), 0, Math.sin(a)];
    kit.near("chrome").plate(wing, [], at(0), u, [0, 1, 0], 2.8);
    kit.far("chrome").plate(
      [
        [6, 327],
        [15, 327],
        [8, 370],
        [6, 370],
      ],
      [],
      at(0),
      u,
      [0, 1, 0],
      2.8,
    );
    for (const [r, y] of [
      [15.2, 337],
      [12.7, 349],
      [10.7, 361],
      [9, 369],
    ] as const)
      kit.both("lineLamp").lamp([u[0] * r, y, MID + u[2] * r], 0.35);
  }

  // The drum of the 102nd floor and the stepped cone.
  kit.near("chrome").lathe(
    at(0),
    [
      [367, 5.5],
      [368, 7.4],
      [369, 7.4],
      [369, 6.4],
    ],
    24,
  );
  kit.near("glass").lathe(
    at(0),
    [
      [369, 6.4],
      [373, 6.4],
    ],
    24,
  );
  kit.near("floodWhite").lathe(
    at(0),
    [
      [373, 6.4],
      [373, 7],
      [374, 7],
      [374.2, 5],
      [376.5, 4.4],
      [376.5, 3.6],
      [379, 3],
      [379, 2.3],
      [381, 2],
      [383, 0],
    ],
    24,
  );
  kit.far("chrome").lathe(
    at(0),
    [
      [368, 7],
      [374, 7],
      [383, 0],
    ],
    8,
  );
  for (const p of circle(0, MID, 7.3, 8)) kit.near("lineLamp").lamp([p[0], 373.6, p[1]], 0.25);

  // Antenna: a tapering lattice with rings of panels.
  const leg = (y: number, i: number): V3 => {
    const w = 1.9 - ((y - 382) / 38) * 1.2;
    const [sx, sz] = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ][i % 4]!;
    return [sx! * w, y, MID + sz! * w];
  };
  for (let i = 0; i < 4; i++) {
    kit.near("lineGrey").line([leg(382, i), leg(420, i)], 0.22);
    for (let y = 382; y < 420; y += 3.8)
      kit
        .near("lineGrey")
        .line([leg(y, i), leg(y + 3.8, i + 1)], 0.1)
        .line([leg(y + 3.8, i), leg(y + 3.8, i + 1)], 0.1);
  }
  for (const [y, w, h] of [
    [386, 4.6, 2.6],
    [395, 4, 4],
    [406, 3, 3],
    [415, 2.4, 2],
  ] as const)
    kit.near("chrome").box([0, y, MID], [w, h, w]);
  kit.near("chrome").box([0, 401, MID], [1.6, 38, 1.6]);
  kit.near("chrome").box([0, 431, MID], [0.8, 22, 0.8]);
  kit.near("lineGrey").line([at(442), at(443.2)], 0.2);
  kit.far("chrome").walls(rect(0, MID, 3, 3), { from: 381, to: 420, into: rect(0, MID, 1.6, 1.6) });
  kit.far("lineGrey").line([at(420), at(443.2)], 0.5);
  for (const y of [391, 420, 443.6]) kit.both("lineLampRed").lamp(at(y), 0.4);
}

export const empireState: Model = {
  id: "empire-state",
  marks: [21],
  at: [-1321, 14.6, -2048],
  bearing: 29,
  far: 2200,
  build(kit) {
    TIERS.forEach(([from, to, outline], i) => {
      kit.both("deco").walls(outline, { from, to, top: false });
      kit.both("roof").flat(outline, to);
      const crown = from >= 256;
      edge(kit, crown ? "floodWhite" : "limestone", outline, to);
      if (i === 0) return;
      if (crown) {
        // Stone piers that are floodlit, the windows dark between them.
        const stone = { from: from + 0.8, to: to - 0.8, proud: 0.2 };
        piers(kit.near("floodWhite"), outline, { ...stone, every: 2, wide: 1.2 });
        piers(kit.far("floodWhite"), outline, { ...stone, every: 4, wide: 2.2 });
        for (const [x, z] of outline) kit.both("lineLamp").lamp([x, to + 1.3, z], 0.35);
      } else
        piers(kit.near("chrome"), outline, {
          from: from + 0.8,
          to: to + 1.4,
          every: 2,
          first: 1,
          wide: 0.22,
          proud: 0.14,
        });
    });
    // Base: shop windows, a band above them, piers, and the tall entrance on Fifth Avenue.
    const base = TIERS[0]![2];
    const low = rect(0, 0, 129.8, 60);
    kit.near("glass").walls(low, { from: 0, to: 5, top: false });
    piers(kit.near("limestone"), base, { from: 0, to: 22, every: 4, wide: 1.1, proud: 0.45 });
    edge(kit, "limestone", base, 5.8);
    kit.near("limestone").box([65.4, 12.5, 0], [1.6, 25, 21]);
    kit.near("glass").box([66.3, 8.5, 0], [0.2, 17, 9]);
    for (const z of [-4.5, -1.5, 1.5, 4.5]) kit.near("chrome").box([66.5, 8.5, z], [0.2, 17, 0.3]);
    kit.near("chrome").box([67, 6, 0], [1.6, 0.6, 11]);
    mast(kit);
  },
};
