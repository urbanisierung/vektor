/** Street lamps along both walls: long arms over the road, and real light under those near the camera. */
import type { Material } from "@vektor/engine";
import { Mesher } from "@vektor/shell";
import { placeAt } from "../course/course";
import { type Part, shine, type Stage } from "../part";
import { wide } from "./along";
import { GAP } from "./walls";

/** What the lamps of a city look like. Metres; the foot at 0, the road towards +x. */
export interface LampLook {
  /** From one to the next, which stands on the other side. */
  every: number;
  /** Metres of the course where none stand. */
  not?: (s: number) => boolean;
  /** Where its light comes from. */
  light: readonly [x: number, y: number];
  /** Of the light on the road. */
  colour: readonly [number, number, number];
  /** Everything but the glass. */
  post(): Mesher;
  metal: Material;
  glass(): Mesher;
  glow: Material;
}
const HIGH = 8.6;
const REACH = 3.2;
/** How many ahead and behind give light. */
const AHEAD = 7;
const BEHIND = 2;
/** Cosines of the cone. */
const OUTER = Math.cos(1.15);
const INNER = Math.cos(0.5);

function longArm(): Mesher {
  const post = new Mesher();
  post.pipe(
    [
      [0, 0, 0],
      [0, HIGH - 0.9, 0],
      [0.5, HIGH - 0.15, 0],
      [REACH - 0.3, HIGH + 0.1, 0],
    ],
    0.075,
    8,
  );
  post.box([0, 0.35, 0], [0.16, 0.35, 0.16], 0.05);
  post.box([REACH, HIGH + 0.08, 0], [0.42, 0.06, 0.16], 0.04);
  return post;
}
function longArmGlass(): Mesher {
  const glass = new Mesher();
  glass.box([REACH, HIGH, 0], [0.34, 0.025, 0.12]);
  return glass;
}
const NEW_YORK: LampLook = {
  every: 34,
  light: [REACH, HIGH - 0.1],
  colour: [95, 62, 32],
  post: longArm,
  metal: { baseColor: [0.05, 0.055, 0.06], roughness: 0.5, metallic: 0.5 },
  glass: longArmGlass,
  glow: { baseColor: [0.4, 0.35, 0.3], emissive: [30, 19, 9.5], atNight: true },
};

export function createLamps({ engine, course }: Stage, look: LampLook = NEW_YORK): Part {
  const [reach, high] = look.light;
  const [red, green, blue] = look.colour;
  const spots: number[] = [];
  const matrices: number[] = [];
  const places: number[] = [];
  let left = true;
  for (let s = 20; s < course.length - 10; s += look.every) {
    const near = course.signals.some((q) => s > q.s - GAP - 1 && s < q.s + GAP + 1);
    const at = near ? s + 2 * GAP + 2 : s;
    if (at > course.length - 10) break;
    if (look.not?.(at)) continue;
    const [x, y, z, way] = placeAt(course, at, [0, 0, 0, 0]);
    const out = (wide(course, at) + 0.42) * (left ? -1 : 1);
    const [rx, rz] = [-Math.cos(way), Math.sin(way)];
    // The arm, +x of the model, points over the road.
    const [ax, az] = left ? [rx, rz] : [-rx, -rz];
    const [px, pz] = [x + rx * out, z + rz * out];
    matrices.push(ax, 0, az, 0, 0, 1, 0, 0, -az, 0, ax, 0, px, y, pz, 1);
    spots.push(px + ax * reach, y + high, pz + az * reach);
    places.push(at);
    left = !left;
  }
  const transforms = engine.createTransforms(places.length);
  transforms.write(Float32Array.from(matrices));
  const instances = Uint32Array.from(places, (_, i) => i);
  engine.addBatch({
    mesh: engine.addMesh(look.post().build(40)),
    material: engine.addMaterial(look.metal),
    transforms,
    instances,
    castsShadow: false,
  });
  engine.addBatch({
    mesh: engine.addMesh(look.glass().build()),
    material: engine.addMaterial(look.glow),
    transforms,
    instances,
    castsShadow: false,
  });
  const { camera, environment, lights } = engine;
  let near = 0;
  const far = (i: number): number =>
    (spots[i * 3]! - camera.position[0]!) ** 2 + (spots[i * 3 + 2]! - camera.position[2]!) ** 2;
  return {
    update() {
      // The nearest one is next to the last nearest; after a jump it is looked for.
      if (far(near) > 200 ** 2)
        for (let i = 0; i < places.length; i++) if (far(i) < far(near)) near = i;
      while (near + 1 < places.length && far(near + 1) < far(near)) near++;
      while (near > 0 && far(near - 1) < far(near)) near--;
      const on = environment.lamps;
      if (on < 0.05) return;
      for (let i = Math.max(0, near - AHEAD); i <= Math.min(places.length - 1, near + AHEAD); i++) {
        if (Math.abs(i - near) > BEHIND) {
          const dx = spots[i * 3]! - camera.position[0]!;
          const dz = spots[i * 3 + 2]! - camera.position[2]!;
          const ahead =
            dx * (camera.target[0]! - camera.position[0]!) +
            dz * (camera.target[2]! - camera.position[2]!);
          if (ahead < 0) continue;
        }
        const o = i * 3;
        shine(
          lights,
          spots[o]!,
          spots[o + 1]!,
          spots[o + 2]!,
          26,
          red * on,
          green * on,
          blue * on,
          0,
          -1,
          0,
          OUTER,
          INNER,
        );
      }
    },
  };
}
