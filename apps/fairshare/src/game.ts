/** Joins the rules, the picture, the hands, the sound and the menu. */
import type { Engine } from "@vektor/engine";
import { breathe, type Coach, createKeysCard, type GameParts, isPhone, type Session, type Sim, wantsLesson } from "@vektor/shell"; // prettier-ignore
import "./play/fairshare.css";
import { Bot } from "./core/bot";
import { tryRoom } from "./core/daily";
import { finish, finishDay, load, nextOf, save, today } from "./core/keep";
import type { RoomData } from "./core/room";
import { ALL, ROOMS } from "./core/rooms";
import type { RoomSim } from "./core/sim";
import { el } from "./play/dom";
import { FOV } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, keyGroups, LESSON, type Stage } from "./play/learn";
import { createMenu } from "./play/menu";
import { createSound } from "./play/sound";
import { WINGS } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds in the corridor before the results. */
const REST = 0.5;

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  const rooms = sim as RoomSim;
  if (still) return createStill(engine, rooms);
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const phone = isPhone();
  if (phone) root.classList.add("shell-touch");
  const kept = load();
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  let day = "";
  /** Which of `ALL`, -1 for the lesson, -2 for the room of the day. */
  let index = nextOf(kept);
  let begun = false;
  let ended = false;
  let building = false;
  let waited = 0;
  let coach: Coach | null = null;
  const cover = el("div", { cls: "cover away" }, el("b"), el("span"));
  root.append(cover);

  const go = (): void => {
    if (building) return;
    menu.close();
    hud.show(true);
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
    hands.grab();
  };
  const halt = (): void => {
    session.paused = true;
    hud.show(false);
    hands.release();
  };
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  const begins = (): void => {
    [begun, ended, waited] = [true, false, 0];
    const { world } = rooms;
    hands.face(world.me.yaw, world.me.pitch);
    hud.enter(world.room);
    if (index >= 0) hud.say(world.room.slips ?? []);
  };
  /** Builds a room behind the paper. */
  const enter = async (room: RoomData): Promise<void> => {
    if (building) return;
    building = true;
    menu.close();
    halt();
    const [title, wing] = cover.children as unknown as [HTMLElement, HTMLElement];
    title.textContent = room.name;
    wing.textContent = WINGS[room.wing]![0];
    cover.classList.remove("away");
    sound.play("slip");
    const began = performance.now();
    await new Promise((done) => setTimeout(done, 400));
    rooms.enter(room);
    await scene.enter();
    // Long enough to read its name.
    await new Promise((done) => setTimeout(done, Math.max(0, 1000 - (performance.now() - began))));
    building = false;
    cover.classList.add("away");
    begins();
    go();
  };
  const start = (n: number): void => {
    unlearn();
    index = n;
    void enter(ALL[n]!);
  };
  const stage: Stage = {
    get world() {
      return rooms.world;
    },
    // The same room in another state: nothing has to be built.
    set(world) {
      rooms.replace(world);
      begins();
    },
  };
  const learn = (): void => {
    unlearn();
    index = -1;
    void enter(LESSON).then(() => {
      coach = createLesson(root, stage, { play: () => start(nextOf(kept)), leave });
    });
  };
  const daily = async (): Promise<void> => {
    if (building) return;
    unlearn();
    index = -2;
    day = today();
    for (let i = 0; i < 60; i++) {
      const room = tryRoom(day, i);
      // Each try takes a moment, and the page goes on meanwhile.
      await breathe();
      if (room) return enter(room);
    }
  };
  const leave = (): void => {
    unlearn();
    halt();
    begun = false;
    menu.home();
  };
  const rest = (): void => {
    if (session.paused || ended || !begun) return;
    halt();
    menu.pause(rooms.world.room);
  };
  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open || building) return;
      if (open) halt();
      else go();
    },
    learn,
  });
  const hud = createHud(root, rest);
  const hands = createHands(root, canvas, kept, rest);
  const menu = createMenu(root, kept, {
    enter: start,
    today: () => void daily(),
    learn,
    keys: () => card.show(true),
    resume: go,
    reset() {
      rooms.world.reset();
      go();
    },
    leave,
    next: () => start(Math.min(ROOMS.length - 1, index + 1)),
    again: () => (index < 0 ? void daily() : start(index)),
    changed() {
      sound.volume(kept.sound, kept.music);
      save(kept);
    },
    pressed: () => sound.play("button"),
  });
  rooms.enter(ROOMS[index]!);
  const scene = await createScene(engine, rooms, Number(params.get("texels")) || undefined);
  await scene.enter();
  addEventListener("keydown", (e) => {
    if ((e.code !== "Escape" && e.code !== "KeyP") || e.repeat || e.target instanceof HTMLInputElement) return; // prettier-ignore
    if (!menu.open) rest();
    else if (begun && !ended) go();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  if (wantsLesson()) learn();
  else menu.home();
  if (params.has("tour")) {
    // For the scripts: a program that knows the way, in the real page.
    let bot: Bot | null = null;
    const solve = (): void => {
      const guide = (bot = new Bot(rooms.world, rooms.world.room.solve));
      rooms.timeScale = 8;
      rooms.before = () => {
        guide.think();
        if (!guide.over) return;
        rooms.before = null;
        rooms.timeScale = 1;
      };
    };
    Object.assign(globalThis, { tour: { sim: rooms, session, engine, menu, solve, failed: () => bot?.failed ?? null, rooms: ALL.length } }); // prettier-ignore
  }

  const { camera } = engine;
  let turn = 0;
  return {
    controls: hands.read,
    update({ dt, time }) {
      const { world } = rooms;
      const playing = begun && !session.paused;
      for (let i = 0; i < world.eventCount; i++) {
        const e = world.events[i]!;
        scene.show(e);
        if (e.what === "refuse") hud.refuse(e.why!);
        sound.play(e.what, e.n, e.what === "give" ? world.size(e.of) : 1);
      }
      world.eventCount = 0;
      if (playing && world.done && !coach && !ended && (waited += dt) > REST) {
        ended = true;
        const { room, count } = world;
        const better = index >= 0 && finish(kept, room.id, count);
        if (index < 0) finishDay(kept, day, count);
        save(kept);
        halt();
        sound.play("done");
        menu.results(
          world,
          better,
          index < 0
            ? "day"
            : index >= ROOMS.length
              ? "appeal"
              : index === ROOMS.length - 1
                ? "last"
                : "room",
        );
      }
      hands.sync(playing, world.room.self === true, dt);
      if (playing) hud.update(world, dt);
      if (coach) {
        coach.element.hidden = !playing;
        if (playing) coach.update(dt);
      }
      sound.update(world.room.wing, playing);
      scene.hand = begun;
      scene.update(dt, time);
      camera.near = 0.02;
      // More to the sides where the picture is upright.
      const wide = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      camera.fov = wide < 1 ? 1.4 : FOV;
      const { x, y, z } = scene.eye;
      if (begun) {
        const { yaw, pitch } = world.me;
        const c = Math.cos(pitch);
        camera.position[0] = x;
        camera.position[1] = y;
        camera.position[2] = z;
        camera.target[0] = x - Math.sin(yaw) * c;
        camera.target[1] = y + Math.sin(pitch);
        camera.target[2] = z - Math.cos(yaw) * c;
      } else {
        // The entrance: a slow look around.
        turn += dt * 0.05;
        const yaw = world.room.start.yaw ?? 0;
        const a = yaw + 0.32 + Math.sin(turn) * 0.1;
        camera.position[0] = x;
        camera.position[1] = y;
        camera.position[2] = z;
        camera.target[0] = x - Math.sin(a);
        camera.target[1] = y - 0.03;
        camera.target[2] = z - Math.cos(a);
      }
    },
    save: () => save(kept),
  };
}
