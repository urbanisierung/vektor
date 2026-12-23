import type { Engine } from "@vektor/engine";
import { createLook, type GameParts, type Session, type Sim } from "@vektor/shell";
import { Button, CommandKind, Flag, flag, Hero, Hour, openValley } from "@vektor/longshadow-wasm";
import { createLand } from "./land";
import { createPeople } from "./people";
import { createPlaces } from "./places";
import { createEnding } from "./places/needle/ending";
import { createCamera } from "./play/camera";
import { createSky } from "./sky";
import { createStory } from "./story";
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
  const story = createStory(sim, valley, undefined, still);
  // Stills without a graphics card: `texels=128` paints the surfaces in seconds.
  const texels = still ? Number(new URLSearchParams(location.search).get("texels")) : 0;
  createSurfaces(engine, texels || undefined);
  const params = new URLSearchParams(location.search);
  // `?skip=land,people`: quick stills of one thing where a processor draws them.
  const skip = (still && params.get("skip")?.split(",")) || [];
  const parts: Part[] = [createSky(engine, sim)];
  if (!skip.includes("land")) parts.push(createLand(engine, valley));
  if (!skip.includes("places")) parts.push(createPlaces(engine, sim, valley));
  if (!skip.includes("people")) parts.push(createPeople(engine, sim, valley, story, still));
  const canvas = document.getElementById("view")!;
  const look = createLook(canvas, (locked) => (session.paused = !locked && !still), 1.2);
  const camera = createCamera(engine.camera, valley);
  const ending = createEnding(engine, sim, valley, story);
  const down = new Set<string>();
  if (still) {
    // `look` turns the camera away from where she goes.
    look.yaw = (Number(params.get("look") ?? params.get("yaw") ?? 0) * Math.PI) / 180;
    look.pitch = (Number(params.get("pitch") ?? 0) * Math.PI) / 180;
  }
  // A speed test flies on its own: nobody steers, and the world goes on.
  const bench = params.has("bench")
    ? (await import("./bench")).createBench(engine, valley, params)
    : params.get("check") === "shade"
      ? (await import("./shade")).createShadeCheck(engine, sim, valley)
      : undefined;
  if (bench) session.paused = false;
  // A still shows the land without anybody's words, unless it asks for them.
  const tells = !bench && (!still || ["talk", "note", "journal"].some((name) => params.has(name)));
  if (!still && !bench) {
    // Until there is a menu: every hour is free, keys 1 to 6 turn the light.
    canvas.addEventListener("click", () => look.lock());
    addEventListener("keydown", (e) => {
      // The story has taken it.
      if (e.defaultPrevented) return;
      if (!e.repeat) down.add(e.code);
      if (story.busy) return;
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
      // While something is said or read, Tam stands.
      const free = !story.busy;
      out.x = free ? Number(down.has("KeyD")) - Number(down.has("KeyA")) : 0;
      out.y = free ? Number(down.has("KeyW")) - Number(down.has("KeyS")) : 0;
      out.buttons = 0;
      for (const code in KEYS) if (free && down.has(code)) out.buttons |= KEYS[code]!;
      // Locked on to somebody, the camera leads.
      out.yaw = camera.yaw;
      out.pitch = look.pitch;
    },
    update({ dt, time }) {
      camera.update(sim.floats, look.yaw, look.pitch, dt);
      // After a lock the view stays where it was.
      if (sim.floats[Hero.lock]! >= 0) look.yaw = camera.yaw;
      if (!session.paused) ending.update(engine.camera, dt);
      bench?.fly();
      for (const part of parts) part.update(dt, time);
      if (tells) story.update(session.paused ? 0 : dt, time);
    },
  };
}
