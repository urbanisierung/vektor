/** The Place de la Concorde: the obelisk of Luxor with its golden point, two fountains, columns with lanterns. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { columns, group } from "@vektor/hudson/landmarks/parts";

function fountain(kit: Kit, z: number): void {
  const [stone, bronze] = [kit.near("floodGranite"), kit.near("floodCopperDim")];
  const water = kit.near("floodFall");
  kit.both("floodGranite").lathe(
    [0, 0, z],
    [
      [0, 9.4],
      [0.75, 9.4],
      [0.75, 8.7],
      [0.3, 8.7],
    ],
    36,
  );
  water.lathe(
    [0, 0.5, z],
    [
      [0, 8.7],
      [0.02, 0],
    ],
    32,
  );
  stone.lathe(
    [0, 0, z],
    [
      [0.5, 2.4],
      [1.6, 2.2],
      [1.8, 1.6],
    ],
    16,
  );
  bronze.lathe(
    [0, 1.8, z],
    [
      [0, 0.9],
      [2.4, 0.7],
      [2.7, 1.4],
      [3.1, 3.3],
      [3.3, 3.4],
      [3.35, 0.7],
      [5.2, 0.5],
      [5.5, 1],
      [5.8, 2],
      [5.95, 2.05],
      [6, 0.4],
      [7, 0.3],
      [7.4, 0],
    ],
    20,
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const at: V3 = [Math.cos(a) * 1.9, 1.7, z + Math.sin(a) * 1.9];
    group(kit, at, [0.9, 2.4, 0.9], 1, i % 2 ? "floodGold" : "floodCopperDim");
    // Tritons in the basin throw water up to the bowls.
    const out: V3 = [Math.cos(a) * 6.4, 0.5, z + Math.sin(a) * 6.4];
    group(kit, out, [1.2, 1.9, 1], 1, i % 2 ? "floodGold" : "floodCopperDim");
    let before: V3 = [out[0], 1.7, out[2]];
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      const r = 6.4 - 4.2 * t;
      const p: V3 = [Math.cos(a) * r, 1.7 + 6.2 * t - 2.9 * t * t, z + Math.sin(a) * r];
      water.bar(before, p, 0.16, 0.16);
      before = p;
    }
  }
  // What runs over the bowls, in threads.
  for (const [r, from, to] of [
    [3.4, 5.05, 0.6],
    [2.05, 7.7, 5.1],
  ] as const)
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const c: V3 = [Math.cos(a) * r, from, z + Math.sin(a) * r];
      water.bar(c, [Math.cos(a) * (r + 0.22), to, z + Math.sin(a) * (r + 0.22)], 0.07, 0.07);
    }
}

export const concorde: Model = {
  id: "concorde",
  marks: [3],
  at: [-78.3, 35.1, -419.4],
  /** Along the axis through both fountains. */
  bearing: 24.5,
  far: 900,
  build(kit) {
    kit.both("floodGranite").walls(rect(0, 0, 8.4, 8.4), { from: -1, to: 1.2 });
    kit.both("floodGranite").walls(rect(0, 0, 5.2, 5.2), { from: 1.2, to: 2.4 });
    kit
      .both("floodGranite")
      .walls(rect(0, 0, 3.7, 3.7), { from: 2.4, to: 8.2, into: rect(0, 0, 3.4, 3.4) });
    kit.near("floodCream").walls(rect(0, 0, 4.2, 4.2), { from: 8.2, to: 8.8, bottom: true });
    // Gold lines on its pedestal tell how it came here.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        kit.near("floodGold").box([0, 3.6 + i, s * 1.86], [2.2, 0.06, 0.04]);
        kit.near("floodGold").box([s * 1.86, 3.6 + i, 0], [0.04, 0.06, 2.2]);
      }
    }
    const shaft = kit.both("floodCream");
    shaft.walls(rect(0, 0, 2.5, 2.5), { from: 8.8, to: 29.6, into: rect(0, 0, 1.6, 1.6) });
    // Columns of signs, cut into the granite: shadows.
    for (let i = 0; i < 26; i++)
      for (const col of [-1, 0, 1]) {
        const y = 9.8 + i * 0.75;
        const half = 1.25 - ((y - 8.8) / 20.8) * 0.45 + 0.005;
        const w = 0.24 + 0.2 * (((i * 7 + col * 3) % 5) / 5);
        for (const s of [-1, 1]) {
          kit.near("floodGranite").box([col * half * 0.55, y, s * half], [w, 0.42, 0.05]);
          kit.near("floodGranite").box([s * half, y, col * half * 0.55], [0.05, 0.42, w]);
        }
      }
    kit
      .both("floodGold")
      .walls(rect(0, 0, 1.62, 1.62), { from: 29.6, to: 32.6, into: rect(0, 0, 0.02, 0.02) });
    fountain(kit, -62);
    fountain(kit, 62);
    // Columns with ships' bows and two lanterns each, around the middle.
    for (const [x, z] of [
      [-15, -34],
      [15, -34],
      [-15, 34],
      [15, 34],
      [-15, -84],
      [15, -84],
      [-15, 84],
      [15, 84],
    ] as const) {
      kit.near("floodGranite").box([x, 0.7, z], [1.8, 1.6, 1.8]);
      columns(kit, [[x, 1.5, z]], 6.2, 0.42, "floodStoneMid", 10);
      for (const s of [-1, 1]) {
        kit.near("floodGold").bar([x, 4.6, z], [x + s * 1.15, 5, z], 0.2, 0.4, true);
        kit.near("bronzeDark").bar([x, 4.6, z], [x + s * 1.1, 5.3, z], 0.08, 0.08);
        kit.near("lampWarm").lathe(
          [x + s * 1.1, 5.3, z],
          [
            [0, 0.12],
            [0.2, 0.26],
            [0.75, 0.3],
            [0.9, 0],
          ],
          8,
        );
      }
      kit.near("floodGold").lathe(
        [x, 7.7, z],
        [
          [0, 0.3],
          [0.5, 0.5],
          [1, 0.25],
          [1.3, 0],
        ],
        8,
      );
    }
  },
};
