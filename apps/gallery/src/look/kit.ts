/** Collects what the gallery is made of and hands it to the engine as one batch per material and room. */
import {
  addLight,
  type Batch,
  type Engine,
  type Light,
  LIGHT_FLOATS,
  LightKind,
  type Material,
  type MaterialId,
  type MeshData,
  type Picture,
  type Rgb,
  type Transforms,
} from "@vektor/engine";
import { Flat, Mesher, type V3 } from "@vektor/shell";
import { type RoomId, roomIndex } from "../plan";
import { createMaterials, type Materials, MUSEUM, type Surface, weaveOf } from "./materials";

export const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const times = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
export const WARM: Rgb = [1, 0.8, 0.58];
export const NEUTRAL: Rgb = [1, 0.9, 0.78];

/** When a lamp burns: `day` until the museum goes dark, `always`, `glass` like the sky over it, `self` as its owner says. */
export type Duty = "day" | "always" | "glass" | "self";
export interface Lamp {
  index: number;
  color: Rgb;
  duty: Duty;
  room: number;
}

/** Fixed random numbers. */
export function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Flat faces are written straight away; only what must look round goes through the slower, smooth mesher. */
class Entry {
  readonly flat = new Flat();
  readonly round = new Mesher();
  constructor(
    readonly material: MaterialId,
    readonly room: number,
    readonly shadow: boolean,
    readonly tag: string,
  ) {}
}

export class Kit {
  readonly materials: Materials;
  readonly lamps: Lamp[] = [];
  readonly identity: Transforms;
  /** For materials whose picture comes later. */
  readonly blank: Picture;
  /** The weave under paintings, where this world has it. */
  readonly weave: { layer: number; tiling: number } | undefined;
  /** Batches that somebody wants to switch, by their tag. */
  readonly tagged = new Map<string, Batch[]>();
  private readonly entries = new Map<string, Entry>();
  private readonly own = new Map<string, MaterialId>();

  /** Moves finished meshes and lamps, for a world that is not flat. */
  shape: { mesh(mesh: MeshData): void; light(light: Light): Light } | null = null;

  constructor(
    readonly engine: Engine,
    readonly surfaces: readonly Surface[] = MUSEUM,
  ) {
    this.materials = createMaterials(engine, surfaces);
    this.weave = weaveOf(surfaces, "canvas");
    this.identity = engine.createTransforms(1);
    this.identity.write(IDENTITY);
    this.blank = engine.createPicture(4, 4);
  }

  private entry(material: MaterialId, room: number, shadow: boolean, tag: string): Entry {
    const key = `${material}:${room}:${shadow}:${tag}`;
    let entry = this.entries.get(key);
    if (!entry) this.entries.set(key, (entry = new Entry(material, room, shadow, tag)));
    return entry;
  }

  /** The same material for the same values. */
  shared(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.own.get(key);
    if (id === undefined) this.own.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }

  /** A material with one of the painted surfaces of this world. `roughness` multiplies the texture's own. */
  tex(surface: Surface, baseColor: Rgb, roughness = 1, more: Partial<Material> = {}): MaterialId {
    return this.shared({ baseColor, roughness, ...weaveOf(this.surfaces, surface), ...more });
  }

  room(id: RoomId): RoomKit {
    return new RoomKit(this, roomIndex(id));
  }

  /** `room` -1: outside, always drawn. */
  flat(material: MaterialId, room: number, shadow = true, tag = ""): Mesher {
    return this.entry(material, room, shadow, tag).flat;
  }
  round(material: MaterialId, room: number, shadow = true, tag = ""): Mesher {
    return this.entry(material, room, shadow, tag).round;
  }

  lamp(light: Light, room: number, duty: Duty = "day"): Lamp {
    const placed = this.shape?.light(light) ?? light;
    const lamp = { index: addLight(this.engine.lights, placed), color: light.color, duty, room };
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

  /** A mesh of its own, in world space. */
  raw(mesh: MeshData, material: MaterialId, room: number, shadow = true, tag = ""): Batch {
    this.shape?.mesh(mesh);
    const batch = this.engine.addBatch({
      mesh: this.engine.addMesh(mesh),
      material,
      transforms: this.identity,
      instances: new Uint32Array([0]),
      castsShadow: shadow,
      ...(room < 0 ? {} : { room }),
    });
    this.mark(batch, room, tag);
    return batch;
  }

  /** Everything outside has the tag "outside". */
  mark(batch: Batch, room: number, tag = ""): void {
    const name = tag || (room < 0 ? "outside" : "");
    if (name) this.tagged.set(name, [...(this.tagged.get(name) ?? []), batch]);
  }
  show(tag: string, visible: boolean): void {
    for (const batch of this.tagged.get(tag) ?? []) batch.visible = visible;
  }

  /** Uploads everything from `flat` and `round`. */
  flush(crease = 40): void {
    for (const { flat, round, material, room, shadow, tag } of this.entries.values()) {
      if (flat.triangles > 0) this.raw(flat.build(), material, room, shadow, tag);
      if (round.triangles > 0) this.raw(round.build(crease), material, room, shadow, tag);
    }
    this.entries.clear();
  }
}

/** One room while it is furnished. */
export class RoomKit {
  readonly m: Materials;
  constructor(
    readonly kit: Kit,
    readonly room: number,
  ) {
    this.m = kit.materials;
  }

  flat(material: MaterialId, shadow = true, tag = ""): Mesher {
    return this.kit.flat(material, this.room, shadow, tag);
  }
  round(material: MaterialId, shadow = true, tag = ""): Mesher {
    return this.kit.round(material, this.room, shadow, tag);
  }

  /** A bevelled box by its corners. */
  slab(material: MaterialId, min: V3, max: V3, bevel = 0.004, shadow = true, tag = ""): void {
    this.flat(material, shadow, tag).box(
      [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      [(max[0] - min[0]) / 2, (max[1] - min[1]) / 2, (max[2] - min[2]) / 2],
      bevel,
    );
  }

  /**
   * Emissive material, shared by colour. A lamp's face is 5 to 15, a screen 1 to 3. With a bright `base` the
   * glow also feeds the bounce light.
   */
  glow(emissive: Rgb, base: Rgb = [0, 0, 0]): MaterialId {
    return this.kit.shared({ baseColor: base, roughness: 1, emissive });
  }

  /**
   * A spotlight of the museum kind: a black can on a yoke at `at`, aimed at `target`, with its light.
   * `strength` 1 is bright enough for a picture two metres away.
   */
  spot(
    at: V3,
    target: V3,
    {
      tint = NEUTRAL,
      strength = 1,
      outer = 0.42,
      range = 9,
      shadow = true,
      duty = "day" as Duty,
      inner = 0.55,
      can = true,
    } = {},
  ): Lamp {
    const d: V3 = [target[0] - at[0], target[1] - at[1], target[2] - at[2]];
    const l = Math.hypot(...d);
    const dir: V3 = [d[0] / l, d[1] / l, d[2] / l];
    if (can) {
      const m = this.round(this.m.paintBlack, false);
      const p = (k: number): V3 => [at[0] + dir[0] * k, at[1] + dir[1] * k, at[2] + dir[2] * k];
      m.pipe([p(-0.1), p(0.075)], 0.04, 18);
      m.pipe([p(0.07), p(0.085)], 0.044, 18);
      this.round(this.m.paintBlack, false).pipe([p(-0.02), [at[0], at[1] + 0.13, at[2]]], 0.008, 6);
      this.round(this.glow(times(tint, 14)), false).pipe([p(0.0855), p(0.0865)], 0.034, 18);
    }
    return this.kit.lamp(
      {
        kind: LightKind.spot,
        position: [at[0] + dir[0] * 0.1, at[1] + dir[1] * 0.1, at[2] + dir[2] * 0.1],
        direction: dir,
        color: times(tint, 16 * strength),
        range,
        outer,
        inner: outer * inner,
        castsShadow: shadow,
      },
      this.room,
      duty,
    );
  }
}
