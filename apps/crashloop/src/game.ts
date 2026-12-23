/** Joins the building, the player, the cluster and the screens. Who may act is decided here. */
import "./game.css";
import { createDevices, type Engine } from "@vektor/engine";
import { createLook, type GameParts, type Session, type Sim } from "@vektor/shell";
import { type Building, createBuilding } from "./building/building";
import type { Mood } from "./building/mood";
import { type AreaId, spotOf } from "./building/plan";
import { startCluster } from "./cluster/client";
import { el } from "./dom";
import { createMenu } from "./menu";
import { createMachines } from "./machines";
import { createOverlay } from "./terminal/overlay";
import { Glide, stationAt } from "./terminal/stations";
import { readControls } from "./walk/controls";
import { Walk, type WalkSim } from "./walk/walk";

/** Puts the camera at the player's eye. The look comes straight from the mouse, without the wait for a tick. */
function eyes({ camera }: Engine, sim: Sim): (yaw: number, pitch: number) => void {
  camera.fov = 1.2;
  camera.near = 0.05;
  return (yaw, pitch) => {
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
}

/** Doors, lamps and screens for where the player stands: call the result once per frame. */
function liven(building: Building, { floats }: Sim): (dt: number) => void {
  return (dt) => building.update(dt, floats[0]!, floats[1]!, floats[2]!);
}

/** For stills: a cluster in this thread, broken as `?fault=` says. */
async function createStill(engine: Engine, sim: Sim): Promise<GameParts> {
  const { createBrokenCluster } = await import("./machines/faults");
  const params = new URLSearchParams(location.search);
  const building = createBuilding(engine, sim.solids, (sim as WalkSim).passable, {
    only: params.get("only") as AreaId | null,
    ...(params.has("tex") && { texels: Number(params.get("tex")) }),
  });
  building.mood = (params.get("mood") as Mood | null) ?? "day";
  const live = liven(building, sim);
  const cluster = await createBrokenCluster(params.get("fault") ?? "none");
  const machines = createMachines(engine, cluster);
  const follow = eyes(engine, sim);
  let owed = 0;
  return {
    controls() {},
    update({ dt }) {
      follow(sim.floats[Walk.yaw]!, sim.floats[Walk.pitch]!);
      for (owed += dt; owed >= 1; owed--) void cluster.run(1);
      live(dt);
      machines.update(dt);
    },
  };
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  if (still) return createStill(engine, sim);
  const live = liven(createBuilding(engine, sim.solids, (sim as WalkSim).passable), sim);
  const cluster = startCluster();
  await cluster.ready;
  const machines = createMachines(engine, cluster);
  (sim as WalkSim).obstacles = machines;
  const { camera } = engine;
  const follow = eyes(engine, sim);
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
      machines.update(frame.dt);
      if (paused || atScreen) say("");
      else if (station) say("E  use the terminal");
      else say(look.locked ? "" : "Click to look around");
    },
  };
}
