import { type Frame } from "../api";
import { type Pyramid } from "./hiz";

/** The main view of this frame, without jitter. Reused every frame. */
export interface MainView {
  readonly viewProj: Float32Array<ArrayBuffer>;
  readonly previousViewProj: Float32Array<ArrayBuffer>;
  readonly eye: ArrayLike<number>;
  width: number;
  height: number;
  /** Whether the pyramid holds last frame's depth, seen by `previousViewProj`. */
  history: boolean;
}

/** One of several views that are culled before their pass and then drawn in it. */
export interface DrawerView<M> {
  /** `eye` is where levels of detail are measured from. */
  cull(encoder: GPUCommandEncoder, view: number, matrix: M, eye: ArrayLike<number>): void;
  draw(pass: GPURenderPassEncoder, view: number): void;
}

/**
 * Something with pipelines of its own that draws inside the scene's passes: the ground, the grass. Each
 * draw sets its pipeline and groups 1 to 3; group 0 holds the globals, except in `sun`, where it is empty.
 * The prepass and the opaque pass must compute the same positions bit for bit.
 */
export interface Drawer {
  /** As `Feature.warm`. */
  warm?(): void;
  /** Once per frame, before every pass. */
  cull?(frame: Frame, view: MainView): void;
  prepass?(pass: GPURenderPassEncoder): void;
  /** After the pyramid of what the early lists have drawn: finds what was wrongly left out. */
  cullLate?(frame: Frame, pyramid: Pyramid): void;
  prepassLate?(pass: GPURenderPassEncoder): void;
  /** Early and late together. */
  opaque?(pass: GPURenderPassEncoder): void;
  /** The ground: in a wide world its shade is swept from its heights (sunland.ts), and `sun` is not asked. */
  readonly ground?: boolean;
  /** Per cascade, nearest first. The matrix: `SunView` in sun.wgsl, rows x, y and depth. Depth only. */
  sun?: DrawerView<Float32Array<ArrayBuffer>>;
  /** Per face of a reflection probe: view_proj; triangles wind clockwise there. */
  face?: DrawerView<Float32Array<ArrayBuffer>>;
  /** Grows `box` (min, max) by what casts shadows. */
  bounds?(box: Float32Array): void;
  /** Counts up when it looks different. */
  readonly version?: number;
  /** Drawn in the main view, for the statistics. */
  readonly triangles?: number;
  /** Pieces found hidden, likewise. */
  readonly culled?: number;
}
