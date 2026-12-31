/** Joins the rules, the picture, the hands, the sound and the pages. */
import type { Engine } from "@vektor/engine";
import { type Coach, createKeysCard, type GameParts, isPhone, type Session, type Sim, wantsLesson } from "@vektor/shell"; // prettier-ignore
import "./play/tidewright.css";
import { ITEMS } from "./core/blocks";
import { Bot } from "./core/bot";
import { seedOf } from "./core/chance";
import { grow, type Land } from "./core/gen";
import { SEA, xOf, yOf, zOf } from "./core/grid";
import { type Kept, keep, revive } from "./core/keep";
import { createLessonWorld, LESSON_SEED, type Lesson } from "./core/lesson";
import { cards, island, load, nameOf, room, save, saveIsland, sink, today } from "./core/shelf";
import { Bit, type IslandSim } from "./core/sim";
import { CHAPTERS, LETTERS, NIGHT, RELICS } from "./core/story";
import { type Mode, World } from "./core/world";
import { Eye } from "./play/eye";
import { createHands } from "./play/hands";
import { type Belt, createHud, SLOTS } from "./play/hud";
import { createLesson, keyGroups, type Stage } from "./play/learn";
import { createMenu, type Page } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { hint, inBelt, refused } from "./play/words";
import { createScene, type Scene } from "./scene";
import { createStill } from "./still";

/** What is on screen: one of the kept islands, the tide of the day, or the lesson. */
type Where = { kind: "island"; slot: number } | { kind: "daily" } | { kind: "lesson" };
/** Seconds between two times that the island is written down. */
const EVERY = 45;
/** So much faster goes a night that one sleeps through. */
const ASLEEP = 14;
const ISLAND_SEEDS = 2 ** 31;

const landOf = async (seed: number): Promise<Land> => {
  const steps = grow(seed);
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
    await new Promise((done) => setTimeout(done));
  }
};
const chance = (): number => Math.floor(Math.random() * ISLAND_SEEDS);
export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  const isle = sim as IslandSim;
  if (still) return createStill(engine, isle);
  const params = new URLSearchParams(location.search);
  const texels = Number(params.get("texels")) || undefined;
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const shelf = load();
  const told = new Set(shelf.told);
  const sound = createSound();
  sound.volume(shelf.sound, shelf.music);
  session.paused = true;

  let where: Where = { kind: "island", slot: shelf.last };
  let lesson: Lesson | null = null;
  let scene: Scene;
  let eye: Eye;
  /** The world is being played in, though perhaps a page lies over it. */
  let begun = false;
  let coach: Coach | null = null;
  let written = 0;
  let leaving = false;
  const belt: Belt = { items: Array.from({ length: SLOTS }, () => null), at: 0 };
  /** What was in the pack in the last frame. */
  const had = new Float64Array(ITEMS.length);
  const world = (): World => isle.world!;

  // ---- the page ----
  const go = (): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    (document.activeElement as HTMLElement | null)?.blur();
    hands.take();
  };
  const halt = (): void => {
    session.paused = true;
    hud.show(false);
    hud.hint(null);
    hands.release();
  };
  const writeDown = (): void => {
    written = 0;
    if (where.kind === "island" && begun) {
      saveIsland(where.slot, bundled());
      shelf.last = where.slot;
    }
    shelf.told = [...told];
    save(shelf);
  };
  const bundled = (): string => {
    const text = keep(world());
    // The belt is no rule of the world, but it belongs to the island.
    return `${text.slice(0, -1)},"belt":${JSON.stringify([belt.at, ...belt.items])}}`;
  };
  const rest = (): void => {
    if (session.paused || !begun || leaving) return;
    writeDown();
    halt();
    menu.pause();
  };
  const book = (page: Page): void => {
    if (session.paused || !begun || world().asleep) return;
    if (page === "make") stage.pack = true;
    else stage.almanac = true;
    halt();
    sound.play("open");
    menu.book(page);
  };

  // ---- worlds ----
  /** Fills an engine with a place; `kept` for one that has been before. */
  const fill = async (
    on: Engine,
    to: Where,
    kept: Kept | null,
    mode: Mode,
    seed: number,
  ): Promise<void> => {
    // prettier-ignore
    where = to;
    lesson = null;
    const land = await landOf(to.kind === "lesson" ? LESSON_SEED : seed);
    if (to.kind === "lesson") {
      lesson = createLessonWorld(land);
      isle.world = lesson.world;
    } else isle.world = kept ? revive(land, kept) : new World(land, mode);
    const w = world();
    belt.items.fill(null);
    belt.at = 0;
    const from = kept?.belt;
    if (Array.isArray(from)) {
      belt.at = Math.min(SLOTS - 1, Math.max(0, Math.floor(Number(from[0])) || 0));
      for (let i = 0; i < SLOTS; i++) {
        const item = ITEMS.find((x) => x === from[i + 1]);
        belt.items[i] = item && inBelt(item) && !belt.items.includes(item) ? item : null;
      }
    } else if (mode === "free") for (const [i, item] of (["plank", "limewash", "rooftile", "brick", "glass", "lamp", "dike", "bridge"] as const).entries()) belt.items[i] = item; // prettier-ignore
    for (const [i, item] of ITEMS.entries()) {
      had[i] = 0;
      if (!kept && w.count(item) > 0 && mode !== "free" && inBelt(item) && belt.items.includes(null)) belt.items[belt.items.indexOf(null)] = item; // prettier-ignore
      had[i] = w.count(item);
    }
    w.eventCount = 0;
    isle.last.set([w.x, w.y, w.z]);
    isle.timeScale = 1;
    scene = await createScene(on, isle, texels);
    scene.thunder = () => sound.play("thunder");
    eye = new Eye(on, isle);
    hands.look.yaw = w.input.yaw;
    hands.look.pitch = w.input.pitch;
    hud.reset();
  };
  /** Leaves this world for another. `then` runs with its first picture. */
  const travel = (
    to: Where,
    kept: Kept | null,
    mode: Mode,
    seed: number,
    then: () => void,
  ): void => {
    // prettier-ignore
    if (leaving) return;
    leaving = true;
    halt();
    coach?.destroy();
    coach = null;
    menu.close();
    begun = false;
    session.move = {
      arrive: (on) => fill(on, to, kept, mode, seed),
      arrived() {
        leaving = false;
        then();
      },
    };
  };
  const enter = (): void => {
    begun = true;
    eye.cut();
    const w = world();
    go();
    if (where.kind === "island") {
      writeDown();
      if (w.mode !== "free") hud.tell(nameOf(w.land.seed), w.day === 1 && w.hour < 600 ? "Gather, dig, build. The first tide comes tonight." : `Day ${w.day}`); // prettier-ignore
    } else if (where.kind === "daily") hud.tell("The tide of the day", "One day and one night. Keep dry as much ground as you can."); // prettier-ignore
  };
  /** The island for the title: the last one, or a new one. */
  const title = (): { to: Where; kept: Kept | null; seed: number } => {
    const slot = island(shelf.last) ? shelf.last : Math.max(0, cards().findIndex((c) => c !== null)); // prettier-ignore
    const kept = island(slot);
    return { to: { kind: "island", slot }, kept, seed: kept?.seed ?? chance() };
  };
  const home = (): void => {
    begun = false;
    halt();
    menu.home();
  };
  const leave = (): void => {
    writeDown();
    if (where.kind === "island") return home();
    const { to, kept, seed } = title();
    travel(to, kept, kept?.mode ?? "story", seed, home);
  };
  const begin = (): void => {
    if (where.kind === "island") return enter();
    const { to, kept, seed } = title();
    travel(to, kept, kept?.mode ?? "story", seed, enter);
  };
  const stage: Stage = {
    get lesson() {
      return lesson!;
    },
    belt,
    almanac: false,
    pack: false,
    moved() {
      hands.look.yaw = world().input.yaw;
      eye.cut();
    },
    carry(...items) {
      for (const [i, item] of items.entries()) {
        const was = belt.items.indexOf(item);
        if (was >= 0) belt.items[was] = belt.items[i]!;
        belt.items[i] = item;
      }
      belt.at = 0;
    },
  };
  const teach = (): void => {
    begun = true;
    eye.cut();
    go();
    coach = createLesson(root, stage, { play: begin, leave });
  };
  const learn = (): void => {
    if (begun) writeDown();
    travel({ kind: "lesson" }, null, "quiet", LESSON_SEED, teach);
  };
  const daily = (): void => {
    if (begun) writeDown();
    // The same land for everybody on this day.
    travel({ kind: "daily" }, null, "daily", seedOf(today()) % ISLAND_SEEDS, enter);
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
  const slot = (to: number, by = false): void => {
    belt.at = by ? (belt.at + to + SLOTS) % SLOTS : to;
    sound.play("slot");
  };
  const hud = createHud(root, {
    pause: rest,
    pack: () => book("make"),
    almanac: () => book("tides"),
    slot,
  });
  const hands = createHands(root, canvas, {
    pause: rest,
    pack: () => book("make"),
    almanac: () => book("tides"),
    slot,
    playing: () => begun && !session.paused,
  }, () => shelf.turn); // prettier-ignore
  const menu = createMenu(root, shelf, {
    get world() {
      return world();
    },
    belt,
    get card() {
      return where.kind === "island" ? (cards()[where.slot] ?? null) : null;
    },
    resume: go,
    begin,
    found(mode, seed) {
      const free = room();
      if (free >= 0) travel({ kind: "island", slot: free }, null, mode, seed, enter);
    },
    visit(i) {
      const kept = island(i);
      if (!kept) return;
      if (where.kind === "island" && where.slot === i) enter();
      else travel({ kind: "island", slot: i }, kept, kept.mode, kept.seed, enter);
    },
    sink(i) {
      sink(i);
      // The one on screen is gone: something else has to be there.
      if (where.kind === "island" && where.slot === i) {
        const next = title();
        travel(next.to, next.kept, next.kept?.mode ?? "story", next.seed, home);
      }
    },
    daily,
    learn,
    keys: () => card.show(true),
    leave,
    make(recipe, times) {
      for (let i = 0; i < times; i++) if (!world().make(recipe)) break;
      sound.play("made");
      world().eventCount = 0;
      count();
    },
    changed() {
      sound.volume(shelf.sound, shelf.music);
      hands.look.invert = shelf.invert;
      save(shelf);
    },
    pressed: () => sound.play("button"),
  });
  hands.look.invert = shelf.invert;

  if (wantsLesson()) await fill(engine, { kind: "lesson" }, null, "quiet", LESSON_SEED);
  else {
    const { to, kept, seed } = title();
    await fill(engine, to, kept, kept?.mode ?? "story", seed);
  }
  addEventListener("keydown", (e) => {
    if (e.repeat || e.defaultPrevented || e.target instanceof HTMLInputElement) return;
    const out = e.code === "Escape" || e.code === "KeyP";
    if (menu.open) {
      const same = e.code === "KeyE" || e.code === "KeyM" || e.code === "Tab";
      if (begun && ((menu.light && (out || same)) || out)) {
        e.preventDefault();
        go();
      }
    } else if (out) rest();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  addEventListener("pagehide", () => {
    if (begun) writeDown();
  });
  if (wantsLesson()) teach();
  else menu.home();
  if (params.has("tour")) Object.assign(globalThis, { tour: { Bot, sim: isle, session, engine, menu, belt, hands, get where() { // prettier-ignore
    return where.kind;
  } } }); // prettier-ignore

  /** What is new in the pack: said, and put into the belt when there is room. */
  const count = (): void => {
    const w = world();
    if (w.mode === "free") return;
    for (let i = 0; i < ITEMS.length; i++) {
      const item = ITEMS[i]!;
      const n = w.count(item);
      const was = had[i]!;
      if (n === was) continue;
      had[i] = n;
      if (n < was) continue;
      hud.got(item, n - was);
      if (!inBelt(item) || belt.items.includes(item)) continue;
      let free = belt.items.indexOf(null);
      // What is used up makes room.
      if (free < 0) free = belt.items.findIndex((x) => x !== null && w.count(x) === 0);
      if (free >= 0) belt.items[free] = item;
    }
  };
  const heard: Heard = { playing: false, night: 0, storm: 0, sea: 0, below: false, inside: 0, danger: false, great: false }; // prettier-ignore
  let lately = 0;
  let saying: string | null = null;
  let sayFor = 0;
  let jumped = 9;
  let jumping = false;
  const listen = (): void => {
    const w = world();
    for (let i = 0; i < w.eventCount; i++) {
      const e = w.events[i]!;
      scene.show(e);
      const far = Math.hypot(e.x - w.x, e.y - w.y, e.z - w.z);
      sound.play(e.what, e.n, far);
      switch (e.what) {
        case "hurt":
          eye.shake(1);
          break;
        case "faint":
          eye.cut();
          hud.tell("You wake up on dry ground", "Half of what you had gathered is in the sea. It will lie on a shore in the morning."); // prettier-ignore
          break;
        case "land":
          eye.shake(Math.min(0.5, e.n * 0.03));
          break;
        case "relic":
          hud.tell(RELICS[e.n]!.name, RELICS[e.n]!.says, 8);
          break;
        case "letter":
          hud.tell("A letter", LETTERS[e.n] ?? "The ink has run.", 11);
          break;
        case "chapter":
          hud.tell(CHAPTERS[e.n - 1]!.title, CHAPTERS[e.n - 1]!.done, 9);
          eye.shake(0.4);
          writeDown();
          break;
        case "dusk":
          hud.tell(e.n ? "Tonight" : "Dusk", e.n ? "The great spring tide. Keep the fire and the stones dry." : `The sea will rise ${(w.tide.high / 2).toFixed(1)} metres.`, 5); // prettier-ignore
          break;
        case "peak":
          if (w.heldNow > 0) hud.tell("High water", `${w.heldNow} ${w.heldNow === 1 ? "field stays" : "fields stay"} dry that the sea would have.`, 5); // prettier-ignore
          break;
        case "no": {
          const why = refused(w, e.n);
          if (why) hud.tell(why, "", 2.5);
          break;
        }
        case "dawn":
          dawn();
          break;
        default:
      }
    }
    w.eventCount = 0;
  };
  const dawn = (): void => {
    const w = world();
    const m = w.morning;
    if (!m || coach) return;
    writeDown();
    if (w.mode === "daily") {
      const day = today();
      const record = m.held > (shelf.days[day] ?? -1);
      if (record) shelf.days[day] = m.held;
      save(shelf);
      halt();
      menu.end(w, record);
      return;
    }
    if (w.mode === "free") return;
    halt();
    menu.morning(w, m, () => {
      if (m.great === "won" && w.chapter > NIGHT) menu.end(w, true);
      else go();
    });
  };
  /** One short word when it matters, each only once. */
  const speak = (dt: number): void => {
    if (saying) {
      if ((sayFor -= dt) > 0) return;
      saying = null;
      hud.hint(null);
      return;
    }
    if ((lately -= dt) > 0) return;
    lately = 1;
    const found = hint(world(), hands.with, told);
    if (!found) return;
    told.add(found[0]);
    saying = found[1];
    sayFor = 4 + saying.length * 0.065;
    hud.hint(saying);
  };
  /** Around the tower, slowly, while the title is on screen. */
  const circle = (on: Engine, time: number): void => {
    const w = world();
    const { tower } = w.land;
    const a = 0.9 + time * 0.025;
    const r = isPhone() ? 24 : 21;
    const { camera } = on;
    camera.position.set([xOf(tower) + Math.cos(a) * r, yOf(SEA) + 9.5 + Math.sin(time * 0.1), zOf(tower) + Math.sin(a) * r]); // prettier-ignore
    // The title stands on the left.
    const side = canvas.clientWidth > 700 ? 5 : 0;
    camera.target.set([xOf(tower) + Math.sin(a) * side, yOf(SEA) + 5.5, zOf(tower) - Math.cos(a) * side]); // prettier-ignore
    camera.roll = 0;
    camera.fov = 1;
    camera.near = 0.1;
    eye.below = false;
  };
  return {
    controls(out) {
      hands.read(out);
      const w = world();
      if (!isle.before) w.holding = belt.items[belt.at] ?? null;
      if (w.mode === "free") {
        const jump = (out.buttons & Bit.jump) !== 0;
        if (jump && !jumping) {
          if (jumped < 0.35) w.fly = !w.fly;
          jumped = 0;
        }
        jumping = jump;
      }
    },
    update({ dt, time, engine: on }) {
      const w = world();
      const playing = begun && !session.paused;
      jumped += dt;
      listen();
      hands.sync(playing, dt);
      if (playing) {
        count();
        hud.update(w, belt, hands.with, dt);
        if (!coach) speak(dt);
        if ((written += dt) > EVERY) writeDown();
        isle.timeScale = w.asleep ? ASLEEP : 1;
        eye.fov = shelf.view / 57.3;
      }
      if (coach) {
        coach.element.hidden = !playing;
        if (playing) coach.update(dt);
      }
      if (begun) eye.update(dt, time, scene.sea, hands.look.yaw, hands.look.pitch);
      else circle(on, time);
      scene.bare = !begun;
      scene.update(dt, time, eye.below);
      heard.playing = playing;
      heard.night = w.night;
      heard.below = begun && eye.below;
      heard.storm = scene.storm;
      heard.sea = begun ? Math.min(1, Math.max(0, 1.1 - (w.y - yOf(0) - w.water.level * 0.5) / 7)) : 0.6; // prettier-ignore
      heard.inside = scene.roofed;
      heard.danger = playing && w.mode === "story" && w.foes.near(w.x, w.z, 5);
      heard.great = w.isGreat && w.part > 0.62;
      sound.update(heard, dt);
    },
    save: () => {
      if (begun) writeDown();
    },
  };
}
