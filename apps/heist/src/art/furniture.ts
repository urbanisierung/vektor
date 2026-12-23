/** Everything that stands in the rooms: each furniture solid gets a model that fills its box. */
import type { Batch, Engine, MaterialId, MeshData } from "@vektor/engine";
import { Kind, Room, rooms, rovers, terminals } from "@vektor/heist-wasm";
import { Mesher, type Sim, type V3 } from "@vektor/shell";
import * as ex from "./exhibits";
import { IDENTITY, Kit, type Part } from "./kit";
import { type Block, blocks, onWall, type Palette, slab } from "./rooms";
import { exitSign, letters } from "./signs";

const Q = Math.PI / 2;

/** Builds an exhibit on its own, then stands it `scale` times as large at `at`. */
function scaled(kit: Kit, room: number, at: V3, scale: number, build: (own: Kit) => void): void {
  const meshes: MeshData[] = [];
  const drawn: { mesh: number; material: MaterialId; matrix: Float32Array }[] = [];
  const own = new Kit({
    addMaterial: (m: Parameters<Engine["addMaterial"]>[0]) => kit.engine.addMaterial(m),
    addMesh: (mesh: MeshData) => meshes.push(mesh) - 1,
    createTransforms: () => {
      const matrix = new Float32Array(16);
      return { matrix, write: (m: Float32Array) => matrix.set(m) };
    },
    addBatch: (d: { mesh: number; material: MaterialId; transforms: { matrix: Float32Array } }) => {
      drawn.push({ mesh: d.mesh, material: d.material, matrix: d.transforms.matrix });
      return { visible: true };
    },
  } as unknown as Engine);
  build(own);
  own.flush();
  for (const { mesh, material, matrix: m } of drawn) {
    const source = meshes[mesh]!;
    const vertices = source.vertices.slice();
    for (let o = 0; o < vertices.length; o += 8) {
      const x = source.vertices[o]!;
      const y = source.vertices[o + 1]!;
      const z = source.vertices[o + 2]!;
      const nx = source.vertices[o + 3]!;
      const ny = source.vertices[o + 4]!;
      const nz = source.vertices[o + 5]!;
      for (let a = 0; a < 3; a++) {
        vertices[o + a] = at[a]! + scale * (m[a]! * x + m[4 + a]! * y + m[8 + a]! * z + m[12 + a]!);
        vertices[o + 3 + a] = m[a]! * nx + m[4 + a]! * ny + m[8 + a]! * nz;
      }
    }
    ex.addRaw(kit, room, material, { vertices, indices: source.indices });
  }
}

// ---- Cases ----

const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.05;

function cases(kit: Kit, list: Block[]): void {
  const glass = list.filter((b) => b.kind === Kind.case);
  const count = new Map<number, number>();
  for (const b of list) {
    if (b.kind !== Kind.plinth) continue;
    const [x, y, z] = b.centre;
    // The terminals stand on their own.
    if (terminals.some((t) => near(t[0], x) && near(t[2], z))) continue;
    const { room } = b;
    const n = count.get(room) ?? 0;
    count.set(room, n + 1);
    const top = y + b.half[1];
    ex.plinth(
      kit,
      room,
      b.centre,
      b.half,
      room === Room.east ? kit.materials.whitePaint : kit.materials.darkMarble,
      x > 0 === (room === Room.east || room === Room.upperEast) && Math.abs(x) > 14 ? -Q : 0,
    );
    const hood = glass.find(
      (g) => near(g.centre[0], x) && near(g.centre[2], z) && near(g.min[1], top),
    );
    if (!hood) continue;
    ex.caseGlassFrame(kit, room, hood.centre, hood.half);
    const at: V3 = [x, top + 0.012, z];
    const face = x < 0 ? Q * 0.8 : -Q * 0.8;
    switch (room) {
      case Room.atrium:
        if (n === 2) ex.bust(kit, room, at, 0.62, 0.5, 1);
        else ex.vase(kit, room, at, 0.62, n, n);
        break;
      case Room.west:
        if (n === 1) ex.bust(kit, room, at, 0.6, face, 0);
        else if (n === 3) ex.bust(kit, room, at, 0.6, face, 1);
        else ex.vase(kit, room, at, [0.52, 0, 0.62, 0, 0.3][n] ?? 0.5, face, n === 4 ? 2 : 0);
        break;
      case Room.east:
        if (n === 0) ex.ammonite(kit, room, at, 0.62, face);
        else
          ex.vase(
            kit,
            room,
            at,
            [0, 0.6, 0.3, 0.64][n] ?? 0.5,
            face,
            n === 2 ? 2 : n === 1 ? 3 : 1,
          );
        break;
      case Room.upperWest: {
        // Coins on a velvet stand, raised towards the eye.
        const stand = kit.mesh(kit.materials.felt, room);
        stand.box([x, top + 0.1, z], [0.3, 0.09, 0.22], 0.015);
        ex.coinTray(kit, room, [x, top + 0.19, z], face + n * 0.3);
        break;
      }
      case Room.upperEast:
        if (n === 0) ex.bust(kit, room, at, 0.66, Math.PI, 0);
        else ex.vase(kit, room, at, 0.66, face, n === 1 ? 3 : 1);
        break;
      default:
        if (n === 1) ex.ammonite(kit, room, at, 0.6, face);
        else ex.vase(kit, room, at, room === Room.upperNorthEast ? 0.6 : 0.34, face, n + 1);
    }
  }
}

// ---- The large pieces, benches and ropes ----

function pieces(kit: Kit, p: Palette, list: Block[]): void {
  for (const b of list) {
    const { room, centre, half, min } = b;
    const at: V3 = [centre[0], min[1], centre[2]];
    if (b.kind === Kind.bench) ex.bench(kit, room, at, half);
    if (b.kind !== Kind.exhibit) continue;
    const base = (height: number, material: MaterialId): void => {
      const gap = 0.05;
      slab(
        kit.mesh(p.ink, room, false),
        [centre[0] - half[0] + 0.06, min[1], centre[2] - half[2] + 0.06],
        [centre[0] + half[0] - 0.06, min[1] + gap, centre[2] + half[2] - 0.06],
      );
      slab(
        kit.mesh(material, room),
        [centre[0] - half[0], min[1] + gap, centre[2] - half[2]],
        [centre[0] + half[0], min[1] + height, centre[2] + half[2]],
        0.02,
      );
    };
    const top = (height: number): V3 => [centre[0], min[1] + height, centre[2]];
    if (room === Room.atrium) {
      base(0.22, kit.materials.darkMarble);
      scaled(kit, room, top(0.22), 1.3, (own) => ex.ringSculpture(own, room, [0, 0, 0], 0.5));
    } else if (room === Room.west) {
      base(0.42, kit.materials.stone);
      scaled(kit, room, top(0.42), 0.87, (own) => ex.torsoSculpture(own, room, [0, 0, 0], 0.7));
    } else if (room === Room.east) {
      base(0.1, kit.materials.darkMarble);
      scaled(kit, room, top(0.1), 1.17, (own) => ex.engine(own, room, [0, 0, 0], 0));
    } else if (room === Room.upperEast) {
      base(0.3, kit.materials.darkMarble);
      scaled(kit, room, top(0.3), 0.78, (own) => ex.ringSculpture(own, room, [0, 0, 0], -0.8));
    } else if (room === Room.upperNorthWest) {
      base(0.45, kit.materials.marble);
      scaled(kit, room, top(0.45), 0.86, (own) => ex.torsoSculpture(own, room, [0, 0, 0], -0.4));
    } else {
      base(0.85, kit.materials.darkMarble);
      ex.vase(kit, room, top(0.85), 1.45, 0.4, 0);
    }
  }
  // Ropes round the great sculpture.
  const corners: V3[] = [
    [-2.85, 0, 2.35],
    [0.45, 0, 2.35],
    [0.45, 0, 5.65],
    [-2.85, 0, 5.65],
  ];
  for (let i = 0; i < 4; i++) {
    ex.ropeBarrier(kit, Room.atrium, corners[i]!, corners[(i + 1) % 4]!);
  }
}

// ---- Paintings ----

/** room, canvas centre (x, height above the floor, z), yaw of the wall's normal, width, height, picture. */
type Hung = readonly [number, number, number, number, number, number, number];
const W = Room.upperWest;
const E = Room.upperEast;
const NW = Room.upperNorthWest;
const NE = Room.upperNorthEast;
export const PAINTINGS: readonly Hung[] = [
  // lower galleries: the free walls
  [Room.west, -14, 7.55, 0, 1.6, 1.07, 0],
  [Room.west, -14, 7.25, Math.PI, 1.5, 1.07, 2],
  [Room.east, 12.55, 10.6, Q, 1.4, 1, 3],
  [Room.east, 12.25, 10.6, -Q, 1.3, 0.93, 6],
  // upper west
  [W, -20, 3.4, Q, 1.5, 1, 0],
  [W, -20, 7.4, Q, 0.75, 1, 5],
  [W, -20, 10.2, Q, 1.8, 1.2, 2],
  [W, -17, 15, Math.PI, 1.3, 0.93, 4],
  [W, -10.5, 15, Math.PI, 0.9, 1.2, 1],
  [W, -14.05, 10, Q, 2.1, 1.4, 7],
  [W, -14.35, 10, -Q, 1.7, 1.13, 3],
  // upper east
  [E, 20, 3, -Q, 0.9, 1.2, 1],
  [E, 20, 7.5, -Q, 1.95, 1.3, 7],
  [E, 20, 12.5, -Q, 1.2, 0.86, 6],
  [E, 16.5, 15, Math.PI, 1.65, 1.1, 0],
  [E, 13.8, 9.65, 0, 2.1, 1.4, 2],
  [E, 13.8, 9.35, Math.PI, 0.82, 1.1, 5],
  // upper north
  [NW, -20, -11, Q, 1.6, 1.07, 3],
  [NW, -20, -5, Q, 0.9, 1.2, 1],
  [NW, -18, -15, 0, 1.4, 1, 6],
  [NW, -10.5, -15, 0, 1.5, 1, 4],
  [NW, -14, -7.25, 0, 1.95, 1.3, 0],
  [NW, -14, -7.55, Math.PI, 1.8, 1.2, 7],
  [NE, 20, -5, -Q, 1.6, 1.07, 2],
  [NE, 15, -15, 0, 0.9, 1.2, 5],
  [NE, 18, -0.1, Math.PI, 1.3, 0.93, 4],
  [NE, 13, -6.85, 0, 1.95, 1.3, 6],
  [NE, 13, -7.15, Math.PI, 1.65, 1.1, 3],
];

function paintings(kit: Kit): void {
  for (const [room, x, z, yaw, width, height, index] of PAINTINGS) {
    ex.painting(kit, room, [x, rooms[room]!.min[1] + 1.55, z], yaw, width, height, index);
  }
}

// ---- Server room ----

const LED_COLOURS = [
  [0.05, 2.2, 0.5],
  [0.05, 2.6, 0.6],
  [3.2, 1.3, 0.04],
  [0.1, 0.9, 3.6],
] as const;

/** Racks: carcass, unit fronts, perforated doors on both long faces, and LEDs in four groups. */
function racks(kit: Kit, p: Palette, list: Block[]): Mesher[] {
  const { darkSteel, black } = kit.materials;
  const leds = LED_COLOURS.map(() => new Mesher());
  let seed = 11;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const b of list) {
    if (b.kind !== Kind.rack) continue;
    const { room, min, max, centre, half } = b;
    const alongX = half[0] > half[2];
    const long = alongX ? half[0] : half[2];
    const deep = alongX ? half[2] : half[0];
    const inner = kit.mesh(black, room);
    const face = kit.mesh(p.steelDull, room, false);
    const post = kit.mesh(darkSteel, room);
    const bar = kit.mesh(darkSteel, room, false);
    const units = Math.round(long / 0.3);
    const wide = (long * 2) / units;
    // Faces towards the room; the rack on the west wall only has one.
    const sides = alongX ? [0, Math.PI] : [Q];
    const origin: V3 = [centre[0], min[1], centre[2]];
    const h = max[1] - min[1];
    const yaws = alongX ? 0 : Q;
    inner.box(
      [centre[0], centre[1], centre[2]],
      [long - 0.02, half[1] - 0.04, deep - 0.06],
      0,
      yaws,
    );
    post.box([centre[0], max[1] - 0.025, centre[2]], [long, 0.025, deep], 0.006, yaws);
    post.box([centre[0], min[1] + 0.05, centre[2]], [long, 0.05, deep], 0.006, yaws);
    for (const end of [-1, 1]) {
      post.box(
        onWall(origin, yaws, end * (long - 0.012), h / 2, 0),
        [0.012, h / 2, deep],
        0.004,
        yaws,
      );
    }
    for (const yaw of sides) {
      const out = deep;
      for (let u = 0; u < units; u++) {
        const mid = -long + wide * (u + 0.5);
        for (const e of [-1, 1]) {
          post.box(
            onWall(origin, yaw, mid + e * (wide / 2 - 0.018), h / 2, out - 0.014),
            [0.017, h / 2 - 0.05, 0.014],
            0.004,
            yaw,
          );
        }
        for (let y = 0.14; y < h - 0.12; y += 0.089) {
          if (random() < 0.12) continue;
          face.box(
            onWall(origin, yaw, mid, y, out - 0.058),
            [wide / 2 - 0.05, 0.037, 0.004],
            0,
            yaw,
          );
          const n = 2 + Math.floor(random() * 6);
          for (let k = 0; k < n; k++) {
            const r = random();
            const group = r < 0.45 ? 0 : r < 0.68 ? 1 : r < 0.82 ? 2 : 3;
            const x = mid - wide / 2 + 0.085 + k * 0.026 + (k > 3 ? 0.18 : 0);
            const at = (du: number, dv: number): V3 =>
              onWall(origin, yaw, x + du, y + dv, out - 0.052);
            leds[group]!.face(
              [at(-0.006, -0.004), at(0.006, -0.004), at(0.006, 0.004), at(-0.006, 0.004)],
              [Math.sin(yaw), 0, Math.cos(yaw)],
            );
          }
        }
        // The perforated door in front of them, and its handle.
        for (let x = mid - wide / 2 + 0.06; x < mid + wide / 2 - 0.05; x += 0.045) {
          bar.box(
            onWall(origin, yaw, x, h / 2, out - 0.008),
            [0.0022, h / 2 - 0.09, 0.002],
            0,
            yaw,
          );
        }
        for (let y = 0.45; y < h - 0.2; y += 0.44) {
          bar.box(
            onWall(origin, yaw, mid, y, out - 0.008),
            [wide / 2 - 0.035, 0.006, 0.003],
            0,
            yaw,
          );
        }
        kit
          .mesh(kit.materials.chrome, room, false)
          .box(
            onWall(origin, yaw, mid + wide / 2 - 0.05, 1.1, out - 0.002),
            [0.008, 0.07, 0.006],
            0.003,
            yaw,
          );
      }
    }
  }
  return leds;
}

/** Cable trays under the server room's ceiling, with their runs. */
function trays(kit: Kit, p: Palette): void {
  const room = Room.server;
  const steel = kit.mesh(kit.materials.steel, room);
  const cable = kit.mesh(p.cable, room);
  const y = rooms[room]!.max[1] - 0.1;
  for (const z of [-9.4, -7, -4.2, -1.8]) {
    for (const s of [-0.2, 0.2])
      slab(steel, [-19.9, y - 0.02, z + s - 0.008], [-7.8, y + 0.03, z + s + 0.008], 0.003);
    for (let x = -19.8; x < -7.8; x += 0.3)
      slab(steel, [x, y - 0.02, z - 0.2], [x + 0.035, y - 0.006, z + 0.2]);
    for (let k = 0; k < 5; k++) {
      const off = -0.14 + k * 0.065;
      cable.pipe(
        Array.from({ length: 9 }, (_, i): V3 => [
          -19.9 + i * 1.51,
          y + 0.012 + 0.006 * Math.sin(i * 2 + k),
          z + off + 0.02 * Math.sin(i * 1.3 + k * 2),
        ]),
        0.016 + (k % 2) * 0.006,
        5,
      );
    }
  }
}

// ---- Vault ----

/** Rows of safe-deposit doors on a face of `width` x `height`, standing from `at`. */
function deposit(
  kit: Kit,
  p: Palette,
  at: V3,
  yaw: number,
  width: number,
  height: number,
  room: number,
): void {
  const door = kit.mesh(p.safe, room);
  const hardware = kit.mesh(p.brass, room, false);
  const dark = kit.mesh(p.ink, room, false);
  const cols = Math.max(1, Math.round(width / 0.34));
  const lines = Math.max(1, Math.round(height / 0.235));
  const w = width / cols;
  const h = height / lines;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < lines; j++) {
      const u = -width / 2 + w * (i + 0.5);
      const y = h * (j + 0.5);
      door.box(onWall(at, yaw, u, y, 0.012), [w / 2 - 0.009, h / 2 - 0.009, 0.012], 0.005, yaw);
      hardware.box(onWall(at, yaw, u + w * 0.28, y, 0.028), [0.012, 0.028, 0.006], 0, yaw);
      hardware.box(
        onWall(at, yaw, u - w * 0.18, y + h * 0.22, 0.026),
        [0.035, 0.016, 0.002],
        0,
        yaw,
      );
      dark.box(onWall(at, yaw, u - w * 0.18, y - h * 0.1, 0.026), [0.008, 0.012, 0.003], 0, yaw);
    }
  }
}

/** The great round door, in relief on the face of the big safe that looks along -x. */
function roundDoor(kit: Kit, p: Palette, at: V3, room: number): void {
  const ring = (m: Mesher, profile: readonly (readonly [number, number])[]): void =>
    m.lathe(profile, 48, at, "x");
  const steel = kit.mesh(kit.materials.steel, room);
  const dull = kit.mesh(p.steelDull, room);
  // Profiles run towards -x, so that their outside faces the room.
  ring(dull, [
    [0, 1.12],
    [-0.04, 1.1],
    [-0.05, 0.99],
    [-0.01, 0.97],
  ]);
  ring(steel, [
    [-0.01, 0.97],
    [-0.08, 0.93],
    [-0.09, 0.62],
    [-0.06, 0.6],
    [-0.06, 0.45],
    [-0.1, 0.42],
    [-0.105, 0.001],
  ]);
  const chrome = kit.mesh(kit.materials.chrome, room);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    chrome.box(
      [at[0] - 0.095, at[1] + Math.sin(a) * 0.78, at[2] + Math.cos(a) * 0.78],
      [0.018, 0.05, 0.05],
      0.015,
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    const d: V3 = [0, Math.sin(a) * 0.34, Math.cos(a) * 0.34];
    chrome.pipe(
      [
        [at[0] - 0.12, at[1] - d[1], at[2] - d[2]],
        [at[0] - 0.12, at[1] + d[1], at[2] + d[2]],
      ],
      0.022,
      8,
    );
  }
  chrome.pipe(
    [
      [at[0] - 0.09, at[1], at[2]],
      [at[0] - 0.12, at[1], at[2]],
    ],
    0.08,
    16,
  );
}

function vault(kit: Kit, p: Palette, list: Block[]): void {
  const body = (b: Block, inset: number): void => {
    slab(
      kit.mesh(p.steelDull, b.room),
      [b.min[0] + inset, b.min[1], b.min[2] + inset],
      [b.max[0] - inset, b.max[1], b.max[2] - inset],
      0.01,
    );
  };
  for (const b of list) {
    if (b.kind !== Kind.steel || b.room !== Room.vault) continue;
    body(b, 0.03);
    const width = b.max[0] - b.min[0];
    if (width > 2) {
      for (const [z, yaw] of [
        [b.max[2] - 0.03, 0],
        [b.min[2] + 0.03, Math.PI],
      ] as const) {
        deposit(kit, p, [b.centre[0], 0.12, z], yaw, width - 0.12, b.max[1] - 0.2, b.room);
      }
    } else {
      roundDoor(kit, p, [b.min[0] + 0.03, 1.2, b.centre[2]], b.room);
      for (const e of [-1, 1]) {
        deposit(kit, p, [b.min[0] + 0.03, 0.1, b.centre[2] + e * 1.72], -Q, 0.85, 2.2, b.room);
      }
    }
  }
  // Walls of boxes.
  deposit(kit, p, [10.7, 0.14, -11.4], 0, 5.6, 2.35, Room.vault);
  deposit(kit, p, [18.2, 0.14, -0.1], Math.PI, 3.4, 2.35, Room.vault);
}

// ---- Corridor ----

function lockers(kit: Kit, p: Palette, list: Block[]): void {
  for (const b of list) {
    if (b.kind !== Kind.steel || b.room !== Room.corridor) continue;
    const { room, min, max, centre } = b;
    slab(kit.mesh(kit.materials.darkSteel, room), min, [max[0], max[1], max[2] - 0.03], 0.008);
    const door = kit.mesh(kit.materials.greyPaint, room);
    const dark = kit.mesh(p.ink, room, false);
    const n = 7;
    const w = (max[0] - min[0]) / n;
    for (let i = 0; i < n; i++) {
      const x = min[0] + w * (i + 0.5);
      door.box(
        [x, max[1] / 2 + 0.03, max[2] - 0.016],
        [w / 2 - 0.008, max[1] / 2 - 0.05, 0.016],
        0.006,
      );
      for (let k = 0; k < 5; k++) {
        for (const y of [1.66, 0.28]) {
          dark.box([x, y + k * 0.035, max[2]], [w * 0.3, 0.006, 0.0015]);
        }
      }
      kit
        .mesh(kit.materials.chrome, room, false)
        .box([x + w * 0.32, 1.05, max[2] + 0.006], [0.012, 0.055, 0.008], 0.004);
      kit
        .mesh(kit.materials.whitePlastic, room, false)
        .box([x, 1.52, max[2] + 0.001], [0.05, 0.025, 0.001]);
    }
    slab(
      kit.mesh(kit.materials.steel, room),
      [min[0], max[1] - 0.02, min[2]],
      [max[0], max[1], centre[2] + 0.3],
      0.004,
    );
  }
}

function pipes(kit: Kit, p: Palette): void {
  const room = Room.corridor;
  const run = (material: MaterialId, z: number, y: number, r: number): void => {
    kit.mesh(material, room).pipe(
      [
        [-20, y, z],
        [20, y, z],
      ],
      r,
      10,
    );
    const clamp = kit.mesh(kit.materials.darkSteel, room, false);
    for (let x = -18.5; x < 20; x += 2.3) {
      clamp.box([x, (y + 2.5) / 2, z], [0.02, (2.5 - y) / 2 + r + 0.006, r + 0.006], 0.004);
    }
  };
  run(p.redPaint, -11.85, 2.43, 0.042);
  run(kit.materials.steel, -12.05, 2.44, 0.032);
  run(kit.materials.greyPaint, -12.25, 2.425, 0.05);
  run(p.cable, -14.9, 2.44, 0.025);
  run(p.cable, -14.96, 2.4, 0.018);
  // Junction boxes and a fire extinguisher cabinet.
  const box = kit.mesh(kit.materials.greyPaint, room);
  for (const x of [-12, -3.5, 4.2, 12]) box.box([x, 1.75, -14.95], [0.16, 0.2, 0.05], 0.012);
  const red = kit.mesh(p.redPaint, room);
  for (const x of [-4.6, 5.4]) {
    red.box([x, 1.0, -14.94], [0.2, 0.34, 0.06], 0.02);
    letters(kit.mesh(kit.materials.whitePlastic, room, false), "FIRE", 0.09, [x, 1.2, -14.88], 0);
  }
}

/** The corridor's other wall: conduits, switch cabinets and their lamps. */
function cabinets(kit: Kit, p: Palette): void {
  const room = Room.corridor;
  const face = -11.6;
  const body = kit.mesh(kit.materials.greyPaint, room);
  const dark = kit.mesh(p.ink, room, false);
  const chrome = kit.mesh(kit.materials.chrome, room, false);
  const conduit = kit.mesh(kit.materials.steel, room, false);
  const green = kit.mesh(kit.glow([0.1, 2, 0.5]), room, false);
  const labels = kit.mesh(p.safety, room, false);
  for (const x of [-18.2, -10.2, -5.2, 4.6, 9.8, 18]) {
    body.box([x, 1.35, face - 0.05], [0.42, 0.55, 0.05], 0.012);
    dark.box([x, 1.35, face - 0.101], [0.005, 0.52, 0.001]);
    for (const s of [-1, 1]) {
      chrome.box([x + s * 0.06, 1.3, face - 0.106], [0.01, 0.05, 0.006], 0.003);
      for (let k = 0; k < 6; k++) {
        dark.box([x + s * 0.21, 0.92 + k * 0.03, face - 0.101], [0.13, 0.006, 0.001]);
      }
    }
    labels.box([x - 0.21, 1.72, face - 0.101], [0.08, 0.05, 0.001]);
    green.box([x + 0.32, 1.82, face - 0.103], [0.012, 0.012, 0.003]);
    for (const dx of [-0.24, 0.02, 0.26]) {
      conduit.pipe(
        [
          [x + dx, 1.9, face - 0.035],
          [x + dx, 2.5, face - 0.035],
        ],
        0.018,
        6,
      );
    }
  }
  for (const y of [2.14, 2.22]) {
    conduit.pipe(
      [
        [-19.9, y, face - 0.03],
        [-16.4, y, face - 0.03],
      ],
      0.016,
      6,
    );
    for (const [a, b] of [
      [-13.6, -1.6],
      [1.6, 13.6],
      [16.4, 19.9],
    ] as const) {
      conduit.pipe(
        [
          [a, y, face - 0.03],
          [b, y, face - 0.03],
        ],
        0.016,
        6,
      );
    }
  }
}

/** Yellow and black on the floor: `at` is the middle of one end, stripes across a strip. */
function hazard(
  kit: Kit,
  p: Palette,
  room: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
): void {
  const yellow = kit.mesh(p.safety, room, false);
  slab(kit.mesh(p.ink, room, false), [x0, 0, z0], [x1, 0.003, z1]);
  const alongX = x1 - x0 > z1 - z0;
  const [a, b] = alongX ? [x0, x1] : [z0, z1];
  const across = alongX ? z1 - z0 : x1 - x0;
  for (let t = a; t + 0.1 + across <= b + 1e-6; t += 0.2) {
    const at = (s: number, d: number): V3 => (alongX ? [s, 0.0045, z0 + d] : [x0 + d, 0.0045, s]);
    yellow.face(
      [at(t, 0), at(t + 0.1, 0), at(t + 0.1 + across, across), at(t + across, across)],
      [0, 1, 0],
    );
  }
}

function docks(kit: Kit, p: Palette): void {
  const room = Room.corridor;
  for (const mount of rovers) {
    const [x, , z] = mount.pos;
    const side = Math.sign(x);
    const wall = side * 20;
    const yaw = side > 0 ? -Q : Q;
    const at: V3 = [wall, 0, z];
    const plate = kit.mesh(kit.materials.darkSteel, room);
    plate.box(onWall(at, yaw, 0, 0.55, 0.035), [0.45, 0.42, 0.035], 0.012, yaw);
    plate.box(onWall(at, yaw, 0, 0.012, 0.06), [0.5, 0.012, 0.06], 0.004, yaw);
    for (const u of [-0.16, 0.16]) {
      kit.mesh(p.brass, room).box(onWall(at, yaw, u, 0.42, 0.09), [0.04, 0.025, 0.02], 0.006, yaw);
    }
    kit
      .mesh(kit.glow([0.1, 1.6, 2.4]), room, false)
      .box(onWall(at, yaw, 0, 0.88, 0.072), [0.3, 0.012, 0.003], 0, yaw);
    letters(
      kit.mesh(kit.materials.whitePlastic, room, false),
      "CHARGE",
      0.08,
      onWall(at, yaw, 0, 1.12, 0.004),
      yaw,
    );
    const x0 = x - 0.55;
    const x1 = x + 0.55;
    for (const dz of [-0.62, 0.54]) hazard(kit, p, room, x0, x1, z + dz, z + dz + 0.08);
  }
  for (const [x, w] of [
    [-15, 1.3],
    [15, 1.3],
    [0, 1.5],
  ] as const) {
    hazard(kit, p, room, x - w, x + w, -11.85, -11.66);
  }
}

// ---- Reception ----

function reception(kit: Kit, p: Palette, list: Block[]): void {
  const b = list.find((q) => q.kind === Kind.steel && q.room === Room.atrium && q.half[1] < 3);
  if (!b) return;
  const { min, max, room } = b;
  const front = min[2];
  slab(kit.mesh(kit.materials.darkMarble, room), [min[0], 0, front + 0.02], max, 0.02);
  const oak = kit.mesh(kit.materials.oak, room);
  for (let x = min[0] + 0.05; x < max[0] - 0.08; x += 0.1) {
    slab(oak, [x, 0.08, front - 0.02], [x + 0.065, 1.02, front + 0.02], 0.008);
  }
  slab(
    kit.mesh(kit.materials.marble, room),
    [min[0] - 0.02, 1.02, front - 0.1],
    [max[0] + 0.02, 1.08, front + 0.02],
    0.01,
  );
  slab(
    kit.mesh(kit.glow([2.6, 1.7, 0.8]), room, false),
    [min[0] + 0.05, 1.005, front - 0.06],
    [max[0] - 0.05, 1.018, front - 0.03],
  );
  const brass = kit.mesh(p.brass, room);
  letters(brass, "INFORMATION", 0.2, [0, 2.12, front + 0.02], Math.PI, 0.025);
  letters(brass, "TICKETS - CLOAKROOM - GUIDES", 0.075, [0, 1.82, front + 0.02], Math.PI, 0.01);
  for (const x of [-1.1, 1.1]) {
    kit.mesh(kit.materials.black, room).box([x, 1.27, front - 0.02], [0.24, 0.16, 0.02], 0.006);
    kit
      .mesh(kit.glow([0.06, 0.16, 0.3]), room, false)
      .box([x, 1.27, front + 0.001], [0.22, 0.14, 0.001]);
  }
}

/** Fills the building. The returned part blinks the server's lamps. */
export function furnish(kit: Kit, p: Palette, sim: Sim): Part {
  const list = blocks(sim);
  cases(kit, list);
  pieces(kit, p, list);
  paintings(kit);
  const leds = racks(kit, p, list);
  trays(kit, p);
  vault(kit, p, list);
  lockers(kit, p, list);
  pipes(kit, p);
  docks(kit, p);
  cabinets(kit, p);
  reception(kit, p, list);
  exitSign(kit, [-20, 2.15, -13.3], Q, "EXIT →");

  const transforms = kit.engine.createTransforms(1);
  transforms.write(IDENTITY);
  const groups: Batch[] = leds.map((mesher, i) =>
    kit.engine.addBatch({
      mesh: kit.engine.addMesh(mesher.build()),
      material: kit.glow(LED_COLOURS[i]!),
      transforms,
      instances: new Uint32Array([0]),
      castsShadow: false,
      room: Room.server,
    }),
  );
  return {
    update({ time }) {
      // Group 0 burns steadily; the others at their own rhythms.
      groups[1]!.visible = (time * 2.3) % 1 < 0.7;
      groups[2]!.visible = (time * 0.9) % 1 < 0.45;
      groups[3]!.visible = (time * 5.1) % 1 < 0.6 || (time * 0.37) % 1 < 0.4;
    },
  };
}
