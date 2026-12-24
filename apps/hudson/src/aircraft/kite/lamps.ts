/** Position lamps, strobes, beacon and landing light: glass that glows, and real lights that graze the paint. */
import { type Engine, LightKind } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { type Craft, toWorld } from "../craft";
import type { Joint } from "../rig";
import { steps } from "../shape";
import { type Kit, loft, revolve } from "./kit";
import type { PlainPaint } from "./materials";
import { skinned, type Wings } from "./wings";

export interface Lamps {
  update(): void;
}

interface Source {
  joint: Joint;
  at: V3;
  color: V3;
  range: number;
  /** For a spot: where it points, and its outer half angle. */
  to?: V3;
  outer?: number;
  /** 0 by hour, 1 strobe, 2 beacon. */
  when: 0 | 1 | 2;
}

export function buildLamps(kit: Kit, wings: Wings) {
  const sources: Source[] = [];
  /** Glass at `at`, lit by one joint and dark by another, of which one shows. */
  const lamp = (
    parent: Joint,
    shape: (paint: PlainPaint, joint: Joint) => void,
    on: PlainPaint,
    off: PlainPaint,
    at: V3,
  ) => {
    const lit = kit.joint(at, [1, 0, 0], parent);
    const unlit = kit.joint(at, [1, 0, 0], parent);
    shape(on, lit);
    shape(off, unlit);
    return { lit, unlit };
  };
  const bulb =
    (at: V3, axis: V3, radius: number, long: number) => (paint: PlainPaint, joint: Joint) => {
      revolve(
        kit.skin(paint, joint),
        [
          [0, radius],
          [long * 0.55, radius * 0.92],
          [long * 0.85, radius * 0.6],
          [long, 0],
        ],
        at,
        axis,
        14,
      );
    };
  // Red left, green right, in the wing tips' nose; strobes behind them.
  const tips = [
    { side: -1, flex: wings.flex[1], on: "redOn", off: "redOff", color: [6, 0.15, 0.08] as V3 },
    { side: 1, flex: wings.flex[0], on: "greenOn", off: "greenOff", color: [0.15, 5, 1.6] as V3 },
  ] as const;
  const steady: ReturnType<typeof lamp>[] = [];
  const strobes: ReturnType<typeof lamp>[] = [];
  for (const { side, flex, on, off, color } of tips) {
    const p = skinned(5.33, 0.5);
    const at: V3 = [side * 5.355, p[1], p[2] + 0.02];
    steady.push(lamp(flex, bulb(at, [side * 0.7, 0, -0.7], 0.036, 0.075), on, off, at));
    sources.push({ joint: flex, at: [side * 5.47, p[1], p[2] - 0.04], color, range: 1.6, when: 0 });
    const b = skinned(5.3, 0.1);
    const aft: V3 = [side * 5.33, b[1], b[2] - 0.01];
    strobes.push(
      lamp(flex, bulb(aft, [side * 0.4, 0, 1], 0.026, 0.05), "strobeOn", "whiteOff", aft),
    );
    sources.push({
      joint: flex,
      at: [side * 5.42, b[1] + 0.05, b[2] + 0.08],
      color: [30, 33, 40],
      range: 4,
      when: 1,
    });
  }
  const stern: V3 = [0, 0.275, 5.045];
  steady.push(lamp(kit.root, bulb(stern, [0, 0, 1], 0.022, 0.045), "whiteOn", "whiteOff", stern));
  sources.push({
    joint: kit.root,
    at: [0, 0.275, 5.14],
    color: [2.5, 2.4, 2.2],
    range: 1.2,
    when: 0,
  });
  const crown: V3 = [0, 1.598, 4.9];
  const beacon = lamp(kit.root, bulb(crown, [0, 1, 0], 0.035, 0.05), "redOn", "redOff", crown);
  sources.push({ joint: kit.root, at: [0, 1.7, 4.9], color: [14, 0.3, 0.15], range: 2.2, when: 2 });
  // Landing light: a lens in the nose of the left wing.
  const nose = skinned(3.75, 0.5);
  const lens: V3 = [-3.75, nose[1], nose[2] - 0.003];
  const landing = lamp(
    wings.flex[1],
    (paint, joint) => {
      loft(
        kit.skin(paint, joint),
        (s) => ({
          at: [-3.75, nose[1], nose[2] - 0.006 + 0.03 * s * s],
          u: [1, 0, 0],
          v: [0, 1, 0],
          a: 0.19 * s + 0.001,
          b: 0.036 * s + 0.001,
          square: 3,
        }),
        steps(0, 1, 4),
        20,
      );
    },
    "landingOn",
    "clear",
    lens,
  );
  sources.push({
    joint: wings.flex[1],
    at: [-3.75, nose[1], nose[2] - 0.12],
    color: [900, 840, 700],
    range: 70,
    to: [0, -0.09, -1],
    outer: 0.3,
    when: 0,
  });

  const world = new Float64Array(3);
  return (engine: Engine, craft: Craft): Lamps => ({
    update(): void {
      const { time, weather, axes } = craft;
      const dusk = weather.lamps > 0.3;
      const strobe = time % 0.62 < 0.05 || (time + 0.5) % 0.62 < 0.02;
      const flash = time % 1.3 < 0.18;
      for (let i = 0; i < steady.length; i++) {
        steady[i]!.lit.visible = dusk;
        steady[i]!.unlit.visible = !dusk;
      }
      for (let i = 0; i < strobes.length; i++) {
        strobes[i]!.lit.visible = strobe;
        strobes[i]!.unlit.visible = !strobe;
      }
      beacon.lit.visible = flash;
      beacon.unlit.visible = !flash;
      landing.lit.visible = dusk;
      landing.unlit.visible = !dusk;
      const { lights } = engine;
      const { data } = lights;
      // By day the flashes are faint beside the sun.
      const dim = dusk ? 1 : 0.02;
      for (let i = 0; i < sources.length; i++) {
        const source = sources[i]!;
        const { when, at, color, range, to, outer } = source;
        if (when === 0 ? !dusk : when === 1 ? !strobe : !flash) continue;
        if (lights.count * 16 >= data.length) return;
        const o = lights.count * 16;
        toWorld(world, craft, at[0], at[1], at[2]);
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
    },
  });
}
