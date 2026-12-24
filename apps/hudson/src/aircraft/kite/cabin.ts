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

/** Small lamps: place in the aircraft's axes, range, colour. */
type Lamp = readonly [number, number, number, number, number, number, number];
const FLOODS: readonly Lamp[] = [
  // The dome lamp, turned low, over the panel; a little of it reaches the seats and yokes.
  [0, 0.66, -0.2, 0.95, 0.03, 0.015, 0.0055],
  [0, 0.42, -0.02, 0.99, 0.045, 0.029, 0.019],
  // Two strips under the glare shield wash the panel.
  [-0.24, 0.235, -0.54, 0.5, 0.013, 0.006, 0.0018],
  [0.22, 0.235, -0.54, 0.5, 0.01, 0.0047, 0.0015],
];
/** By day what the windows let in, at their places: the screen's, the two doors', the rear ones'. The colour is the hour's. */
const WINDOWS: readonly Lamp[] = [
  [0, 0.52, -0.36, 1.7, 0.6, 0.6, 0.6],
  [-0.46, 0.52, 0.02, 1.6, 0.9, 0.9, 0.9],
  [0.46, 0.52, 0.02, 1.6, 0.9, 0.9, 0.9],
  [0, 0.46, 0.9, 1.9, 0.6, 0.6, 0.6],
];
/** How bright, and the colours of a high and of a low sun. */
const DAYLIGHT = 0.08;
const HIGH = [0.82, 0.9, 1.05] as const;
const LOW = [1.15, 0.72, 0.45] as const;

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

  const tint = new Float64Array(3);

  const shine = (lamps: readonly Lamp[], by: Float64Array | null): void => {
    const { lights } = engine;
    const { data } = lights;
    for (let i = 0; i < lamps.length; i++) {
      const [x, y, z, range, r, g, b] = lamps[i]!;
      const o = lights.count * LIGHT_FLOATS;
      toWorld(at, craft, x, y, z);
      data[o] = at[0]!;
      data[o + 1] = at[1]!;
      data[o + 2] = at[2]!;
      data[o + 3] = range;
      data[o + 4] = by ? r * by[0]! : r;
      data[o + 5] = by ? g * by[1]! : g;
      data[o + 6] = by ? b * by[2]! : b;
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

  /** The sky through the windows: fades with the sun, warm when it is low, dull under cloud. */
  const daylight = (): void => {
    const { sun, cover, rain, lamps } = craft.weather;
    const up = Math.min(1, Math.max(0, sun[1] / 0.45));
    const bright =
      DAYLIGHT *
      (1 - lamps) *
      (0.35 + 0.65 * Math.sqrt(up)) *
      (1 - 0.35 * cover * cover - 0.2 * rain);
    for (let c = 0; c < 3; c++) tint[c] = bright * (LOW[c]! + (HIGH[c]! - LOW[c]!) * up);
    shine(WINDOWS, tint);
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
      if (!craft.view.inside) return;
      if (dark) shine(FLOODS, null);
      if (craft.weather.lamps < 0.999) daylight();
    },
  };
}
