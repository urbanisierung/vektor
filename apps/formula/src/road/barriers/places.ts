/** Where what stands beside the road of a circuit: data only, by metres along the road `s` and by side. */
export type Side = "left" | "right";
/** From `from` to `to` in the direction of travel; `to` below `from` runs over the start line. */
export interface Span {
  readonly from: number;
  readonly to: number;
}
export interface BarrierSide {
  /** What stands at the back, all round the lap, without gaps or overlaps. `fenced`: a rail with
   *  the fence of the concrete behind it. `none`: venue/ has something there. */
  readonly base: readonly (Span & { readonly kind: "rail" | "fenced" | "concrete" | "none" })[];
  /** Rows of tyre stacks in front of it; a belt covers them except at the ends. */
  readonly tyres: readonly (Span & { readonly rows: number })[];
  /** Start of a marshals' opening in a guard rail. */
  readonly openings: readonly number[];
  /** Where the concrete is painted white. */
  readonly white?: readonly Span[];
}
export interface BarrierPlaces {
  readonly left: BarrierSide;
  readonly right: BarrierSide;
  /** Where the braking begins, and the outer side of the bend there. */
  readonly braking: readonly { readonly s: number; readonly side: Side }[];
  /** Marker boards, metres before each braking point. */
  readonly boards: readonly (50 | 100 | 150)[];
}
