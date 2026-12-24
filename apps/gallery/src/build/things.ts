/** What stands on the floor, as boxes: the walk bumps into them and the rooms draw them in the same place. */
import type { V3 } from "@vektor/shell";
import { SCREENS, SCULPTURES } from "../art/catalogue";
import type { RoomId } from "../plan";

export interface Bench {
  room: RoomId;
  x: number;
  z: number;
  /** Metres along x and z, and its height. */
  size: readonly [number, number, number];
}
export const BENCHES: readonly Bench[] = [
  { room: "long", x: -17, z: -6.2, size: [0.62, 2.6, 0.45] },
  { room: "long", x: -17, z: -12.4, size: [0.62, 2.6, 0.45] },
  { room: "long", x: -17, z: -18.6, size: [0.62, 2.6, 0.45] },
  { room: "cabinet", x: 15.4, z: -6.4, size: [2.2, 0.62, 0.43] },
  { room: "gold", x: 18, z: -23.65, size: [2.4, 0.6, 0.4] },
  { room: "aurora", x: -17, z: -32, size: [3.2, 0.6, 0.42] },
  { room: "journey", x: 0, z: -27, size: [3.4, 0.62, 0.43] },
  { room: "hall", x: -7.6, z: -21.6, size: [0.56, 2.4, 0.46] },
  { room: "hall", x: 7.6, z: -21.6, size: [0.56, 2.4, 0.46] },
  { room: "foyer", x: -5.6, z: 9.4, size: [0.62, 3.2, 0.44] },
];

/** The desk in the foyer: x0, z0, x1, z1, height. */
export const DESK = { x0: 4.6, z0: 4.4, x1: 5.5, z1: 8.4, height: 1.08 } as const;

/** Platforms under the folding screens: half length along the screen and half depth, height. */
export const PLATFORM = { half: 1.95, depth: 0.52, height: 0.24 } as const;

export interface Block {
  min: V3;
  max: V3;
  yaw?: number;
}

const around = (x: number, z: number, hx: number, hz: number, h: number, yaw = 0): Block => ({
  min: [x - hx, 0, z - hz],
  max: [x + hx, h, z + hz],
  yaw,
});

/** Everything one cannot walk through, apart from walls. */
export function blocks(): Block[] {
  return [
    ...BENCHES.map((b) => around(b.x, b.z, b.size[0] / 2, b.size[1] / 2, b.size[2])),
    // Nobody climbs on works of art.
    ...SCULPTURES.map((s) => around(s.x, s.z, s.plinth[1], s.plinth[1], 3)),
    ...SCREENS.map((s) => around(s.x, s.z, PLATFORM.half, PLATFORM.depth, 2.2, s.yaw)),
    { min: [DESK.x0, 0, DESK.z0], max: [DESK.x1, DESK.height, DESK.z1] },
    // The rail in front of the long painting.
    { min: [-24.1, 0, -14.7], max: [-23.98, 0.4, -10.05] },
  ];
}
