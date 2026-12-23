/** The Kite's cabin: panel, seats, yokes, lining. All of it `inside`; by night it lights itself. */
import { LightKind, LIGHT_FLOATS } from "@vektor/engine";
import { createBuild } from "../cockpit/panel";
import type { Making } from "../index";
import { toWorld } from "../craft";
import { createControls } from "./cabin-controls";
import { buildFurniture } from "./cabin-furniture";
import { createMaterials } from "./cabin-materials";
import { createPanel } from "./cabin-panel";
import { buildShell } from "./cabin-shell";

/** Small flood lights: place in the aircraft's axes, range, colour. */
const FLOODS = [
  // The dome lamp, turned low, over the panel.
  [0, 0.66, -0.2, 0.95, 0.03, 0.015, 0.0055],
  // Two strips under the glare shield wash the panel.
  [-0.24, 0.235, -0.54, 0.5, 0.0085, 0.004, 0.0012],
  [0.22, 0.235, -0.54, 0.5, 0.006, 0.0028, 0.0009],
  // Green over the console, to find the levers by.
  [0.05, 0.02, -0.44, 0.45, 0.0008, 0.0034, 0.0013],
] as const;

export function createCabin(making: Making) {
  const { engine, rig, craft } = making;
  const build = createBuild(rig);
  const m = createMaterials(engine);
  buildShell(build, m);
  buildFurniture(build, m);
  const panel = createPanel(making, build, m);
  const controls = createControls(build, m, rig, panel.frame);
  const { triangles, day, night } = build.flush();
  const at = new Float64Array(3);
  let lit: boolean | undefined;

  const floods = (): void => {
    const { lights } = engine;
    const { data } = lights;
    for (let i = 0; i < FLOODS.length; i++) {
      const [x, y, z, range, r, g, b] = FLOODS[i]!;
      const o = lights.count * LIGHT_FLOATS;
      toWorld(at, craft, x, y, z);
      data[o] = at[0]!;
      data[o + 1] = at[1]!;
      data[o + 2] = at[2]!;
      data[o + 3] = range;
      data[o + 4] = r;
      data[o + 5] = g;
      data[o + 6] = b;
      data[o + 7] = LightKind.point;
      data[o + 8] = 0;
      data[o + 9] = -1;
      data[o + 10] = 0;
      data[o + 11] = 0;
      data[o + 12] = 1;
      data[o + 13] = 0;
      data[o + 14] = 0;
      data[o + 15] = 1;
      lights.count++;
    }
  };

  return {
    triangles,
    update(): void {
      const dark = craft.weather.lamps > 0.35;
      if (dark !== lit) {
        lit = dark;
        for (let i = 0; i < day.length; i++) day[i]!.show(!dark);
        for (let i = 0; i < night.length; i++) night[i]!.show(dark);
      }
      controls.update(craft);
      panel.update();
      if (dark && craft.view.inside) floods();
    },
  };
}
