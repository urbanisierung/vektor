/**
 * Every lamp of the building, each with its fixture, and the alarm strobes. Lamps without a shadow
 * pass through walls, so their reach stays short and their cones point away from the next room.
 */
import { type Batch, LIGHT_FLOATS, LightKind, type MaterialId, type Rgb } from "@vektor/engine";
import { Match, Room, rooms, SHAFT, SKYLIGHT } from "@vektor/heist-wasm";
import { Mesher, type V3 } from "@vektor/shell";
import { PAINTINGS } from "./furniture";
import { IDENTITY, type Kit, NO_ROOM, type Part } from "./kit";
import { MOON, onWall, type Palette, slab, TRACKS } from "./rooms";

const WARM: Rgb = [1, 0.72, 0.42];
const SOFT: Rgb = [1, 0.84, 0.64];
const COLD: Rgb = [0.6, 0.76, 1];
const BLUE: Rgb = [0.12, 0.38, 1];
const AMBER: Rgb = [1, 0.5, 0.1];

const times = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const along = (a: V3, d: V3, t: number): V3 => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];

interface Cone {
  outer?: number;
  inner?: number;
  shadow?: boolean;
  /** Stem up to this height; none for a lamp on a wall. */
  ceiling?: number;
  range?: number;
}

/** Where a track head hangs under a rail. */
const rail = (room: number, x: number, z: number): V3 => [x, rooms[room]!.max[1] - 0.2, z];

export function createLamps(kit: Kit, p: Palette): Part {
  const { darkSteel, steel } = kit.materials;
  const lens = (color: Rgb): MaterialId => kit.glow(times(color, 9));

  /** A track head at `at` aimed at `to`. */
  const spot = (room: number, at: V3, to: V3, color: Rgb, strength: number, cone: Cone = {}) => {
    const d = unit([to[0] - at[0], to[1] - at[1], to[2] - at[2]]);
    const body = kit.mesh(darkSteel, room, false);
    body.pipe([along(at, d, -0.17), along(at, d, -0.03)], 0.052, 10);
    body.pipe([along(at, d, -0.035), along(at, d, 0.005)], 0.064, 12);
    kit.mesh(lens(color), room, false).pipe([along(at, d, 0.004), along(at, d, 0.009)], 0.043, 12);
    if (cone.ceiling !== undefined) {
      const back = along(at, d, -0.11);
      body.pipe([back, [back[0], cone.ceiling, back[2]]], 0.011, 6);
      slab(
        body,
        [back[0] - 0.035, cone.ceiling - 0.03, back[2] - 0.035],
        [back[0] + 0.035, cone.ceiling, back[2] + 0.035],
        0.008,
      );
    }
    const far = Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2]);
    kit.lamp({
      kind: LightKind.spot,
      position: along(at, d, 0.04),
      direction: d,
      color: times(color, strength),
      range: cone.range ?? far + 1.2,
      outer: cone.outer ?? 0.5,
      inner: cone.inner ?? (cone.outer ?? 0.5) * 0.55,
      castsShadow: cone.shadow ?? false,
    });
  };

  /** A batten with a glowing tube along x, its light a little below. */
  const tube = (
    room: number,
    at: V3,
    half: number,
    color: Rgb,
    strength: number,
    range: number,
  ) => {
    const top = rooms[room]!.max[1];
    slab(
      kit.mesh(darkSteel, room, false),
      [at[0] - half - 0.06, top - 0.055, at[2] - 0.08],
      [at[0] + half + 0.06, top, at[2] + 0.08],
      0.012,
    );
    kit.mesh(kit.glow(times(color, 6)), room, false).pipe(
      [
        [at[0] - half, top - 0.078, at[2]],
        [at[0] + half, top - 0.078, at[2]],
      ],
      0.02,
      8,
    );
    // Server, vault and corridor get a wide spot: under their low ceilings a lamp that shines all round
    // leaves hard-edged patches where its shadow faces meet.
    const down = room === Room.server || room === Room.vault || room === Room.corridor;
    kit.lamp({
      kind: down ? LightKind.spot : LightKind.tube,
      position: [at[0], top - (down ? 0.12 : 0.3), at[2]],
      direction: down ? [0, -1, 0] : [1, 0, 0],
      halfLength: half,
      color: times(color, strength * (down ? 2.5 : 1)),
      range,
      outer: 1.09,
      inner: 0.3,
    });
  };

  /** A half-round sconce on a wall that throws its light down and up the plaster. */
  const sconce = (room: number, at: V3, yaw: number, color: Rgb, strength: number) => {
    const body = kit.mesh(darkSteel, room, false);
    body.box(onWall(at, yaw, 0, 0, 0.05), [0.14, 0.045, 0.05], 0.015, yaw);
    kit
      .mesh(lens(color), room, false)
      .box(onWall(at, yaw, 0, -0.048, 0.055), [0.11, 0.003, 0.03], 0, yaw);
    const out = onWall([0, 0, 0], yaw, 0, 0, 1);
    kit.lamp({
      kind: LightKind.spot,
      position: onWall(at, yaw, 0, -0.08, 0.13),
      direction: unit([-out[0] * 0.12, -1, -out[2] * 0.12]),
      color: times(color, strength),
      range: 4.2,
      outer: 0.95,
      inner: 0.3,
    });
  };

  /** A small caged lamp for the ducts. */
  const service = (room: number, at: V3, color: Rgb, strength: number) => {
    const body = kit.mesh(darkSteel, room, false);
    body.box([at[0], at[1] + 0.012, at[2]], [0.07, 0.012, 0.07], 0.004);
    kit
      .mesh(kit.glow(times(color, 4)), room, false)
      .box([at[0], at[1] - 0.012, at[2]], [0.035, 0.012, 0.035], 0.008);
    for (const x of [-0.045, 0.045]) {
      body.box([at[0] + x, at[1] - 0.018, at[2]], [0.004, 0.022, 0.05], 0.001);
    }
    kit.lamp({
      kind: LightKind.point,
      position: [at[0], at[1] - 0.09, at[2]],
      direction: [0, -1, 0],
      color: times(color, strength),
      range: 2.6,
    });
  };

  // ---- Moon ----
  const target: V3 = [0, 8, (SKYLIGHT.min[2] + SKYLIGHT.max[2]) / 2];
  const from = along(target, MOON, 24);
  kit.lamp({
    kind: LightKind.spot,
    position: from,
    direction: [-MOON[0], -MOON[1], -MOON[2]],
    color: times([0.42, 0.6, 1], 1700),
    range: 48,
    outer: 0.34,
    inner: 0.27,
    castsShadow: true,
  });

  // ---- Atrium ----
  const A = Room.atrium;
  // The great sculpture, from two sides.
  spot(A, [-4.35, 7.6, 6.5], [-1.2, 1.8, 4], WARM, 150, { shadow: true, outer: 0.3 });
  spot(A, [2.6, 7.7, 1.2], [-1.2, 2, 4], SOFT, 60, { outer: 0.28, ceiling: 8 });
  // Cases.
  spot(A, [-2.6, 4.6, 9.9], [-2.6, 1, 9.5], WARM, 34, {
    outer: 0.34,
    ceiling: 8,
    shadow: true,
    range: 5.5,
  });
  spot(A, [2.6, 4.6, 9.9], [2.6, 1, 9.5], WARM, 34, { outer: 0.34, ceiling: 8, range: 4.6 });
  spot(A, [-3.6, 4.4, -1.6], [-3.6, 1, -2], WARM, 30, { outer: 0.36, ceiling: 8, range: 4.4 });
  // Reception and the name.
  // On an arm from the wall: a stem from the ceiling would hang before the turret above.
  kit.mesh(darkSteel, A, false).pipe(
    [
      [0, 4.05, 13.4],
      [0, 4.05, 15],
    ],
    0.014,
    8,
  );
  spot(A, [0, 3.95, 13.35], [0, 1.4, 14.8], WARM, 30, { shadow: true, outer: 0.8, range: 4.4 });
  spot(A, [0, 4.0, -9.6], [0, 2.9, -11.4], SOFT, 28, { outer: 0.8, ceiling: 8, range: 4 });
  for (const x of [-4.1, 4.1]) {
    spot(A, [x, 3.95, -10.6], [x, 2, -11.4], SOFT, 7, { outer: 0.7, range: 3.4 });
  }
  // Sconces along the side walls, between the openings.
  for (const [x, z, y] of [
    [-6.3, 1.6, 2.9],
    [-6.3, 14.2, 2.9],
    [6.3, 1.6, 2.9],
    [6.3, 14.2, 2.9],
    [6.3, -2.4, 2.9],
    [-6.3, -8.5, 6.2],
    [6.3, -8.5, 6.2],
    [-6.3, -2.5, 6.2],
    [6.3, -2.5, 6.2],
  ] as const) {
    sconce(A, [x, y, z], x < 0 ? Math.PI / 2 : -Math.PI / 2, WARM, 9);
  }
  // Strip lights set into the floor along the ramp.
  for (const x of [3.08, 6.12]) {
    slab(kit.mesh(kit.glow([0.5, 1.1, 2.2]), A, false), [x - 0.015, 0, -9], [x + 0.015, 0.008, 2]);
  }
  for (const z of [0.2, -4.5]) {
    kit.lamp({
      kind: LightKind.point,
      position: [2.95, 0.2, z],
      direction: [0, 1, 0],
      color: [0.5, 1.1, 2.2],
      range: 2.6,
    });
  }
  // A lit slot along the foot of the north wall, either side of the door.
  for (const x of [-4.8]) {
    spot(A, [x, 0.14, -8.4], [x, 5, -8.95], COLD, 7, { outer: 0.5, range: 6 });
  }

  // ---- Galleries: track spots on the rails ----
  const track = (room: number, x: number, z: number, to: V3, color: Rgb, k: number, c: Cone = {}) =>
    spot(room, rail(room, x, z), to, color, k, { ceiling: rooms[room]!.max[1] - 0.03, ...c });
  const L = Room.west;
  track(L, -12, 12.6, [-13.4, 1.4, 10.5], WARM, 46, { shadow: true, outer: 0.5 });
  track(L, -15.4, 9.4, [-13.4, 1.4, 10.5], COLD, 14, { outer: 0.5 });
  for (const [x, z] of [
    [-17.5, 3],
    [-17.5, 6],
    [-17.5, 9],
    [-10.5, 3],
    [-10.5, 13],
  ] as const) {
    track(L, x < -14 ? -18.6 : -9, z + 0.3, [x, 1.1, z], WARM, 26, { outer: 0.42 });
  }
  track(L, -15.4, 9.3, [-14, 1.5, 7.55], SOFT, 20, { outer: 0.62, shadow: true });
  track(L, -12, 5, [-14, 1.5, 7.25], SOFT, 14, { outer: 0.62 });
  for (const z of [1.8, 12.5]) track(L, -18.6, z, [-20, 1.2, z + 0.4], SOFT, 14, { outer: 0.75 });

  const R = Room.east;
  track(R, 12, 3.4, [14, 0.8, 5.8], WARM, 52, { shadow: true, outer: 0.52 });
  track(R, 15.6, 8.4, [14.4, 1, 5.8], SOFT, 20, { outer: 0.52 });
  for (const [x, z] of [
    [17.8, 3],
    [17.8, 6],
    [10.5, 3],
    [10.5, 13],
  ] as const) {
    track(R, x > 14 ? 18.6 : 9, z + 0.3, [x, 1.1, z], SOFT, 27, { outer: 0.42 });
  }
  track(R, 15.6, 10.6, [12.55, 1.5, 10.6], SOFT, 16, { outer: 0.6 });
  track(R, 9, 10.6, [12.25, 1.5, 10.6], SOFT, 16, { outer: 0.55 });
  for (const z of [1.8, 9.5]) track(R, 18.6, z, [20, 1.2, z + 0.4], SOFT, 9, { outer: 0.75 });

  // Upper galleries: a washer for every painting or close pair, from the nearest rail.
  const floor = 4.1;
  const washed = new Set<number>();
  PAINTINGS.forEach(([room, x, z, yaw], i) => {
    if (room < Room.upperWest || washed.has(i)) return;
    const front = onWall([x, floor + 1.45, z], yaw, 0, 0, 0);
    const near = onWall([x, floor, z], yaw, 0, 0, 1.25);
    const xs = TRACKS.find(([r]) => r === room)![1];
    const rx = xs.reduce((best, v) =>
      Math.abs(v - near[0]) < Math.abs(best - near[0]) ? v : best,
    );
    track(room, rx, near[2], front, SOFT, 21, {
      outer: 0.6,
      shadow: i === 9 || i === 15,
      range: 4.3,
    });
  });
  for (const [room, x, z, k] of [
    [Room.upperWest, -11, 4, 32],
    [Room.upperWest, -11, 11, 32],
    [Room.upperWest, -17.5, 7.5, 32],
    [Room.upperEast, 10.5, 12.5, 18],
    [Room.upperEast, 17.5, 5, 15],
    [Room.upperNorthEast, 10.5, -4, 16],
  ] as const) {
    const xs = TRACKS.find(([r]) => r === room)![1];
    const rx = xs.reduce((best, v) => (Math.abs(v - x) < Math.abs(best - x) ? v : best));
    track(room, rx, z + 0.5, [x, floor + 1, z], WARM, k, { outer: 0.38 });
  }
  track(Room.upperEast, 15.4, 3.6, [13, 5.2, 5.5], WARM, 34, { shadow: true, outer: 0.5 });
  track(Room.upperNorthWest, -12, -9.6, [-14, 5.5, -11.5], WARM, 34, { shadow: true, outer: 0.5 });
  track(Room.upperNorthEast, 9, -9.6, [12.4, 5.3, -11.4], WARM, 40, { outer: 0.45 });

  // ---- Mezzanine ----
  for (const x of [-4, 0, 4]) {
    spot(Room.mezzanine, [x, 7.8, -13.6], [x, 4.6, -15], SOFT, 14, {
      outer: 0.7,
      ceiling: 8,
      range: 4.2,
    });
  }

  // ---- Server room: blue tubes over the aisles and the glow between the racks ----
  for (const z of [-8.2, -5.6, -3]) tube(Room.server, [-12, 0, z], 1.2, BLUE, 56, 6);
  tube(Room.server, [-17, 0, -6], 0.9, BLUE, 42, 6);
  spot(Room.server, [-8.3, 3.55, -6], [-13, 0.3, -5.4], COLD, 46, {
    shadow: true,
    outer: 0.75,
    ceiling: 3.8,
  });
  kit.lamp({
    kind: LightKind.point,
    position: [-18.6, 1.3, -3.2],
    direction: [0, 1, 0],
    color: [0.2, 1.4, 2],
    range: 3,
  });

  // ---- Vault: cold light ----
  for (const z of [-8.2, -3]) tube(Room.vault, [11.8, 0, z], 0.9, COLD, 20, 5.4);
  tube(Room.vault, [16.2, 0, -8.2], 0.7, COLD, 16, 5.4);
  spot(Room.vault, [15.6, 3.6, -3.4], [18.9, 1.1, -3.4], COLD, 42, {
    shadow: true,
    outer: 0.55,
    ceiling: 3.8,
  });

  // ---- Corridor: battens, one of them tired ----
  for (const x of [-17, -11, -5, 1, 13, 18]) tube(Room.corridor, [x, 0, -13.3], 0.6, COLD, 4.2, 5);
  spot(Room.corridor, [0, 2.35, -13.6], [0, 0.3, -12], SOFT, 12, { shadow: true, outer: 0.9 });
  const weak: Rgb = times(COLD, 3.6);
  const still = kit.engine.createTransforms(1);
  still.write(IDENTITY);
  const piece = (mesher: Mesher, material: MaterialId, room: number): Batch =>
    kit.engine.addBatch({
      mesh: kit.engine.addMesh(mesher.build(40)),
      material,
      transforms: still,
      instances: new Uint32Array([0]),
      castsShadow: false,
      ...(room === NO_ROOM ? {} : { room }),
    });
  slab(
    kit.mesh(darkSteel, Room.corridor, false),
    [6.34, 2.445, -13.38],
    [7.66, 2.5, -13.22],
    0.012,
  );
  const bulb = new Mesher();
  bulb.pipe(
    [
      [6.4, 2.422, -13.3],
      [7.6, 2.422, -13.3],
    ],
    0.02,
    8,
  );
  const flickerGlow = piece(bulb, kit.glow(times(COLD, 5)), Room.corridor);
  const flicker = kit.lamp({
    kind: LightKind.spot,
    position: [7, 2.38, -13.3],
    direction: [0, -1, 0],
    outer: 1.09,
    inner: 0.3,
    color: weak,
    range: 4.6,
  });

  // ---- A lamp for every duct ----
  for (const [room, x, y, z] of [
    [11, -7, 3.66, 7],
    [12, -7, 6.55, 0],
    [13, -7, 7.86, -9],
    [14, 7, 3.66, -7],
    [15, 7, 6.55, 0],
    [16, 7, 7.86, 7],
    [17, 2, 3.66, -13.3],
    [SHAFT, 0.55, 9.5, -7.6],
  ] as const) {
    service(room, [x, y, z], room % 3 === 0 ? COLD : AMBER, 0.8);
  }

  // ---- Alarm strobes ----
  const strobes: readonly V3[] = [
    [-5.9, 7.6, -10.9],
    [5.9, 7.6, 14.5],
    [-19.5, 2.3, -11.95],
    [19.5, 2.3, -14.6],
    [-19.5, 3.55, 14.6],
    [19.5, 3.55, 14.6],
    [-19.5, 7.75, 0.5],
    [19.5, 7.75, -14.6],
  ];
  const domes = new Mesher();
  for (const [x, y, z] of strobes) {
    slab(
      kit.mesh(darkSteel, NO_ROOM, false),
      [x - 0.1, y + 0.02, z - 0.1],
      [x + 0.1, y + 0.09, z + 0.1],
      0.015,
    );
    kit.mesh(steel, NO_ROOM, false).box([x, y + 0.012, z], [0.075, 0.012, 0.075], 0.006);
    kit.mesh(p.redPaint, NO_ROOM, false).box([x, y - 0.03, z], [0.04, 0.035, 0.04], 0.02);
    domes.box([x, y - 0.032, z], [0.045, 0.038, 0.045], 0.022);
  }
  const red = piece(domes, kit.glow([9, 0.15, 0.08]), NO_ROOM);
  red.visible = false;

  const data = kit.engine.lights.data;
  const at = flicker * LIGHT_FLOATS + 4;
  return {
    update({ sim, time }) {
      // Mostly steady, with short stutters.
      const mood = Math.sin(time * 0.9) + Math.sin(time * 2.31);
      const level = mood > 1.1 && Math.sin(time * 47) > -0.2 ? 0.12 : 0.6;
      data[at] = weak[0] * level;
      data[at + 1] = weak[1] * level;
      data[at + 2] = weak[2] * level;
      flickerGlow.visible = level > 0.3;

      const alert = sim.words[Match.alert] !== 0;
      red.visible = alert;
      if (!alert) return;
      for (let i = 0; i < strobes.length; i++) {
        const s = strobes[i]!;
        const a = time * 5 + i * 1.9;
        const dx = Math.cos(a) * 0.93;
        const dz = Math.sin(a) * 0.93;
        kit.spot(s[0], s[1] - 0.1, s[2], dx, -0.367, dz, 12, 55, 1.6, 0.8, 0.84, 0.95, 1);
      }
    },
  };
}
