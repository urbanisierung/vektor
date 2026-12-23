/**
 * The building: walls, floors and ceilings exactly where the solids are, and the trim on them. Trim
 * stays within 12 cm of a surface and never crosses an opening.
 */
import type { Material, MaterialId } from "@vektor/engine";
import {
  ANY_ROOM,
  FIRST_PANE,
  FIRST_VENT,
  HATCH,
  Kind,
  type MuseumPortal,
  portals,
  Room,
  rooms,
  SHAFT,
  SKYLIGHT,
} from "@vektor/heist-wasm";
import { Mesher, type Sim, SOLID_STRIDE, Solid, solidsMesh, type V3 } from "@vektor/shell";
import { addRaw } from "./exhibits";
import { type Kit, NO_ROOM } from "./kit";
import { Layer, SIZES } from "./materials";

/** The museum's own materials, next to `kit.materials`. */
export function createPalette(kit: Kit) {
  const m = (material: Material): MaterialId => kit.engine.addMaterial(material);
  const tex = (layer: number, r: number, g: number, b: number, roughness = 1, metallic = 0) =>
    m({ baseColor: [r, g, b], roughness, metallic, layer, tiling: 1 / SIZES[layer]! });
  return {
    /** For `paving`, by mesh UVs. */
    paving: m({ baseColor: [0.72, 0.7, 0.67], roughness: 1, layer: Layer.marble }),
    /** Lower west: deep blue-green. */
    teal: tex(Layer.plaster, 0.045, 0.115, 0.12),
    /** Lower east: the design gallery. */
    white: tex(Layer.plaster, 0.55, 0.55, 0.53),
    wine: tex(Layer.plaster, 0.2, 0.038, 0.028),
    ochre: tex(Layer.plaster, 0.34, 0.19, 0.055),
    serverWall: tex(Layer.plaster, 0.055, 0.065, 0.085),
    concrete: tex(Layer.plaster, 0.2, 0.21, 0.21, 0.85),
    concreteFloor: tex(Layer.plaster, 0.12, 0.125, 0.125, 0.5),
    corridorWall: tex(Layer.plaster, 0.27, 0.27, 0.25),
    ceilingDark: tex(Layer.plaster, 0.1, 0.1, 0.105),
    tile: tex(Layer.paint, 0.045, 0.048, 0.055, 0.8),
    upperFloor: tex(Layer.oak, 0.46, 0.28, 0.15),
    sill: tex(Layer.stone, 0.45, 0.42, 0.37),
    steelDull: tex(Layer.steel, 0.3, 0.31, 0.32, 1.3, 1),
    safe: tex(Layer.steel, 0.3, 0.33, 0.36, 1.2, 0.35),
    vent: tex(Layer.duct, 0.3, 0.33, 0.37, 1.1, 0.45),
    ink: m({ baseColor: [0.004, 0.004, 0.005], roughness: 0.9 }),
    brass: m({ baseColor: [0.6, 0.42, 0.17], roughness: 0.3, metallic: 1 }),
    safety: m({ baseColor: [0.55, 0.36, 0.01], roughness: 0.6 }),
    redPaint: tex(Layer.paint, 0.28, 0.012, 0.01),
    cable: m({ baseColor: [0.01, 0.012, 0.02], roughness: 0.55 }),
  };
}
export type Palette = ReturnType<typeof createPalette>;

/** A box by its corners. */
export function slab(m: Mesher, min: V3, max: V3, bevel = 0): void {
  m.box(
    [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
    [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2],
    bevel,
  );
}

/** Seen from a wall: `u` to the right, `y` up, `out` off the wall. `yaw` turns +Z into the normal. */
export function onWall(at: V3, yaw: number, u: number, y: number, out: number): V3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [at[0] + c * u + s * out, at[1] + y, at[2] - s * u + c * out];
}

/** One solid of the sim as a box by its corners. */
export interface Block {
  index: number;
  kind: number;
  room: number;
  min: V3;
  max: V3;
  centre: V3;
  half: V3;
}

export function blocks(sim: Pick<Sim, "solids" | "solidCount">): Block[] {
  const s = sim.solids;
  return Array.from({ length: sim.solidCount }, (_, index) => {
    const o = index * SOLID_STRIDE;
    const centre: V3 = [s[o]!, s[o + 1]!, s[o + 2]!];
    const half: V3 = [s[o + 3]!, s[o + 4]!, s[o + 5]!];
    return {
      index,
      kind: s[o + Solid.kind]!,
      room: s[o + Solid.room]!,
      centre,
      half,
      min: [centre[0] - half[0], centre[1] - half[1], centre[2] - half[2]],
      max: [centre[0] + half[0], centre[1] + half[1], centre[2] + half[2]],
    };
  });
}

interface Look {
  wall: MaterialId;
  floor: MaterialId;
  ceiling: MaterialId;
}

function looks(kit: Kit, p: Palette): Look[] {
  const { marble, plaster, ceiling } = kit.materials;
  const gallery = (wall: MaterialId): Look => ({ wall, floor: marble, ceiling });
  const upper = (wall: MaterialId): Look => ({ wall, floor: p.upperFloor, ceiling });
  return [
    gallery(plaster),
    gallery(p.teal),
    gallery(p.white),
    { wall: p.serverWall, floor: p.tile, ceiling: p.ceilingDark },
    { wall: p.concrete, floor: p.concreteFloor, ceiling: p.ceilingDark },
    { wall: p.corridorWall, floor: p.concreteFloor, ceiling: p.ceilingDark },
    upper(p.wine),
    upper(p.ochre),
    upper(p.wine),
    upper(p.ochre),
    gallery(plaster),
  ];
}

function shell(kit: Kit, p: Palette, list: Block[], look: Look[]): void {
  const { darkMarble } = kit.materials;
  const slabs = new Map<number, number[]>();
  for (const b of list) {
    const { kind, room, min, max } = b;
    if (kind === Kind.duct) slab(kit.mesh(p.vent, room), min, max);
    else if (kind === Kind.marble) {
      const floor = room === ANY_ROOM ? darkMarble : look[room]!.floor;
      if (floor === kit.materials.marble) {
        slab(kit.mesh(darkMarble, room), min, [max[0], max[1] - 0.003, max[2]]);
        paving(slabs, room, min, max);
      } else slab(kit.mesh(floor, room), min, max);
    } else if (kind === Kind.wall) {
      if (room === ANY_ROOM) slab(kit.mesh(p.sill, room), min, max);
      else {
        const flat = max[1] - min[1] < 0.11 && max[0] - min[0] > 0.5 && max[2] - min[2] > 0.5;
        const above = flat && min[1] > rooms[room]!.min[1] + 1;
        slab(kit.mesh(above ? look[room]!.ceiling : look[room]!.wall, room), min, max);
      }
    }
  }
  for (const [room, v] of slabs) {
    const indices = Uint32Array.from({ length: (v.length / 32) * 6 }, (_, i) => {
      return Math.floor(i / 6) * 4 + [0, 1, 2, 0, 2, 3][i % 6]!;
    });
    addRaw(kit, room, p.paving, { vertices: new Float32Array(v), indices }, false);
  }
}

/**
 * Marble slabs of 1 m on whole metres. Each shows one of the texture's 16 slabs in one of 8 ways, so no
 * pattern repeats and every joint is where a slab ends.
 */
export function paving(slabs: Map<number, number[]>, room: number, min: V3, max: V3): void {
  let v = slabs.get(room);
  if (!v) slabs.set(room, (v = []));
  const y = max[1];
  for (let i = Math.floor(min[0]); i < max[0]; i++) {
    for (let k = Math.floor(min[2]); k < max[2]; k++) {
      let h = Math.imul(i * 73856093 + Math.round(y * 10) * 83492791, 0x9e3779b1) ^ (k * 19349663);
      h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
      h = (h ^ (h >>> 13)) >>> 0;
      const [x0, x1] = [Math.max(min[0], i), Math.min(max[0], i + 1)];
      const [z0, z1] = [Math.max(min[2], k), Math.min(max[2], k + 1)];
      if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4) continue;
      for (const [x, z] of [
        [x0, z1],
        [x1, z1],
        [x1, z0],
        [x0, z0],
      ] as const) {
        let [a, b] = [x - i, z - k];
        if (h & 16) a = 1 - a;
        if (h & 32) b = 1 - b;
        if (h & 64) [a, b] = [b, a];
        v.push(x, y, z, 0, 1, 0, ((h & 3) + a) / 4, (((h >> 2) & 3) + b) / 4);
      }
    }
  }
}

/** Skirting, shadow gaps, picture rails and the atrium's grooves, on every wall of a room's skin. */
function wallTrim(kit: Kit, p: Palette, list: Block[]): void {
  const { darkSteel, darkMarble } = kit.materials;
  for (const b of list) {
    const { kind, room, min, max, half, centre } = b;
    if (kind !== Kind.wall || room >= FIRST_VENT) continue;
    const axis: number = half[0] < 0.06 ? 0 : half[2] < 0.06 ? 2 : -1;
    if (axis < 0 || half[1] < 0.06) continue;
    const bounds = rooms[room]!;
    const mid = (bounds.min[axis]! + bounds.max[axis]!) / 2;
    const side = centre[axis]! < mid ? 1 : -1;
    const face = centre[axis]! + side * half[axis]!;
    const other = axis === 0 ? 2 : 0;
    const from = Math.max(min[other]!, bounds.min[other]!);
    const to = Math.min(max[other]!, bounds.max[other]!);
    if (to - from < 0.05) continue;
    const strip = (
      material: MaterialId,
      y0: number,
      y1: number,
      proud: number,
      u0 = from,
      u1 = to,
    ) => {
      const lo: [number, number, number] = [0, y0, 0];
      const hi: [number, number, number] = [0, y1, 0];
      lo[axis] = Math.min(face, face + side * proud);
      hi[axis] = Math.max(face, face + side * proud);
      lo[other] = u0;
      hi[other] = u1;
      slab(kit.mesh(material, room, false), lo, hi, Math.min(0.004, proud / 3));
    };
    const floor = bounds.min[1];
    const top = bounds.max[1];
    const atrium = room === Room.atrium || room === Room.mezzanine;
    if (min[1] <= floor + 0.01) {
      if (atrium) {
        strip(darkMarble, floor, floor + 0.32, 0.02);
        strip(p.brass, floor + 0.32, floor + 0.335, 0.022);
      } else {
        strip(darkSteel, floor, floor + 0.11, 0.016);
        strip(p.ink, floor + 0.11, floor + 0.13, 0.004);
      }
    }
    if (max[1] >= top - 0.01) {
      strip(p.ink, top - 0.07, top, 0.006);
      strip(darkSteel, top - 0.085, top - 0.07, 0.014);
    }
    if (atrium) {
      // Recessed joints of the stone panels, on one grid in the world so cut walls read as one.
      for (let u = Math.ceil(from / 2.4) * 2.4; u < to; u += 2.4) {
        strip(p.ink, min[1], max[1], 0.003, u - 0.008, u + 0.008);
      }
      for (const y of [2.55, 4.0, 6.75]) {
        if (min[1] < y && max[1] > y) strip(p.ink, y - 0.008, y + 0.008, 0.003);
      }
    } else if (room === Room.corridor) {
      if (min[1] < 1.1 && max[1] > 1.16) {
        strip(p.safety, 1.1, 1.14, 0.003);
        strip(p.ink, 1.14, 1.16, 0.003);
      }
    } else if (room !== Room.server && room !== Room.vault) {
      const y = floor + 2.95;
      if (min[1] < y && max[1] > y + 0.03) strip(p.brass, y, y + 0.025, 0.018);
    }
  }
}

/** Four bars around the hole of a portal, on the face at `plane` of the axis, standing out by `side`. */
export function frame(
  m: Mesher,
  hole: { min: V3; max: V3 },
  axis: number,
  plane: number,
  side: number,
  width: number,
  proud: number,
  floor: boolean,
): void {
  const u = axis === 0 ? 2 : 0;
  const v = axis === 1 ? 2 : 1;
  const bar = (u0: number, u1: number, v0: number, v1: number): void => {
    const lo: [number, number, number] = [0, 0, 0];
    const hi: [number, number, number] = [0, 0, 0];
    lo[axis] = Math.min(plane, plane + side * proud);
    hi[axis] = Math.max(plane, plane + side * proud);
    lo[u] = u0;
    hi[u] = u1;
    lo[v] = v0;
    hi[v] = v1;
    slab(m, lo, hi, 0.006);
  };
  const { min, max } = hole;
  const bottom = floor ? min[v]! - width : min[v]!;
  bar(min[u]! - width, min[u]!, bottom, max[v]! + width);
  bar(max[u]!, max[u]! + width, bottom, max[v]! + width);
  bar(min[u]!, max[u]!, max[v]!, max[v]! + width);
  if (floor) bar(min[u]!, max[u]!, min[v]! - width, min[v]!);
}

const thinAxis = ({ min, max }: MuseumPortal): number => {
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  return size.indexOf(Math.min(...size));
};

function openings(kit: Kit, p: Palette): void {
  const { steel, darkSteel } = kit.materials;
  portals.forEach((portal, i) => {
    const [a, b] = portal.rooms;
    // The last portal is the door inside the server room's glass front.
    if (portal.door === HATCH || b === SHAFT || i === portals.length - 1) return;
    const axis = thinAxis(portal);
    const vent = a >= FIRST_VENT || b >= FIRST_VENT;
    for (const end of [-1, 1]) {
      const plane = end < 0 ? portal.min[axis]! : portal.max[axis]!;
      if (vent) {
        const duct = kit.mesh(steel, NO_ROOM, false);
        frame(duct, portal, axis, plane, end, 0.07, 0.018, true);
        // Screws at the corners of the flange.
        const u = axis === 0 ? 2 : 0;
        const v = axis === 1 ? 2 : 1;
        for (const cu of [portal.min[u]! - 0.035, portal.max[u]! + 0.035]) {
          for (const cv of [portal.min[v]! - 0.035, portal.max[v]! + 0.035]) {
            const at: [number, number, number] = [0, 0, 0];
            at[axis] = plane + end * 0.02;
            at[u] = cu;
            at[v] = cv;
            kit.mesh(darkSteel, NO_ROOM, false).box(at, [0.012, 0.012, 0.012], 0.004);
          }
        }
      } else if (axis !== 1 && portal.max[1] < 7) {
        frame(kit.mesh(p.sill, NO_ROOM), portal, axis, plane, end, 0.13, 0.035, false);
        frame(kit.mesh(darkSteel, NO_ROOM, false), portal, axis, plane, end, 0.025, 0.045, false);
      }
    }
  });
}

/** Slim steel frames round the panes of the glass fronts. The panes are another part's. */
function glassFronts(kit: Kit, list: Block[]): void {
  const steel = kit.mesh(kit.materials.steel, NO_ROOM, false);
  for (const b of list) {
    if (b.kind !== Kind.pane || b.index < FIRST_PANE) continue;
    const { min, max, centre } = b;
    const x = centre[0];
    for (const z of [min[2] + 0.018, max[2] - 0.018]) {
      slab(steel, [x - 0.035, min[1], z - 0.018], [x + 0.035, max[1], z + 0.018], 0.005);
    }
    for (const [y0, y1] of [
      [min[1], min[1] + 0.07],
      [max[1] - 0.05, max[1]],
    ] as const) {
      slab(steel, [x - 0.04, y0, min[2]], [x + 0.04, y1, max[2]], 0.006);
    }
  }
}

/** Folded seams with their screws every metre of the air ducts. */
function ducts(kit: Kit): void {
  const { steel, darkSteel } = kit.materials;
  for (let r = FIRST_VENT; r < SHAFT; r++) {
    const bounds = rooms[r]!;
    const size = [0, 1, 2].map((i) => bounds.max[i]! - bounds.min[i]!);
    const long = size.indexOf(Math.max(...size));
    const seam = kit.mesh(steel, r, false);
    const screw = kit.mesh(darkSteel, r, false);
    const holes = portals.filter((q) => q.rooms.includes(r));
    for (let t = Math.ceil(bounds.min[long]!) + 0.5; t < bounds.max[long]! - 0.1; t += 1) {
      for (let axis = 0; axis < 3; axis++) {
        if (axis === long) continue;
        const across = 3 - long - axis;
        for (const side of [-1, 1]) {
          const plane = side < 0 ? bounds.min[axis]! : bounds.max[axis]!;
          const lo: [number, number, number] = [0, 0, 0];
          const hi: [number, number, number] = [0, 0, 0];
          lo[axis] = Math.min(plane, plane - side * 0.012);
          hi[axis] = Math.max(plane, plane - side * 0.012);
          lo[long] = t - 0.02;
          hi[long] = t + 0.02;
          lo[across] = bounds.min[across]!;
          hi[across] = bounds.max[across]!;
          const open = holes.some(
            (q) =>
              q.min[axis]! - 0.21 <= plane &&
              q.max[axis]! + 0.21 >= plane &&
              q.min[long]! - 0.05 < t &&
              q.max[long]! + 0.05 > t,
          );
          if (open) continue;
          slab(seam, lo, hi, 0.003);
          for (const f of [0.08, 0.5, 0.92]) {
            const at: [number, number, number] = [0, 0, 0];
            at[axis] = plane - side * 0.015;
            at[long] = t;
            at[across] = bounds.min[across]! + size[across]! * f;
            screw.box(at, [0.009, 0.009, 0.009], 0.003);
          }
        }
      }
    }
  }
}

/** The ceiling rails the gallery spots hang from, by room: x of each run along z. */
export const TRACKS: readonly (readonly [number, readonly number[], number, number])[] = [
  [Room.west, [-18.6, -15.4, -12, -9], 0.6, 14.4],
  [Room.east, [9, 12, 15.6, 18.6], 0.6, 14.4],
  [Room.upperWest, [-18.6, -15.4, -12.6, -9.4], 0.6, 14.4],
  [Room.upperEast, [9.4, 12.6, 15.4, 18.6], 0.6, 14.4],
  [Room.upperNorthWest, [-18.6, -12, -9], -14.4, -0.6],
  [Room.upperNorthEast, [9, 12, 18.6], -14.4, -0.6],
];

function tracks(kit: Kit, p: Palette): void {
  for (const [room, xs, z0, z1] of TRACKS) {
    const top = rooms[room]!.max[1];
    for (const x of xs) {
      slab(kit.mesh(p.ink, room, false), [x - 0.07, top - 0.006, z0], [x + 0.07, top, z1]);
      slab(
        kit.mesh(kit.materials.darkSteel, room, false),
        [x - 0.022, top - 0.04, z0],
        [x + 0.022, top - 0.006, z1],
        0.006,
      );
    }
  }
}

/** Server room tiles and the oak's brass threshold lines. */
function floors(kit: Kit, p: Palette): void {
  const joint = kit.mesh(p.ink, Room.server, false);
  const { min, max } = rooms[Room.server]!;
  for (let x = min[0] + 0.6; x < max[0]; x += 0.6) {
    slab(joint, [x - 0.005, 0, min[2]], [x + 0.005, 0.0015, max[2]]);
  }
  for (let z = min[2] + 0.6; z < max[2]; z += 0.6) {
    slab(joint, [min[0], 0, z - 0.005], [max[0], 0.0016, z + 0.005]);
  }
  // Perforated supply tiles in front of the racks.
  for (const z of [-8.2, -5.6, -3]) {
    for (let x = -13.6; x < -10; x += 0.6) {
      for (let k = 1; k < 9; k++) {
        slab(joint, [x + 0.07, 0, z + k * 0.065 - 0.3], [x + 0.53, 0.0022, z + k * 0.065 - 0.27]);
      }
    }
  }
}

/** Gallery edges: the slabs' fascia towards the atrium and the mezzanine's rail. */
function edges(kit: Kit, p: Palette): void {
  const { darkMarble, steel } = kit.materials;
  const room = Room.atrium;
  for (const [x, side] of [
    [-6.3, 1],
    [6.3, -1],
  ] as const) {
    const fascia = (mat: MaterialId, y0: number, y1: number, proud: number) =>
      slab(
        kit.mesh(mat, room, false),
        [Math.min(x, x + side * proud), y0, 0.75],
        [Math.max(x, x + side * proud), y1, 14.65],
        0.005,
      );
    fascia(darkMarble, 3.84, 4.1, 0.05);
    fascia(p.brass, 4.08, 4.1, 0.065);
    fascia(p.ink, 3.8, 3.84, 0.02);
  }
  // The mezzanine's glass edge: fascia, posts and handrail.
  const trim = kit.mesh(darkMarble, NO_ROOM);
  slab(trim, [-6.3, 3.86, -11.43], [6.3, 4.1, -11.38], 0.006);
  const rail = kit.mesh(steel, NO_ROOM);
  rail.pipe(
    [
      [-6.3, 5.13, -11.5],
      [2.95, 5.13, -11.5],
    ],
    0.035,
    10,
  );
  for (let x = -6.2; x <= 2.95; x += 1.52) {
    slab(rail, [x - 0.025, 4.1, -11.56], [x + 0.025, 5.11, -11.44], 0.008);
  }
}

/** Ribs under the skylight, so that they cut the moonlight into shafts. */
function skylight(kit: Kit): void {
  const { min, max } = SKYLIGHT;
  const rib = kit.mesh(kit.materials.darkSteel, Room.atrium);
  const nx = 6;
  const nz = 6;
  for (let i = 0; i <= nx; i++) {
    const x = min[0] + ((max[0] - min[0]) * i) / nx;
    slab(rib, [x - 0.045, 7.89, min[2]], [x + 0.045, 8, max[2]], 0.008);
  }
  for (let i = 0; i <= nz; i++) {
    const z = min[2] + ((max[2] - min[2]) * i) / nz;
    slab(rib, [min[0], 7.91, z - 0.055], [max[0], 7.995, z + 0.055], 0.008);
  }
  // Deep surround.
  frame(rib, { min, max }, 1, 8, -1, 0.22, 0.12, false);
  slab(rib, [min[0] - 0.22, 7.88, min[2] - 0.22], [max[0] + 0.22, 8, min[2]], 0.008);
}

/** Towards the moon from the floor, unit length. */
export const MOON: V3 = [0.42, 0.86, -0.29];

/** A level square facing down. */
const quad = (m: Mesher, x: number, y: number, z: number, w: number, d: number): void =>
  m.face(
    [
      [x - w, y, z - d],
      [x + w, y, z - d],
      [x + w, y, z + d],
      [x - w, y, z + d],
    ],
    [0, -1, 0],
  );

/** A night sky far above the roof: deep blue, stars, thin clouds and the moon. */
function sky(kit: Kit): void {
  const flat = (material: MaterialId, m: Mesher): void => {
    addRaw(kit, Room.atrium, material, m.build(), false);
  };
  const back = new Mesher();
  quad(back, 0, 34, 0, 80, 80);
  flat(kit.glow([0.012, 0.022, 0.048]), back);
  const stars = new Mesher();
  let seed = 7;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) {
    const size = 0.018 + 0.05 * random() ** 3;
    quad(stars, random() * 90 - 45, 33.9, random() * 90 - 45, size, size);
  }
  flat(kit.glow([0.9, 1.05, 1.4]), stars);
  const cloud = kit.engine.addMaterial({
    baseColor: [0.004, 0.004, 0.004],
    roughness: 1,
    emissive: [0.028, 0.042, 0.078],
    opacity: 0.1,
  });
  const clouds = new Mesher();
  for (let i = 0; i < 90; i++) {
    const bank = i % 6;
    const cx = [-14, 9, -3, 17, -20, 4][bank]! + (random() - 0.5) * 11;
    const cz = [6, -9, 19, 12, -14, 2][bank]! + (random() - 0.5) * 4;
    const rx = 1 + random() * 3;
    const y = 31 - i * 0.012;
    clouds.face(
      Array.from({ length: 12 }, (_, k): V3 => {
        const a = (k / 12) * Math.PI * 2;
        const r = 0.8 + 0.4 * random();
        return [cx + Math.cos(a) * rx * r, y, cz + Math.sin(a) * rx * 0.35 * r];
      }),
      [0, -1, 0],
    );
  }
  flat(cloud, clouds);
  const moon = new Mesher();
  const t = (28 - 8) / MOON[1];
  moon.face(
    Array.from({ length: 24 }, (_, k): V3 => {
      const a = (k / 24) * Math.PI * 2;
      return [MOON[0] * t + Math.cos(a) * 0.8, 28, 4.5 + MOON[2] * t + Math.sin(a) * 0.8];
    }),
    [0, -1, 0],
  );
  flat(kit.glow([3.4, 3.8, 4.6]), moon);
}

/** On the ramp: its top runs from (y 0, z 2) to (y 4.1, z -11.4). */
const onRamp = (x: number, t: number, up: number): V3 => [x, 4.1 * t + up, 2 - 13.4 * t];

/** The ramp as the sim has it, with a steel balustrade on its two edges. */
function ramp(kit: Kit, p: Palette, sim: Sim, list: Block[]): void {
  const b = list.find((q) => q.kind === Kind.ramp);
  if (!b) return;
  const data = solidsMesh(sim.solids, (kind) => kind === Kind.ramp);
  if (data) addRaw(kit, Room.atrium, p.sill, data);
  const { steel, darkSteel } = kit.materials;
  const rail = kit.mesh(steel, Room.atrium);
  const dark = kit.mesh(darkSteel, Room.atrium);
  for (const x of [3.21, 5.99]) {
    rail.pipe([onRamp(x, 0.02, 0.95), onRamp(x, 1, 0.95)], 0.028, 10);
    dark.pipe([onRamp(x, 0.02, 0.5), onRamp(x, 1, 0.5)], 0.009, 6);
    for (let i = 0; i <= 9; i++) {
      const t = 0.02 + i * 0.108;
      slab(
        dark,
        [x - 0.016, 4.1 * t - 0.05, 2 - 13.4 * t - 0.022],
        [x + 0.016, 4.1 * t + 0.93, 2 - 13.4 * t + 0.022],
        0.004,
      );
    }
    dark.pipe([onRamp(x, 0, 0.012), onRamp(x, 1, 0.012)], 0.022, 6);
  }
  // Anti-slip strips across the run.
  const grip = kit.mesh(p.ink, Room.atrium, false);
  for (let i = 1; i < 32; i++) {
    const t = i / 32;
    grip.pipe([onRamp(3.4, t, 0.004), onRamp(5.8, t, 0.004)], 0.012, 4);
  }
}

/** Columns: brushed steel drums with a base and a capital. */
function columns(kit: Kit, list: Block[]): void {
  const { steel, darkSteel, darkMarble } = kit.materials;
  for (const b of list) {
    if (b.kind !== Kind.steel || b.room !== Room.atrium || b.half[1] < 3) continue;
    const at: V3 = [b.centre[0], 0, b.centre[2]];
    const r = b.half[0];
    slab(
      kit.mesh(darkMarble, b.room),
      [at[0] - r, 0, at[2] - r],
      [at[0] + r, 0.1, at[2] + r],
      0.012,
    );
    kit.mesh(steel, b.room).lathe(
      [
        [0.1, r * 0.98],
        [0.16, r * 0.98],
        [0.19, r * 0.86],
        [7.68, r * 0.86],
        [7.71, r * 0.98],
        [7.78, r * 0.98],
      ],
      28,
      at,
      "y",
    );
    for (const y of [0.42, 4.1, 7.45]) {
      kit.mesh(darkSteel, b.room, false).lathe(
        [
          [y - 0.04, r * 0.86],
          [y - 0.03, r * 0.9],
          [y + 0.03, r * 0.9],
          [y + 0.04, r * 0.86],
        ],
        28,
        at,
        "y",
      );
    }
    slab(
      kit.mesh(darkSteel, b.room),
      [at[0] - r, 7.78, at[2] - r],
      [at[0] + r, 8, at[2] + r],
      0.012,
    );
  }
}

export function buildShell(kit: Kit, p: Palette, sim: Sim): void {
  const list = blocks(sim);
  shell(kit, p, list, looks(kit, p));
  wallTrim(kit, p, list);
  openings(kit, p);
  glassFronts(kit, list);
  ducts(kit);
  tracks(kit, p);
  floors(kit, p);
  edges(kit, p);
  skylight(kit);
  sky(kit);
  ramp(kit, p, sim, list);
  columns(kit, list);
}
