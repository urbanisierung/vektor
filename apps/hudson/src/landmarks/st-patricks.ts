/**
 * St Patrick's Cathedral, 1879 and 1888. Neo-gothic in white marble: two spires 100 m high beside the gable with the rose window, a
 * cross-shaped nave with slate roofs, buttresses with pinnacles, and the lower Lady Chapel behind. The spires are floodlit at night.
 */
import type { Kit, Model } from "./kit/model";
import { arch, circle, cut, type P2, rect, type V3 } from "./kit/shape";

/** The axis of the nave, across the model. */
const C = -2.65;
const [AISLE, NAVE] = [19, 9.6];
const [EAVE, RIDGE, LOW] = [30, 42, 17];
const TOWERS = [-14.9, 15] as const;

/** A shaft with a pointed cap. */
function pinnacle(kit: Kit, x: number, z: number, from: number, to: number, w: number): void {
  const stone = kit.near("marble");
  const neck = from + (to - from) * 0.5;
  stone.walls(rect(x, z, w, w), { from, to: neck, top: false });
  stone.walls(rect(x, z, w * 1.3, w * 1.3), { from: neck, to, into: rect(x, z, 0.08, 0.08) });
}

/** A pointed window on a wall that faces `out` along x or z, `at` its middle on the ground. */
function lancet(
  kit: Kit,
  at: P2,
  out: P2,
  w: number,
  foot: number,
  spring: number,
  top: number,
): void {
  const points = arch(0, foot, w, spring, top, 4).map(([a, y]): V3 => [
    at[0] - out[1] * a,
    y,
    at[1] + out[0] * a,
  ]);
  kit.near("warmWindow").facing(points, [out[0], 0, out[1]]);
}

/** Two slopes over a rectangle whose ridge runs along z, or along x. */
function gable(
  kit: Kit,
  [a, b]: P2,
  [c, d]: P2,
  from: number,
  ridge: number,
  alongX = false,
): void {
  const put = (s: number, y: number, t: number): V3 => (alongX ? [t, y, s] : [s, y, t]);
  const mid = (a + b) / 2;
  for (const [edge, side] of [
    [a, -1],
    [b, 1],
  ] as const)
    kit
      .both("roof")
      .facing(
        [put(edge, from, c), put(edge, from, d), put(mid, ridge, d), put(mid, ridge, c)],
        alongX ? [0, 1, side] : [side, 1, 0],
      );
  for (const [end, side] of [
    [c, -1],
    [d, 1],
  ] as const)
    kit
      .both("marble")
      .facing(
        [put(a, from, end), put(b, from, end), put(mid, ridge, end)],
        alongX ? [side, 0, 0] : [0, 0, side],
      );
}

function tower(kit: Kit, x: number): void {
  const z = -36.8;
  const stone = kit.both("floodMarble");
  stone.walls(rect(x, z, 8.4, 8.4), { from: -3, to: 24 });
  stone.walls(rect(x, z, 8, 8), { from: 24, to: 46 });
  for (const y of [15, 24, 35, 46])
    kit.near("floodMarble").walls(rect(x, z, 9.3, 9.3), { from: y - 0.7, to: y, bottom: true });
  // Buttresses at the corners, thinner as they rise.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      kit
        .near("floodMarble")
        .walls(rect(x + sx * 3.9, z + sz * 3.9, 2, 2), { from: -3, to: 24.4, top: true });
      kit.near("floodMarble").walls(rect(x + sx * 3.8, z + sz * 3.8, 1.5, 1.5), {
        from: 24.4,
        to: 46,
      });
      pinnacle(kit, x + sx * 3.7, z + sz * 3.7, 46, 62, 1.5);
      kit.far("floodMarble").walls(rect(x + sx * 3.5, z + sz * 3.5, 1.4, 1.4), {
        from: 46,
        to: 60,
        into: rect(x + sx * 3.5, z + sz * 3.5, 0.1, 0.1),
      });
    }
  for (const out of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const)
    for (const [foot, spring, top, w, off] of [
      [27, 32, 34, 3.4, 4.05],
      [36.5, 42, 44.8, 3.8, 4.05],
    ] as const)
      lancet(kit, [x + out[0] * off, z + out[1] * off], out, w, foot, spring, top);
  lancet(kit, [x, z - 4.25], [0, -1], 3.6, 0, 8, 11.5);
  // The eight-sided lantern and the spire.
  const eight = (r: number): P2[] => circle(x, z, r, 8, Math.PI / 8);
  stone.walls(eight(3.9), { from: 46, to: 58 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const out: P2 = [Math.cos(a), Math.sin(a)];
    lancet(kit, [x + out[0] * 3.65, z + out[1] * 3.65], out, 1.7, 48, 54, 56.5);
    // A small gable over every window.
    const [dx, dz] = [-out[1] * 1.5, out[0] * 1.5];
    const [px, pz] = [x + out[0] * 3.75, z + out[1] * 3.75];
    kit.near("floodMarble").facing(
      [
        [px - dx, 58, pz - dz],
        [px + dx, 58, pz + dz],
        [px, 62.5, pz],
      ],
      [out[0], 0, out[1]],
    );
  }
  stone.walls(eight(4.1), { from: 58, to: 58.8, bottom: true });
  stone.walls(eight(3.6), { from: 58.8, to: 99, into: eight(0.25), top: true });
  for (const y of [69, 80]) {
    const r = 3.6 - ((y - 58.8) / 40.2) * 3.35;
    kit.near("floodMarble").walls(eight(r + 0.3), { from: y, to: y + 0.6, bottom: true });
  }
  kit.near("floodMarble").bar([x, 98.5, z], [x, 101.5, z], 0.25, 0.25, true);
  kit.near("floodMarble").bar([x - 0.8, 100.3, z], [x + 0.8, 100.3, z], 0.25, 0.25, true);
}

/** The west front between the towers. */
function front(kit: Kit): void {
  const [z, w] = [-39.6, 10.4];
  kit.both("floodMarble").walls(rect(C, z + 1, w * 2, 2), { from: -3, to: 31, top: true });
  kit.both("floodMarble").facing(
    [
      [C - w, 31, z],
      [C + w, 31, z],
      [C, 46, z],
    ],
    [0, 0, -1],
  );
  pinnacle(kit, C, z, 44.5, 51, 0.9);
  for (const s of [-1, 1]) pinnacle(kit, C + s * 9.6, z - 0.3, 15, 42, 1.5);
  // The great door under its pointed hood.
  const door = arch(C, 0, 7, 8, 13, 6).map(([x, y]): V3 => [x, y, z - 0.15]);
  kit.near("bronze").facing(door, [0, 0, -1]);
  for (const s of [-1, 1])
    kit.near("floodMarble").bar([C + s * 5.2, 9, z - 0.5], [C, 19.5, z - 0.5], 0.8, 0.8, true);
  // The rose window in its ring.
  const ring = (r: number, out: number): V3[] =>
    circle(C, 25, r, 20).map(([x, y]) => [x, y, z - out]);
  kit.near("warmWindow").facing(ring(4.4, 0.15), [0, 0, -1]);
  kit.near("floodMarble").bars([...ring(4.75, 0.3), ring(4.75, 0.3)[0]!] as V3[], 0.8, 0.8);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 6;
    const [dx, dy] = [Math.cos(a) * 4.4, Math.sin(a) * 4.4];
    kit.near("floodMarble").bar([C - dx, 25 - dy, z - 0.3], [C + dx, 25 + dy, z - 0.3], 0.25);
  }
  lancet(kit, [C, z], [0, -1], 4.5, 33, 36.5, 40.5);
}

/** A side of nave, transept or choir: windows between buttresses with pinnacles. */
function bays(kit: Kit, from: P2, to: P2, out: P2, n: number, high: boolean): void {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const [foot, spring, top] = high ? [21.5, 26, 29] : [4, 11, 15];
  const w = Math.min(3.4, (Math.hypot(dx, dz) / n) * 0.6);
  for (let i = 0; i <= n; i++) {
    const at: P2 = [from[0] + (dx * i) / n, from[1] + (dz * i) / n];
    const [x, z] = [at[0] + out[0] * 0.6, at[1] + out[1] * 0.6];
    const eave = high ? EAVE : LOW;
    kit.near("marble").walls(rect(x, z, 1.1, 1.1), { from: high ? 17 : -3, to: eave + 0.6 });
    pinnacle(kit, x, z, eave + 0.6, eave + (high ? 6 : 7), 0.9);
    if (i === n) continue;
    const mid: P2 = [from[0] + (dx * (i + 0.5)) / n, from[1] + (dz * (i + 0.5)) / n];
    lancet(kit, [mid[0] + out[0] * 0.12, mid[1] + out[1] * 0.12], out, w, foot, spring, top);
  }
}

function body(kit: Kit): void {
  const stone = kit.both("marble");
  // Aisles under lean-to roofs.
  for (const s of [-1, 1]) {
    stone.walls(rect(C + s * 14.3, -15.5, AISLE - NAVE, 34), { from: -3, to: LOW, top: false });
    kit.both("roof").facing(
      [
        [C + s * AISLE, LOW, -32.5],
        [C + s * AISLE, LOW, 1.5],
        [C + s * NAVE, 21.5, 1.5],
        [C + s * NAVE, 21.5, -32.5],
      ],
      [s, 2, 0],
    );
    stone.facing(
      [
        [C + s * NAVE, LOW, -32.5],
        [C + s * AISLE, LOW, -32.5],
        [C + s * NAVE, 21.5, -32.5],
      ],
      [0, 0, -1],
    );
    bays(kit, [C + s * AISLE, -31], [C + s * AISLE, 0], [s, 0], 5, false);
    bays(kit, [C + s * NAVE, -31], [C + s * NAVE, 2], [s, 0], 5, true);
    bays(kit, [C + s * NAVE, 25], [C + s * NAVE, 41], [s, 0], 3, true);
  }
  stone.walls(rect(C, 1.75, NAVE * 2, 79.5), { from: -3, to: EAVE, top: false });
  gable(kit, [C - NAVE, C + NAVE], [-38, 41.5], EAVE, RIDGE);
  // The transept, with tall ends.
  stone.walls(rect(C, 13.5, 46, 23), { from: -3, to: LOW, top: false });
  kit.both("roof").flat(rect(C, 13.5, 46, 23), LOW);
  stone.walls(rect(C, 13.5, 45, 18), { from: LOW, to: EAVE, top: false });
  gable(kit, [4.5, 22.5], [C - 22.5, C + 22.5], EAVE, RIDGE - 0.15, true);
  for (const s of [-1, 1]) {
    const x = C + s * 23;
    lancet(kit, [x + s * 0.12, 13.5], [s, 0], 8, 3, 12, 16);
    lancet(kit, [C + s * 22.62, 13.5], [s, 0], 7, 18.5, 25, 29.5);
    for (const dz of [-1, 1]) {
      pinnacle(kit, C + s * 22.6, 13.5 + dz * 8.6, LOW, 42, 1.6);
      bays(kit, [C + s * 11, 13.5 + dz * 9], [C + s * 21, 13.5 + dz * 9], [0, dz], 2, true);
    }
  }
  // The apse and the Lady Chapel behind it.
  const apse: P2[] = [
    [C - NAVE, 41],
    [C - 5, 47],
    [C + 5, 47],
    [C + NAVE, 41],
  ];
  stone.walls(apse, { from: -3, to: EAVE, top: false });
  for (let i = 1; i < apse.length; i++)
    kit.both("roof").facing(
      [
        [apse[i - 1]![0], EAVE, apse[i - 1]![1]],
        [apse[i]![0], EAVE, apse[i]![1]],
        [C, RIDGE, 41.4],
      ],
      [0, 1, 1],
    );
  for (const [x, z] of apse) pinnacle(kit, x, z + 0.4, 17, 37, 1.2);
  stone.walls(cut(C, 46, 14, 14, 4), { from: -3, to: 13, top: false });
  kit.both("roof").walls(cut(C, 46, 14, 14, 4), { from: 13, to: 19, into: cut(C, 46, 1, 8, 0.3) });
  for (const s of [-1, 1]) {
    bays(kit, [C + s * 7, 44], [C + s * 7, 51], [s, 0], 2, false);
    stone.walls(rect(C + s * 13, 33, 8, 17), { from: -3, to: LOW });
  }
}

export const stPatricks: Model = {
  id: "st-patricks",
  marks: [32],
  at: [-531, 21.6, -3175],
  bearing: 299,
  build(kit) {
    for (const x of TOWERS) tower(kit, x);
    front(kit);
    body(kit);
  },
};
