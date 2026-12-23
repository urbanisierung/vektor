import { type Engine } from "@vektor/engine";
import { type GameParts, type Session, type Sim, createSurfaceTextures } from "@vektor/shell";
import { createDrones } from "./art/drones";
import { createGlass } from "./art/glass";
import { Kit, type Part } from "./art/kit";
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

  const camera = createCamera(engine, sim, ray);
  const settings = loadSettings();
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const controls = still ? null : createControls(canvas, settings, sim, session);
  // The menu comes last: it lies over the display.
  const hud = createHud(root, sim, session, settings);
  const menu =
    controls &&
    createMenu(
      root,
      settings,
      session,
      sim,
      { resume: () => controls.lock() },
      new URLSearchParams(location.search).has("offline"),
    );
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
