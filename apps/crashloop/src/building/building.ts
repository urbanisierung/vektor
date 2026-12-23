/** The whole building: shell, furniture, lamps, doors and the moods. */
import type { Engine, ReflectionProbe, Rgb } from "@vektor/engine";
import { createSurfaceTextures, SOLID_STRIDE, Solid } from "@vektor/shell";
import { createDoors, type Doors } from "./doors";
import { Kit, RoomKit } from "./kit";
import { exitSign, hangLamps } from "./lamps";
import { LOOKS, type Step } from "./looks";
import { SIZES } from "./materials";
import { createMoods, type Mood } from "./mood";
import { buildOutside } from "./outside";
import paint from "./paint.wgsl?raw";
import { DESIGNS } from "./places";
import type { Part } from "./places/design";
import { type AreaId, AREAS, areaOf, DOORS, roomOf } from "./plan";
import { buildShell } from "./shell";
import { Kind, portals } from "./solids";

export interface Building {
  readonly kit: Kit;
  readonly doors: Doors;
  mood: Mood;
  /** Rings the alarm for so many seconds: strobes, and every second lamp out. */
  ring(seconds: number): void;
  /** Once per frame; `x, y, z` are the player's feet. Does not allocate. */
  update(dt: number, x: number, y: number, z: number): void;
}

/** What the player walks on. */
export function stepAt(x: number, y: number, z: number): Step {
  for (let i = 0; i < AREAS.length; i++) {
    const { id, min, max } = AREAS[i]!;
    if (x < min[0] || x > max[0] || z < min[2] || z > max[2]) continue;
    if (y > min[1] - 0.3 && y < max[1] - 0.3) return LOOKS[id].step;
  }
  return "stone";
}

const probe = (id: AreaId, at: Rgb): ReflectionProbe => {
  const { min, max } = areaOf(id);
  return { position: at, min, max };
};

/**
 * `solids` as in `Sim.solids`; `passable` is the walk's: locked doors become solid in it. Batches that are
 * added later show up too, but give no bounce light. For quick
 * stills: `only` furnishes that area alone, `texels` is the size of the surface textures.
 */
export function createBuilding(
  engine: Engine,
  solids: Float32Array,
  passable: Uint8Array | null = null,
  { only = null, texels }: { only?: AreaId | null; texels?: number } = {},
): Building {
  const { context } = engine;
  engine.setMaterialTextures(
    createSurfaceTextures(
      context.device,
      paint,
      SIZES,
      texels ?? (context.quality.tier === "low" ? 512 : 1024),
    ),
  );
  const kit = new Kit(engine);
  buildShell(kit, solids);
  if (!only) buildOutside(kit);
  const parts: Part[] = [];
  AREAS.forEach((area, room) => {
    if (only && only !== area.id) return;
    const r = new RoomKit(kit, room, area.min, area.max);
    hangLamps(r, area);
    parts.push(...(DESIGNS[area.id]?.build(r) ?? []));
  });
  for (const d of DOORS) {
    // Out is towards the corridor and the stairs.
    const to = d.between.find((id) => id === "spine" || id === "upper" || id === "lobby");
    const from = d.between.find((id) => id !== to);
    if (!to || !from || from === "lobby") continue;
    const area = areaOf(from);
    const r = new RoomKit(kit, roomOf(from), area.min, area.max);
    const alongX = d.at[2] <= area.min[2] || d.at[2] >= area.max[2];
    const north = alongX && d.at[2] <= area.min[2];
    const west = !alongX && d.at[0] <= area.min[0];
    const yaw = alongX ? (north ? 0 : Math.PI) : west ? Math.PI / 2 : -Math.PI / 2;
    const at: Rgb = alongX
      ? [d.at[0] + d.width / 2 + 0.35, d.at[1] + 2.45, north ? area.min[2] : area.max[2]]
      : [west ? area.min[0] : area.max[0], d.at[1] + 2.45, d.at[2] + d.width / 2 + 0.35];
    exitSign(r, at, yaw);
  }
  const moods = createMoods(kit);
  parts.push(moods);

  const rooms = engine.setRooms(AREAS, portals());
  let first = solids.length / SOLID_STRIDE;
  while (first > 0 && solids[(first - 1) * SOLID_STRIDE + Solid.kind] === Kind.door) first--;
  const doors = createDoors(kit, rooms, passable, first);
  kit.flush();
  moods.start();

  engine.setReflectionProbes([
    probe("lobby", [0, 2.4, 15]),
    probe("console", [19, 1.8, 12]),
    probe("customers", [-19, 1.8, 7]),
    probe("nodes", [-18.5, 2.6, -13.5]),
    probe("controlplane", [26, 1.8, -8]),
    probe("spine", [0, 1.8, 0]),
    probe("desk", [24, 5.8, 8]),
    probe("noc", [-19, 5.8, 8]),
  ]);
  engine.setLightVolume(only ? areaOf(only) : { min: [-30, 0, -22.4], max: [30, 11.7, 22.4] });
  let time = 0;
  return {
    kit,
    doors,
    get mood() {
      return moods.mood;
    },
    set mood(mood) {
      moods.set(mood);
    },
    ring: (seconds) => moods.ring(seconds),
    update(dt, x, y, z) {
      time += dt;
      doors.update(dt, x, y, z);
      for (let i = 0; i < parts.length; i++) parts[i]!.update(dt, time);
    },
  };
}
