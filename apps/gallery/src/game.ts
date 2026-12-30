/** Joins the house, the visitor and the screens. */
import { createDevices, type Engine, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import {
  type Coach,
  createKeysCard,
  createLook,
  isPhone,
  type GameParts,
  type Session,
  type Sim,
  wantsLesson,
} from "@vektor/shell";
import type { Stop } from "./art/hang";
import type { Hour } from "./build/hours";
import { roomIndex, START } from "./plan";
import { FLOORS, type FloorId, isPlace } from "./places/floors";
import { CABIN, inCabin, within } from "./places/lift";
import { createTravel } from "./places/travel";
import { createWorld, type World } from "./places/world";
import { aimed } from "./play/aim";
import type { Lamp } from "./look/kit";
import { local } from "./plan";
import { createCloser, flat } from "./play/closer";
import { createPlate } from "./play/plate";
import { createGuide } from "./play/guide";
import { createHunt, DETAILS } from "./play/hunt";
import { createLesson, FACES, keyGroups, type Visit } from "./play/learn";
import { load, save } from "./play/settings";
import { createSound, type Heard } from "./play/sound";
import { createTouch } from "./play/touch";
import { type Act, createUi } from "./play/ui";
import { VIEWS } from "./views";
import { deadzone, readControls } from "./walk/controls";
import { createFeel } from "./walk/feel";
import { Walk, type WalkSim } from "./walk/walk";

const MOUSE = 0.0021;
const JOURNEY = roomIndex("journey");
const AURORA = roomIndex("aurora");
const HOURS: readonly Hour[] = ["day", "evening", "night"];

/** Puts the camera at the visitor's eye. The look comes straight from the mouse, without the wait for a tick. */
function eyes({ camera }: Engine, sim: Sim): (yaw: number, pitch: number) => void {
  camera.fov = 1.1;
  camera.near = 0.04;
  return (yaw, pitch) => {
    const { floats } = sim;
    const level = Math.cos(pitch);
    camera.position[0] = floats[Walk.pos]!;
    camera.position[1] = floats[Walk.eye]!;
    camera.position[2] = floats[Walk.pos + 2]!;
    camera.target[0] = camera.position[0]! - Math.sin(yaw) * level;
    camera.target[1] = camera.position[1]! + Math.sin(pitch);
    camera.target[2] = camera.position[2]! - Math.cos(yaw) * level;
    camera.up[0] = camera.up[2] = 0;
    camera.up[1] = 1;
    camera.roll = 0;
  };
}

/** From the page's address, for stills and tests: `place=reef`, `tex=256`, `only=foyer,hall`. */
function wanted(params: URLSearchParams): { id: FloorId; texels?: number; only?: string[] } {
  const id = params.get("place");
  return {
    id: isPlace(id) ? id : "museum",
    ...(params.has("tex") && { texels: Number(params.get("tex")) }),
    ...(params.has("only") && { only: params.get("only")!.split(",") }),
  };
}

const inside = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** For stills: turns a view of a world that is not flat the way its people stand. */
let upright: ((engine: Engine) => void) | undefined;
export const arrived = (engine: Engine): void => upright?.(engine);

async function createStill(engine: Engine, sim: Sim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const { id, ...options } = wanted(params);
  const world = await createWorld(engine, id, options, () => {});
  world.gallery?.hours.set((params.get("hour") as Hour | null) ?? "day");
  const follow = eyes(engine, sim);
  upright = ({ camera }) => world.bend?.(camera, null, 0);
  const eye = VIEWS[params.get("shot")!.split(",")[0]!]?.eye ?? [0, 1.65, 12];
  if (!params.has("small")) await world.stream.settle(eye[0], eye[2], id === "museum" ? 9 : 30);
  // Time for curtains and northern lights.
  for (let t = Number(params.get("wait") ?? 0); t > 0; t -= 0.1) world.update(0.1, eye[0], eye[2]);
  return {
    controls() {},
    update({ dt }) {
      follow(sim.floats[Walk.yaw]!, sim.floats[Walk.pitch]!);
      world.update(dt, eye[0], eye[2]);
    },
  };
}

export async function create(
  first: Engine,
  shellSim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  if (still) return createStill(first, shellSim);
  // It is the one that `main.ts` made.
  const sim = shellSim as WalkSim;
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const root = document.getElementById("hud")!;
  const settings = load();
  let coach: Coach | null = null;
  // Before the visitor's own keys are listened for: an Esc for this page is not one for the museum.
  let before = true;
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (open) {
        before = paused;
        paused = session.paused = true;
        guide.stop();
        look.unlock();
      } else if (!before) {
        paused = session.paused = false;
        grab();
      }
    },
    learn: () => loaded && learn(),
  });
  const devices = createDevices();
  const sound = createSound();
  const touch = createTouch(root, canvas);
  root.classList.toggle("by-touch", isPhone());
  const closer = createCloser(isPhone());
  const plate = isPhone() ? createPlate(canvas) : null;
  const hunt = createHunt(settings.found);
  let paused = true;
  let loaded = false;
  let hour: Hour = "day";
  session.paused = true;

  const guide = createGuide(
    (sentence) => ui.words(sentence),
    (speaking) => sound.duck(speaking),
  );
  const look = createLook(canvas, (locked) => {
    if (!locked && !paused && !ui.huntOpen && !root.classList.contains("by-touch")) pause(true);
  });
  look.yaw = START.yaw;
  const grab = (): void => {
    if (!paused && !ui.huntOpen && !root.classList.contains("by-touch")) look.lock();
  };
  const pause = (value: boolean): void => {
    paused = session.paused = value;
    ui.menu(value);
    if (value) {
      guide.stop();
      look.unlock();
    } else grab();
  };
  const setHour = (to: Hour): void => {
    hour = to;
    world.gallery?.hours.set(hour);
    ui.hour(hour);
    // At night one needs it.
    torch.on = hour === "night";
  };
  const showHunt = (open: boolean): void => {
    ui.hunt(open);
    if (open) look.unlock();
    else grab();
  };
  let stop: Stop | null = null;
  const leave = (): void => {
    closer.leave();
    ui.label(null);
    guide.stop();
  };
  const zoomTo = (to: Stop): void => {
    closer.to(
      to,
      world.kit.engine.camera.fov,
      canvas.clientWidth / canvas.clientHeight,
      plate ? canvas.clientHeight * Math.min(3, devicePixelRatio) : canvas.height,
    );
    ui.label(to.work, !flat(to));
    sound.play("closer");
  };
  const act = (what: Act): void => {
    if (paused) return;
    if (ui.huntOpen && what !== "hunt" && what !== "back") return;
    switch (what) {
      case "closer":
        if (closer.stop) leave();
        else if (stop && !closer.busy) zoomTo(stop);
        return;
      case "guide": {
        const work = closer.stop?.work ?? stop?.work;
        if (guide.speaking && (!work || guide.speaking === work)) guide.stop();
        else if (work) guide.say(work);
        return;
      }
      case "hunt":
        return showHunt(!ui.huntOpen);
      case "torch":
        torch.on = !torch.on;
        return sound.play("switch");
      case "hour":
        if (!world.gallery) return;
        setHour(HOURS[(HOURS.indexOf(hour) + 1) % HOURS.length]!);
        return sound.play("switch");
      case "back":
        if (ui.huntOpen) showHunt(false);
        else if (closer.stop) leave();
        else pause(true);
        return;
      case "menu":
        pause(true);
    }
  };
  /** The tour begins at the entrance, whatever one did before. Its other worlds are left by a new page. */
  const learn = (): void => {
    if (travel.busy) return;
    if (world.id !== "museum") {
      const next = new URLSearchParams(location.search);
      next.delete("place");
      next.set("learn", "1");
      location.search = next.toString();
      return;
    }
    endTour();
    closer.leave();
    ui.label(null);
    ui.hunt(false);
    sim.place(START);
    look.yaw = START.yaw;
    look.pitch = 0;
    frozen = { yaw: look.yaw, pitch: 0 };
    setHour("day");
    coach = createLesson(root, visit, devices.keys, { play: endTour, leave: endTour });
    root.classList.add("learning");
    ui.teaching(true);
    before = true;
    pause(false);
  };
  const endTour = (): void => {
    coach?.destroy();
    coach = null;
    root.classList.remove("learning");
    ui.teaching(false);
  };
  const ui = createUi(root, settings, {
    learn() {
      if (coach) endTour();
      else learn();
    },
    keys: () => card.show(true),
    enter: () => pause(false),
    hour(to) {
      if (loaded) setHour(to);
      else hour = to;
    },
    changed() {
      save(settings);
      apply();
    },
    act,
    floor: (i) => ride(i),
  });
  const apply = (): void => {
    look.sensitivity = MOUSE * settings.sensitivity;
    sound.volume(settings.volume);
    guide.voice = settings.voice;
    guide.volume = settings.volume;
  };
  apply();
  ui.found(hunt.found);

  const torch = { on: false, level: 0, x: 0, y: 0, z: 0, lamp: null as Lamp | null };
  let world: World;
  let feel = createFeel(sim.solids);
  let follow = eyes(first, sim);
  let shown: readonly Stop[] = [];
  /** Builds a world, and makes it the one that the visitor is in. */
  const settle = async (engine: Engine, id: FloorId, texels?: number): Promise<void> => {
    world = await createWorld(engine, id, texels ? { texels } : {}, (open) => {
      sim.passable[sim.passable.length - 1] = +open;
    });
    follow = eyes(engine, sim);
    world.gallery?.hours.set(hour);
    shown = world.stops;
    torch.lamp = world.kit.lamp(
      {
        kind: LightKind.spot,
        position: [0, 1.4, 12],
        direction: [0, 0, -1],
        color: [30, 27, 21],
        range: 24,
        outer: 0.42,
        inner: 0.1,
        castsShadow: true,
      },
      0,
      "self",
    );
    world.kit.dim(torch.lamp, 0);
  };
  const enter = (at: readonly [number, number, number], yaw: number): void => {
    sim.enter(world.solids, { at, yaw });
    sim.loop = world.loop;
    feel = createFeel(sim.solids);
    look.yaw = yaw;
  };
  /** Before the lift, or in it, looking out. */
  const byLift = (out: number, u = 0): readonly [number, number, number] => {
    const { at, yaw } = world.lift.spot;
    return local(at, yaw, u, 0, out);
  };
  const start = wanted(new URLSearchParams(location.search));
  await settle(first, start.id, start.texels);
  if (start.id !== "museum") enter(byLift(-1.4), world!.lift.spot.yaw + Math.PI);

  const travel = createTravel(session, {
    veil: (floor) => ui.veil(floor),
    async enter(engine, id) {
      const { spot } = world.lift;
      const [u, out] = within(spot, sim.floats[Walk.pos]!, sim.floats[Walk.pos + 2]!);
      const turn = look.yaw - spot.yaw;
      if (id !== "museum") torch.on = false;
      await settle(engine, id);
      here = -1;
      stop = null;
      enter(
        byLift(
          inside(out, CABIN.back + 0.4, CABIN.front - 0.4),
          inside(u, 0.4 - CABIN.half, CABIN.half - 0.4),
        ),
        world.lift.spot.yaw + turn,
      );
    },
    arrived() {
      ui.veil(null);
      sound.play("bell");
    },
  });
  const ride = (i: number): void => {
    const floor = FLOORS[i];
    if (!floor || travel.busy || !ui.liftOpen) return;
    if (floor.id === world.id) return ui.toast("You are there. The doors open by themselves.", 3);
    ui.lift(null);
    sound.play("switch");
    travel.to(floor.id, world);
  };

  const stand = (): Stop => {
    const picture = shown.find((s) => s.work.id === FACES)!;
    const [x, , z] = local([picture.at[0], 0, picture.at[2]], picture.yaw, 0, 0, 2);
    sim.place({ at: [x, 0, z], yaw: picture.yaw });
    look.yaw = picture.yaw;
    look.pitch = 0;
    frozen = { yaw: picture.yaw, pitch: 0 };
    stop = picture;
    return picture;
  };
  const visit: Visit = {
    get x() {
      return sim.floats[Walk.pos]!;
    },
    get z() {
      return sim.floats[Walk.pos + 2]!;
    },
    get metres() {
      return sim.floats[Walk.bob]!;
    },
    get aim() {
      return stop?.work.id ?? null;
    },
    get close() {
      return closer.stop?.work.id ?? null;
    },
    get distance() {
      return closer.distance;
    },
    get speaking() {
      return guide.speaking !== null;
    },
    get huntOpen() {
      return ui.huntOpen;
    },
    found: hunt.found,
    get hour() {
      return hour;
    },
    get torch() {
      return torch.on;
    },
    get inLift() {
      return ui.liftOpen;
    },
    stand,
    open() {
      if (ui.huntOpen) showHunt(false);
      zoomTo(stand());
    },
    away() {
      if (ui.huntOpen) showHunt(false);
      if (closer.stop) leave();
    },
  };

  canvas.addEventListener("click", () => {
    if (ui.huntOpen) return;
    if (look.locked && !closer.busy) act("closer");
    else grab();
  });
  addEventListener("keydown", (e) => {
    if (paused || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const what = (
      {
        KeyE: "closer",
        KeyG: "guide",
        KeyH: "hunt",
        KeyF: "torch",
        KeyN: "hour",
        Escape: "back",
      } as const
    )[e.code as "KeyE"];
    if (what) act(what);
    if (e.code.startsWith("Digit")) ride(Number(e.code.slice(5)));
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  });
  addEventListener(
    "wheel",
    (e) => closer.zoom(-Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 40)),
    {
      passive: true,
    },
  );
  document.addEventListener("mousemove", (e) => {
    if (look.locked && closer.stop) {
      const { clientHeight: h } = canvas;
      closer.pan(
        (e.movementX / h) * settings.sensitivity,
        (e.movementY / h) * settings.sensitivity,
        world.kit.engine.camera.fov,
      );
    }
  });
  let held = 0;
  const PAD = [
    [0, "closer"],
    [1, "back"],
    [2, "guide"],
    [3, "hunt"],
    [4, "torch"],
    [5, "hour"],
    [9, "menu"],
  ] as const;

  const heard: Heard = {
    place: "museum",
    air: world!.air(0),
    metres: 0,
    speed: 0,
    aurora: 0,
    valley: 0,
    endless: 0,
    ride: 0,
  };
  let here = -1;
  // For `scripts/play.mjs`, which walks through every room.
  if (new URLSearchParams(location.search).has("tour"))
    Object.assign(globalThis, {
      tour: {
        floats: sim.floats,
        look,
        closer,
        plate,
        hunt,
        get world() {
          return world;
        },
        get stops() {
          return shown;
        },
      },
    });
  let frozen = { yaw: 0, pitch: 0 };
  let curtain = false;
  let door = false;
  loaded = true;
  setHour(hour);
  ui.ready();
  if (wantsLesson()) learn();

  return {
    controls(out) {
      const pad = navigator.getGamepads?.().find((p) => p) ?? null;
      let now = 0;
      if (pad)
        for (const [button, what] of PAD)
          if (pad.buttons[button]?.pressed) {
            now |= 1 << button;
            if (!(held & (1 << button))) act(what);
          }
      held = now;
      readControls(devices.keys, look, !closer.stop && !ui.huntOpen, out, pad);
      if (!closer.stop) {
        out.x = Math.max(-1, Math.min(1, out.x + touch.x));
        out.y = Math.max(-1, Math.min(1, out.y + touch.y));
      }
    },
    update({ dt, engine }) {
      const { floats } = sim;
      const { camera } = engine;
      const { gallery } = world;
      if (coach) {
        coach.element.hidden = paused;
        if (!paused && !travel.busy) coach.update(dt);
      }
      const pad = navigator.getGamepads?.().find((p) => p) ?? null;
      const [tx, ty, pinch] = touch.take();
      const h = canvas.clientHeight;
      const rx = pad ? deadzone(pad.axes[2] ?? 0) : 0;
      const ry = pad ? deadzone(pad.axes[3] ?? 0) : 0;
      if (closer.busy) {
        // The head stays as it was; the mouse moves over the work.
        look.yaw = frozen.yaw;
        look.pitch = frozen.pitch;
        if (tx || ty || rx || ry)
          closer.pan(-tx / h + rx * dt * 0.8, -ty / h + ry * dt * 0.8, camera.fov);
        if (pinch) closer.zoom(pinch);
        if (pad)
          closer.zoom(((pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0)) * dt * 9);
      } else {
        look.yaw -= tx * 0.0045 + rx * Math.abs(rx) * 2.8 * dt;
        look.pitch = Math.max(
          -1.5,
          Math.min(1.5, look.pitch - ty * 0.0045 - ry * Math.abs(ry) * 1.9 * dt),
        );
        frozen.yaw = look.yaw;
        frozen.pitch = look.pitch;
      }
      follow(look.yaw, look.pitch);
      camera.roll = feel.apply(
        dt,
        floats,
        look.yaw,
        look.pitch,
        camera.position,
        camera.target,
        settings.calm,
      );
      const [x, z] = [floats[Walk.pos]!, floats[Walk.pos + 2]!];
      const room = world.room(x, z);
      if (world.update(dt, x, z, closer.stop?.sheet?.id ?? closer.stop?.work.id))
        sound.play("door");
      travel.update(dt);
      if (travel.speed > 0.01 && !settings.calm) {
        // The car trembles a little on its rails.
        const shake = travel.speed * 0.0035 * Math.sin(performance.now() * 0.047);
        camera.position[1]! += shake;
        camera.target[1]! += shake;
      }
      const cabin = inCabin(world.lift.spot, x, z);
      if (cabin !== ui.liftOpen && !(cabin && travel.busy)) ui.lift(cabin ? world.id : null);

      if (room >= 0 && room !== here) {
        here = room;
        heard.air = world.air(room);
        if (!paused) ui.room(world.roomName(room));
      }
      if (!closer.busy)
        stop = paused || ui.huntOpen || cabin ? null : aimed(shown, room, x, z, look.yaw);
      ui.aim(closer.busy ? null : (stop?.work ?? null), "");
      closer.apply(dt, camera.position, camera.target);
      world.stream.detail.update(
        dt,
        plate && closer.stop?.front !== undefined
          ? null
          : closer.view(camera.fov, canvas.clientWidth / canvas.clientHeight, canvas.height),
      );
      plate?.update(dt, closer, camera.fov);
      if (closer.stop && flat(closer.stop)) {
        const { stop: s } = closer;
        const seen = (closer.distance * Math.tan(camera.fov / 2)) / (2 * s.half[1]);
        const found = hunt.look(dt, s.work.id, closer.u, closer.v, seen, s.half[0] / s.half[1]);
        if (found >= 0) {
          settings.found = [...hunt.found];
          save(settings);
          ui.found(hunt.found);
          sound.play("found");
          ui.toast(DETAILS[found]!.text, 6);
          if (hunt.found.size === DETAILS.length) {
            world.gallery?.celebrate();
            setTimeout(
              () =>
                ui.toast(
                  "All eight. Nobody has looked this closely in years. Go and see what the wave in the foyer makes of it.",
                  10,
                ),
              6500,
            );
          }
        }
      }

      world.bend?.(camera, closer.at, closer.near);
      // The torch follows the hand, a little behind the eye.
      torch.level += ((torch.on && !paused ? 1 : 0) - torch.level) * (1 - Math.exp(-18 * dt));
      const lamp = torch.lamp!;
      world.kit.dim(lamp, torch.level < 0.01 ? 0 : torch.level);
      const { data } = engine.lights;
      const o = lamp.index * LIGHT_FLOATS;
      const lag = 1 - Math.exp(-11 * dt);
      const [px, py, pz] = [camera.position[0]!, camera.position[1]!, camera.position[2]!];
      torch.x += (camera.target[0]! - px - torch.x) * lag;
      torch.y += (camera.target[1]! - py - torch.y) * lag;
      torch.z += (camera.target[2]! - pz - torch.z) * lag;
      const l = Math.hypot(torch.x, torch.y, torch.z) || 1;
      data[o] = px + Math.cos(look.yaw) * 0.2;
      data[o + 1] = py - 0.22;
      data[o + 2] = pz - Math.sin(look.yaw) * 0.2;
      data[o + 8] = torch.x / l;
      data[o + 9] = torch.y / l;
      data[o + 10] = torch.z / l;

      const { journey, endless, aurora } = gallery ?? {
        journey: null,
        endless: null,
        aurora: null,
      };
      heard.place = world.id;
      heard.ride = travel.speed;
      heard.metres = floats[Walk.bob]!;
      heard.speed = floats[Walk.speed]!;
      const inValley = room === JOURNEY ? Math.max(0, Math.min(1, (-27 - z) / 7)) : 0;
      heard.valley = (journey?.open ?? 0) * (0.25 * +(room === JOURNEY) + 0.75 * inValley);
      heard.aurora = (aurora?.awake ?? 0) * +(room === AURORA);
      heard.endless = +(endless?.sealed ?? false);
      if (journey && journey.open > 0 !== curtain) {
        curtain = journey.open > 0;
        if (curtain) sound.play("curtain");
      }
      if (endless && endless.door > 0 !== door) {
        door = endless.door > 0;
        sound.play("door");
      }
      sound.update(dt, heard);
    },
  };
}
