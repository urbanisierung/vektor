/** Joins the rules, the picture, the hands, the sound and the menu. */
import type { Engine } from "@vektor/engine";
import { type Coach, createKeysCard, type GameParts, type Session, type Sim, wantsLesson } from "@vektor/shell"; // prettier-ignore
import "./play/nightcap.css";
import { daily } from "./core/daily";
import { count, finish, load, next, type Outcome, save, today } from "./core/keep";
import type { Level } from "./core/level";
import { LEVELS } from "./core/levels";
import { type Built, decode, toLevel } from "./core/link";
import { Guide } from "./core/plan";
import type { NightSim } from "./core/sim";
import { S } from "./core/tuning";
import { F } from "./core/world";
import { createBuilder } from "./play/builder";
import { createDesk, SPEEDS } from "./play/desk";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, keyGroups, type Stage } from "./play/learn";
import { createMenu } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { createStrip } from "./play/strip";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds that one sees the end before the results. */
const REST = 2.4;
const MARK = "#night=";
const TICK = 1 / 60;

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  const town = sim as NightSim;
  if (still) return createStill(engine, town);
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
  /** Somebody else shows how it goes. */
  let shown = false;
  let day: string | null = null;
  let built: { night: Built; own: boolean } | null = null;
  let waited = 0;
  /** Step at which the first one was lost, for "back to before". */
  let spilt = -1;
  let guide: Guide | null = null;
  let coach: Coach | null = null;
  /** Of the night behind the menu. */
  let owed = 0;

  const go = (): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const halt = (): void => {
    session.paused = true;
    session.hold = false;
    hud.show(false);
    hands.release();
  };
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  const think = (): void => {
    const { night } = town;
    for (let deed; (deed = guide?.think(night.world));)
      if (deed.dream) night.give(deed.who, deed.dream);
      else night.take(deed.who);
  };
  /** Anything that is played. */
  const enter = (level: Level, number: number, show = false): void => {
    town.begin(level, number);
    [begun, ended, shown, waited, spilt] = [true, false, show, 0, -1];
    guide = show ? new Guide(level.plan) : null;
    town.before = show ? think : null;
    desk.begin();
    hud.begin();
    hud.say(show ? "One way of many. You can stop it whenever you like." : level.says);
    eye.home = false;
    eye.near();
    hands.free = false;
    engine.lens.cut = true;
  };
  /** The night behind the menu, that plays itself. */
  const demo = (): void => {
    const number = next(kept);
    const level = LEVELS[number]!;
    town.begin(level, number);
    guide = new Guide(level.plan);
    town.before = think;
    begun = false;
    owed = 0;
    for (let i = 0; i < 420; i++) {
      think();
      town.night.step();
    }
    town.night.world.eventCount = 0;
    eye.home = true;
    engine.lens.cut = true;
  };
  const play = (number: number): void => {
    unlearn();
    [day, built] = [null, null];
    halt();
    enter(LEVELS[number]!, number);
    go();
  };
  const special = (level: Level): void => {
    unlearn();
    halt();
    enter(level, -1);
    go();
  };
  const desk = createDesk(town);
  const stage: Stage = {
    sim: town,
    desk,
    jumps: 0,
    passes: 0,
    set(level) {
      enter(level, -1);
      hud.say(null);
      go();
    },
  };
  const learn = (): void => {
    unlearn();
    [day, built] = [null, null];
    halt();
    coach = createLesson(root, stage, { play: () => play(0), leave });
  };
  const leave = (): void => {
    unlearn();
    halt();
    if (built?.own) {
      begun = false;
      demo();
      menu.close();
      builder.show();
      return;
    }
    demo();
    menu.home();
  };
  const again = (): void => {
    const { level } = town.night.world;
    enter(level, town.number);
    if (coach) hud.say(null);
    go();
  };
  const rest = (): void => {
    if (session.paused || ended || !begun) return;
    halt();
    menu.pause(town.night.world.level, town.number);
  };
  const over = (): void => {
    const { world, deeds } = town.night;
    ended = true;
    halt();
    const none: Outcome = { marks: 0, fresh: 0, faces: [], part: -1 };
    const outcome = shown ? none : finish(kept, world, deeds, town.number, day);
    if (shown) outcome.marks = Number(world.won);
    else if (built?.own && world.won) builder.won(world.used);
    save(kept);
    sound.play(outcome.marks ? "won" : "failed");
    for (let i = 0; i < count(outcome.marks); i++) setTimeout(() => sound.play("mark", i), 900 + i * 320); // prettier-ignore
    menu.results({ world, outcome, number: town.number, day, built: built?.night ?? null, shown });
  };

  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open || builder.open) return;
      if (open) halt();
      else go();
    },
    learn,
  });
  const scene = await createScene(engine, town, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, town);
  const acts = {
    pause: rest,
    give() {
      if (shown) return;
      const { chosen, dream } = desk;
      // Two rows of keys and a finger: whoever has this dream already is only looked at.
      if (chosen >= 0 && town.night.world.get(chosen, F.dream) === dream) return;
      desk.give();
    },
    take() {
      if (!shown) desk.take();
    },
    pick(dream: number) {
      desk.hold(dream);
      sound.play("pick", desk.dream);
    },
    plan() {
      desk.plan = !desk.plan;
      sound.play("button");
    },
    speed(fast: boolean) {
      const now = desk.speed;
      if (fast)
        desk.speed = now === SPEEDS.fast ? SPEEDS.faster : now === SPEEDS.faster ? 1 : SPEEDS.fast; // prettier-ignore
      else desk.speed = now === SPEEDS.slow ? 1 : SPEEDS.slow;
      desk.plan = false;
      sound.play("button");
    },
    wind(on: boolean) {
      if (on && !shown) desk.winding = -1;
      else desk.release();
      if (!on) waited = 0;
    },
    again,
    whole() {
      hands.free = false;
      if (eye.narrow && eye.zoom < 1.05) eye.near();
      else eye.whole();
    },
    seek(share: number) {
      if (!shown) desk.seek(share);
    },
    release() {
      desk.release();
      waited = 0;
    },
  };
  const strip = createStrip(town, eye, () => (hands.free = true));
  const enough = (): unknown => town.night.world.won && over();
  const hud = createHud(root, town, desk, { ...acts, night: enough }, strip.element);
  const hands = createHands(canvas, town, desk, eye, {
    ...acts,
    playing: () => begun && !ended && !session.paused,
    lesson: () => coach !== null,
    night: () => !coach && !shown && town.night.world.won && over(),
    jumped() {
      stage.jumps++;
      sound.play("jump");
    },
    where: scene.where,
  });
  const menu = createMenu(root, kept, friend, {
    play,
    day() {
      const date = today();
      [day, built] = [date, null];
      special(daily(date));
    },
    friend() {
      if (!friend) return;
      [day, built] = [null, { night: friend, own: false }];
      special(toLevel(friend));
    },
    learn,
    keys: () => card.show(true),
    build() {
      menu.close();
      builder.show();
    },
    resume: go,
    again,
    show() {
      const { level } = town.night.world;
      unlearn();
      enter(level, town.number, true);
      go();
    },
    mend() {
      const { night } = town;
      night.wind(Math.max(0, (spilt < 0 ? night.end : spilt) - 240));
      night.cut();
      [ended, waited, spilt] = [false, 0, -1];
      desk.chosen = -1;
      desk.plan = true;
      desk.speed = 1;
      desk.update(0);
      hud.say("Time stands still. Look round, and let it go on when you are ready.");
      go();
    },
    leave,
    changed() {
      sound.volume(kept.sound, kept.music);
      save(kept);
    },
    pressed: (page) => sound.play(page ? "page" : "button"),
  });
  const builder = createBuilder(
    root,
    kept,
    (code) => {
      const url = new URL(location.href);
      url.search = "";
      url.hash = MARK + code;
      return url.href;
    },
    {
      test(night) {
        builder.close();
        [day, built] = [null, { night, own: true }];
        special(toLevel(night));
      },
      leave() {
        builder.close();
        built = null;
        menu.home();
      },
      changed: () => save(kept),
      pressed: () => sound.play("button"),
      drawn: () => sound.play("draw"),
    },
  );
  addEventListener("keydown", (e) => {
    if ((e.code !== "Escape" && e.code !== "KeyP") || e.repeat || e.target instanceof HTMLInputElement) return; // prettier-ignore
    if (builder.open) {
      builder.close();
      built = null;
      menu.home();
    } else if (!menu.open) rest();
    else if (!menu.back() && begun && !ended) go();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  // A link that is opened in this very tab.
  addEventListener("hashchange", () => {
    if (location.hash.startsWith(MARK)) location.reload();
  });
  if (wantsLesson()) learn();
  else {
    demo();
    menu.home();
  }
  if (params.has("tour"))
    Object.assign(globalThis, { tour: { sim: town, session, engine, menu, desk, eye, kept, scene, Guide, LEVELS } }); // prettier-ignore

  const heard: Heard = { sleepers: 0, home: 0, playing: false, still: false, back: false, awake: false }; // prettier-ignore
  return {
    controls() {},
    update({ dt, time }) {
      const { world } = town.night;
      if (!begun && !card.open) {
        // Behind the menu the town goes on walking.
        owed = Math.min(0.1, owed + dt);
        for (; owed >= TICK; owed -= TICK) {
          if (world.over) {
            demo();
            break;
          }
          town.before?.();
          town.night.step();
        }
        town.alpha = owed / TICK;
      }
      for (let i = 0; i < town.happened; i++) {
        const e = town.events[i]!;
        scene.show(e);
        if (!begun) continue;
        if (e.what === "home") sound.play("home", world.home - 1);
        else sound.play(e.what, e.n);
        if (e.what === "pass") stage.passes++;
        if (e.what === "glass" || e.what === "board" || e.what === "thud") eye.shake(0.8);
        if ((e.what === "wake" || e.what === "thud" || e.what === "splash" || e.what === "lost") && spilt < 0) spilt = world.tick; // prettier-ignore
      }
      town.happened = 0;
      const playing = begun && !ended && !session.paused;
      hands.sync(dt);
      if (playing) {
        desk.update(dt);
        if (spilt > world.tick) spilt = -1;
        session.hold = desk.plan || desk.held;
        town.timeScale = desk.speed;
        hud.update(dt, eye.narrow || eye.zoom > 1.05);
        if (eye.narrow) strip.update(desk.chosen);
        if (coach) coach.update(dt);
        else if (!world.over || desk.held) waited = 0;
        else if ((waited += dt) > REST) over();
      } else town.timeScale = 1;
      if (coach) coach.element.hidden = !playing;
      scene.chosen = playing && !shown ? desk.chosen : -1;
      scene.dream = desk.dream;
      scene.ready = playing && desk.ready;
      scene.ears = playing && desk.plan;
      scene.pace = !begun ? 1 : !playing || session.hold ? 0 : desk.speed;
      heard.sleepers = 0;
      heard.awake = false;
      for (let i = 0; i < world.count; i++) {
        if (!world.active(i)) continue;
        heard.sleepers++;
        if (world.get(i, F.state) === S.awake) heard.awake = true;
      }
      heard.home = world.home / world.count;
      heard.playing = begun;
      heard.awake &&= playing;
      heard.still = begun && (!playing || desk.plan);
      heard.back = playing && desk.winding < 0;
      sound.update(heard);
      const { clientWidth, clientHeight } = canvas;
      const upright = clientWidth < clientHeight * 0.8 && begun;
      eye.foot = upright ? Math.min(0.36, (hud.below + 22) / clientHeight) : Math.min(0.165, 92 / clientHeight); // prettier-ignore
      // On a low screen nobody walks under the buttons either.
      eye.head = upright ? Math.min(0.2, (hud.above + 14) / clientHeight) : begun && clientHeight < 500 ? 50 / clientHeight : 0; // prettier-ignore
      eye.update(dt, time, clientWidth / clientHeight);
      scene.update(dt, time);
    },
    save: () => save(kept),
  };
}
