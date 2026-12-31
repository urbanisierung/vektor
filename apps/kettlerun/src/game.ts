/** Joins the rules, the picture, the hands, the sound and the menu. */
import { type Engine, isLean } from "@vektor/engine";
import { type Coach, createKeysCard, type GameParts, type Session, type Sim } from "@vektor/shell";
import "./play/kettle.css";
import type { Level } from "./core/level";
import { lesson } from "./core/levels/lesson";
import type { KettleSim } from "./core/sim";
import { BOIL, F, FOE, GONE, S } from "./core/world";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { finish, load, save } from "./play/keep";
import { createLesson, keyGroups } from "./play/learn";
import { createMenu } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds after the goal until the results show. */
const REST = 2.6;

const go = (to: Level["id"], start: boolean): void => {
  const next = new URLSearchParams(location.search);
  next.set("level", to);
  if (start) next.set("go", "1");
  else next.delete("go");
  next.delete("learn");
  location.search = next.toString();
};
/** The lesson is a page of its own, too. */
const learn = (): void => {
  const next = new URLSearchParams(location.search);
  next.delete("go");
  next.set("learn", "1");
  location.search = next.toString();
};

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const game = sim as KettleSim;
  if (still) return createStill(engine, game);
  const params = new URLSearchParams(location.search);
  const { world, shown } = game;
  const { level } = world;
  const fresh = world.state.slice();
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const sound = createSound(level.id);
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  const most = level.drops.length + level.pots.reduce((sum, p) => sum + p.drops, 0);

  let ended = false;
  const enter = (): void => {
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
  const restart = (): void => {
    world.state.set(fresh);
    world.events!.length = 0;
    ended = false;
    hud.dark(false);
    eye.cut();
    enter();
  };
  // What a break was before the page of keys: a menu, or nothing.
  let before = false;
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (open) {
        before = !session.paused;
        session.paused = true;
        hands.release();
      } else if (before) enter();
    },
    learn,
  });
  const hud = createHud(root, rest);
  const hands = createHands(root, rest);
  const menu = createMenu(root, level, kept, {
    play: enter,
    again: restart,
    go,
    learn,
    keys: () => card.show(true),
    changed() {
      sound.volume(kept.sound, kept.music);
      save(kept);
    },
    pressed: () => sound.play("button"),
  });

  const scene = await createScene(engine, world, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, world, level, isLean(engine.context.quality.tier));
  addEventListener("keydown", (e) => {
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (!menu.open) rest();
    else if (world.state[S.tick]! > 0 && !ended) enter();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  let coach: Coach | null = null;
  if (level === lesson) {
    coach = createLesson(root, world, hands.keys, {
      play: () => go("garden", true),
      leave: () => go("garden", false),
    });
    enter();
  } else if (params.has("go")) enter();
  else menu.home();
  // For the script that plays.
  if (params.has("tour")) Object.assign(globalThis, { tour: { game, session, engine, restart } });

  const heard: Heard = {
    speed: 0,
    grounded: true,
    sliding: false,
    water: 0,
    boil: 0,
    danger: 0,
    paused: true,
  };
  /** Seconds that everything stands still, so that a blow is felt. */
  let stop = 0;
  return {
    controls: hands.read,
    update({ dt, time }) {
      const { state: s } = world;
      for (const event of world.events!) {
        scene.show(event);
        sound.play(event.kind, event.n);
        switch (event.kind) {
          case "stomp":
          case "bounce":
          case "blown":
            stop = 0.05;
            eye.shake(0.5);
            break;
          case "thud":
          case "crash":
            eye.shake(0.8);
            break;
          case "hurt":
            stop = 0.08;
            eye.shake(1);
            break;
          case "cool":
            if (event.n) hud.dry();
            break;
          case "back":
            eye.cut();
            engine.lens.cut = true;
        }
      }
      world.events!.length = 0;
      if (coach) {
        coach.element.hidden = session.paused;
        if (!session.paused) coach.update(dt);
      }
      stop = Math.max(0, stop - dt);
      session.hold = stop > 0;
      const playing = !session.paused;
      hands.sync(playing && !ended);
      hud.dark(playing && s[S.gone]! > 0 && s[S.gone]! < 26);
      hud.tank(s[S.water]!, s[S.boil]! / BOIL);
      hud.sugar(s[S.sugar]!);
      hud.drops(s[S.taken]!);
      let words: string | null = null;
      for (const h of level.hints) if (shown.x > h.x && shown.x < h.x + h.w) words = h[hands.with];
      if (s[S.done]! > 0) words = null;
      hud.hint(words);
      if (!coach && !ended && s[S.done]! > REST * 60) {
        ended = true;
        const run = {
          sugar: s[S.sugar]!,
          time: (s[S.tick]! - s[S.done]!) / 60,
          drops: s[S.taken]!,
        };
        const record = finish(kept, level.id, run);
        save(kept);
        session.paused = true;
        hud.show(false);
        hands.release();
        menu.results({ ...run, falls: s[S.falls]!, all: most, record });
      }
      eye.update(dt, shown.x, shown.y, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time, shown.x, shown.y, eye.x, eye.y);
      heard.danger = 0;
      for (let i = 0; i < level.foes.length; i++) {
        const o = world.at.foes + i * FOE;
        if (s[o + F.mood] === GONE) continue;
        const far = Math.hypot(s[o + F.x]! - shown.x, s[o + F.y]! - shown.y);
        heard.danger = Math.max(heard.danger, 1 - far / 9);
      }
      heard.speed = Math.abs(s[S.vx]!);
      heard.grounded = s[S.on]! > 0;
      heard.sliding = s[S.wall] !== 0;
      heard.water = s[S.water]!;
      heard.boil = s[S.boil]! / 60;
      heard.paused = session.paused;
      sound.update(dt, heard);
    },
    save: () => save(kept),
  };
}
