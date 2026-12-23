/** What the placement hands to the drawing: every prop and every piece of furniture, in world space. */
import type { MeshData } from "@vektor/engine";
import type { Prop } from "@vektor/incidents";
import type { AreaId, V3 } from "../building/plan";
import type { Finish } from "./finish";
import type { Drawing, Model } from "./types";

/** Paper, a poster or a label: a rectangle around the origin, facing +Z, `drawing` in millimetres. */
export interface Flat {
  drawing: Drawing;
  finish: Finish;
  glow?: number;
  /** Where the sheet is not the drawing's whole rectangle. */
  mesh?: MeshData;
}

export interface Placed {
  /** The prop's id, or "<place>/<name>" for furniture and clutter. */
  id: string;
  /** None: furniture and clutter, nothing to read. */
  prop?: Prop;
  /** Only in the building from this incident on ("first-day"), or from this problem on ("first-day/image"). */
  from?: string;
  area: AreaId;
  /** Column major, a rotation and a translation, never a scale. */
  matrix: readonly number[];
  model?: Model;
  flat?: Flat;
  /** World box around it. */
  min: V3;
  max: V3;
}
