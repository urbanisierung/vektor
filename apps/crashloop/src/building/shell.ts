/** Walls, floors and ceilings exactly where the solids are, and the trim on them. */
import type { MaterialId, Rgb } from "@vektor/engine";
import { Mesher, SOLID_STRIDE, Solid, type V3 } from "@vektor/shell";
import { CEILING, DARK, type Kit, local, slab } from "./kit";
import { LOOKS, type Surface } from "./looks";
import { layerOf, SIZES } from "./materials";
import {
  AREAS,
  type Area,
  FACADE,
  type Opening,
  OPENINGS,
  roomOf,
  type Side,
  STATIONS,
} from "./plan";
import { facadeHole, hole, Kind, type KindId } from "./solids";

/** The ceilings of materials.ts once more, to add a glow to them. */
const textured = (surface: Parameters<typeof layerOf>[0], albedo: Rgb) => {
  const layer = layerOf(surface);
  return { albedo, layer, tiling: 1 / SIZES[layer]!, roughness: 1 };
};
const CEILINGS: Partial<Record<Surface, ReturnType<typeof textured>>> = {
  acoustic: textured("acoustic", [0.72, 0.72, 0.7]),
  ceilingWhite: textured("plaster", [0.6, 0.6, 0.59]),
  ceilingDark: textured("concrete", [0.09, 0.09, 0.092]),
  navy: textured("plaster", [0.03, 0.055, 0.12]),
};

/** Batches of this room are always drawn. */
export const NO_ROOM = -1;

interface Block {
  kind: KindId;
  room: number;
  min: V3;
  max: V3;
}

function blocks(solids: Float32Array): Block[] {
  return Array.from({ length: solids.length / SOLID_STRIDE }, (_, i) => {
    const o = i * SOLID_STRIDE;
    const at = (k: number): number => solids[o + Solid.center + k]!;
    const half = (k: number): number => solids[o + Solid.half + k]!;
    return {
      kind: solids[o + Solid.kind] as KindId,
      room: solids[o + Solid.room]!,
      min: [at(0) - half(0), at(1) - half(1), at(2) - half(2)],
      max: [at(0) + half(0), at(1) + half(1), at(2) + half(2)],
    };
  });
}

/** The side of its area that a piece of wall stands on. */
function sideOf({ min, max }: Area, b: Block): Side {
  if (b.max[2] <= min[2] + 1e-3) return "north";
  if (b.min[2] >= max[2] - 1e-3) return "south";
  return b.max[0] <= min[0] + 1e-3 ? "west" : "east";
}

/** Skirting along a piece of wall that stands on the floor. */
function skirting(m: Mesher, area: Area, b: Block, side: Side): void {
  const [y0, y1] = [area.min[1], area.min[1] + 0.09];
  const d = 0.014;
  const [x0, x1] = [Math.max(b.min[0], area.min[0]), Math.min(b.max[0], area.max[0])];
  const [z0, z1] = [Math.max(b.min[2], area.min[2]), Math.min(b.max[2], area.max[2])];
  if (side === "north") slab(m, [x0, y0, area.min[2]], [x1, y1, area.min[2] + d], 0.004);
  if (side === "south") slab(m, [x0, y0, area.max[2] - d], [x1, y1, area.max[2]], 0.004);
  if (side === "west") slab(m, [area.min[0], y0, z0], [area.min[0] + d, y1, z1], 0.004);
  if (side === "east") slab(m, [area.max[0] - d, y0, z0], [area.max[0], y1, z1], 0.004);
}

/** A lining in the hole of a door or window and a casing on the wall, for the half that `room` sees. */
function frame(kit: Kit, o: Opening, room: number): void {
  const { min, max } = hole(o);
  const area = AREAS[room]!;
  const alongX = max[0] - min[0] > max[2] - min[2];
  const wide = o.width / 2;
  const { darkSteel, oak } = kit.materials;
  const m = kit.mesh(o.leaf === "oak" ? oak : darkSteel, room);
  // Which way this room lies from the wall.
  const k = alongX ? 2 : 0;
  const middle = (area.min[k]! + area.max[k]!) / 2;
  const yaw = alongX
    ? middle > o.at[2]
      ? 0
      : Math.PI
    : middle > o.at[0]
      ? Math.PI / 2
      : -Math.PI / 2;
  const box = (u: number, y: number, out: number, hu: number, hy: number, ho: number): void =>
    m.box(local(o.at, yaw, u, y, out), [hu, hy, ho], 0.004, yaw);
  const T = 0.035; // thickness of the lining
  for (const s of [-1, 1]) {
    box(s * (wide - T / 2), o.height / 2, 0.082, T / 2, o.height / 2, 0.073);
    box(s * (wide + 0.02), o.height / 2 + 0.015, 0.158, 0.05, o.height / 2 + 0.055, 0.009);
  }
  box(0, o.height - T / 2, 0.082, wide, T / 2, 0.073);
  box(0, o.height + 0.02, 0.158, wide - 0.03, 0.05, 0.009);
  if (!o.glass) {
    // A threshold where two floors meet.
    if (LOOKS[area.id].step !== "stone") box(0, 0.002, 0.075, wide, 0.004, 0.075);
    return;
  }
  box(0, T / 2, 0.09, wide, T / 2, 0.082);
  box(0, -0.02, 0.17, wide + 0.05, 0.015, 0.03);
  const bars = Math.round(o.width / 1.6);
  for (let i = 1; i < bars; i++)
    box(-wide + (i * o.width) / bars, o.height / 2, 0.04, 0.02, o.height / 2 - T, 0.03);
}

/** Mullions, transoms and a sill for the windows to the outside. */
function facades(kit: Kit): void {
  for (const g of FACADE) {
    const { axis, min } = facadeHole(g);
    const room = roomOf(g.area);
    const m = kit.mesh(kit.materials.darkSteel, room);
    const yaw = axis === 0 ? Math.PI : -Math.PI / 2; // seen from inside
    const wide = g.width / 2;
    const box = (u: number, y: number, hu: number, hy: number, ho: number, out = 0): void =>
      m.box(local(g.at, yaw, u, y, out), [hu, hy, ho], 0.004, yaw);
    for (const s of [-1, 1]) box(s * (wide - 0.03), g.height / 2, 0.03, g.height / 2, 0.1);
    box(0, g.height - 0.03, wide, 0.03, 0.1);
    box(0, 0.03, wide, 0.03, 0.1);
    const bars = Math.round(g.width / (g.height > 4 ? 1.9 : 1.6));
    for (let i = 1; i < bars; i++)
      box(-wide + (i * g.width) / bars, g.height / 2, 0.025, g.height / 2, 0.07);
    if (g.height > 4) for (const y of [2.55, 4.9]) box(0, y, wide, 0.025, 0.06);
    if (min[1] > AREAS[room]!.min[1] + 0.2)
      kit
        .mesh(kit.materials.oak, room)
        .box(local(g.at, yaw, 0, -0.018, 0.19), [wide + 0.05, 0.018, 0.12], 0.005, yaw);
  }
}

/** The stand of every terminal; the screen itself is a solid of its own. */
function stands(kit: Kit): void {
  const { paintBlack, darkSteel, plasticBlack, plasticGrey, rubber } = kit.materials;
  for (const { area, spot, screen } of STATIONS) {
    const room = roomOf(area);
    const [x, y, z] = screen;
    const yaw = spot.yaw;
    const floor = spot.at[1];
    const put = (
      material: MaterialId,
      u: number,
      up: number,
      out: number,
      half: V3,
      bevel = 0.006,
    ): void =>
      kit.mesh(material, room).box(local([x, floor, z], yaw, u, up, out), half, bevel, yaw);
    // Two legs on feet, a worktop with a lip, the monitor on an arm.
    for (const s of [-1, 1]) {
      put(darkSteel, s * 0.44, 0.47, -0.05, [0.025, 0.45, 0.03]);
      put(darkSteel, s * 0.44, 0.02, -0.03, [0.03, 0.02, 0.25]);
      put(rubber, s * 0.44, 0.004, 0.19, [0.026, 0.004, 0.026], 0.001);
    }
    put(darkSteel, 0, 0.62, -0.05, [0.42, 0.05, 0.012]);
    put(paintBlack, 0, 0.945, -0.03, [0.5, 0.018, 0.25], 0.008);
    put(plasticBlack, 0, 1.03, -0.13, [0.028, 0.08, 0.016]);
    put(plasticBlack, 0, 0.97, -0.13, [0.11, 0.006, 0.08]);
    put(plasticBlack, 0, y - floor, -0.036, [0.415, 0.263, 0.022], 0.01);
    put(plasticBlack, 0, y - floor, -0.066, [0.24, 0.15, 0.016], 0.01);
    for (const s of [-1, 1])
      put(plasticBlack, s * 0.402, y - floor, 0.002, [0.012, 0.262, 0.016], 0.003);
    for (const s of [-1, 1])
      put(plasticBlack, 0, y - floor + s * 0.252, 0.002, [0.414, 0.012, 0.016], 0.003);
    // Keyboard with rows of keys, and a mouse.
    put(plasticBlack, -0.06, 0.972, 0.12, [0.215, 0.009, 0.07], 0.004);
    for (let row = 0; row < 5; row++)
      for (let key = 0; key < 14; key++)
        put(
          plasticGrey,
          -0.255 + key * 0.03 + (row % 2) * 0.006,
          0.984,
          0.066 + row * 0.027,
          [0.0125, 0.004, 0.0115],
          0.002,
        );
    put(plasticBlack, 0.26, 0.978, 0.13, [0.03, 0.014, 0.05], 0.012);
  }
}

/** `solids` as in `Sim.solids`. */
export function buildShell(kit: Kit, solids: Float32Array): void {
  const { materials } = kit;
  const lit = (room: number): MaterialId => {
    const { ceiling, tint, strength, lamp } = LOOKS[AREAS[room]!.id];
    const { albedo, ...surface } = CEILINGS[ceiling] ?? CEILINGS["acoustic"]!;
    const k = lamp === "panel" ? 0.24 : lamp === "linear" || lamp === "batten" ? 0.2 : 0.1;
    return kit.shared({
      ...surface,
      baseColor: albedo,
      emissive: [0, 1, 2].map((i) => albedo[i]! * tint[i]! * strength * k) as unknown as Rgb,
    });
  };
  for (const b of blocks(solids)) {
    const area = AREAS[b.room]!;
    const look = LOOKS[area.id];
    const { min, max } = b;
    switch (b.kind) {
      case Kind.floor:
        slab(kit.mesh(materials[look.floor], b.room), min, max);
        break;
      case Kind.ceiling:
        // What the walls and the floor throw back from the lamps, which the bounce light does not know.
        slab(kit.mesh(lit(b.room), b.room, true, CEILING), min, max);
        slab(kit.mesh(materials[look.ceiling], b.room, true, DARK), min, max);
        break;
      case Kind.wall: {
        const side = sideOf(area, b);
        slab(kit.mesh(materials[look.walls?.[side] ?? look.wall], b.room), min, max);
        if (look.skirting && !area.open && min[1] < area.min[1] + 0.01)
          skirting(kit.mesh(materials[look.skirting], b.room), area, b, side);
        break;
      }
      case Kind.furniture:
        // Only the stairs are left as plain boxes: concrete is what they are.
        if (area.furniture?.some((f) => Math.abs(f.min[1] - min[1]) < 1e-4))
          slab(kit.mesh(materials.concrete, b.room), min, max, 0.008);
        break;
      case Kind.glass:
        slab(kit.mesh(materials.glass, b.room, false), min, max);
        break;
      default:
    }
  }
  for (const { screen, spot, area } of STATIONS)
    kit
      .mesh(kit.glow([0.05, 0.42, 0.18]), roomOf(area), false)
      .box(screen, [0.39, 0.24, 0.011], 0, spot.yaw);
  for (const o of OPENINGS) for (const id of o.between) frame(kit, o, roomOf(id));
  facades(kit);
  stands(kit);
}
