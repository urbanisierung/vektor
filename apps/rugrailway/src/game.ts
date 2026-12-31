/** Joins the world, the picture, the fingers and the sound. */
import { type Engine, isLean } from "@vektor/engine";
import {
  createKeysCard,
  type GameParts,
  learned,
  type Session,
  setLearned,
  type Sim,
  wantsLesson,
} from "@vektor/shell";
import { PLACES, type PlaceId } from "./core/room";
import type { RailSim } from "./core/sim";
import { createEye } from "./play/eye";
import { createFingers } from "./play/fingers";
import { left, load, save } from "./play/keep";
import { GAME, keyGroups } from "./play/keys";
import { Show } from "./play/show";
import { createSound } from "./play/sound";
import { createUi } from "./play/ui";
import { createBedroom } from "./scene/bedroom";
import { WHO } from "./core/passengers";
import { build } from "./still";

/** Opening of the lens in units: things of this size are photographed from very near. */
const APERTURE = 0.12;

async function createStill(engine: Engine, { world }: RailSim): Promise<GameParts> {
  const params = new URLSearchParams(location.search);
  build(world, params);
  const texels = Number(params.get("texels"));
  const room = await createBedroom(engine, world, texels || undefined);
  room.light.set(world.night, true);
  if (params.has("stars")) room.light.stars = 1;
  if (params.has("asleep")) room.light.dim = room.shed.down = 1;
  const { camera, lens } = engine;
  camera.near = 0.08;
  const eye = createEye(camera, world);
  eye.riding = params.has("ride");
  const look = params.get("focus")?.split(",").map(Number) ?? [0, 0, 0];
  eye.watch(look[0]!, look[1]!, look[2]!, true);
  const fov = Number(params.get("fov") ?? 0);
  return {
    controls() {},
    update({ dt }) {
      for (const event of world.events) room.show(event);
      world.events.length = 0;
      room.update(dt);
      const canvas = engine.context.quality && document.getElementById("view")!;
      eye.update(dt, canvas.clientWidth / canvas.clientHeight);
      // Named views have their own lens; without one it is the game's.
      const free = params.get("shot") !== "game";
      if (free) camera.fov = fov || 0.72;
      lens.focus = eye.riding
        ? 9
        : Math.hypot(...[0, 1, 2].map((k) => camera.position[k]! - camera.target[k]!));
      lens.aperture = eye.riding ? 0.02 : Number(params.get("aperture") ?? APERTURE);
    },
  };
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  if (still) return createStill(engine, sim as RailSim);
  const { world } = sim as RailSim;
  const canvas = document.getElementById("view")!;
  const root = document.getElementById("hud")!;
  const kept = load();
  const { settings, today } = kept;
  const { camera, lens } = engine;
  camera.near = 0.06;
  const sound = createSound();
  sound.volume(settings.volume);
  const eye = createEye(camera, world);
  const keep = (): void => {
    kept.world = world.save();
    save(kept);
  };

  let evening = false;
  const sleep = (on: boolean): void => {
    evening = on;
    ui.asleep(on);
    if (on) {
      ride(false);
      tidy(false);
      world.setNight(true);
      sound.play("asleep");
    } else {
      world.asleep = false;
      world.setNight(false);
      room.light.dim = room.shed.down = 0;
    }
    slept = 0;
  };
  let slept = 0;
  const ride = (on: boolean): void => {
    if (on) show.rode();
    eye.riding = on;
    ui.riding(on);
  };
  const tidy = (on: boolean): void => {
    world.tidy = on;
    ui.tidy(on);
  };
  const ui = createUi(root, settings, {
    ride: () => ride(!eye.riding),
    night: () => world.setNight(!world.night),
    second() {
      world.second();
      ui.second(world.trains.length > 1);
    },
    tidy: () => {
      tidy(!world.tidy);
      if (world.tidy) ride(false);
    },
    wish(p) {
      sound.play("wish", WHO.indexOf(p.who));
      if (p.wish in PLACES) eye.glance(...PLACES[p.wish as PlaceId].at);
      else room.toys.giggle(p.who);
    },
    pressed: () => sound.play("button"),
    changed() {
      sound.volume(settings.volume);
      save(kept);
    },
    clear() {
      world.clear();
      ui.second(false);
      room.light.stars = 0;
      keep();
    },
    again() {
      today.seconds = 0;
      if (evening) sleep(false);
      keep();
    },
    adults(open) {
      session.paused = open;
    },
    keys: () => card.show(true),
    teach: () => teach(),
  });
  const teach = (): void => {
    if (evening) return;
    ride(false);
    tidy(false);
    show.again();
  };
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      session.paused = open || ui.adultsOpen;
    },
    learn: teach,
  });

  if (kept.world) world.load(kept.world);
  const show = new Show(world, learned(GAME));
  if (wantsLesson()) show.again();
  const params = new URLSearchParams(location.search);
  const room = await createBedroom(engine, world, Number(params.get("texels")) || undefined);
  room.light.set(world.night, true);
  const fingers = createFingers(
    canvas,
    world,
    eye,
    () => ui.adultsOpen || card.open || evening,
    ui.hit,
  );
  const ear = (x: number, y: number, z: number): number =>
    Math.hypot(x - camera.position[0]!, y - camera.position[1]!, z - camera.position[2]!);
  room.onClick = (x, y, z, i) => sound.click(i, ear(x, y, z));
  ui.night(world.night);
  ui.second(world.trains.length > 1);
  {
    const nose = world.trains[0]!.bodies[0]!.pos;
    eye.watch(nose[0]! * 0.4, 0, 0, true);
  }
  // Where the riders have been before, the stars stay lit.
  if (world.riders.some((r) => r.trips > 0 && r.pos[0]! < -11.4 && r.pos[1]! < 3))
    room.light.stars = 1;

  const lean = isLean(engine.context.quality.tier);
  let dirty = false;
  let unsaved = 0;
  let idle = 0;
  let shown = false;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") keep();
  });
  addEventListener("pagehide", keep);
  addEventListener("keydown", (e) => {
    if (e.repeat || ui.adultsOpen || evening || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "KeyN") world.setNight(!world.night);
    else if (e.code === "Space" && document.activeElement === document.body) ride(!eye.riding);
  });
  // For `scripts/play.mjs`.
  if (params.has("tour"))
    Object.assign(globalThis, { tour: { world, eye, room, kept, engine, show } });

  session.paused = false;
  ui.ready();
  const spot: [number, number] = [0, 0];
  return {
    controls() {},
    save: keep,
    update({ dt }) {
      for (const event of world.events) {
        room.show(event);
        show.saw(event);
        switch (event.kind) {
          case "laid":
          case "taken":
            dirty = true;
            if (event.kind === "taken" && world.tidy) sound.play("taken");
            break;
          case "knock":
            sound.knock(event.strength, event.block, ear(event.at[0]!, event.at[1]!, event.at[2]!));
            dirty = true;
            break;
          case "whistle":
          case "go":
          case "end":
            sound.play(event.train ? "second whistle" : "whistle");
            break;
          case "night":
            ui.night(event.on);
            if (!evening) sound.play(event.on ? "night" : "day");
            dirty = true;
            break;
          case "arrive":
            sound.play("arrive");
            if (event.who === "frog" && event.at[1]! > 6) sound.play("rain");
            dirty = true;
            break;
          case "hop":
          case "wish":
          case "aboard":
          case "giggle":
            sound.play(event.kind, WHO.indexOf(event.who));
            break;
          default:
            sound.play(event.kind);
        }
      }
      world.events.length = 0;

      if (session.paused) dt = 0;
      today.seconds += dt;
      unsaved += dt;
      if ((dirty && unsaved > 1.5 && fingers.count === 0) || unsaved > 20) {
        dirty = false;
        unsaved = 0;
        keep();
      }

      // Evening: the light goes, the train rolls out, the shed comes down, everything sleeps.
      if (!evening && left(kept) <= 0 && fingers.count === 0) sleep(true);
      const nose = world.trains[0]!.bodies[0]!;
      if (evening) {
        slept += dt;
        eye.watch(nose.pos[0]!, nose.pos[1]!, nose.pos[2]!);
        if (slept > 2.5) world.asleep = true;
        if (slept > 5) room.shed.down = 1;
        if (slept > 8) room.light.dim = 1;
      }

      idle = fingers.count > 0 ? 0 : idle + dt;
      // When nobody draws for a while one looks after the train.
      if (idle > 12 && !eye.riding && !world.tidy)
        eye.watch(nose.pos[0]!, nose.pos[1]!, nose.pos[2]!);
      fingers.update();
      eye.update(dt, canvas.clientWidth / canvas.clientHeight);
      room.update(dt);
      ui.wishes(world.riders, room.toys, eye, !evening && !world.tidy);

      // The hand that shows how. On the train there is nothing to show.
      if (!show.done) {
        show.update(dt, fingers.count > 0 || eye.riding || world.tidy || evening);
        if (!show.on) ui.finger(null);
        else if (show.step === "ride") ui.finger("ride", show.down);
        else {
          const seen = eye.project(...show.at, spot);
          ui.finger(seen ? spot : null, show.step === "tap" && show.down);
        }
        shown = true;
      } else if (shown) {
        shown = false;
        ui.finger(null);
        setLearned(GAME);
      }

      const far = ear(nose.pos[0]!, nose.pos[1]!, nose.pos[2]!);
      const { speed, gone } = world.trains[0]!;
      sound.roll(
        session.paused ? 0 : speed,
        eye.riding ? 2 : far,
        gone,
        Math.atan2(nose.way[0]!, nose.way[2]!),
        room.light.night,
      );
      const b = eye.aboard;
      const out = Math.hypot(
        camera.position[0]! - camera.target[0]!,
        camera.position[1]! - camera.target[1]!,
        camera.position[2]! - camera.target[2]!,
      );
      lens.focus = out + (9 - out) * b;
      lens.aperture = lean ? 0 : APERTURE * (1 - 0.85 * b);
    },
  };
}
