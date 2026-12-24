/** Joins the house, the visitor and the screens. */
import { createDevices, type Engine, LIGHT_FLOATS, LightKind } from "@vektor/engine";
import { createLook, isPhone, type GameParts, type Session, type Sim } from "@vektor/shell";
import { type Stop, stops } from "./art/hang";
import { createGallery } from "./build/gallery";
import type { Hour } from "./build/hours";
import { roomAt, roomIndex, ROOMS, START } from "./plan";
import { aimed } from "./play/aim";
import { createCloser, flat } from "./play/closer";
import { createGuide } from "./play/guide";
import { createHunt, DETAILS } from "./play/hunt";
import { load, save } from "./play/settings";
import { createSound, type Heard } from "./play/sound";
import { createTouch } from "./play/touch";
import { type Act, createUi } from "./play/ui";
import { VIEWS } from "./views";
import { deadzone, readControls } from "./walk/controls";
import { createFeel } from "./walk/feel";
import { Walk } from "./walk/walk";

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
    camera.roll = 0;
  };
}

async function createStill(engine: Engine, sim: Sim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  const gallery = await createGallery(engine, {
    ...(params.has("tex") && { texels: Number(params.get("tex")) }),
    ...(params.has("only") && { only: params.get("only")!.split(",") }),
  });
  gallery.hours.set((params.get("hour") as Hour | null) ?? "day");
  const follow = eyes(engine, sim);
  const eye = VIEWS[params.get("shot")!.split(",")[0]!]?.eye ?? [0, 1.65, 12];
  if (!params.has("small")) await gallery.stream.settle(eye[0], eye[2], 9);
  // Time for curtains and northern lights.
  for (let t = Number(params.get("wait") ?? 0); t > 0; t -= 0.1)
    gallery.update(0.1, eye[0], eye[2], roomAt(eye[0], eye[2]));
  return {
    controls() {},
    update({ dt }) {
      follow(sim.floats[Walk.yaw]!, sim.floats[Walk.pitch]!);
      gallery.update(dt, eye[0], eye[2], roomAt(eye[0], eye[2]));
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
  const canvas = document.getElementById("view")!;
  const root = document.getElementById("hud")!;
  const settings = load();
  const { camera } = engine;
  const devices = createDevices();
  const sound = createSound();
  const touch = createTouch(root, canvas);
  root.classList.toggle("by-touch", isPhone());
  const closer = createCloser();
  const hunt = createHunt(settings.found);
  const all: readonly Stop[] = stops();
  let paused = true;
  let loaded = false;
  let first: Hour = "day";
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
  const setHour = (hour: Hour): void => {
    gallery.hours.set(hour);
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
  const act = (what: Act): void => {
    if (paused) return;
    if (ui.huntOpen && what !== "hunt" && what !== "back") return;
    switch (what) {
      case "closer":
        if (closer.stop) leave();
        else if (stop && !closer.busy) {
          closer.to(stop, camera.fov, canvas.clientWidth / canvas.clientHeight);
          ui.label(stop.work, !flat(stop));
          sound.play("closer");
        }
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
        setHour(HOURS[(HOURS.indexOf(gallery.hours.hour) + 1) % HOURS.length]!);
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
  const ui = createUi(root, settings, {
    enter: () => pause(false),
    hour(hour) {
      if (loaded) setHour(hour);
      else first = hour;
    },
    changed() {
      save(settings);
      apply();
    },
    act,
  });
  const apply = (): void => {
    look.sensitivity = MOUSE * settings.sensitivity;
    sound.volume(settings.volume);
    guide.voice = settings.voice;
    guide.volume = settings.volume;
  };
  apply();
  ui.found(hunt.found);

  const gallery = await createGallery(engine);
  const torch = {
    on: false,
    level: 0,
    x: 0,
    y: 0,
    z: 0,
    lamp: gallery.kit.lamp(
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
    ),
  };
  gallery.kit.dim(torch.lamp, 0);
  const follow = eyes(engine, sim);
  const feel = createFeel(sim.solids);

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
        camera.fov,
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

  const heard: Heard = { room: "foyer", metres: 0, speed: 0, aurora: 0, valley: 0, endless: 0 };
  let here = -1;
  // For `scripts/play.mjs`, which walks through every room.
  if (new URLSearchParams(location.search).has("tour"))
    Object.assign(globalThis, {
      tour: { floats: sim.floats, look, closer, hunt, gallery, stops: all },
    });
  let frozen = { yaw: 0, pitch: 0 };
  let curtain = false;
  let door = false;
  loaded = true;
  setHour(first);
  ui.ready();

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
    update({ dt }) {
      const { floats } = sim;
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
      const room = roomAt(x, z);
      gallery.update(dt, x, z, room);

      if (room >= 0 && room !== here) {
        here = room;
        heard.room = ROOMS[room]!.id;
        if (!paused) ui.room(ROOMS[room]!.name);
      }
      if (!closer.busy) stop = paused || ui.huntOpen ? null : aimed(all, room, x, z, look.yaw);
      ui.aim(closer.busy ? null : (stop?.work ?? null), "");
      closer.apply(dt, camera.position, camera.target);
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
            gallery.celebrate();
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

      // The torch follows the hand, a little behind the eye.
      torch.level += ((torch.on && !paused ? 1 : 0) - torch.level) * (1 - Math.exp(-18 * dt));
      gallery.kit.dim(torch.lamp, torch.level < 0.01 ? 0 : torch.level);
      const { data } = engine.lights;
      const o = torch.lamp.index * LIGHT_FLOATS;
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

      const { journey, endless, aurora } = gallery;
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
