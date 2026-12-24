/** Position lamps, beacons, strobe and landing light: glass that glows, and real lights that graze the paint. */
import { type Engine, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { type Craft, toWorld } from "../craft";
import type { Joint } from "../rig";
import { revolve } from "../kite/kit";
import type { Kit } from "./kit";
import type { PlainPaint } from "./materials";
import { bellyAt } from "./shape";

interface Source {
  at: V3;
  color: V3;
  range: number;
  /** For a spot: where it points, and its outer half angle. */
  to?: V3;
  outer?: number;
  /** 0 by hour, 1 strobe, 2 beacon. */
  when: 0 | 1 | 2;
}

export function buildLamps(kit: Kit) {
  const sources: Source[] = [];
  const lamps: { lit: Joint; unlit: Joint; when: Source["when"] }[] = [];
  /** A dome on a small dark foot; the lit and the dark one share the place, one of them shows. */
  const lamp = (
    at: V3,
    axis: V3,
    radius: number,
    on: PlainPaint,
    off: PlainPaint,
    when: Source["when"],
  ): void => {
    const lit = kit.joint(at);
    const unlit = kit.joint(at);
    for (const [paint, joint] of [
      [on, lit],
      [off, unlit],
    ] as const)
      revolve(
        kit.skin(paint, joint),
        [
          [0.006, radius],
          [0.006 + radius * 0.45, radius * 0.88],
          [0.006 + radius * 0.75, radius * 0.55],
          [0.006 + radius * 0.9, 0],
        ],
        at,
        axis,
        16,
      );
    revolve(
      kit.skin("cast"),
      [
        [-0.012, radius * 1.35],
        [0.01, radius * 1.3],
        [0.012, radius * 0.9],
      ],
      at,
      axis,
      16,
    );
    lamps.push({ lit, unlit, when });
  };
  for (const [side, on, off, color] of [
    [-1, "redOn", "redOff", [4, 0.1, 0.05]],
    [1, "greenOn", "greenOff", [0.1, 3.5, 1.1]],
  ] as const) {
    lamp([side * 0.8, 0.65, 3.68], [side, 0, -0.5], 0.024, on, off, 0);
    sources.push({ at: [side * 0.9, 0.65, 3.62], color: color as V3, range: 1.6, when: 0 });
  }
  lamp([0, 0.92, 5.795], [0, 0.2, 1], 0.02, "whiteOn", "whiteOff", 0);
  sources.push({ at: [0, 0.92, 5.9], color: [2.5, 2.4, 2.2], range: 1.2, when: 0 });
  lamp([0, 1.365, 5.73], [0, 1, 0], 0.03, "redOn", "redOff", 2);
  sources.push({ at: [0, 1.47, 5.73], color: [14, 0.3, 0.15], range: 2.4, when: 2 });
  const under: V3 = [0, bellyAt(0.45) - 0.004, 0.45];
  lamp(under, [0, -1, 0], 0.035, "redOn", "redOff", 2);
  sources.push({ at: [0, under[1] - 0.1, 0.45], color: [14, 0.3, 0.15], range: 2.4, when: 2 });
  lamp([0, 0.42, 5.785], [0, -0.2, 1], 0.016, "strobeOn", "whiteOff", 1);
  sources.push({ at: [0, 0.42, 5.9], color: [30, 33, 40], range: 4, when: 1 });
  // Landing light under the nose.
  const nose: V3 = [0, bellyAt(-1.62) + 0.004, -1.62];
  lamp(nose, [0, -0.85, -0.55], 0.055, "landingOn", "clear", 0);
  sources.push({
    at: [0, nose[1] - 0.12, -1.72],
    color: [900, 840, 700],
    range: 70,
    to: [0, -0.35, -1],
    outer: 0.35,
    when: 0,
  });

  const world = new Float64Array(3);
  return (engine: Engine, craft: Craft): void => {
    const { time, weather, axes } = craft;
    const dusk = weather.lamps > 0.3;
    const strobe = time % 0.9 < 0.05;
    const flash = time % 1.3 < 0.18;
    for (let i = 0; i < lamps.length; i++) {
      const { lit, unlit, when } = lamps[i]!;
      const on = when === 0 ? dusk : when === 1 ? strobe : flash;
      lit.visible = on;
      unlit.visible = !on;
    }
    const { lights } = engine;
    const { data } = lights;
    // By day the flashes are faint beside the sun.
    const dim = dusk ? 1 : 0.02;
    for (let i = 0; i < sources.length; i++) {
      const { when, at, color, range, to, outer } = sources[i]!;
      if (when === 0 ? !dusk : when === 1 ? !strobe : !flash) continue;
      if (lights.count * 16 >= data.length) return;
      const o = lights.count * 16;
      toWorld(world, craft, at[0], at[1], at[2]);
      // No lamp casts a shadow: from the seats, the beacon under the floor would turn the cabin red.
      if (when === 2 && craft.view.inside && at[2] < 1) continue;
      const k = when === 0 ? 1 : dim;
      data[o] = world[0]!;
      data[o + 1] = world[1]!;
      data[o + 2] = world[2]!;
      data[o + 3] = range;
      data[o + 4] = color[0] * k;
      data[o + 5] = color[1] * k;
      data[o + 6] = color[2] * k;
      data[o + 7] = to ? LightKind.spot : LightKind.point;
      const dx = to ? to[0] : 0;
      const dy = to ? to[1] : -1;
      const dz = to ? to[2] : 0;
      data[o + 8] = axes[0]! * dx + axes[3]! * dy + axes[6]! * dz;
      data[o + 9] = axes[1]! * dx + axes[4]! * dy + axes[7]! * dz;
      data[o + 10] = axes[2]! * dx + axes[5]! * dy + axes[8]! * dz;
      data[o + 11] = Math.cos(outer ?? Math.PI / 4);
      data[o + 12] = Math.cos((outer ?? Math.PI / 4) * 0.5);
      data[o + 13] = 0;
      data[o + 14] = 0;
      data[o + 15] = 0;
      lights.count++;
    }
  };
}
