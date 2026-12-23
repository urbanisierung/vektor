import {
  BEAM_FLOATS,
  type Engine,
  LIGHT_FLOATS,
  type Light,
  LightKind,
  MAX_BEAMS,
  MAX_LIGHTS,
  addLight,
  type MaterialId,
  type Rgb,
  type Transforms,
} from "@vektor/engine";
import { ANY_ROOM } from "@vektor/heist-wasm";
import { type GameFrame, Mesher } from "@vektor/shell";
import { createMaterials, type Materials } from "./materials";

/** A piece of the scene that changes. `update` runs once per rendered frame and must not allocate. */
export interface Part {
  update(frame: GameFrame): void;
}

export const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const NO_ROOM = ANY_ROOM;

/** Matrices of moving things. */
export interface Movers {
  data: Float32Array;
  transforms: Transforms;
  /** Uploads `data` if it changed. */
  send(): void;
}

export function createMovers(engine: Engine, count: number): Movers {
  const data = new Float32Array(count * 16);
  const sent = new Float32Array(count * 16);
  const transforms = engine.createTransforms(count);
  let sends = 0;
  return {
    data,
    transforms,
    send() {
      // Twice in any case: what was written once counts as part of the building.
      let same = sends > 1;
      for (let i = 0; same && i < data.length; i++) same = data[i] === sent[i];
      if (same) return;
      if (sends < 2) sends++;
      sent.set(data);
      transforms.write(data);
    },
  };
}

/** Collects the building per material and room, hands out glow materials, and takes moving lights. */
export class Kit {
  readonly materials: Materials;
  private readonly statics = new Map<
    string,
    { mesher: Mesher; material: MaterialId; room: number; shadow: boolean }
  >();
  private readonly glows = new Map<string, MaterialId>();
  private fixedLights = 0;

  constructor(readonly engine: Engine) {
    this.materials = createMaterials(engine);
  }

  /** World-space geometry that never moves, drawn after `flush`. `room` NO_ROOM: always drawn. */
  mesh(material: MaterialId, room: number, shadow = true): Mesher {
    const key = `${material}:${room}:${shadow}`;
    let entry = this.statics.get(key);
    if (!entry) this.statics.set(key, (entry = { mesher: new Mesher(), material, room, shadow }));
    return entry.mesher;
  }

  /**
   * Emissive material, shared by colour. For scale: a lamp's face is 5 to 25, a screen 1 to 3, a sign
   * or LED 1 to 8, all linear.
   */
  glow(emissive: Rgb, base: Rgb = [0.004, 0.004, 0.004]): MaterialId {
    const key = `${emissive.join()}/${base.join()}`;
    let id = this.glows.get(key);
    if (id === undefined) {
      id = this.engine.addMaterial({ baseColor: base, roughness: 1, emissive });
      this.glows.set(key, id);
    }
    return id;
  }

  /** A lamp of the building. Only before the first frame. */
  lamp(light: Light): number {
    const index = addLight(this.engine.lights, light);
    this.fixedLights = this.engine.lights.count;
    return index;
  }

  /** Uploads everything from `mesh`. Call it once, last. */
  flush(crease = 40): void {
    const transforms: Transforms = this.engine.createTransforms(1);
    transforms.write(IDENTITY);
    const instances = new Uint32Array([0]);
    for (const { mesher, material, room, shadow } of this.statics.values()) {
      if (mesher.triangles === 0) continue;
      this.engine.addBatch({
        mesh: this.engine.addMesh(mesher.build(crease)),
        material,
        transforms,
        instances,
        castsShadow: shadow,
        ...(room === NO_ROOM ? {} : { room }),
      });
    }
    this.statics.clear();
  }

  /** Each frame before the parts: forgets last frame's moving lights and beams. */
  begin(): void {
    this.engine.lights.count = this.fixedLights;
    this.engine.beams.count = 0;
  }

  /** A light for this frame only. The direction must have unit length; `cos` are of half angles. */
  spot(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    range: number,
    r: number,
    g: number,
    b: number,
    cosOuter: number,
    cosInner: number,
    shadow = 0,
  ): void {
    const { lights } = this.engine;
    if (lights.count >= MAX_LIGHTS) return;
    const d = lights.data;
    const o = lights.count++ * LIGHT_FLOATS;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = range;
    d[o + 4] = r;
    d[o + 5] = g;
    d[o + 6] = b;
    d[o + 7] = LightKind.spot;
    d[o + 8] = dx;
    d[o + 9] = dy;
    d[o + 10] = dz;
    d[o + 11] = cosOuter;
    d[o + 12] = cosInner;
    d[o + 13] = shadow;
    d[o + 14] = d[o + 15] = 0;
  }

  point(x: number, y: number, z: number, range: number, r: number, g: number, b: number): void {
    const o = this.engine.lights.count * LIGHT_FLOATS;
    this.spot(x, y, z, 0, -1, 0, range, r, g, b, -1, -1);
    if (o < this.engine.lights.data.length) this.engine.lights.data[o + 7] = LightKind.point;
  }

  /** A glowing line for this frame only. */
  beam(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    radius: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const { beams } = this.engine;
    if (beams.count >= MAX_BEAMS) return;
    const d = beams.data;
    const o = beams.count++ * BEAM_FLOATS;
    d[o] = x0;
    d[o + 1] = y0;
    d[o + 2] = z0;
    d[o + 3] = radius;
    d[o + 4] = x1;
    d[o + 5] = y1;
    d[o + 6] = z1;
    d[o + 7] = 0;
    d[o + 8] = r;
    d[o + 9] = g;
    d[o + 10] = b;
    d[o + 11] = 0;
  }
}
