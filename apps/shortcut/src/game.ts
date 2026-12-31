/** Joins the rules, the picture, the hands, the sound and the menu. */
import type { Engine } from "@vektor/engine";
import { breathe, type Coach, createKeysCard, type GameParts, type Session, type Sim, wantsLesson } from "@vektor/shell"; // prettier-ignore
import "./play/shortcut.css";
import { Mode } from "./core/beast";
import { Bot } from "./core/bot";
import { endless, findDay, type Garden } from "./core/grow";
import { finishDay, finishEndless, finishLevel, fittedOf, load, meet, nextLevel, type Outcome, save, today } from "./core/keep"; // prettier-ignore
import { GARDENS, type GardenName, type Level, LEVELS, nightOf } from "./core/levels";
import type { NightSim } from "./core/sim";
import type { Night, World } from "./core/world";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, keyGroups, lessonWorld, type Stage } from "./play/learn";
import { type Card, createMenu, type Run } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { remark } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds in which one sees the end, before the results. */
const WON = 3.1;
const LOST = 1.7;
/** Every so many gardens of the endless night a hat comes back. */
const HAT = 3;

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  const night = sim as NightSim;
  if (still) return createStill(engine, night);
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  /** A night is being ridden, or its end is on screen. */
  let begun = false;
  let ended = false;
  let phase = "";
  let waited = 0;
  let run: Run | null = null;
  /** The garden of the day, once found, and the endless night so far. */
  let daily: Garden | null = null;
  let long = { seed: 0, n: 0, points: 0, chain: 1, lives: 3 };
  /** Gardens are built one after the other; only the last asked for is shown. */
  let work: Promise<unknown> = Promise.resolve();
  let asked = 0;

  const go = (): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    eye.view = "play";
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const halt = (): void => {
    session.paused = true;
    hud.show(false);
    hands.release();
  };
  let coach: Coach | null = null;
  /** The lesson's garden is being built: its card stays. */
  let growing = false;
  const unlearn = (): void => {
    growing = false;
    coach?.destroy();
    coach = null;
  };
  /** The world of the sim gets its garden. */
  const build = (garden: GardenName): Promise<boolean> => {
    const mine = ++asked;
    const world = night.world;
    const done = work.then(async () => {
      if (mine !== asked) return false;
      await scene.build(garden);
      return mine === asked && night.world === world;
    });
    work = done.catch(() => undefined);
    return done;
  };
  const enter = (): void => {
    [begun, ended, phase, waited] = [true, false, "", 0];
    scene.marks = true;
  };
  const stage: Stage = {
    get world() {
      return night.world;
    },
    set(world) {
      night.world = world;
      enter();
      halt();
      growing = true;
      void build("parterre").then((there) => {
        if (there) growing = false;
        if (!there || !coach) return;
        eye.jump();
        go();
      });
    },
  };
  const learn = (): void => {
    unlearn();
    run = null;
    hands.two = false;
    // The first step asks for its garden as soon as it begins.
    night.world = emptyWorld(night);
    menu.close();
    coach = createLesson(root, stage, {
      play() {
        kept.taught = true;
        save(kept);
        level(LEVELS[nextLevel(kept)]!);
      },
      leave,
    });
  };
  /** Shows the card and builds the garden behind it. */
  const open = async (next: Run, plan: Night, garden: GardenName, card: Card): Promise<void> => {
    unlearn();
    halt();
    run = next;
    begun = false;
    night.begin(plan);
    hands.two = next.kind === "two";
    const plate = menu.card(card);
    if (!(await build(garden))) return;
    enter();
    eye.view = "play";
    eye.jump();
    plate.ready();
  };
  const newcomers = (plan: Night): Card["meets"] => {
    const kinds = typeof plan.maze === "string" ? [...plan.maze].flatMap((c) => ({ f: "fox", h: "heron", b: "boar", g: "goose", m: "mole" } as const)[c] ?? []) : []; // prettier-ignore
    return [...new Set(kinds)].filter((k) => !kept.met.includes(k));
  };
  const level = (l: Level): void => {
    const plan = nightOf(l, { fitted: fittedOf(kept) });
    const n = LEVELS.indexOf(l);
    const garden = GARDENS[Math.floor(n / 8)]!;
    void open({ kind: "level", level: l }, plan, l.garden, { over: `${garden.name}, night ${(n % 8) + 1}`, title: l.name, says: l.says, tip: n % 8 === 0 && n > 0 ? garden.rule : l.tip, meets: newcomers(plan), par: l.par }); // prettier-ignore
  };
  const day = async (): Promise<void> => {
    unlearn();
    halt();
    begun = false;
    const now = today();
    if (!daily || run?.kind !== "day" || run.day !== now) {
      menu.busy("Today's garden is growing");
      const mine = ++asked;
      const found = await findDay(now, breathe);
      if (mine !== asked) return;
      daily = found;
    }
    const { night: plan, garden, says, par } = daily;
    void open({ kind: "day", day: now, par }, plan, garden, { over: `Garden of ${now}`, title: "The same for everybody", says, tip: "Without parts from the shed. What counts are points: long chains, narrow escapes, a clip at the right moment.", meets: newcomers(plan) }); // prettier-ignore
  };
  const onward = (): void => {
    const { seed, n, points, chain, lives } = long;
    const g = endless(seed, n, points, chain, lives, fittedOf(kept));
    void open({ kind: "endless", n }, g.night, g.garden, { over: "Endless night", title: `Garden ${n + 1}`, says: g.says, tip: n === 0 ? "Three hats for all of it. Every third garden brings one back." : undefined, meets: newcomers(g.night) }); // prettier-ignore
  };
  const forever = (): void => {
    long = { seed: Math.floor(Math.random() * 1e9), n: 0, points: 0, chain: 1, lives: 3 };
    onward();
  };
  const two = (l: Level, versus: boolean): void => {
    const plan = nightOf(l, versus ? { led: true } : { mowers: 2 });
    void open({ kind: "two", level: l, versus }, plan, l.garden, { over: versus ? "Against each other" : "Together", title: l.name, says: l.says, tip: versus ? "The animal rides with arrows and Enter." : "Dibber: W A S D and Space. Trug, in the blue hat: arrows and Enter.", meets: [] }); // prettier-ignore
  };
  const again = (): void => {
    if (!run) return;
    if (run.kind === "level") level(run.level);
    else if (run.kind === "day") void day();
    else if (run.kind === "two") two(run.level, run.versus);
    else forever();
  };
  const leave = (): void => {
    unlearn();
    halt();
    asked++;
    begun = false;
    run = null;
    hands.two = false;
    eye.view = "home";
    menu.home();
    if (!scene.garden) behind();
  };
  const rest = (): void => {
    if (session.paused || !begun || ended || phase === "won" || phase === "lost") return;
    halt();
    menu.pause(run);
  };
  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(on) {
      if (menu.open) return;
      if (on) halt();
      else if (begun) go();
    },
    learn,
  });
  const hud = createHud(root, engine, rest);
  const hands = createHands(root, night.second, rest);
  const menu = createMenu(root, kept, {
    level,
    day: () => void day(),
    endless: forever,
    onward,
    two,
    start() {
      meet(kept, night.world);
      save(kept);
      go();
    },
    learn,
    keys: () => card.show(true),
    resume: go,
    leave,
    again,
    changed() {
      sound.volume(kept.sound, kept.music);
      eye.calm = kept.calm;
      save(kept);
    },
    pressed: (what, n) => sound.play(what ?? "button", n),
  });
  const scene = await createScene(engine, night, Number(params.get("texels")) || undefined);
  const eye = createEye(engine, night, scene);
  eye.calm = kept.calm;
  /** Behind the menu lies the garden in which one goes on. */
  const behind = (): void => {
    const l = LEVELS[nextLevel(kept)]!;
    night.begin(nightOf(l));
    // Some of it is mown already, or there would be nothing to see.
    const { world } = night;
    for (let c = 0; c < world.cells; c++) {
      const y = Math.floor(c / world.maze.w);
      if (!world.long[c] || world.maze.flowers[c] || (c % world.maze.w) + y * 1.7 < world.maze.w * 0.75) continue; // prettier-ignore
      world.long[c] = 0;
      world.laid[c] = y % 2 ? 0 : 2;
    }
    void build(l.garden).then(() => {
      scene.settle();
      eye.jump();
    });
  };
  addEventListener("keydown", (e) => {
    if ((e.code !== "Escape" && e.code !== "KeyP") || e.repeat || e.target instanceof HTMLInputElement) return; // prettier-ignore
    if (!menu.open) rest();
    else if (begun && !ended && phase && session.paused) go();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  eye.view = "home";
  if (wantsLesson()) learn();
  else {
    menu.home();
    behind();
  }
  await work;
  if (params.has("tour")) Object.assign(globalThis, { tour: { sim: night, session, engine, menu, scene, kept, Bot } }); // prettier-ignore

  const heard: Heard = { playing: false, speed: 0, mows: false, up: false, sharp: false, danger: 0, water: false, garden: "parterre" }; // prettier-ignore
  const finish = (world: World): Outcome => {
    if (!run || run.kind === "two") return { got: 0, fresh: 0, record: false, time: Math.round(world.tick / 6) / 10 }; // prettier-ignore
    if (run.kind === "level") return finishLevel(kept, run.level.id, run.level.par, world);
    if (run.kind === "day") return finishDay(kept, run.day, world);
    const record = finishEndless(kept, world, run.n);
    const lives = world.lives - world.catches;
    long = { ...long, n: run.n + 1, points: world.points, chain: world.chain, lives: Math.min(3, lives + ((run.n + 1) % HAT === 0 ? 1 : 0)) }; // prettier-ignore
    return { got: 0, fresh: 0, record, time: Math.round(world.tick / 6) / 10 };
  };
  const follow = (dt: number): void => {
    const { world } = night;
    if (world.phase !== phase) {
      phase = world.phase;
      waited = 0;
      // A lesson has no end but its own.
      if (coach && (phase === "won" || phase === "lost")) return stage.set(lessonWorld(world.beasts.length > 0)); // prettier-ignore
      if (!coach && (phase === "won" || phase === "lost")) {
        hands.release();
        if (phase === "won") {
          // Up, to see what has become of it.
          eye.view = "above";
          scene.marks = false;
        }
      }
    }
    if (coach || ended || (phase !== "won" && phase !== "lost")) return;
    waited += dt;
    if (waited < (phase === "won" ? WON : LOST)) return;
    ended = true;
    const outcome = finish(world);
    save(kept);
    halt();
    if (run) menu.results(world, run, outcome);
  };
  const at = { x: 0, y: 0, z: 0, yaw: 0 };
  return {
    controls: hands.read,
    update({ dt, time }) {
      const { world } = night;
      const lie = scene.garden?.lie;
      for (let i = 0; i < world.eventCount; i++) {
        const e = world.events[i]!;
        scene.show(e);
        sound.play(e.what, e.n);
        const words = remark(e, world);
        if (words && !coach) hud.say(words);
        if (e.what === "caught") eye.shake(1);
        else if (e.what === "clip" || e.what === "break" || e.what === "bump") eye.shake(0.5);
        else if (e.what === "roar" || e.what === "segment") eye.shake(0.8);
        if (!lie) continue;
        const rise = (text: string, kind = ""): void => hud.rise(text, lie.x(e.x), lie.y(e.x, e.y), lie.z(e.y), kind); // prettier-ignore
        if (e.what === "near") rise(`narrow +${e.n}`, "near");
        else if (e.what === "pass") rise(`it walks past +${e.n}`, "near");
        else if (e.what === "lose") rise("?", "lost");
        else if (e.what === "smell" || e.what === "see" || e.what === "honk" || e.what === "paw")
          rise("!", "found"); // prettier-ignore
        else if (e.what === "dodge") rise(`dodged +${e.n}`, "near");
        else if (e.what === "clip") rise(`clipped +${e.n}`, "clip");
        else if (e.what === "ball") rise("found", "clip");
        else if (e.what === "chain") rise(`×${e.n}`);
        else if (e.what === "flower") rise("a flower", "bad");
      }
      world.eventCount = 0;
      if (begun && !session.paused) follow(dt);
      const playing = begun && !session.paused;
      hands.sync(playing);
      if (playing) hud.update(world, dt);
      if (coach) {
        coach.element.hidden = !playing && !growing;
        if (playing) coach.update(dt);
      }
      const m = world.mowers[0]!;
      heard.playing = playing && world.phase === "ride";
      heard.speed = m.dir < 0 ? 0 : Math.min(1, m.speed / 3.5);
      heard.mows = m.mowing;
      heard.up = m.up;
      heard.sharp = m.sharp > 0;
      heard.garden = scene.name;
      heard.water = world.maze.sprinklers.some((_, i) => world.sprinkler(i) >= 0);
      let near = 0;
      for (const b of world.beasts) {
        if (b.ball > 0 || (b.kind === "mole" && b.mode === Mode.roam)) continue;
        const d = Math.abs(b.x - m.x) + Math.abs(b.y - m.y);
        near = Math.max(near, (b.mode === Mode.hunt || b.hurry ? 1.15 : 0.8) - d / 7);
      }
      heard.danger = m.sharp > 0 ? 0 : Math.min(1, Math.max(0, near));
      sound.update(heard);
      scene.where(0, at);
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time);
    },
    save: () => save(kept),
  };
}
/** Before the first step of the lesson has set its own. */
function emptyWorld(sim: NightSim): World {
  sim.begin({ maze: "#####\n#@ .#\n#   #\n#. f#\n#####", goal: { kind: "mow" }, seed: 1 });
  return sim.world;
}
