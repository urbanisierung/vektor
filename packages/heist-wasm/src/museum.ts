// Generated: cargo run -p heist --example museum > packages/heist-wasm/src/museum.ts
// Then `vp fmt` in packages/heist-wasm. A test compares the two.

type Xyz = readonly [number, number, number];
export interface Bounds {
  min: Xyz;
  max: Xyz;
}
export interface MuseumPortal extends Bounds {
  rooms: readonly [number, number];
  door: number | null;
}
/** Yaw in radians: 0 looks along -z, positive turns left. */
export interface Mount {
  pos: Xyz;
  yaw: number;
}

/** `room` of a solid that is seen from more than one room: always draw it. */
export const ANY_ROOM = 255;
/** Rooms from this one on are air vents; the last one is the shaft above the roof. */
export const FIRST_VENT = 11;
export const SHAFT = 18;
/** The solids start with the doors, then come the panes and cases: bit n of `Match.panes` is solid FIRST_PANE + n. */
export const FIRST_PANE = 14;
export const PANE_COUNT = 44;
/** The door on the roof that opens when enough terminals are decrypted. */
export const HATCH = 13;
export const SKYLIGHT: Bounds = { min: [-4.5, 8, -3], max: [4.5, 8.1, 12] };
export const Room = {
  atrium: 0,
  west: 1,
  east: 2,
  server: 3,
  vault: 4,
  corridor: 5,
  upperWest: 6,
  upperEast: 7,
  upperNorthWest: 8,
  upperNorthEast: 9,
  mezzanine: 10,
} as const;

/** For `Engine.setRooms`; the index is `room` of a solid. */
export const rooms: readonly Bounds[] = [
  { min: [-6.3, 0, -11.4], max: [6.3, 8, 15] },
  { min: [-20, 0, 0.1], max: [-7.7, 3.8, 15] },
  { min: [7.7, 0, 0.1], max: [20, 3.8, 15] },
  { min: [-20, 0, -11.4], max: [-7.7, 3.8, -0.1] },
  { min: [7.7, 0, -11.4], max: [20, 3.8, -0.1] },
  { min: [-20, 0, -15], max: [20, 2.5, -11.6] },
  { min: [-20, 4.1, 0.1], max: [-7.7, 8, 15] },
  { min: [7.7, 4.1, 0.1], max: [20, 8, 15] },
  { min: [-20, 4.1, -15], max: [-7.7, 8, -0.1] },
  { min: [7.7, 4.1, -15], max: [20, 8, -0.1] },
  { min: [-6.3, 4.1, -15], max: [6.3, 8, -11.6] },
  { min: [-7.5, 2.7, -14.8], max: [-6.5, 3.7, 14.8] },
  { min: [-7.5, 3.9, -0.5], max: [-6.5, 6.7, 0.5] },
  { min: [-7.5, 6.9, -14.8], max: [-6.5, 7.9, 14.8] },
  { min: [6.5, 2.7, -14.8], max: [7.5, 3.7, 14.8] },
  { min: [6.5, 3.9, -0.5], max: [7.5, 6.7, 0.5] },
  { min: [6.5, 6.9, -14.8], max: [7.5, 7.9, 14.8] },
  { min: [-6.3, 2.7, -13.8], max: [6.3, 3.7, -12.8] },
  { min: [-0.8, 8.2, -8.4], max: [0.8, 10, -6.8] },
];

/** For `Engine.setRooms`. `door` is the door that closes it, null for glass and vents. */
export const portals: readonly MuseumPortal[] = [
  { rooms: [0, 1], door: 1, min: [-7.7, 0, 5.8], max: [-6.3, 2.5, 8.2] },
  { rooms: [0, 2], door: 2, min: [6.3, 0, 5.8], max: [7.7, 2.5, 8.2] },
  { rooms: [0, 4], door: 3, min: [6.3, 0, -7], max: [7.7, 2.5, -4.6] },
  { rooms: [5, 3], door: 4, min: [-16.2, 0, -11.6], max: [-13.8, 2.4, -11.4] },
  { rooms: [5, 4], door: 5, min: [13.8, 0, -11.6], max: [16.2, 2.4, -11.4] },
  { rooms: [5, 0], door: 6, min: [-1.4, 0, -11.6], max: [1.4, 2.4, -11.4] },
  { rooms: [3, 1], door: 7, min: [-15.2, 0, -0.1], max: [-12.8, 2.5, 0.1] },
  { rooms: [4, 2], door: 8, min: [12.8, 0, -0.1], max: [15.2, 2.5, 0.1] },
  { rooms: [0, 3], door: null, min: [-7.7, 0, -10.4], max: [-6.3, 2.5, -0.9] },
  { rooms: [0, 1], door: null, min: [-7.7, 0, 9.2], max: [-6.3, 2.5, 13.2] },
  { rooms: [0, 2], door: null, min: [6.3, 0, 9.2], max: [7.7, 2.5, 13.2] },
  { rooms: [10, 8], door: 9, min: [-7.7, 4.1, -14.5], max: [-6.3, 6.6, -12.1] },
  { rooms: [10, 9], door: 10, min: [6.3, 4.1, -14.5], max: [7.7, 6.6, -12.1] },
  { rooms: [8, 6], door: 11, min: [-15.2, 4.1, -0.1], max: [-12.8, 6.6, 0.1] },
  { rooms: [9, 7], door: 12, min: [12.8, 4.1, -0.1], max: [15.2, 6.6, 0.1] },
  { rooms: [0, 10], door: null, min: [-6.3, 4.1, -11.6], max: [6.3, 8, -11.4] },
  { rooms: [0, 6], door: null, min: [-7.7, 4.1, 0.9], max: [-6.3, 6.6, 14.5] },
  { rooms: [0, 7], door: null, min: [6.3, 4.1, 0.9], max: [7.7, 6.6, 14.5] },
  { rooms: [11, 3], door: null, min: [-7.7, 2.7, -3], max: [-7.5, 3.7, -2] },
  { rooms: [11, 1], door: null, min: [-7.7, 2.7, 11], max: [-7.5, 3.7, 12] },
  { rooms: [11, 0], door: null, min: [-6.5, 2.7, 3], max: [-6.3, 3.7, 4] },
  { rooms: [11, 5], door: null, min: [-7.5, 2.5, -14.8], max: [-6.5, 2.7, -13.8] },
  { rooms: [11, 17], door: null, min: [-6.5, 2.7, -13.8], max: [-6.3, 3.7, -12.8] },
  { rooms: [11, 12], door: null, min: [-7.5, 3.7, -0.5], max: [-6.5, 3.9, 0.5] },
  { rooms: [13, 12], door: null, min: [-7.5, 6.7, -0.5], max: [-6.5, 6.9, 0.5] },
  { rooms: [13, 8], door: null, min: [-7.7, 6.9, -6], max: [-7.5, 7.9, -5] },
  { rooms: [13, 6], door: null, min: [-7.7, 6.9, 8], max: [-7.5, 7.9, 9] },
  { rooms: [13, 10], door: null, min: [-6.5, 6.9, -13.8], max: [-6.3, 7.9, -12.8] },
  { rooms: [13, 0], door: null, min: [-6.5, 6.9, 3], max: [-6.3, 7.9, 4] },
  { rooms: [14, 4], door: null, min: [7.5, 2.7, -3], max: [7.7, 3.7, -2] },
  { rooms: [14, 2], door: null, min: [7.5, 2.7, 11], max: [7.7, 3.7, 12] },
  { rooms: [14, 0], door: null, min: [6.3, 2.7, 3], max: [6.5, 3.7, 4] },
  { rooms: [14, 5], door: null, min: [6.5, 2.5, -14.8], max: [7.5, 2.7, -13.8] },
  { rooms: [14, 17], door: null, min: [6.3, 2.7, -13.8], max: [6.5, 3.7, -12.8] },
  { rooms: [14, 15], door: null, min: [6.5, 3.7, -0.5], max: [7.5, 3.9, 0.5] },
  { rooms: [16, 15], door: null, min: [6.5, 6.7, -0.5], max: [7.5, 6.9, 0.5] },
  { rooms: [16, 9], door: null, min: [7.5, 6.9, -6], max: [7.7, 7.9, -5] },
  { rooms: [16, 7], door: null, min: [7.5, 6.9, 8], max: [7.7, 7.9, 9] },
  { rooms: [16, 10], door: null, min: [6.3, 6.9, -13.8], max: [6.5, 7.9, -12.8] },
  { rooms: [16, 0], door: null, min: [6.3, 6.9, 3], max: [6.5, 7.9, 4] },
  { rooms: [0, 18], door: 13, min: [-0.8, 8, -8.4], max: [0.8, 8.2, -6.8] },
  { rooms: [0, 3], door: 0, min: [-7.7, 0, -6.9], max: [-6.3, 2.5, -4.5] },
];

/** Closed leaves; two bits each in `Match.doors`. */
export const doors: readonly Bounds[] = [
  { min: [-7.05, 0, -6.9], max: [-6.95, 2.5, -4.5] },
  { min: [-7.05, 0, 5.8], max: [-6.95, 2.5, 8.2] },
  { min: [6.95, 0, 5.8], max: [7.05, 2.5, 8.2] },
  { min: [6.95, 0, -7], max: [7.05, 2.5, -4.6] },
  { min: [-16.2, 0, -11.55], max: [-13.8, 2.4, -11.45] },
  { min: [13.8, 0, -11.55], max: [16.2, 2.4, -11.45] },
  { min: [-1.4, 0, -11.55], max: [1.4, 2.4, -11.45] },
  { min: [-15.2, 0, -0.05], max: [-12.8, 2.5, 0.05] },
  { min: [12.8, 0, -0.05], max: [15.2, 2.5, 0.05] },
  { min: [-7.05, 4.1, -14.5], max: [-6.95, 6.6, -12.1] },
  { min: [6.95, 4.1, -14.5], max: [7.05, 6.6, -12.1] },
  { min: [-15.2, 4.1, -0.05], max: [-12.8, 6.6, 0.05] },
  { min: [12.8, 4.1, -0.05], max: [15.2, 6.6, 0.05] },
  { min: [-0.8, 8.05, -8.4], max: [0.8, 8.15, -6.8] },
];

/** Laser grids as thin boxes; bit n of `Match.lasers`. */
export const lasers: readonly Bounds[] = [
  { min: [-19.9, 0.1, -5.65], max: [-13.6, 3, -5.55] },
  { min: [13.6, 0.1, -5.65], max: [19.9, 3, -5.55] },
  { min: [-14.05, 0.1, 0.2], max: [-13.95, 2.6, 7] },
  { min: [13.95, 0.1, 8], max: [14.05, 2.6, 14.9] },
  { min: [3, 4.6, -11.05], max: [6.2, 7.4, -10.95] },
  { min: [-14.05, 4.2, 6], max: [-13.95, 6.9, 14.9] },
  { min: [13, 4.2, -7.05], max: [19.9, 6.9, -6.95] },
  { min: [-13, 4.2, -8.05], max: [-7.8, 6.9, -7.95] },
  { min: [13.95, 4.2, 1], max: [14.05, 6.9, 9] },
];

/** Where the turrets hang and look at rest; they turn 160 degrees to each side. */
export const turrets: readonly Mount[] = [
  { pos: [0, 7.6, 14.6], yaw: 0 },
  { pos: [-5.6, 7.6, -11.2], yaw: 3.6652 },
  { pos: [-8.6, 3.4, -10.8], yaw: 2.3562 },
  { pos: [8.6, 3.4, -10.8], yaw: 3.927 },
  { pos: [-19.4, 3.4, 14.4], yaw: 5.4978 },
  { pos: [19.4, 3.4, 0.7], yaw: 2.3562 },
  { pos: [-8.6, 7.6, 14.4], yaw: 0.7854 },
  { pos: [8.6, 7.6, -14.4], yaw: 3.927 },
];

/** Where the rovers wait. */
export const rovers: readonly Mount[] = [
  { pos: [-18, 0.45, -13.3], yaw: 4.7124 },
  { pos: [18, 0.45, -13.3], yaw: 1.5708 },
];

/** Centres of the terminals, on their stands. */
export const terminals: readonly Xyz[] = [
  [-17.6, 1.4, -8],
  [17.6, 1.4, -8],
  [14.5, 1.4, 12.8],
  [-17.6, 5.5, 12.5],
  [16.5, 5.5, -10.5],
];

/** Where the drones start. */
export const starts: readonly Mount[] = [
  { pos: [-7, 3.2, 14.2], yaw: 0 },
  { pos: [7, 3.2, 14.2], yaw: 0 },
  { pos: [-7, 7.4, 14.2], yaw: 0 },
  { pos: [7, 7.4, 14.2], yaw: 0 },
];
