/** Works that stand in the rooms: scans on plinths, folding screens on platforms. */
import type { MaterialId, MeshData } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import type { Kit } from "../look/kit";
import { SIZES } from "../look/materials";
import type { TextureSet } from "../look/textures";
import { local, roomIndex } from "../plan";
import { PLATFORM } from "../build/things";
import { type Screen, SCREENS, type Sculpture, SCULPTURES } from "./catalogue";
import { card, pictureMaterial } from "./hang";
import { fetchScan, unpack } from "./scans";
import { SHEETS } from "./sizes";
import type { Stream } from "./stream";

export const PARTS: readonly string[] = SCULPTURES.flatMap((s) => s.parts);
/** Roughness and metal of what they are made of; the scans carry colour alone. */
const FINISH: Readonly<Record<Sculpture["material"], readonly [number, number]>> = {
  marble: [0.42, 0],
  limestone: [0.72, 0],
  bronze: [0.36, 0.75],
  patina: [0.46, 0.55],
};
/** Metres that a part is lifted, where scans came without their neighbour. */
const LIFT: Readonly<Record<string, V3>> = { lid: [0, 0.146, 0] };

export async function standSculptures(
  kit: Kit,
  textures: TextureSet,
  wanted: (room: Sculpture["room"]) => boolean,
  plain: boolean,
): Promise<void> {
  await Promise.all(
    SCULPTURES.filter((s) => wanted(s.room)).flatMap((s) =>
      s.parts.map(async (part) => {
        const index = PARTS.indexOf(part);
        const [roughness, metallic] = FINISH[s.material];
        const [lx, ly, lz] = LIFT[part] ?? [0, 0, 0];
        const at = local([s.x, s.plinth[0], s.z], s.yaw, lx, ly, lz);
        const [bytes] = await Promise.all([fetchScan(part), textures.load(index, part, roughness)]);
        const material = kit.engine.addMaterial(
          plain
            ? { baseColor: [0.6, 0.57, 0.52], roughness, metallic }
            : { baseColor: [1, 1, 1], roughness: 1, metallic, layer: SIZES.length + index },
        );
        kit.raw(unpack(bytes, at, s.yaw), material, roomIndex(s.room));
      }),
    ),
  );
}

/** One panel's strip of a mesh with the picture's uv. */
function panel(a: V3, b: V3, y0: number, y1: number): MeshData {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const l = Math.hypot(dx, dz);
  const n = [-dz / l, 0, dx / l];
  const v = [
    [a, y0, 0, 1],
    [b, y0, 1, 1],
    [b, y1, 1, 0],
    [a, y1, 0, 0],
  ] as const;
  return {
    vertices: new Float32Array(v.flatMap(([p, y, s, t]) => [p[0], y, p[2], ...n, s, t])),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  };
}

export function standScreens(kit: Kit, stream: Stream): Promise<unknown> {
  return Promise.all(SCREENS.map((s) => standScreen(kit, stream, s)));
}

function standScreen(kit: Kit, stream: Stream, s: Screen): Promise<void> {
  const r = kit.room("gold");
  const { m } = r;
  const { size, grid, mean } = SHEETS[s.id]!;
  const count = grid[0];
  const gold = !s.id.startsWith("dragon");
  const wide = size[0] / count;
  const fold = 0.36;
  const base = PLATFORM.height;
  const at: V3 = [s.x, 0, s.z];
  // The platform: black lacquer that floats on a shadow.
  r.flat(m.lacquer).box(
    [s.x, base / 2 + 0.03, s.z],
    [PLATFORM.half, base / 2 - 0.03, PLATFORM.depth],
    0.006,
    s.yaw,
  );
  r.flat(m.black).box(
    [s.x, 0.03, s.z],
    [PLATFORM.half - 0.09, 0.03, PLATFORM.depth - 0.09],
    0,
    s.yaw,
  );
  const step = wide * Math.cos(fold);
  const deep = (wide * Math.sin(fold)) / 2;
  const corner = (i: number, out = 0): V3 =>
    local(at, s.yaw, (i - count / 2) * step, 0, (i % 2 ? deep : -deep) + out);
  const border = 0.022;
  const [y0, y1] = [base + 0.03, base + 0.03 + size[1]];
  const materials: MaterialId[] = [];
  for (let i = 0; i < count; i++) {
    const [a, b] = [corner(i), corner(i + 1)];
    const yaw = s.yaw + (i % 2 ? fold : -fold);
    const mid: V3 = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
    const material = pictureMaterial(kit, mean, {
      paper: true,
      relief: 0.25,
      roughness: gold ? 0.55 : 0.8,
      gilding: gold ? 15 : 0,
    });
    materials.push(material);
    const front = (p: V3, u: number): V3 => local(p, yaw, u, 0, 0.0125);
    kit.raw(panel(front(a, 0), front(b, 0), y0, y1), material, r.room, false);
    const half = wide / 2;
    r.flat(m.paper).box(
      local(mid, yaw, 0, (y0 + y1) / 2, 0),
      [half - 0.002, size[1] / 2, 0.011],
      0,
      yaw,
    );
    // Lacquered rails above and below, posts at the outer ends, brass at the corners.
    for (const y of [y0 - 0.012, y1 + 0.012])
      r.flat(m.lacquer).box(local(mid, yaw, 0, y, 0.002), [half, 0.012, 0.016], 0.003, yaw);
    if (i === 0 || i === count - 1) {
      const u = i === 0 ? -half - border / 2 : half + border / 2;
      r.flat(m.lacquer).box(
        local(mid, yaw, u, (y0 + y1) / 2, 0.002),
        [border / 2, size[1] / 2 + 0.024, 0.016],
        0.003,
        yaw,
      );
      for (const y of [y0 - 0.004, y1 + 0.004])
        r.flat(m.brass).box(
          local(mid, yaw, u + (i ? -0.02 : 0.02), y, 0.004),
          [0.035, 0.018, 0.0165],
          0.002,
          yaw,
        );
    }
  }
  // Two lamps from above and one low from the side that wakes up the gold.
  for (const u of [-1.2, 1.2])
    r.spot(local(at, s.yaw, u * 0.8, 4.25, 2.1), local(at, s.yaw, u * 0.75, 0.95, 0), {
      strength: gold ? 1.5 : 1.7,
      outer: 0.42,
      range: 8,
      tint: [1, 0.76, 0.5],
    });
  card(
    r,
    s,
    local(at, s.yaw, PLATFORM.half - 0.2, PLATFORM.height + 0.076, PLATFORM.depth - 0.03),
    s.yaw,
    true,
  );
  return stream.hang(s.id, materials, [s.x, 1, s.z], r.room);
}
