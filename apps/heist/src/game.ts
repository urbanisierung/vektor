import { type Engine, LightKind } from "@vektor/engine";
import { type GameParts, type Session, type Sim, createSurfaceTextures } from "@vektor/shell";
import { createDrones } from "./art/drones";
import { createGlass } from "./art/glass";
import { Kit, NO_ROOM, type Part } from "./art/kit";
import { SIZES } from "./art/materials";
import { createMuseum } from "./art/museum";
import { createRovers } from "./art/rovers";
import { createTerminals } from "./art/terminals";
import paint from "./art/textures.wgsl?raw";
import { createTurrets } from "./art/turrets";
import { createWeapons } from "./art/weapons";
import { createCamera } from "./play/camera";
import { createControls } from "./play/controls";
import { createHud } from "./play/hud";
import { createMenu } from "./play/menu";
import { loadSettings } from "./play/settings";
import { createSound } from "./play/sound";
import { ui } from "./play/ui";
import { createRay } from "./ray";

/** Joins the museum, the machines in it, and what the player sees, hears and presses. */
export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const { context } = engine;
  const lab: string | undefined = import.meta.env["VITE_LAB"];
  if (lab) return createLab(engine, sim, lab);

  engine.setMaterialTextures(
    createSurfaceTextures(
      context.device,
      paint,
      SIZES,
      context.quality.tier === "low" ? 512 : 1024,
    ),
  );
  const kit = new Kit(engine);
  const ray = createRay(sim);
  const drones = createDrones(kit, sim);
  const parts: Part[] = [
    createMuseum(kit, sim),
    createGlass(kit, sim),
    createTerminals(kit, sim),
    drones,
    createRovers(kit, sim),
    createTurrets(kit, sim, ray),
    createWeapons(kit, sim),
  ];
  kit.flush();

  const camera = createCamera(engine, sim, createRay(sim, true));
  const settings = loadSettings();
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const controls = still ? null : createControls(canvas, settings, sim, session);
  // The menu comes last: it lies over the display.
  const hud = createHud(root, sim, session, settings);
  const menu =
    controls && createMenu(root, settings, session, sim, { resume: () => controls.lock() });
  const sound = still ? null : createSound(engine, sim);
  if (still) ui.menuOpen = false;

  return {
    controls: (out) => controls?.read(out),
    update(frame) {
      controls?.update(frame.dt);
      menu?.update(frame.dt);
      camera.update(frame);
      drones.hidden.seat = camera.inside;
      kit.begin();
      for (const part of parts) part.update(frame);
      sound?.update(frame);
      hud.update(engine.camera, frame.dt);
    },
  };
}

/** One of the scenes in `lab/`, for work on a single thing. */
async function createLab(engine: Engine, sim: Sim, name: string): Promise<GameParts> {
  const scenes = import.meta.glob<{ build(kit: Kit, sim: Sim): Part }>("./lab/*.ts");
  const kit = new Kit(engine);
  const { ceiling, marble } = kit.materials;
  kit.mesh(marble, NO_ROOM).box([0, -0.2, 0], [16, 0.2, 12]);
  for (const s of [-1, 1]) {
    kit.mesh(ceiling, NO_ROOM).box([16.2 * s, 3, 0], [0.2, 3, 12]);
    kit.mesh(ceiling, NO_ROOM).box([0, 3, 12.2 * s], [16, 3, 0.2]);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + 0.5;
    const [x, z] = [Math.sin(a) * 3.5, Math.cos(a) * 3.5];
    const d = Math.hypot(x, 3, z);
    kit.lamp({
      kind: LightKind.spot,
      position: [x, 4, z],
      direction: [-x / d, -3 / d, -z / d],
      color: i === 2 ? [30, 38, 55] : [60, 50, 38],
      range: 12,
      inner: 0.3,
      outer: 0.6,
      castsShadow: true,
    });
  }
  engine.environment.exposure = 1.25;
  engine.environment.ambient = [0.02, 0.022, 0.03];
  engine.environment.rain = engine.environment.wetness = 0;
  const part = (await scenes[`./lab/${name}.ts`]!()).build(kit, sim);
  kit.flush();
  return {
    controls: () => {},
    update(frame) {
      kit.begin();
      part.update(frame);
    },
  };
}
