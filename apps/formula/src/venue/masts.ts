/**
 * Races at night: masts with floodlights along the whole road. Their light is real, one spot for each mast, all the way round: the
 * engine's grid gives every place only the few that reach it. Shadows that move come from the nearest ones alone.
 */
import {
  addLight,
  isLean,
  LIGHT_FLOATS,
  LightKind,
  type Lights,
  MAX_LIGHTS,
  type Rgb,
} from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import type { Ground, Part, Stage } from "../part";
import { clearOf, groupsIn, heightAt } from "./ground";
import { MAST, TRIBUNE_DEPTH } from "./places";
import { BAY, behindWall, outOf, type Side, type Spot, spotAt, type Venue } from "./plan";

/** Cold white; on the road two or three masts together give about the light of an afternoon. */
const COLOUR: Rgb = [0.97, 1, 1];
const LUX = 7;
/** Half angles of the cone: right under the mast it stays darker, or its foot would burn white. */
const CONE = { inner: 0.5, outer: 0.92 } as const;
/** How many masts throw moving shadows. */
const SHADOWS = { lean: 1, full: 4 } as const;

export interface Mast extends Spot {
  /** The place on the road that it lights. */
  at: Rgb;
}

/** By turns left and right; where a stand or the pits are in the way, on the other side; where both are, none: roofs have lamps. */
export function mastsOf(road: Road, ground: Ground, { masts, pits }: Venue): Mast[] {
  if (!masts) return [];
  const { length } = road;
  const groups = groupsIn(ground);
  const count = Math.round(length / masts.every);
  const out: Mast[] = [];
  for (let i = 0; i < count; i++) {
    const s = (i * length) / count;
    const sides: Side[] = i % 2 ? ["left", "right"] : ["right", "left"];
    for (const side of sides) {
      const past = s > length / 2 && pits.from < 0 ? s - length : s;
      if (side === pits.side && past > pits.from - 10 && past < pits.to + 10) continue;
      const spot = behindWall(road, s, side, masts.behind);
      if (clearOf(road, spot.x, spot.z) < Math.min(2, masts.behind - 0.5)) continue;
      const blocked = groups.some((group) => {
        const [dx, dz] = [spot.x - group.x, spot.z - group.z];
        const [c, n] = [Math.cos(group.yaw), Math.sin(group.yaw)];
        const [right, back] = [c * dx - n * dz, n * dx + c * dz];
        const deep = TRIBUNE_DEPTH[group.tribune.kind];
        return Math.abs(right) < (group.bays * BAY) / 2 + 3 && back > -7 && back < deep + 3;
      });
      if (blocked) continue;
      const { x, y, z } = spotAt(road, s, 0.01);
      out.push({ ...spot, y: heightAt(ground, spot.x, spot.z), at: [x, y, z] });
      break;
    }
  }
  return out;
}

export function createMastLights({ engine, mood, road, circuit }: Stage, ground: Ground): Part {
  const { lights, camera } = engine;
  const masts = mastsOf(road, ground, circuit.venue).slice(0, MAX_LIGHTS - lights.count);
  const first = lights.count;
  const power = masts.map((mast) => {
    const [x, z] = outOf(mast, 0, -MAST.over);
    const position: Rgb = [x, mast.y + MAST.height, z];
    const to = mast.at.map((v, k) => v - position[k]!) as [number, number, number];
    const far = Math.hypot(...to);
    addLight(lights, {
      kind: LightKind.spot,
      position,
      direction: to.map((v) => v / far) as [number, number, number],
      color: [0, 0, 0],
      range: far * 2 + 20,
      ...CONE,
    });
    return LUX * far * far;
  });
  const most = isLean(engine.context.quality.tier) ? SHADOWS.lean : SHADOWS.full;
  let burns = 0;
  return {
    update() {
      if (mood.lamps !== burns) {
        burns = mood.lamps;
        for (let i = 0; i < power.length; i++)
          for (let c = 0; c < 3; c++)
            lights.data[(first + i) * LIGHT_FLOATS + 4 + c] = COLOUR[c]! * power[i]! * burns;
      }
      if (burns > 0) chooseShadows(lights, first, power.length, most, camera.position);
    },
  };
}

/** Flags the `most` lights that are nearest to `eye`; no allocation. */
export function chooseShadows(
  { data }: Lights,
  first: number,
  count: number,
  most: number,
  eye: ArrayLike<number>,
): void {
  const away = (i: number): number =>
    (data[i * LIGHT_FLOATS]! - eye[0]!) ** 2 + (data[i * LIGHT_FLOATS + 2]! - eye[2]!) ** 2;
  for (let i = first; i < first + count; i++) data[i * LIGHT_FLOATS + 13] = 0;
  for (let n = 0; n < most; n++) {
    let best = -1;
    let near = Infinity;
    for (let i = first; i < first + count; i++) {
      if (data[i * LIGHT_FLOATS + 13]! > 0) continue;
      const far = away(i);
      if (far < near) {
        best = i;
        near = far;
      }
    }
    if (best >= 0) data[best * LIGHT_FLOATS + 13] = 1;
  }
}
