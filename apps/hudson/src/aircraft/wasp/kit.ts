/** Parts are modelled in the aircraft's axes and heaped by joint, paint and group; each heap becomes one mesh. */
import { add, type Mesher, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Joint, Rig } from "../rig";
import { Skin, type Surface } from "../shape";
import { normalOf, revolve } from "../kite/kit";
import type { Paint } from "./materials";

export type Group = "always" | "outside";

export function createKit(rig: Rig) {
  const pivots = new Map<Joint, V3>([[rig.root, [0, 0, 0]]]);
  const heaps = new Map<string, { joint: Joint; paint: Paint; group: Group; skin: Skin }>();
  return {
    root: rig.root,
    /** A joint at `pivot`, both in the aircraft's axes at rest. */
    joint(pivot: V3, axis: V3 = [1, 0, 0], parent: Joint = rig.root, slide: V3 = [0, 1, 0]): Joint {
      const made = rig.joint(sub(pivot, pivots.get(parent)!), unit(axis), parent, slide);
      pivots.set(made, pivot);
      return made;
    },
    skin(paint: Paint, joint: Joint = rig.root, group: Group = "always"): Skin {
      const key = `${joint.index} ${paint} ${group}`;
      let heap = heaps.get(key);
      if (!heap) heaps.set(key, (heap = { joint, paint, group, skin: new Skin() }));
      return heap.skin;
    },
    /** Every heap moved to its joint's pivot. */
    heaps: () =>
      [...heaps.values()].map((heap) => {
        const at = pivots.get(heap.joint)!;
        return { ...heap, local: new Skin().append(heap.skin, (p) => sub(p, at)) };
      }),
  };
}
export type Kit = ReturnType<typeof createKit>;

/** A point lifted off a surface along its normal. */
export const lifted = (surface: Surface, s: number, t: number, by: number): V3 =>
  add(surface(s, t), scale(normalOf(surface, s, t, 1e-3, 1e-4), by));

/** The head of a screw or rivet. */
export function screw(skin: Skin, at: V3, axis: V3, radius = 0.006): void {
  revolve(
    skin,
    [
      [-0.001, radius],
      [radius * 0.45, radius * 0.7],
      [radius * 0.55, 0],
    ],
    at,
    axis,
    6,
  );
}

/** A closed or open tube, built by a Mesher, with smooth sides. */
export const tube = (
  skin: Skin,
  mesher: Mesher,
  path: readonly V3[],
  radius: number,
  segments = 10,
): void => {
  mesher.pipe(path, radius, segments);
  skin.add(mesher, 50);
};
