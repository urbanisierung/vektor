import { PaneLook } from "@vektor/engine";
/** The Kite: a light aircraft with a high wing. */
import { SURFACES } from "../../surfaces";
import type { Making } from "../index";
import { beyond, Skin, steps } from "../shape";
import { fuselage, NOSE, noWindows, SPAN, TAIL, wing } from "./shape";

export function createKite({ engine, rig, craft }: Making) {
  const white = engine.addMaterial({
    baseColor: [0.78, 0.77, 0.74],
    roughness: 1,
    clearcoat: 0.7,
    layer: SURFACES["skin"]!,
  });
  const hull = new Skin().patch(fuselage, steps(NOSE, TAIL, 90), steps(0, 1, 64), {
    keep: noWindows.map((w) => beyond(w, 0.02)),
  });
  hull.append(new Skin().patch(wing, steps(0, SPAN, 20), steps(0, 1, 40)).mirrored(), (p) => p);
  rig.add(hull.build(), white);
  const glass = rig.pane({
    kind: "glass",
    mesh: new Skin()
      .patch(fuselage, steps(-1.1, 2.4, 60), steps(0.15, 0.85, 60), {
        keep: [(p) => -Math.min(...noWindows.map((w) => w(p)))],
        uv: (z, t) => [t * 3, z],
      })
      .build(),
  });
  const PROP = 0.95;
  const disc = rig.pane({
    kind: "blades",
    mesh: new Skin()
      .patch(
        (r, a) => [
          Math.cos(a * 6.2832) * r * PROP,
          Math.sin(a * 6.2832) * r * PROP - 0.05,
          NOSE - 0.1,
        ],
        steps(0.05, 1, 6),
        steps(0, 1, 64),
        { uv: (r, a) => [r, a] },
      )
      .build(),
  });
  return {
    update(): void {
      const { weather } = craft;
      glass.look.set([0.5, 0.6, 0.55, 0.04, Math.max(weather.rain, 0), craft.airspeed, 0.5, 0]);
      glass.look[PaneLook.inside] = craft.view.inside ? 1 : 0;
      glass.look.set([0.315, -1, -0.56, weather.lamps * 0.01], PaneLook.mirrored);
      glass.look[PaneLook.crept]! += craft.dt * craft.airspeed * 0.01;
      disc.look.set([0.03, 0.03, 0.03, 0.9, 0, craft.turns, 0.16, 2]);
      disc.look.set([craft.angle, 0.9, 0.35, 0], PaneLook.mirrored);
      disc.look.set([0.8, 0.75, 0.6, 0.07], PaneLook.crept);
    },
  };
}
