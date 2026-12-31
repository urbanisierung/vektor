/** Joins the rules, the picture, the hands, the sound and the menu. */
import type { Engine } from "@vektor/engine";
import { type Coach, createKeysCard, type GameParts, type Session, type Sim, wantsLesson } from "@vektor/shell"; // prettier-ignore
import "./play/thaw.css";
import { towerOf } from "./core/climb";
import { hallOf, type PlanId } from "./core/halls";
import { type Ending, endingOf, Journey } from "./core/journey";
import { collect, finish, LIGHTS, load, type Outcome, save, today } from "./core/keep";
import type { ThawSim } from "./core/sim";
import { trialWorld } from "./core/trial";
import { type Happening, setOut, World } from "./core/world";
import { createEye } from "./play/eye";
import { createFrost, type SceneId } from "./play/frost";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, keyGroups, lessonWorld } from "./play/learn";
import { createMenu, light, type Mode } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { Words } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

/** Seconds that one sees her go through a door, and the brother step out of the ice. */
const THROUGH = 0.75;
const FREED = 6.5;
/** Wordless panes on the way into a hall. */
const BEFORE: Partial<Record<PlanId, SceneId>> = { kitchen: "dancers", garden: "bear", heart: "hand" }; // prettier-ignore
const PROLOGUE: readonly SceneId[] = ["sleigh", "bargain", "wall", "ember"];
const EPILOGUE: Readonly<Record<Ending["id"], SceneId>> = { two: "two", sleigh: "sleighs", feast: "feast", flood: "flood" }; // prettier-ignore

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  // prettier-ignore
  const thaw = sim as ThawSim;
  const params = new URLSearchParams(location.search);
  if (params.get("shot") === "lab") return (await import("./lab")).createLab(engine);
  if (still) return createStill(engine, thaw);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = load();
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  let mode: Mode = "hour";
  /** A hall is being played, or the way out of it is on screen. */
  let begun = false;
  let ended = false;
  /** A hall is being built. */
  let moving = false;
  let journey: Journey | null = null;
  let trial: PlanId = "gate";
  let climbed = "";
  let waited = 0;
  let since = 0;
  let coach: Coach | null = null;
  let words = new Words();

  const veil = document.createElement("div");
  veil.className = "veil";
  root.append(veil);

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
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
  };
  const keep = (): void => {
    if (mode === "hour" && journey && begun && !ended && thaw.world.left < 0) kept.run = journey.save(); // prettier-ignore
    save(kept);
  };
  /** Into a world, behind a veil or behind panes. */
  const travel = async (world: World, panes: readonly SceneId[] = []): Promise<void> => {
    moving = true;
    begun = false;
    halt();
    menu.close();
    const looked = new Promise<void>((done) => (panes.length > 0 ? frost.show(panes, done) : done())); // prettier-ignore
    veil.classList.add("on");
    await new Promise((done) => setTimeout(done, panes.length > 0 ? 950 : 340));
    thaw.enter(world);
    await scene.enter();
    [ended, waited, since] = [false, 0, 0];
    eye.home = false;
    eye.close = 0;
    eye.cut();
    await looked;
    moving = false;
    begun = true;
    veil.classList.remove("on");
    const { run } = world;
    hud.title(world.hall.name, mode === "climb" ? climbed : mode === "lesson" ? "" : `Minute ${Math.floor(world.minute)}, ${light(world.minute).toLowerCase()}`); // prettier-ignore
    if (mode === "hour" && run.runs) keep();
    go();
  };
  const setOutAt = (minute: number): void => {
    unlearn();
    mode = "hour";
    journey = new Journey(minute, {
      gentle: kept.gentle,
      seed: Math.floor(Math.random() * 2 ** 31),
    });
    words = new Words();
    void travel(journey.world, PROLOGUE);
  };
  const calm = (hall: PlanId, minute: number): void => {
    unlearn();
    mode = "calm";
    journey = null;
    void travel(new World(hallOf(hall), setOut({ time: minute * 60, runs: false, gentle: kept.gentle, birds: 0 }))); // prettier-ignore
  };
  const startTrial = (hall: PlanId): void => {
    unlearn();
    mode = "trial";
    journey = null;
    trial = hall;
    void travel(trialWorld(hall));
  };
  const climb = (): void => {
    unlearn();
    mode = "climb";
    journey = null;
    climbed = today();
    const { hall, minute } = towerOf(climbed);
    void travel(new World(hall, setOut({ time: minute * 60, runs: false })));
  };
  const learn = (): void => {
    keep();
    unlearn();
    mode = "lesson";
    journey = null;
    void travel(lessonWorld()).then(() => {
      if (mode !== "lesson") return;
      const stage = { get world() { return thaw.world; } }; // prettier-ignore
      coach = createLesson(root, stage, {
        play() {
          kept.taught = true;
          save(kept);
          if (kept.run) goOn();
          else setOutAt(0);
        },
        leave,
      });
    });
  };
  const goOn = (): void => {
    if (!kept.run) return;
    unlearn();
    mode = "hour";
    journey = Journey.load(kept.run);
    journey.world.run.gentle = kept.gentle;
    void travel(journey.world);
  };
  const leave = (): void => {
    keep();
    unlearn();
    halt();
    begun = false;
    eye.home = true;
    menu.home();
  };
  const rest = (): void => {
    if (session.paused || ended || !begun || moving) return;
    keep();
    halt();
    menu.pause(mode, mode === "hour" ? journey : null);
  };
  const again = (): void => (mode === "climb" ? climb() : startTrial(trial));
  // Before the hands and the menu: its Esc is its own.
  const card = createKeysCard(root, {
    groups: keyGroups,
    changed(open) {
      if (menu.open || moving || !begun || frost.open) return;
      if (open) halt();
      else go();
    },
    learn,
  });
  const hud = createHud(root, rest);
  const hands = createHands(root, canvas, rest);
  const frost = createFrost(root, () => sound.play("scratch"));
  const menu = createMenu(root, kept, {
    goOn,
    setOut: setOutAt,
    calm,
    trial: startTrial,
    climb,
    learn,
    keys: () => card.show(true),
    resume: go,
    fire() {
      thaw.world.comeBack();
      go();
    },
    back(at) {
      if (!journey) return;
      void travel(journey.back(at));
    },
    leave,
    again,
    changed() {
      sound.volume(kept.sound, kept.music);
      scene.tint = LIGHTS[kept.light]!.colour;
      if (begun) thaw.world.run.gentle = kept.gentle;
      save(kept);
    },
    pressed: () => sound.play("button"),
  });
  if (kept.run) thaw.enter(Journey.load(kept.run).world);
  else {
    // Behind the title she stands by a fire in the yard of the gate house.
    const world = new World(hallOf("gate"), setOut({ time: 540, runs: false }));
    Object.assign(world.hero, { x: 96, y: 8, top: 8 });
    thaw.enter(world);
  }
  const scene = await createScene(engine, thaw, Number(params.get("texels")) || undefined);
  scene.tint = LIGHTS[kept.light]!.colour;
  const eye = createEye(engine, thaw);
  eye.home = true;
  addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (frost.open) {
      if (["Escape", "Space", "Enter"].includes(e.code)) {
        e.preventDefault();
        frost.next();
      }
      return;
    }
    if (e.code !== "Escape" && e.code !== "KeyP") return;
    if (!menu.open) rest();
    else if (begun && !ended && !moving) go();
  });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  if (wantsLesson()) learn();
  else menu.home();
  if (params.has("tour")) Object.assign(globalThis, { tour: { sim: thaw, session, engine, menu, kept } }); // prettier-ignore

  /** What a happening is to the page, beside picture and sound. */
  const follow = (e: Happening): void => {
    const { world } = thaw;
    if (e.what === "brazier" || e.what === "guest" || e.what === "bird" || e.what === "spare") {
      if (e.what === "bird") hud.note("A glass bird. It flies on ahead.");
      if (e.what === "guest") hud.note("Thawed. They find their own way out.");
      if (e.what === "bird" && (mode === "calm" || mode === "trial")) collect(kept, world.run);
      if (mode === "hour" && e.what === "bird") collect(kept, world.run);
      keep();
    }
    if (e.what === "back" && world.run.runs && !world.run.gentle) hud.note("A quarter of a minute has gone."); // prettier-ignore
    if (e.what === "hard" || e.what === "hurt" || e.what === "lost") shake(0.8);
    else if (e.what === "roar" || e.what === "felled") shake(0.6);
    else if (e.what === "clash") shake(0.25);
    else if (e.what === "dawn") shake(2.5);
  };
  const shake = (strength: number): void => {
    if (kept.shake) eye.shake(strength);
  };
  const conclude = (out: boolean): void => {
    ended = true;
    halt();
    const { world } = thaw;
    const ending = endingOf(world.run, out);
    let outcome: Outcome | null = null;
    if (mode === "hour" && journey) {
      outcome = finish(kept, ending, world.run, journey.began);
      kept.run = null;
    }
    save(kept);
    sound.play(out ? "won" : "flood");
    frost.show(ending.spared ? ["crown", EPILOGUE[ending.id]] : [EPILOGUE[ending.id]], () => menu.ending(ending, outcome, world.run.falls)); // prettier-ignore
  };
  const timed = (): void => {
    ended = true;
    halt();
    const { steps } = thaw.world.run;
    const before = (mode === "climb" ? kept.climbs[climbed] : kept.trials[trial]) ?? 0;
    if (!before || steps < before) {
      if (mode === "climb") kept.climbs[climbed] = steps;
      else kept.trials[trial] = steps;
    }
    save(kept);
    menu.timed(mode as "climb" | "trial", mode === "climb" ? null : trial, steps, before);
  };
  /** Whether the hall has been left, or the hour is over. */
  const watch = (dt: number): void => {
    const { world } = thaw;
    if (ended || moving) return;
    if (mode === "hour" && !world.run.runs && world.left < 0) {
      if ((waited += dt) > 2.4) conclude(false);
      return;
    }
    if (world.left < 0) return;
    waited += dt;
    const t = world.hall.things[world.left]!;
    if (mode === "trial" || mode === "climb") {
      if (waited > THROUGH) timed();
    } else if (t.kind === "eskil") {
      eye.close = Math.min(1, waited / 2);
      if (waited > FREED) conclude(true);
    } else if (waited > THROUGH && t.spec.kind === "exit") {
      if (mode === "lesson") void travel(lessonWorld());
      else if (mode === "hour" && journey) {
        const next = journey.next()!;
        const pane = BEFORE[next.hall.id as PlanId];
        void travel(next, pane ? [pane] : []);
      } else void travel(new World(hallOf(t.spec.to as PlanId), world.run));
    }
  };
  const heard: Heard = { minute: 0, playing: false, duel: false, melting: false, cold: 0, fire: 0, wind: 0 }; // prettier-ignore
  return {
    controls: hands.read,
    update({ dt, time }) {
      const { world } = thaw;
      frost.update(dt);
      const playing = begun && !session.paused && !moving;
      const duel = world.against >= 0;
      hands.sync(playing, duel);
      if (moving) {
        world.eventCount = 0;
        sound.update(heard);
        return;
      }
      if (coach) {
        coach.element.hidden = !playing;
        if (playing) coach.update(dt);
      }
      for (let i = 0; i < world.eventCount; i++) {
        const e = world.events[i]!;
        scene.show(e);
        sound.play(e.what, e.n, Math.hypot(e.x - world.hero.x, e.y - world.hero.y));
        if (begun) follow(e);
      }
      world.eventCount = 0;
      if (playing) {
        hud.update(world, dt, mode === "trial" || mode === "climb" ? world.run.steps / 60 : null);
        hud.hint(coach ? null : words.next(world, hands.with));
        if ((since += dt) > 20) {
          since = 0;
          keep();
        }
        watch(dt);
      }
      heard.minute = world.minute;
      heard.playing = playing;
      heard.duel = duel && playing;
      heard.melting = playing && world.hero.state === "melt";
      heard.cold = 1 - world.run.warmth;
      const fire = world.hall.things[world.hearth];
      heard.fire = fire?.kind === "brazier" ? 1 / (1 + ((fire.x - world.hero.x) ** 2 + (fire.y - world.hero.y) ** 2) / 9) : 0; // prettier-ignore
      heard.wind = world.hall.id === "roofs" || world.hall.id === "aqueduct" || world.hall.id === "tower" ? 1 : world.hall.id === "gate" ? 0.5 : 0.1; // prettier-ignore
      sound.update(heard);
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time);
    },
    save: keep,
  };
}
