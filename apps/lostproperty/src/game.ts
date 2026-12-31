/** Joins the rules, the picture, the hands, the sound and the menus. */
import type { Engine } from "@vektor/engine";
import {
  type Coach,
  createKeysCard,
  type GameParts,
  type Session,
  type Sim,
  wantsLesson,
} from "@vektor/shell";
import "./play/lostproperty.css";
import { load, save, today } from "./core/keep";
import { customer } from "./core/people";
import { fresh, Game } from "./core/rules";
import type { QuietSim } from "./core/sim";
import { STORY } from "./core/story";
import { caseFor, createCounter } from "./play/counter";
import { createHands } from "./play/hands";
import { createHud, type Hud } from "./play/hud";
import { createLesson, keyGroups, lessonState } from "./play/learn";
import { createMenu } from "./play/menu";
import { drawn, Play } from "./play/play";
import { createSound } from "./play/sound";
import { World } from "./scene";
import { createStill } from "./still";

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  if (still) return createStill(engine);
  const quiet = sim as QuietSim;
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const sound = createSound();
  sound.volume(kept.sound, kept.music, kept.voices);
  session.paused = true;
  /** What is on the stage: the title, a game, the lesson, or a customer of the day. */
  let what: "title" | "game" | "lesson" | "day" = "title";
  let coach: Coach | null = null;
  let since = 0;
  /** One thing after the other: a scene is built once at a time. */
  let work: Promise<void> = Promise.resolve();
  const next = (run: () => Promise<void>): void => {
    work = work.then(run);
  };

  const keep = (): void => {
    if (what === "game") {
      const g = kept.games[kept.slot];
      if (g) g.when = today();
    }
    save(kept);
  };
  const go = (): void => {
    menu.close();
    hud.show(what === "game" || what === "lesson");
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const halt = (): void => {
    session.paused = true;
    play.reveal(false);
    hud.show(false);
  };
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  /** Clears the stage for something else. */
  const clear = (): void => {
    unlearn();
    counter.close();
    play.leave();
    world.guest = "";
  };
  const begin = (slot: number, anew: boolean): void => {
    clear();
    what = "game";
    kept.slot = slot;
    if (anew || !kept.games[slot]) kept.games[slot] = { state: fresh(), time: 0, when: today() };
    keep();
    menu.close();
    next(async () => {
      go();
      await play.begin(kept.games[slot]!.state);
    });
  };
  const learn = (): void => {
    clear();
    what = "lesson";
    menu.close();
    next(async () => {
      await play.begin(lessonState());
      if (what !== "lesson") return;
      go();
      coach = createLesson(root, { get counts() {
        return play.counts;
      }, get talking() {
        return play.talker !== "";
      } }, {
        play: () => begin(Math.max(0, kept.games.indexOf(null)), kept.games.includes(null)),
        leave,
      }); // prettier-ignore
    });
  };
  /** The title, over a picture of the last place one was in. */
  const title = async (): Promise<void> => {
    const g = kept.games[kept.slot];
    const state = g && g.state.at !== "tomorrow" ? g.state : fresh("platform");
    world.game = new Game(STORY, state);
    await world.enter(state.at as Parameters<World["enter"]>[0], state.came);
    world.game = play.shown;
    play.shown.state = state;
    sound.place("title", false);
  };
  const leave = (): void => {
    clear();
    what = "title";
    halt();
    menu.close();
    next(async () => {
      await hud.page(true);
      await title();
      await drawn(3);
      await hud.page(false);
      menu.home();
    });
  };
  const daily = (date: string): void => {
    clear();
    what = "day";
    halt();
    menu.close();
    next(async () => {
      sound.play("page");
      await hud.page(true);
      const state = fresh("office");
      for (const f of ["begun", "boiler", "act2", "second", "x.home"]) state.facts.add(f);
      play.shown.state = state;
      world.guest = customer(caseFor(date)).who;
      await world.enter("office", "toplatform");
      world.me.pose.x = -3.6;
      world.me.pose.z = -1.9;
      [world.me.pose.x, world.me.pose.z] = world.floor.nearest(-3.6, -1.9);
      world.partner = world.guest;
      world.close = 0.55;
      world.snap();
      sound.place("office", true);
      await drawn(3);
      await hud.page(false);
      counter.show(date);
    });
  };
  const rest = (): void => {
    if (session.paused || (what !== "game" && what !== "lesson")) return;
    halt();
    menu.pause();
  };
  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open || counter.open || what === "title" || what === "day") return;
      if (open) halt();
      else go();
    },
    learn,
  });
  const hud: Hud = createHud(root, {
    hint: () => play.command("hint"),
    journal: () => play.command("journal"),
    reveal: (on) => play.reveal(on),
    menu: rest,
    item: (id) => play.item(id),
    lookItem: (id) => play.withItem("look", id),
    useItem: (id) => play.withItem("use", id),
    close: () => play.command("back"),
  });
  const counter = createCounter(root, kept, sound, {
    changed: keep,
    leave,
    archive() {
      counter.close();
      menu.archive();
    },
    nod(yes, who) {
      world.gesture(who, yes ? "jump" : "shake");
      world.gesture("me", yes ? "nod" : "shrug");
    },
  });
  const menu = createMenu(root, kept, {
    play: (slot) => begin(slot, false),
    fresh: (slot) => begin(slot, true),
    daily,
    learn,
    keys: () => card.show(true),
    resume: go,
    leave,
    changed() {
      sound.volume(kept.sound, kept.music, kept.voices);
      hud.size(kept.size);
      root.dataset["size"] = String(kept.size);
      save(kept);
    },
    pressed: () => sound.play("button"),
    after() {
      go();
      play.home();
    },
  });
  root.dataset["size"] = String(kept.size);
  const world = new World(engine, new Game(STORY, fresh()), Number(params.get("texels") ?? 0) || undefined); // prettier-ignore
  await world.kit.ready;
  const play = new Play(world, hud, sound, {
    changed(state) {
      const g = kept.games[kept.slot];
      if (what !== "game" || !g) return;
      g.state = state;
      keep();
    },
    ended() {
      const g = kept.games[kept.slot];
      if (what !== "game" || !g) return;
      kept.ended = true;
      keep();
      halt();
      menu.end(g);
    },
    speed: () => kept.speed,
    journal() {
      if (play.real.state.notes.length === 0) return;
      halt();
      sound.play("page");
      menu.journal(play.real.state);
    },
    menu: rest,
  });
  const hands = createHands(root, canvas, {
    command: (c) => play.command(c),
    reveal: (on) => play.reveal(on),
    hover: (x, y) => play.hover(x, y),
    tap: (x, y, twice) => play.tap(x, y, twice),
    ringAt: (x, y) => play.ringAt(x, y),
    playing: () => !session.paused && play.playing,
    menu() {
      if (menu.open) menu.back();
      else if (counter.open) leave();
      else rest();
    },
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  if (wantsLesson()) {
    await title();
    learn();
  } else {
    await title();
    menu.home();
  }
  if (params.has("tour")) Object.assign(globalThis, { tour: { play, world, session, engine, menu, kept, begin, daily } }); // prettier-ignore
  return {
    controls: hands.read,
    update({ dt }) {
      const running = !session.paused && play.playing;
      hands.sync(running);
      if (running) {
        play.update(dt, quiet.x, quiet.y);
        const g = kept.games[kept.slot];
        if (what === "game" && g) g.time += dt;
        // Not only after a step: the time that passed belongs to the game, too.
        if ((since += dt) > 30) {
          since = 0;
          keep();
        }
      }
      if (coach) {
        coach.element.hidden = !running;
        if (running) coach.update(dt);
      }
      world.update(dt);
      sound.update();
    },
    save: keep,
  };
}
