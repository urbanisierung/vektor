import type { Engine } from "@vektor/engine";
import { createLook, type GameParts, type Session, type Sim } from "@vektor/shell";
import { Button, CommandKind, Flag, flag, Hour, openValley } from "@vektor/longshadow-wasm";
import { createLand } from "./land";
import { createPeople } from "./people";
import { createPlaces } from "./places";
import { createCamera } from "./play/camera";
import { createSky } from "./sky";
import { createSurfaces } from "./surfaces";

/** Every part of the picture: `update` runs once per frame, after `sim.view`, and must not allocate. */
export interface Part {
  update(dt: number, time: number): void;
}

const KEYS: Readonly<Record<string, number>> = {
  Space: Button.jump,
  ShiftLeft: Button.sprint,
  KeyE: Button.use,
  KeyF: Button.lamp,
  KeyR: Button.parasol,
  ControlLeft: Button.dodge,
  KeyC: Button.dodge,
  KeyQ: Button.lock,
  Mouse0: Button.strike,
  Mouse2: Button.guard,
};

/** Puts the parts together. The menu, the display and the sound come with the `play` session. */
export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const valley = openValley(sim);
  createSurfaces(engine);
  const parts: Part[] = [
    createSky(engine, sim),
    createLand(engine, valley),
    createPlaces(engine, sim, valley),
    createPeople(engine, sim),
  ];
  const canvas = document.getElementById("view")!;
  const look = createLook(canvas, (locked) => (session.paused = !locked && !still), 1.2);
  const camera = createCamera(engine.camera, valley);
  const down = new Set<string>();
  // Until the story hands them out.
  for (let tool = 0; tool < 3; tool++) valley.command(CommandKind.setFlag, Flag.TOOLS + tool);
  const params = new URLSearchParams(location.search);
  // A speed test flies on its own: nobody steers, and the world goes on.
  const bench = params.has("bench")
    ? (await import("./bench")).createBench(engine, valley, params)
    : undefined;
  if (bench) session.paused = false;
  if (!still && !bench) {
    // Until there is a menu: every hour is free, keys 1 to 6 turn the light.
    canvas.addEventListener("click", () => look.lock());
    addEventListener("keydown", (e) => {
      down.add(e.code);
      const hour = Number(e.key) - 1;
      if (hour >= Hour.held && hour <= Hour.midnight) {
        if (!flag(sim, Flag.HOURS + hour)) valley.command(CommandKind.setFlag, Flag.HOURS + hour);
        valley.command(CommandKind.turnTo, hour);
      }
    });
    // The first click only takes the mouse.
    addEventListener("mousedown", (e) => {
      if (document.pointerLockElement) down.add(`Mouse${e.button}`);
    });
    addEventListener("mouseup", (e) => down.delete(`Mouse${e.button}`));
    addEventListener("keyup", (e) => down.delete(e.code));
    addEventListener("blur", () => down.clear());
  }
  return {
    bench: bench?.overlay,
    controls(out) {
      out.x = Number(down.has("KeyD")) - Number(down.has("KeyA"));
      out.y = Number(down.has("KeyW")) - Number(down.has("KeyS"));
      out.buttons = 0;
      for (const code in KEYS) if (down.has(code)) out.buttons |= KEYS[code]!;
      // Locked on to somebody, the camera leads.
      out.yaw = camera.yaw;
      out.pitch = look.pitch;
    },
    update({ dt, time }) {
      camera.update(sim.floats, look.yaw, look.pitch, dt);
      bench?.fly();
      for (const part of parts) part.update(dt, time);
    },
  };
}
