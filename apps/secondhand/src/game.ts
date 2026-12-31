/** Joins the rules, the picture, the hands, the sound and the menu. */
import type { Engine } from "@vektor/engine";
import {
  type Coach,
  createKeysCard,
  type GameParts,
  type Session,
  type Sim,
  wantsLesson,
} from "@vektor/shell";
import "./play/secondhand.css";
import { seedOf } from "./core/chance";
import { finish, load, save, today, weaponsOf } from "./core/keep";
import { type Challenge, decode, encode } from "./core/link";
import type { NightSim } from "./core/sim";
import { WEAPONS } from "./core/tuning";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, keyGroups, lessonWorld, type Stage } from "./play/learn";
import { createMenu } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { words } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Tonight is of this hour for everybody. */
const TONIGHT = 2;
/** Seconds that one sees the end before the results. */
const REST = 2.6;
const MARK = "#night=";

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const night = sim as NightSim;
  if (still) return createStill(engine, night);
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const friend = location.hash.startsWith(MARK) ? decode(location.hash.slice(MARK.length)) : null;
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  /** A night is being played, or its end is on screen. */
  let begun = false;
  let ended = false;
  let what: "day" | "own" | "friend" = "day";
  let day: string | null = null;
  let beat: Challenge | null = null;
  let phase = "";
  let waited = 0;

  const go = (): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const halt = (): void => {
    session.paused = true;
    hud.show(false);
    hud.hint(null);
    hands.release();
  };
  let coach: Coach | null = null;
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  /** A world is there that has just begun. */
  const enter = (): void => {
    scene.keeper = night.world.night.keeper;
    [begun, ended, phase, waited] = [true, false, "", 0];
    eye.home = false;
    engine.lens.cut = true;
  };
  const stage: Stage = {
    get world() {
      return night.world;
    },
    set(world) {
      night.world = world;
      enter();
      go();
    },
  };
  const learn = (): void => {
    unlearn();
    beat = day = null;
    coach = createLesson(root, stage, {
      play() {
        kept.taught = true;
        save(kept);
        begin("day");
      },
      leave,
    });
  };
  const begin = (which: typeof what): void => {
    unlearn();
    what = which;
    beat = what === "friend" ? friend : null;
    day = what === "day" ? today() : null;
    if (beat) {
      const { seed, hour, keeper, name, weapon, path } = beat;
      night.begin({ seed, hour, keeper, weapons: WEAPONS, friend: { name, weapon, path } });
    } else if (day)
      night.begin({ seed: seedOf(day), hour: TONIGHT, keeper: "ines", weapons: WEAPONS });
    else
      night.begin({
        seed: Math.floor(Math.random() * 2 ** 32),
        hour: kept.hour,
        keeper: kept.keeper,
        weapons: weaponsOf(kept),
      });
    enter();
    halt();
  };
  const leave = (): void => {
    unlearn();
    halt();
    begun = false;
    eye.home = true;
    menu.home();
  };
  const rest = (): void => {
    if (session.paused || ended || !begun) return;
    halt();
    menu.pause();
  };
  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open) return;
      if (open) halt();
      else go();
    },
    learn,
  });
  const hud = createHud(root, rest);
  const hands = createHands(root, rest);
  const menu = createMenu(root, kept, friend, {
    begin,
    learn,
    keys: () => card.show(true),
    resume: go,
    leave,
    again: () => begin(what),
    arm(weapon) {
      night.world.arm(weapon);
      go();
    },
    gear(gear) {
      night.world.gear(gear);
    },
    changed() {
      sound.volume(kept.sound, kept.music);
      save(kept);
    },
    pressed: (taken) => sound.play(taken ? "card" : "button"),
    link() {
      const { world } = night;
      // Who did the most of all that one has been.
      const best = world.selves.filter((s) => !s.name && s.length > 0).toSorted((a, b) => b.done - a.done)[0]!; // prettier-ignore
      const url = new URL(location.href);
      url.search = "";
      url.hash = MARK + encode(world.night, world.score, kept.name, best);
      return url.href;
    },
  });
  const scene = await createScene(engine, night, Number(params.get("texels")) || undefined);
  scene.keeper = kept.keeper;
  const eye = createEye(engine, night);
  addEventListener("keydown", (e) => {
    if ((e.code !== "Escape" && e.code !== "KeyP") || e.repeat || e.target instanceof HTMLInputElement) return; // prettier-ignore
    if (!menu.open) rest();
    else if (begun && !ended && !menu.choosing) go();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  // A link that is opened in this very tab.
  addEventListener("hashchange", () => {
    if (location.hash.startsWith(MARK)) location.reload();
  });
  if (wantsLesson()) learn();
  else menu.home();
  if (params.has("tour"))
    Object.assign(globalThis, { tour: { sim: night, session, engine, menu } });

  const heard: Heard = { voices: [], flame: 1, playing: false, back: false, great: false };
  /** Whether there is a new phase, and what it asks for. */
  const follow = (dt: number): void => {
    const { world } = night;
    if (world.phase !== phase) {
      phase = world.phase;
      waited = 0;
      if (phase === "arm") {
        halt();
        menu.arm(world);
      } else if (phase === "gear") {
        halt();
        menu.gear(world);
        // The words of the first night are said once.
        if (world.loop >= 2 && !kept.taught) {
          kept.taught = true;
          save(kept);
        }
      } else if (coach && (phase === "won" || phase === "lost")) {
        // A lesson has no end but its own.
        stage.set(lessonWorld(Math.min(world.loop, 1)));
      } else if (phase === "won" || phase === "lost") {
        sound.play(phase);
        hands.release();
      }
    }
    if (!coach && (phase === "won" || phase === "lost") && !ended && (waited += dt) > REST) {
      ended = true;
      const outcome = finish(kept, world, day);
      save(kept);
      halt();
      if (outcome.opened.length > 0 || outcome.hour) sound.play("open");
      menu.results(world, outcome, day, beat);
    }
  };
  return {
    controls: hands.read,
    update({ dt, time }) {
      const { world } = night;
      for (let i = 0; i < world.eventCount; i++) {
        const e = world.events[i]!;
        scene.show(e);
        sound.play(e.what, e.n, e.self < 0 || e.self === world.selves.length - 1);
        if (e.what === "bite") eye.shake(0.5);
        else if (e.what === "hurt" || e.what === "stomp") eye.shake(1);
        else if (e.what === "blast") eye.shake(0.14);
      }
      world.eventCount = 0;
      if (begun) follow(dt);
      const playing = begun && !session.paused;
      hands.sync(playing, world.rest === 0);
      if (playing) {
        hud.update(world, dt);
        hud.hint(coach ? null : words(world, hands.with, kept.taught));
      }
      if (coach) {
        coach.element.hidden = !playing;
        if (playing) coach.update(dt);
      }
      heard.voices = begun ? (world.selves as unknown as { weapon: Heard["voices"][number] }[]).map((s) => s.weapon) : []; // prettier-ignore
      heard.flame = world.flame / world.mostFlame;
      heard.playing = playing && world.phase === "loop";
      heard.back = playing && world.phase === "back";
      heard.great = false;
      for (let i = 0; i < world.foes; i++) if (world.fkind[i]! >= 7) heard.great = true;
      sound.update(heard);
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time);
    },
    save: () => save(kept),
  };
}
