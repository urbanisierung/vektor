/** Joins the building, the player, the cluster and the screens. Who may act is decided here. */
import "./game.css";
import { createDevices, type Engine } from "@vektor/engine";
import { createLook, type GameParts, type Session, type Sim } from "@vektor/shell";
import { createBuilding } from "./building/building";
import type { Mood } from "./building/mood";
import { type AreaId, spotOf } from "./building/plan";
import { startCluster } from "./cluster/client";
import { el } from "./dom";
import { createMenu } from "./menu";
import { createPods } from "./pods/pods";
import { createOverlay } from "./terminal/overlay";
import { Glide, stationAt } from "./terminal/stations";
import { readControls } from "./walk/controls";
import { Walk, type WalkSim } from "./walk/walk";

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const building = createBuilding(
    engine,
    sim.solids,
    (sim as WalkSim).passable,
    still
      ? {
          only: params.get("only") as AreaId | null,
          ...(params.has("tex") && { texels: Number(params.get("tex")) }),
        }
      : {},
  );
  /** Doors and lamps, for where the player stands. */
  const live = (dt: number): void =>
    building.update(dt, sim.floats[0]!, sim.floats[1]!, sim.floats[2]!);
  const cluster = startCluster();
  await cluster.ready;
  const pods = createPods(engine, cluster.view);
  const { camera } = engine;
  camera.fov = 1.2;
  camera.near = 0.05;

  /** Puts the camera at the player's eye. The look comes straight from the mouse, without the wait for a tick. */
  const follow = (yaw: number, pitch: number): void => {
    const { floats } = sim;
    const flat = Math.cos(pitch);
    camera.position[0] = floats[Walk.pos]!;
    camera.position[1] = floats[Walk.eye]!;
    camera.position[2] = floats[Walk.pos + 2]!;
    camera.target[0] = camera.position[0]! - Math.sin(yaw) * flat;
    camera.target[1] = camera.position[1]! + Math.sin(pitch);
    camera.target[2] = camera.position[2]! - Math.cos(yaw) * flat;
    camera.roll = 0;
  };
  if (still) {
    // A cluster that has been up for a while.
    cluster.advance(60);
    building.mood = (params.get("mood") as Mood | null) ?? "day";
    await new Promise((done) => setTimeout(done, 500));
    return {
      controls() {},
      update(frame) {
        follow(sim.floats[Walk.yaw]!, sim.floats[Walk.pitch]!);
        live(frame.dt);
        pods.update(frame.dt);
      },
    };
  }

  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const devices = createDevices();
  const glide = new Glide();
  const hint = el("div", "hint");
  hint.hidden = true;
  root.append(el("div", "dot"), hint);
  let atScreen = false;
  let paused = true;

  const pause = (value: boolean): void => {
    paused = session.paused = value;
    cluster.pause(value);
    if (value) menu.show();
    else menu.hide();
  };
  const look = createLook(canvas, (locked) => {
    if (!locked && !atScreen && !paused) pause(true);
  });
  look.yaw = spotOf("desk", "start").yaw;
  const leave = (): void => {
    if (!atScreen) return;
    atScreen = false;
    overlay.hide();
    glide.back();
    look.lock(); // when the browser refuses, a click does it
  };
  const overlay = createOverlay(root, cluster, leave);
  // Last: it lies over everything.
  const menu = createMenu(root, () => {
    pause(false);
    look.lock();
  });
  cluster.pause(true);

  canvas.addEventListener("click", () => {
    if (!paused && !atScreen && !look.locked) look.lock();
  });
  let station: ReturnType<typeof stationAt> = null;
  addEventListener("keydown", (e) => {
    if (paused) return;
    if (atScreen) {
      // On the way to the screen, before it takes the keys.
      if (e.code === "Escape" && !overlay.open) leave();
      return;
    }
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (e.code === "Escape") pause(true);
    if (e.code !== "KeyE" || e.repeat || !station) return;
    e.preventDefault(); // or the terminal starts with an "e"
    atScreen = true;
    glide.to(station);
    look.unlock();
  });

  let text = "";
  const say = (now: string): void => {
    if (now === text) return;
    text = hint.textContent = now;
    hint.hidden = now === "";
  };

  return {
    controls: (out) => readControls(devices, look, !atScreen, out),
    update(frame) {
      follow(look.yaw, look.pitch);
      if (!atScreen) station = stationAt(camera.position, look.yaw, look.pitch);
      glide.update(frame.dt, camera.position, camera.target);
      if (atScreen && glide.there && !overlay.open && station) overlay.show(station.id);
      overlay.progress(cluster.progress);
      live(frame.dt);
      pods.update(frame.dt);
      if (paused || atScreen) say("");
      else if (station) say("E  use the terminal");
      else say(look.locked ? "" : "Click to look around");
    },
  };
}
