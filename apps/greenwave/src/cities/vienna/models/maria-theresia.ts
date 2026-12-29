/** The monument of Maria Theresa, 1888, 19 m high between the two museums: she on her throne above, four riders around the plinth. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { circle, rect, type V3 } from "@vektor/shell/shape";
import { columns, group } from "@vektor/hudson/landmarks/parts";
import { horse } from "./horse";

export const mariaTheresia: Model = {
  id: "maria-theresia",
  at: [650, 24.3, -167],
  bearing: 230,
  far: 700,
  build(kit) {
    const granite = kit.near("floodGranite");
    for (const [r, from, to] of [
      [12, -0.3, 0.45],
      [11.2, 0.45, 0.9],
      [10.4, 0.9, 1.35],
    ] as const)
      granite.walls(circle(0, 0, r, 24), { from, to });
    kit.both("floodGranite").walls(circle(0, 0, 4.6, 16), { from: 1.35, to: 6.2 });
    granite.walls(circle(0, 0, 5.1, 16), { from: 6.2, to: 6.8, bottom: true });
    // The high middle pedestal with columns at its corners and a figure before each side.
    kit.both("floodGranite").walls(rect(0, 0, 4.4, 4.4), { from: 6.8, to: 12.4 });
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      columns(kit, [[x * 2.45, 6.8, z * 2.45]], 5.6, 0.36, "floodStone", 9);
    for (const [x, z] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ] as const) {
      group(kit, [x * 3.2, 6.8, z * 3.2], [1.2, 3.3, 0.7], 1, "floodCopper");
      group(kit, [x * 4.9, 1.35, z * 4.9], [2.8, 3, 1.2], 3, "floodCopperDim");
    }
    granite.walls(rect(0, 0, 6, 6), { from: 12.4, to: 13.1, bottom: true });
    granite.walls(rect(0, 0, 3.6, 3.6), { from: 13.1, to: 14.4 });
    // The empress: throne, skirts, head and the hand she holds out.
    const bronze = kit.both("floodCopperMid");
    bronze.box([0, 16, 0.75], [2.4, 3.2, 0.5]);
    bronze.lathe(
      [0, 14.4, -0.1],
      [
        [0, 1.5],
        [1, 1.25],
        [1.9, 0.7],
        [2.9, 0.55],
        [3.4, 0.65],
        [3.6, 0.22],
        [3.9, 0.42],
        [4.3, 0.36],
        [4.55, 0],
      ],
      10,
    );
    for (const x of [-1, 1]) {
      kit.near("floodCopperDim").box([x * 1.35, 15.4, 0.2], [0.35, 2, 1.6]);
      kit.near("floodGold").box([x * 1.1, 17.75, 0.75], [0.3, 0.3, 0.3]);
    }
    kit.near("floodCopperMid").bar([0.45, 17.2, -0.2], [1.3, 17.7, -1.2], 0.25, 0.25, true);
    // Four riders on their blocks at the corners.
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const [x, z] = [Math.cos(a) * 8.2, Math.sin(a) * 8.2];
      const at: V3 = [x, 4.6, z];
      // Each looks outwards.
      const yaw = Math.atan2(-x, -z);
      kit.both("floodGranite").walls(circle(x, z, 2.1, 10), { from: 1.35, to: 4.1 });
      granite.walls(circle(x, z, 2.4, 10), { from: 4.1, to: 4.6, bottom: true });
      horse(kit.near("floodCopperMid"), at, yaw, 1.1, { rider: true });
      kit.far("floodCopperDim").box([x, 6.6, z], [1.4, 4, 1.4]);
    }
  },
};
