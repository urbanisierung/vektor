/** Collects what the building is made of and hands it to the engine as one batch per material and room. */
import {
  addLight,
  type Batch,
  type Engine,
  LIGHT_FLOATS,
  type Light,
  type Material,
  type MaterialId,
  type Rgb,
  type Transforms,
} from "@vektor/engine";
import type { Mesher, V3 } from "@vektor/shell";
import { createMaterials, type Materials } from "./materials";
import { Quick } from "./mesher";
import type { Box } from "./plan";

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** What a lamp does when the mood changes: see mood.ts. */
export const Duty = {
  /** Goes out with the power saving and every second one in an alarm. */
  normal: 0,
  /** Always on: emergency exits, machines, the vending machine. */
  always: 1,
  /** Only on when it is dark outside: desk lamps, street light through the windows. */
  night: 2,
} as const;
export type DutyId = (typeof Duty)[keyof typeof Duty];

/**
 * Lamps of `Duty.normal` take turns in four groups: 0 burns in every mood, 2 not when saving power, 1 and 3
 * only by day and night. Their faces and what they do to the ceiling are switched with them.
 */
export type Group = 0 | 1 | 2 | 3;
export const ALWAYS = 4;
export const NIGHT = 5;
/** Ceilings as they look under burning lamps. */
export const CEILING = 6;
/** Ceilings in the dark. */
export const DARK = 7;

export interface Lamp {
  /** Index in `engine.lights`. */
  index: number;
  color: Rgb;
  /** 0 to 3, `ALWAYS` or `NIGHT`. */
  group: number;
}

export const times = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

/** A box by its corners. */
export function slab(m: Mesher, min: V3, max: V3, bevel = 0): void {
  m.box(
    [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
    [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2],
    bevel,
  );
}

/** From a point on a wall or in front of a thing: `u` to the right of who looks at it, `y` up, `out` towards them. */
export function local(at: V3, yaw: number, u: number, y: number, out: number): V3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [at[0] + c * u + s * out, at[1] + y, at[2] - s * u + c * out];
}

export class Kit {
  readonly materials: Materials;
  readonly lamps: Lamp[] = [];
  private readonly meshes = new Map<
    string,
    { mesher: Mesher; material: MaterialId; room: number; shadow: boolean; group: number }
  >();
  /** Batches that are switched with the mood, by group. */
  readonly switched: { batch: Batch; group: number }[] = [];
  private turn = 0;
  private readonly own = new Map<string, MaterialId>();

  constructor(readonly engine: Engine) {
    this.materials = createMaterials(engine);
  }

  /** World-space geometry that never moves, drawn after `flush`. Small things need no shadow. Room -1: always drawn. */
  mesh(material: MaterialId, room: number, shadow = true, group = ALWAYS): Mesher {
    const key = `${material}:${room}:${shadow}:${group}`;
    let entry = this.meshes.get(key);
    if (!entry)
      this.meshes.set(key, (entry = { mesher: new Quick(), material, room, shadow, group }));
    return entry.mesher;
  }

  /**
   * Emissive material, shared by colour. For scale: a lamp's face is 5 to 15, a screen 1 to 3, an LED 1 to 8,
   * all linear. With a bright `base` the glow also feeds the bounce light, as lamps should.
   */
  glow(emissive: Rgb, base: Rgb = [0.004, 0.004, 0.004]): MaterialId {
    return this.shared({ baseColor: base, roughness: 1, emissive });
  }

  /** A material that is not in `materials`; the same one for the same values. */
  shared(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.own.get(key);
    if (id === undefined) this.own.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }

  /** The group of the next lamp. Take it once per lamp: for its face and its light. */
  group(duty: DutyId = Duty.normal): number {
    if (duty !== Duty.normal) return duty === Duty.always ? ALWAYS : NIGHT;
    return this.turn++ % 4;
  }

  /** A light. Give every one a visible fixture, whose glowing face is a mesh of the same `group`. */
  lamp(light: Light, group = this.group()): Lamp {
    const lamp = { index: addLight(this.engine.lights, light), color: light.color, group };
    this.lamps.push(lamp);
    return lamp;
  }

  /** Brightness of a lamp, 1 as built. */
  dim({ index, color }: Lamp, k: number): void {
    const { data } = this.engine.lights;
    const o = index * LIGHT_FLOATS + 4;
    data[o] = color[0] * k;
    data[o + 1] = color[1] * k;
    data[o + 2] = color[2] * k;
  }

  /** Uploads everything from `mesh`. Call it once, last. */
  flush(crease = 40): void {
    const transforms: Transforms = this.engine.createTransforms(1);
    transforms.write(IDENTITY);
    const instances = new Uint32Array([0]);
    for (const { mesher, material, room, shadow, group } of this.meshes.values()) {
      if (mesher.triangles === 0) continue;
      const batch = this.engine.addBatch({
        mesh: this.engine.addMesh(mesher.build(crease)),
        material,
        transforms,
        instances,
        castsShadow: shadow,
        ...(room < 0 ? {} : { room }),
      });
      if (group !== ALWAYS) this.switched.push({ batch, group });
    }
    this.meshes.clear();
  }
}

/** One place while it is furnished: `Kit` with the room filled in. */
export class RoomKit {
  readonly m: Materials;
  constructor(
    readonly kit: Kit,
    readonly room: number,
    /** The inside of the room. */
    readonly min: V3,
    readonly max: V3,
  ) {
    this.m = kit.materials;
  }

  mesh(material: MaterialId, shadow = true, group = ALWAYS): Mesher {
    return this.kit.mesh(material, this.room, shadow, group);
  }

  /** A bevelled box by its corners. */
  slab(material: MaterialId, min: V3, max: V3, bevel = 0.004, shadow = true): void {
    slab(this.mesh(material, shadow), min, max, bevel);
  }

  /** A solid of the plan as a bevelled box. */
  solid(material: MaterialId, { min, max, yaw = 0 }: Box, bevel = 0.004): void {
    this.mesh(material).box(
      [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2],
      bevel,
      yaw,
    );
  }

  /** See `Kit.glow`. The glow of a lamp's face needs the lamp's group. */
  glow(emissive: Rgb, base?: Rgb, group = ALWAYS): Mesher {
    return this.mesh(this.kit.glow(emissive, base), false, group);
  }
}
