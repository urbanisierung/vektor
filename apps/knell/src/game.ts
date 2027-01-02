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
import "./play/knell.css";
import { createGround } from "./core/ground";
import { keepDay, keepRush, loadKept, saveKept, today } from "./core/keep";
import { BOARDS, type District, NAMES, VISITS } from "./core/map";
import { descend, type Ending, freshProgress, type Progress } from "./core/progress";
import { dayOf, rush, RUSH_DRAUGHTS, rushProgress } from "./core/rounds";
import type { KnellSim } from "./core/sim";
import { type Tone, TONES } from "./core/tuning";
import type { Happening, Setup } from "./core/world";
import { createEye } from "./play/eye";
import { createHands } from "./play/hands";
import { createHud } from "./play/hud";
import { createLesson, keyGroups, lessonSetup, type Stage } from "./play/learn";
import { createMenu, ENDINGS } from "./play/menu";
import { createSound, type Heard } from "./play/sound";
import { foundOf, offerOf, placeOf } from "./play/words";
import { createScene } from "./scene";
import { createStill } from "./still";

const ground = createGround();
/** Seconds that one lies there before the results of a rush or a day. */
const REST = 2.2;

const seed = (): number => Math.floor(Math.random() * 2 ** 31);
export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const knell = sim as KnellSim;
  if (still) return createStill(engine, knell);
  const params = new URLSearchParams(location.search);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const kept = loadKept();
  const sound = createSound();
  sound.volume(kept.sound, kept.music);
  session.paused = true;
  /** The founder at the title stands where the last one rests. */
  const idle = (): void => {
    const p = kept.founder ? structuredClone(kept.founder) : freshProgress();
    knell.begin({ mode: "story", seed: 1, progress: p });
  };
  idle();

  let begun = false;
  let ended = false;
  let what: "story" | "day" | "rush" | "lesson" = "story";
  let date = "";
  let waited = 0;
  /** The key that closed a page has to be let go before it means something again. */
  let deaf = false;
  let place = "";
  let district: District = "quays";
  let coach: Coach | null = null;
  let hear: ((e: Happening) => void) | null = null;

  const save = (): void => {
    if (what === "story" && begun) kept.founder = knell.world.p;
    saveKept(kept);
  };
  const go = (): void => {
    menu.close();
    hud.show(true);
    session.paused = false;
    deaf = true;
    (document.activeElement as HTMLElement | null)?.blur();
    hands.take();
  };
  const halt = (): void => {
    session.paused = true;
    hud.show(false);
    hands.release();
  };
  const unlearn = (): void => {
    coach?.destroy();
    coach = null;
    hear = null;
  };
  /** A world is there that has just begun. */
  const enter = (which: typeof what, setup: Setup): void => {
    what = which;
    knell.begin(setup);
    [begun, ended, waited, place] = [true, false, 0, ""];
    eye.home = false;
    eye.cut();
    scene.cut();
    while (hud.speaking) hud.next();
  };
  const story = (p: Progress): void => {
    unlearn();
    enter("story", { mode: "story", seed: seed(), progress: p });
    save();
    go();
  };
  const begin = (which: "day" | "rush"): void => {
    unlearn();
    if (which === "rush") {
      enter("rush", {
        mode: "rush",
        seed: seed(),
        progress: rushProgress(kept.voice),
        rounds: rush(),
      });
      knell.world.draughts = RUSH_DRAUGHTS;
    } else {
      date = today();
      const day = dayOf(date);
      enter("day", { mode: "day", seed: 7, progress: day.progress, rounds: day.rounds });
      knell.world.draughts = day.draughts;
    }
    go();
    hud.place(knell.world.rounds[0]!.title);
  };
  const leave = (): void => {
    unlearn();
    if (begun) save();
    halt();
    begun = false;
    what = "story";
    idle();
    eye.home = true;
    eye.cut();
    scene.cut();
    menu.home();
  };
  const learn = (): void => {
    if (begun) save();
    unlearn();
    const stage: Stage = {
      get world() {
        return knell.world;
      },
      get view() {
        return eye.yaw;
      },
      anew: () => enter("lesson", lessonSetup(kept.voice)),
    };
    stage.anew();
    const lesson = createLesson(root, stage, {
      play: () =>
        kept.founder && !kept.founder.ended
          ? story(kept.founder)
          : story(freshProgress(kept.voice)),
      leave,
    });
    ({ coach, hear } = lesson);
    go();
  };
  const rest = (): void => {
    if (session.paused || ended || !begun) return;
    save();
    halt();
    menu.pause(knell.world);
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
  const eye = createEye(engine, knell);
  const hud = createHud(root, engine, rest);
  const hands = createHands(root, canvas, eye, kept, rest);
  const menu = createMenu(root, kept, {
    descend: (voice, again) => {
      kept.voice = voice;
      const next = again && kept.founder ? descend(kept.founder) : freshProgress(voice);
      next.voice = voice;
      story(next);
    },
    proceed: () => story(kept.founder!),
    day: () => begin("day"),
    rush: () => begin("rush"),
    learn,
    keys: () => card.show(true),
    resume: go,
    leave,
    again: () => begin(what === "rush" ? "rush" : "day"),
    rise(to) {
      knell.world.rise(to);
      if (to) {
        eye.cut();
        scene.cut();
        place = "";
      }
      save();
      go();
    },
    choose(ending) {
      if (!ending) {
        knell.world.waitWithIt();
        go();
        return;
      }
      if (!knell.world.endWith(ending)) return;
      menu.close();
      finish(ending);
    },
    changed() {
      eye.calm = kept.still;
      sound.volume(kept.sound, kept.music);
      save();
    },
    pressed: (kind) => sound.button(kind),
  });
  const finish = (ending: Ending): void => {
    if (!kept.endings.includes(ending)) kept.endings.push(ending);
    kept.deepest = Math.max(kept.deepest, knell.world.p.descent);
    save();
    sound.ending(ending);
    hud.show(true);
    session.paused = false;
    root.classList.add("over");
    hud.speak("", ENDINGS[ending].pages, () => {
      root.classList.remove("over");
      const { p } = knell.world;
      halt();
      ended = true;
      menu.ended(ending, p);
    });
  };
  const scene = await createScene(engine, knell, Number(params.get("texels")) || undefined);
  eye.calm = kept.still;
  eye.cut();

  addEventListener("keydown", (e) => {
    const { code } = e;
    if (e.repeat || (e.target instanceof HTMLInputElement && code !== "Escape")) return;
    if (
      hud.speaking &&
      begun &&
      !session.paused &&
      ["KeyF", "Enter", "Space", "Escape", "KeyJ"].includes(code)
    ) {
      e.preventDefault();
      hud.next();
      return;
    }
    if (code !== "Escape" && code !== "KeyP") return;
    if (!menu.open) rest();
    else if (menu.back()) return;
    else if (knell.world.resting && begun) knellRise();
    else if (begun && !ended && !menu.firm) go();
  });
  const knellRise = (): void => {
    knell.world.rise();
    save();
    go();
  };
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") rest();
  });
  if (wantsLesson()) learn();
  else menu.home();

  const heard: Heard = {
    world: knell.world,
    playing: false,
    home: true,
    rightX: 1,
    rightZ: 0,
    district,
    high: false,
  };
  const happen = (e: Happening): void => {
    const { world } = knell;
    scene.show(e);
    sound.play(e, heard);
    hear?.(e);
    switch (e.what) {
      case "hurt":
        eye.shake(0.8 + e.n / 60);
        break;
      case "hit":
        eye.shake(0.2 + e.n * 0.22);
        break;
      case "still":
      case "clang":
      case "ward":
        eye.shake(0.55);
        break;
      case "knell":
        eye.shake(1.3);
        break;
      case "boom": {
        const far = Math.hypot(e.x - world.x, e.z - world.z);
        eye.shake(Math.min(1.6, Math.abs(e.n) * 0.8) * Math.min(1, 5 / (far + 1)));
        break;
      }
      case "hush":
      case "foedown":
        if (e.foe && what !== "lesson" && !kept.heard.includes(e.foe.kind)) {
          kept.heard.push(e.foe.kind);
          if (what === "story") hud.tell(`${e.foe.row.name}, in the notebook`, e.foe.row.says, 6);
          saveKept(kept);
        }
        break;
      case "bossup":
        eye.shake(0.4);
        if (what !== "story") hud.place(world.rounds[world.round]!.title);
        break;
      case "phase":
      case "bossdown":
        eye.shake(1.5);
        if (e.what === "bossdown" && what === "story") {
          hud.place("Still");
          const opens: Readonly<Record<string, string>> = {
            osmund: "His note is yours. The doors to the east and to the west were hung to it.",
            merrow: "The storm bell is yours. The great door wants two notes.",
            prime: "The hours are yours, the first and the last. The great door wants two notes.",
            cantor: "Behind the choir a door was hung to this one. It leads up.",
            ashlar: "The First Bell hangs still. It waits for you.",
          };
          hud.tell("A stilled bell gives its note", opens[e.id], 9);
          save();
        }
        break;
      case "lit":
        hud.tell("The cradle burns");
        break;
      case "rest":
        save();
        break;
      case "take": {
        const { title, says } = foundOf(e.id);
        hud.tell(title, says, 7);
        save();
        break;
      }
      case "name": {
        const n = NAMES.find((o) => o.id === e.id)!;
        hud.tell(n.name, n.says, 8);
        save();
        break;
      }
      case "bell":
        hud.tell(
          "Your own knell",
          e.n > 0 ? `${e.n} bronze, still warm.` : "It had kept nothing but the sound.",
        );
        break;
      case "read": {
        const b = BOARDS.find((o) => o.id === e.id)!;
        hud.speak(b.title, [b.says]);
        break;
      }
      case "talk":
        hud.speak("Pell", VISITS[Number(e.id)]!.says);
        break;
      case "shut":
        if (world.near?.no) hud.tell(world.near.no);
        break;
      case "door":
        hud.tell(
          e.n === 2
            ? "The wall gives way"
            : e.n === 1
              ? "It knows the note"
              : "Unbarred. A way back.",
        );
        save();
        break;
      case "fall":
        hud.place("The sound goes out");
        break;
      case "wake":
        eye.cut();
        scene.cut();
        place = "";
        save();
        break;
      default:
    }
  };
  let sat = 0;
  const parts: GameParts = {
    controls(out) {
      hands.read(out);
      // Whoever listens stands still.
      if (hud.speaking || knell.world.ending) {
        out.x = out.y = 0;
        deaf = true;
      }
      if (!deaf) return;
      if (out.buttons === 0 && !hud.speaking && !knell.world.ending) deaf = false;
      out.buttons = 0;
    },
    update({ dt, time }) {
      const { world } = knell;
      heard.world = world;
      heard.rightX = Math.cos(eye.yaw);
      heard.rightZ = -Math.sin(eye.yaw);
      heard.playing = begun && !session.paused;
      heard.home = !begun;
      heard.district = district;
      heard.high = world.y > 33;
      for (let i = 0; i < world.eventCount; i++) happen(world.events[i]!);
      world.eventCount = 0;
      const playing = begun && !session.paused;
      if (playing) {
        const r = ground.regionAt(world.x, world.z);
        if (r) ({ district } = r);
        const name = what === "story" && !world.boss ? placeOf(r) : null;
        if (name && name !== place) {
          place = name;
          hud.place(name);
        }
        if (world.resting && (sat += dt) > 0.7) {
          sat = 0;
          halt();
          menu.cradle(world);
        } else if (world.choosing) {
          halt();
          menu.choice(world);
        } else if (world.over && !ended && (waited += dt) > (world.won ? 0.6 : REST)) {
          ended = true;
          const rounds = world.won ? world.rounds.length : world.round;
          const seconds = world.clock / 60;
          const best = what === "day" ? keepDay(kept, date, world.won, rounds, seconds) : keepRush(kept, world.p.voice, world.won, rounds, seconds); // prettier-ignore
          saveKept(kept);
          halt();
          menu.results(what === "rush" ? "rush" : "day", world, best);
        }
        if (!world.resting) sat = 0;
      }
      // What the page above may have opened or closed.
      hands.sync(begun && !session.paused, dt);
      eye.update(dt, time, canvas.clientWidth / canvas.clientHeight);
      scene.update(dt, time);
      if (eye.close && !eye.home) scene.stage.founder.actor.hide();
      if (begun && !session.paused) {
        hud.update(world, dt, hands.with, scene.stage.bellOf);
        hands.offer(
          hud.speaking ? null : world.near ? offerOf(world, world.near).short : null,
          toneNames(world.p.hung),
        );
      }
      if (coach) {
        coach.element.hidden = !playing;
        if (playing) coach.update(dt);
      }
      sound.update(heard, dt);
    },
    save,
  };
  if (params.has("tour"))
    await openTour(parts, { sim: knell, session, engine, menu, eye, hud, kept });
  return parts;
}
/** `?tour`: the page plays itself by its own keys, as fast as it can. For `scripts/play.mjs`. */
async function openTour(
  parts: GameParts,
  all: { sim: KnellSim; session: Session; engine: Engine } & Record<string, unknown>,
): Promise<void> {
  const { Traveller, Pilot, SKILLS } = await import("./core/bot");
  const out = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  let time = 0;
  /** One sixtieth of a second, as the loop of the page has it. */
  const tick = (): void => {
    time += 1 / 60;
    if (!all.session.paused) {
      parts.controls(out);
      all.sim.setControls(out);
      all.sim.step();
    }
    parts.update({ dt: 1 / 60, time, engine: all.engine, sim: all.sim, cues: 0, drawn: true });
    if (Math.round(time * 60) % 256 === 0) all.engine.context.device.queue.submit([]);
  };
  Object.assign(globalThis, { tour: { ...all, tick, Traveller, Pilot, SKILLS } });
}
/** What the thumbs' two buttons for tones are called. */
const names: (string | null)[] = [null, null];
const toneNames = (hung: readonly (Tone | null)[]): readonly (string | null)[] => {
  for (let i = 0; i < 2; i++) names[i] = hung[i] ? TONES[hung[i]!].name : null;
  return names;
};
