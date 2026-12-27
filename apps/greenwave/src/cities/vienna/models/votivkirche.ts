/** Votivkirche (Heinrich von Ferstel, 1879): twin openwork spires of 99 m, three portals, the rose in its gable. Nave and flèche are the map's. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { around, disc, FACE_X, FACE_Y, figure, openSpire, pinnacle, pointed } from "./north-parts";

/** A lit pointed opening with frame and gable on a face that looks to the quarter turn, `away` from the tower's middle. */
function lancet(
  kit: Kit,
  [x, z]: readonly [number, number],
  quarter: number,
  away: number,
  [foot, w, top]: V3,
): void {
  const yaw = (quarter * Math.PI) / 2;
  const glass = kit.near("warmWindow").place([x, 0, z], yaw);
  const frame = kit.near("floodCream").place([x, 0, z], yaw);
  const ring = pointed(0, foot, w, top);
  glass.plate(ring, [], [0, 0, -away - 0.05], FACE_X, FACE_Y, 0.1);
  const f = -away - 0.22;
  for (let i = 1; i < ring.length; i++)
    frame.bar([ring[i - 1]![0], ring[i - 1]![1], f], [ring[i]![0], ring[i]![1], f], 0.26, 0.26);
  frame.bar([0, foot, f], [0, top - 0.3, f], 0.14, 0.14);
  const spring = top - w * 0.8;
  frame.bar([-w * 0.75, spring, f - 0.1], [0, top + w * 1.1, f - 0.1], 0.24, 0.24);
  frame.bar([0, top + w * 1.1, f - 0.1], [w * 0.75, spring, f - 0.1], 0.24, 0.24);
  glass.place();
  frame.place();
}

function tower(kit: Kit, x: number): void {
  const z = -0.25;
  const stone = kit.both("floodStone");
  stone.walls(rect(x, z, 10.2, 11.6), { from: 0, to: 28 });
  stone.walls(rect(x, z, 8.4, 9.4), { from: 28, to: 49 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      // Buttresses that step back, a pinnacle on each step.
      kit.near("floodCream").walls(rect(x + sx * 5, z + sz * 5.7, 1.4, 1.4), { from: 0, to: 27 });
      pinnacle(kit, [x + sx * 5, 27, z + sz * 5.7], 9, 0.75, "floodCream");
      kit
        .near("floodCream")
        .walls(rect(x + sx * 4.2, z + sz * 4.7, 1.1, 1.1), { from: 28, to: 49 });
      pinnacle(kit, [x + sx * 4.1, 49, z + sz * 4.6], 12, 0.85, "floodCream");
      kit.far("floodStone").lathe(
        [x + sx * 4.1, 49, z + sz * 4.6],
        [
          [0, 0.8],
          [12, 0],
        ],
        4,
      );
    }
  for (const y of [15, 28, 38, 49])
    kit.near("floodStoneMid").walls(rect(x, z, y < 29 ? 10.9 : 9.1, y < 29 ? 12.3 : 10.1), {
      from: y - 0.3,
      to: y + 0.3,
      bottom: true,
    });
  for (const q of [0, 1, 2, 3]) {
    const side = q % 2 === 1;
    // The inner faces are against the nave below its roof.
    const inner = q === (x < 0 ? 3 : 1);
    if (!inner) lancet(kit, [x, z], q, side ? 5.1 : 5.8, [17, 2.6, 25]);
    lancet(kit, [x, z], q, side ? 4.2 : 4.7, [39.5, 3, 47]);
  }
  // The octagon and its tall open windows.
  stone.lathe(
    [x, 49, z],
    [
      [0, 3.9],
      [17, 3.6],
      [17.3, 4.1],
      [17.8, 3.4],
    ],
    8,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const glass = kit.near("warmWindow").place([x, 0, z], -a - Math.PI / 2);
    glass.plate(pointed(0, 51, 1.7, 63.5), [], [0, 0, -3.62], FACE_X, FACE_Y, 0.1);
    glass.place();
    const d = a + Math.PI / 8;
    const [c, s] = [Math.cos(d), Math.sin(d)];
    kit.near("floodCream").bar([x + c * 4, 49, z + s * 4], [x + c * 3.7, 66, z + s * 3.7], 0.45);
    pinnacle(kit, [x + c * 3.7, 66, z + s * 3.7], 6.5, 0.45, "floodCream");
    const [m, n] = [Math.cos(a) * 3.55, Math.sin(a) * 3.55];
    const [u, v] = [Math.sin(a) * 1.3, -Math.cos(a) * 1.3];
    for (const k of [-1, 1])
      kit
        .near("floodCream")
        .bar([x + m + u * k, 64.5, z + n + v * k], [x + m, 70, z + n], 0.24, 0.24);
  }
  openSpire(kit, [x, 66.8, z], 30.4, 3.5, "floodStone", 6);
  kit.both("floodGold").bar([x, 97, z], [x, 99.4, z], 0.16, 0.16, true);
  kit.near("floodGold").bar([x - 0.55, 98.6, z], [x + 0.55, 98.6, z], 0.14, 0.14, true);
}

/** A portal in the porch: rings that step back, its gable above. */
function portal(kit: Kit, x: number, w: number, top: number, peak: number): void {
  const f = -9.2;
  for (let k = 0; k < 3; k++) {
    const ring = pointed(x, 0, w + k * 0.7, top + k * 0.55, 6);
    for (let i = 1; i < ring.length; i++)
      kit
        .near(k % 2 ? "floodStoneMid" : "floodCream")
        .bar(
          [ring[i - 1]![0], ring[i - 1]![1], f - 0.05 - k * 0.22],
          [ring[i]![0], ring[i]![1], f - 0.05 - k * 0.22],
          0.35,
          0.35,
        );
  }
  const half = w / 2 + 1.4;
  const foot = top - w * 0.3;
  for (const s of [-1, 1]) {
    kit.both("floodCream").bar([x + s * half, foot, f - 0.6], [x, peak, f - 0.6], 0.5, 0.5, true);
    pinnacle(kit, [x + s * half, 0, f - 0.3], top + 4, 0.55, "floodStone");
  }
  figure(kit, [x, peak - 0.2, f - 0.6], 1.8, "floodMarble");
  kit
    .near("warmWindow")
    .plate(
      disc(x, top + (peak - top) * 0.35, w * 0.14, 12),
      [],
      [0, 0, f - 0.5],
      FACE_X,
      FACE_Y,
      0.1,
    );
}

export const votivkirche: Model = {
  id: "votivkirche",
  marks: [3],
  at: [560.2, 21.4, -1361.75],
  bearing: 122.4,
  far: 1100,
  build(kit) {
    for (const x of [-10.2, 10.2]) tower(kit, x);
    // The porch with three portals before the towers and the nave.
    kit.both("floodStone").plate(
      [
        [-15, 0],
        [15, 0],
        [15, 12],
        [-15, 12],
      ],
      [
        pointed(0, 0.02, 5, 10.5, 6),
        pointed(-10.2, 0.02, 3.6, 8.5, 6),
        pointed(10.2, 0.02, 3.6, 8.5, 6),
      ],
      [0, 0, -8.8],
      FACE_X,
      FACE_Y,
      0.7,
    );
    for (const x of [-10.2, 0, 10.2])
      kit.near("warmWindow").box([x, 5, -8.3], [x ? 3.6 : 5, 10, 0.06]);
    portal(kit, 0, 5, 10.5, 18.5);
    for (const x of [-10.2, 10.2]) portal(kit, x, 3.6, 8.5, 15);
    kit.both("floodCream").walls(rect(0, -8.8, 30.6, 1.2), { from: 12, to: 12.7, bottom: true });
    for (let i = 0; i < 20; i++)
      pinnacle(kit, [-14.6 + i * 1.537, 12.7, -8.8], 2, 0.24, "floodCream");
    // The gable with the great rose.
    const stone = kit.both("floodStone");
    stone.plate(
      [
        [-5.2, 12],
        [5.2, 12],
        [5.2, 31],
        [0, 43.5],
        [-5.2, 31],
      ],
      [],
      [0, 0, -4.1],
      FACE_X,
      FACE_Y,
      0.5,
    );
    kit.near("warmWindow").plate(disc(0, 23, 3.6, 24), [], [0, 0, -4.42], FACE_X, FACE_Y, 0.08);
    for (let i = 0; i < 24; i++) {
      for (const r of [1.4, 3.7, 4.3])
        kit
          .near("floodCream")
          .bar(around(r, 23, -4.6, i, 24), around(r, 23, -4.6, i + 1, 24), 0.26);
      if (i % 2)
        kit
          .near("floodCream")
          .bar(around(0.3, 23, -4.6, i, 24), around(3.7, 23, -4.6, i, 24), 0.15);
    }
    for (const s of [-1, 1]) {
      kit.both("floodCream").bar([s * 5.6, 30.4, -4.4], [0, 44, -4.4], 0.6, 0.6, true);
      pinnacle(kit, [s * 5, 30, -4.5], 9, 0.55, "floodCream");
    }
    for (let i = -2; i <= 2; i++) figure(kit, [i * 1.7, 30, -4.7], 2.4, "floodMarble");
    kit.near("floodCream").box([0, 29.8, -4.6], [10.4, 0.5, 0.9]);
    pinnacle(kit, [0, 43.5, -4.2], 4.5, 0.5, "floodGold");
  },
};
