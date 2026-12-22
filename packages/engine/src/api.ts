/** The contract between the engine, its features and the game. Change it only on the integration branch. */

/** Interleaved vertices: position xyz, normal xyz, uv. Counter-clockwise front faces. */
export interface MeshData {
  vertices: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
}
export const VERTEX_FLOATS = 8;

export type Rgb = readonly [number, number, number];

/** Colours are linear. Omitted fields take the defaults noted here. */
export interface Material {
  baseColor: Rgb;
  /** Default 0.8. */
  roughness?: number;
  /** Default 0. */
  metallic?: number;
  /** Clearcoat strength for car paint. Default 0. */
  clearcoat?: number;
  /** HDR, same unit as light colour. Default black. */
  emissive?: Rgb;
  /**
   * Layer in `setMaterialTextures`, -1 for none. Default -1. With a layer: base colour is
   * `baseColor * albedo.rgb`, roughness is `roughness * surface.b` (so use roughness 1 to get the
   * texture's own), `surface.a` darkens ambient light and environment reflections only, and
   * `albedo.a` is the height that decides where water stands.
   */
  layer?: number;
  /**
   * Texture repeats per metre, triplanar in object space, with the repetition broken up. 0 uses mesh
   * UVs. Default 0. Transforms written only once are static, and their pattern runs on across
   * neighbouring instances; written again, it sticks to the object.
   */
  tiling?: number;
  /** How much rain changes it: 0 dry, 1 puddles. Scaled by `environment.wetness`. Default 0. */
  porosity?: number;
  /** Below 1 the batch draws in the transparent slot. Default 1. */
  opacity?: number;
}

/**
 * 2D array textures with full mip chains, one layer per surface. They stay the caller's: the engine
 * neither copies nor destroys them.
 */
export interface MaterialTextures {
  /** rgba8unorm-srgb: base colour, height in alpha. */
  albedo: GPUTexture;
  /** rgba8unorm: tangent normal xy (+x towards +u, +y towards +v), roughness, occlusion. */
  surface: GPUTexture;
}

/**
 * A point the scene is captured from, for reflections that miss the screen. The picture is projected
 * onto the box min..max, so make it match the room. Overlapping boxes blend.
 */
export interface ReflectionProbe {
  position: Rgb;
  min: Rgb;
  max: Rgb;
}
export const MAX_PROBES = 8;

export type MeshId = number & { readonly __id: "mesh" };
export type MaterialId = number & { readonly __id: "material" };

/** A GPU array of column-major matrices, rewritten as a whole. All-zero matrices draw nothing. */
export interface Transforms {
  readonly buffer: GPUBuffer;
  write(matrices: Float32Array<ArrayBuffer>): void;
}

export interface BatchDesc {
  mesh: MeshId;
  material: MaterialId;
  transforms: Transforms;
  /** Which matrices to draw, one instance each. */
  instances: Uint32Array<ArrayBuffer>;
  /** Default true. */
  castsShadow?: boolean;
}

export interface Batch {
  visible: boolean;
}

export const LightKind = { point: 0, spot: 1, tube: 2 } as const;

export interface Light {
  kind: (typeof LightKind)[keyof typeof LightKind];
  position: Rgb;
  /** Spot: where it points. Tube: its axis. Unit length. */
  direction: Rgb;
  /** Linear colour times intensity. */
  color: Rgb;
  /** Metres; the light is zero beyond it. */
  range: number;
  /** Spot cone half angles in radians. */
  inner?: number;
  outer?: number;
  /** Tube half length in metres. */
  halfLength?: number;
  castsShadow?: boolean;
}

export const MAX_LIGHTS = 256;
export const LIGHT_FLOATS = 16;

/**
 * Lights as a flat array, read by the GPU as `Light` in common.wgsl. Game code writes moving lights
 * into `data` every frame without allocating; `setLight` is the convenient, allocating way.
 */
export interface Lights {
  readonly data: Float32Array<ArrayBuffer>;
  count: number;
}

export interface Camera {
  readonly position: Float32Array<ArrayBuffer>;
  readonly target: Float32Array<ArrayBuffer>;
  /** Vertical, radians. */
  fov: number;
  near: number;
  /** Radians around the view axis. */
  roll: number;
}

export interface Environment {
  ambient: [number, number, number];
  fogColor: [number, number, number];
  /** Per metre. */
  fogDensity: number;
  exposure: number;
  /** 0..1 */
  wetness: number;
  /** 0..1, falling rain on the open roof. */
  rain: number;
}

export type Tier = "low" | "medium" | "high" | "ultra";

export interface Quality {
  tier: Tier;
  /** Internal resolution divided by output resolution. */
  renderScale: number;
  shadowSize: number;
  ao: boolean;
  reflections: boolean;
  volumetrics: boolean;
  taa: boolean;
  maxParticles: number;
}

export const ParticleKind = { smoke: 0, spark: 1, splash: 2 } as const;

/** Never allocates; drops emissions beyond the per-frame budget. */
export interface Effects {
  /** `amount` is the number of particles, fractions accumulate as probability. */
  emit(
    kind: (typeof ParticleKind)[keyof typeof ParticleKind],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    amount: number,
  ): void;
  /** Extends the skid mark of `wheel` (car * 4 + wheel) to this ground point. 0 lifts the wheel. */
  skid(wheel: number, x: number, y: number, z: number, strength: number): void;
}

/**
 * Where a feature may record work, in frame order.
 *
 * - simulate: compute that needs no scene depth
 * - shadow: shadow atlas
 * - prepass: fills depth, normal, velocity
 * - screen: reads the prepass and last frame's HDR; fills occlusion and reflections
 * - opaque: lit scene into hdr
 * - composite: fog over opaque
 * - transparent: glass, particles
 * - post: hdr to `frame.output`
 */
export const SLOTS = [
  "simulate",
  "shadow",
  "prepass",
  "screen",
  "opaque",
  "composite",
  "transparent",
  "post",
] as const;
export type Slot = (typeof SLOTS)[number];

/**
 * Internal-resolution textures. A new texture is all zeros, and zero always means "no effect", so a
 * consumer works before its producer exists.
 */
export interface Targets {
  readonly width: number;
  readonly height: number;
  /** The canvas; differs from the size above by `quality.renderScale`. */
  readonly outputWidth: number;
  readonly outputHeight: number;
  /** depth32float, reversed: 1 near, 0 infinitely far. */
  readonly depth: GPUTexture;
  /** rgba16float: world normal xyz, roughness. */
  readonly normal: GPUTexture;
  /** rg16float: current minus previous position in UV units, without jitter. */
  readonly velocity: GPUTexture;
  /** rgba8unorm: r = occlusion, 0 open. */
  readonly occlusion: GPUTexture;
  /** rgba16float, half resolution: reflected radiance times confidence, confidence. */
  readonly reflections: GPUTexture;
  /** rgba16float, scene-linear before exposure. */
  readonly hdr: GPUTexture;
  /** Last frame's `hdr`, or its TAA result. */
  readonly history: GPUTexture;
  /**
   * rgba16float, 3D, `FOG_SIZE`: light scattered between the camera and a point, and the part of what
   * is behind it that the air swallows. Written before `composite`; read it with `fog_at`.
   */
  readonly fog: GPUTexture;
}
export const FOG_SIZE = [160, 90, 64] as const;

/** Everything a feature gets when created. */
export interface EngineContext {
  readonly device: GPUDevice;
  readonly outputFormat: GPUTextureFormat;
  readonly quality: Readonly<Quality>;
  readonly environment: Readonly<Environment>;
  /** Group 0 of every pipeline: the bindings in common.wgsl. */
  readonly globalsLayout: GPUBindGroupLayout;
  /** Prefix for every shader module: globals, lights, helpers. */
  readonly common: string;
}

export interface Frame {
  readonly encoder: GPUCommandEncoder;
  readonly globals: GPUBindGroup;
  readonly targets: Targets;
  /** The canvas. Only the last post pass writes it. */
  readonly output: GPUTextureView;
  readonly index: number;
  readonly dt: number;
  readonly time: number;
  /** Spread into a pass descriptor to show the pass in `stats`. */
  timestamps(label: string): { timestampWrites?: GPURenderPassTimestampWrites };
}

export interface Feature {
  readonly name: string;
  /** Called before the first frame and after every size change. Build size-dependent bind groups here. */
  resize?(targets: Targets): void;
  readonly passes: Partial<Record<Slot, (frame: Frame) => void>>;
  destroy?(): void;
}

export interface Stats {
  drawCalls: number;
  /** Mesh pieces rejected on the GPU before drawing, a few frames old. */
  culled: number;
  /** GPU milliseconds per label, empty without timestamp-query. */
  gpu: Map<string, number>;
}

export interface Engine {
  readonly context: EngineContext;
  readonly camera: Camera;
  readonly lights: Lights;
  readonly environment: Environment;
  readonly effects: Effects;
  readonly stats: Stats;
  addMesh(data: MeshData): MeshId;
  addMaterial(material: Material): MaterialId;
  createTransforms(capacity: number): Transforms;
  addBatch(desc: BatchDesc): Batch;
  setMaterialTextures(textures: MaterialTextures): void;
  /** Replaces all probes, at most MAX_PROBES. Without any, paint reflects `environment.ambient`. */
  setReflectionProbes(probes: readonly ReflectionProbe[]): void;
  /** Output size in physical pixels. */
  resize(width: number, height: number): void;
  /** Sets `quality.renderScale` and rebuilds the targets if their size changes. Keeps the canvas. */
  setRenderScale(scale: number): void;
  render(dt: number): void;
  destroy(): void;
}
