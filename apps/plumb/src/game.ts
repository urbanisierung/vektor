/** Joins the rules, the picture, the hands, the sound and the menu. */
import { type Engine, isLean } from "@vektor/engine";
import {
  type Coach,
  createKeysCard,
  type GameParts,
  type Session,
  type Sim,
  wantsLesson,
} from "@vektor/shell";
import "./play/plumb.css";
import { LAMP } from "./core/level";
import type { PlumbSim } from "./core/sim";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { finish, load, save } from "./play/keep";
import { createLesson, keyGroups } from "./play/learn";
import { createMenu } from "./play/menu";
import { createSound } from "./play/sound";
import { ACTS, words } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds with the burning lamp until the results show. */
const REST = 6.5;

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const game = sim as PlumbSim;
  if (still) return createStill(engine, game);
  const params = new URLSearchParams(location.search);
  const { world, shown } = game;
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  let begun = false;
  let ended = false;
  /** Seconds on this island. */
  let here = 0;
  let last = -1;
  let stuck = world.stop;
  let stuckFor = 0;

  const enter = (): void => {
    begun = true;
    menu.close();
    hud.show(true);
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const rest = (): void => {
    if (session.paused || ended) return;
    session.paused = true;
    hud.show(false);
    hands.release();
    menu.pause();
  };
  const jump = (): void => {
    game.cut();
    eye.cut();
    engine.lens.cut = true;
    here = 0;
  };
  let coach: Coach | null = null;
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
    hands.lesson = false;
  };
  const restart = (): void => {
    unlearn();
    world.restart();
    ended = false;
    jump();
    enter();
  };
  const learn = (): void => {
    restart();
    hands.lesson = true;
    coach = createLesson(root, world, {
      jump,
      play: unlearn,
      leave() {
        unlearn();
        world.restart();
        jump();
        begun = false;
        session.paused = true;
        hud.show(false);
        hands.release();
        menu.home();
      },
    });
  };
  const back = (): void => {
    if (session.paused || world.done) return;
    world.back();
    jump();
  };
  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open) return;
      session.paused = open;
      hud.show(!open);
      if (open) hands.release();
    },
    learn,
  });
  const hud = createHud(root, rest, back);
  const hands = createHands(root, rest, back);
  const menu = createMenu(root, kept, {
    play: enter,
    again: restart,
    learn,
    keys: () => card.show(true),
    changed() {
      sound.volume(kept.sound, kept.music);
      save(kept);
    },
    pressed: () => sound.play("button"),
  });
  const scene = await createScene(engine, world, shown, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, world, shown, isLean(engine.context.quality.tier));
  addEventListener("keydown", (e) => {
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (!menu.open) rest();
    else if (begun && !ended) enter();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  if (wantsLesson()) learn();
  else menu.home();
  // For the script that plays.
  if (params.has("tour")) Object.assign(globalThis, { tour: { game, session, engine } });

  const heard = { speed: 0, sway: 0, done: false, paused: true };
  let tilt = 0;
  return {
    controls: hands.read,
    update({ dt, time }) {
      for (const event of world.events) {
        scene.show(event);
        sound.play(event.kind, event.n);
        if (event.kind === "bump" && event.n > 4) eye.shake(Math.min(0.7, event.n * 0.05));
        if (event.kind === "cut") eye.shake(0.5);
      }
      world.events.length = 0;
      const playing = !session.paused;
      if (world.on !== last) [last, here, stuck] = [world.on, 0, null];
      if (world.stop) [stuck, stuckFor] = [world.stop, 5];
      else if ((stuckFor -= dt) < 0) stuck = null;
      if (playing) here += dt;
      const { act } = world;
      const says = playing && act ? ACTS[act] : null;
      hands.sync(playing && !world.done, says);
      hud.act(says, hands.with);
      hud.hint(playing && !coach ? words(world, hands.with, here, stuck) : null);
      if (coach) {
        coach.element.hidden = !playing;
        if (playing) coach.update(dt);
      }
      if (!ended && world.done > REST * 60) {
        ended = true;
        unlearn();
        const seconds = (world.tick - world.done) / 60;
        const record = finish(kept, seconds);
        save(kept);
        session.paused = true;
        hud.show(false);
        hands.release();
        menu.results({ time: seconds, backs: world.backs, record });
      }
      eye.home = !begun;
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time);
      heard.speed = world.speed;
      const now = world.on === LAMP.island ? 0 : world.tilt(world.on);
      if (dt > 0) heard.sway += (Math.min(1, (Math.abs(now - tilt) / dt) * 3) - heard.sway) * Math.min(1, dt * 4); // prettier-ignore
      tilt = now;
      heard.done = world.done > 0;
      heard.paused = session.paused;
      sound.update(dt, heard);
    },
    save: () => save(kept),
  };
}
