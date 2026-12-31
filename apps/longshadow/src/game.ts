import { createDevices, type Engine } from "@vektor/engine";
import {
  type Coach,
  createKeysCard,
  createLook,
  Cue,
  CUE_STRIDE,
  type GameParts,
  type Session,
  type Sim,
  wantsLesson,
} from "@vektor/shell";
import {
  Act,
  Button,
  CommandKind,
  CueKind,
  Flag,
  flag,
  Hero,
  HeroBit,
  Hour,
  openValley,
  Place,
  type Valley,
  World,
} from "@vektor/longshadow-wasm";
import { buildLand } from "./land";
import { CROWD_BYTES } from "./people/crowd";
import { createPeople } from "./people";
import { buildPlaces } from "./places";
import { useStash } from "./places/kit";
import { createStash, openShelf } from "./places/kit/stash";
import { createEnding } from "./places/needle/ending";
import { createCamera } from "./play/camera";
import { createControls } from "./play/controls";
import { blankMoment, createFight, createSaveClock } from "./play/controls-state";
import { createHud } from "./play/hud";
import { keyLabel, nearestPlace, padLabel, titleEye, yawToNeedle } from "./play/loop";
import { createLesson, keyGroups, practise } from "./play/learn";
import { createMap } from "./play/map";
import { createMenu } from "./play/menu";
import { createSaves } from "./play/saves";
import { loadSettings, saveSettings } from "./play/settings";
import { createTouchControls, touch } from "./play/touch";
import { createSky } from "./sky";
import { createSound } from "./sound/sound";
import { macrotask, runInSteps, runNow, type Steps } from "./steps";
import { createStory, type Story } from "./story";
import { PAGES } from "./story/journal";
import { loadSurfaces } from "./surfaces";
import { VIEWS } from "./views";
import { buildWardens } from "./wardens";

/** Every part of the picture: `update` runs once per frame, after `sim.view`, and must not allocate. */
export interface Part {
  update(dt: number, time: number): void;
}

const loaded = (): void => document.getElementById("loading")?.remove();

/** The line on the loading picture, 0..1. */
function progress(share: number): void {
  const line = document.querySelector<HTMLElement>("#loading .bar i");
  if (line) line.style.transform = `scaleX(${share})`;
}

/** Milliseconds of building after which the page gets to breathe. */
const SLICE = 40;

/** True: a menu took the key, and the story must not. */
type Gate = (code: string) => boolean;
const deaf: Gate = () => true;
const STORY_KEYS = /^(Key[EJ]|Space|Enter|NumpadEnter|Escape|Arrow\w+|(Digit|Numpad)[1-4])$/;

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const valley = openValley(sim);
  // Listeners run in the order they are added: the keys that are down first, then the menus' say, then the story.
  const devices = createDevices();
  // While the world is built the story hears nothing.
  let gate: Gate | undefined = deaf;
  addEventListener("keydown", (e) => {
    if (STORY_KEYS.test(e.code) && gate?.(e.code)) e.stopImmediatePropagation();
  });
  const story = createStory(sim, valley, undefined, still);
  const params = new URLSearchParams(location.search);
  // Without a graphics card: `texels=128` paints the surfaces in seconds. Painted while the world is built.
  const painted = loadSurfaces(engine, Number(params.get("texels")) || undefined);
  // `?skip=land,people`: quick looks at one thing where a processor draws them.
  const skip = params.get("skip")?.split(",") ?? [];
  const parts: Part[] = [createSky(engine, sim)];
  const shelf = engine.context.quality.tier === "phone" ? await openShelf() : undefined;
  const stash = shelf && createStash(engine, shelf);
  if (stash) {
    useStash(engine, stash);
    parts.push(stash);
  }
  progress(0.3);
  function* build(): Steps<ReturnType<typeof createEnding>> {
    yield;
    if (!skip.includes("land")) parts.push(yield* buildLand(engine, sim, valley));
    progress(0.4);
    yield;
    if (!skip.includes("places"))
      parts.push(yield* buildPlaces(engine, sim, valley, (n) => progress(0.4 + 0.35 * n)));
    if (!skip.includes("people")) parts.push(createPeople(engine, sim, valley, story, still));
    progress(0.8);
    yield;
    // After the people: they start the frame's list of lights.
    const found = (n: number): void => progress(0.8 + 0.15 * n);
    parts.push(yield* buildWardens(engine, sim, valley, found));
    return createEnding(engine, sim, valley, story);
  }
  // A still is taken of the finished world: nobody watches it being built.
  let since = performance.now();
  const ending = still
    ? runNow(build())
    : await runInSteps(build(), async () => {
        if (performance.now() - since < SLICE) return;
        await macrotask();
        since = performance.now();
      });
  await stash?.ready(CROWD_BYTES);
  gate = undefined;
  // A speed test flies on its own: nobody steers, and the world goes on.
  const bench = params.has("bench")
    ? (await import("./bench")).createBench(engine, valley, params)
    : params.get("check") === "shade"
      ? (await import("./shade")).createShadeCheck(engine, sim, valley)
      : undefined;
  if (bench) session.paused = false;
  await painted;
  if (!still && !bench) {
    const free = params.has("free");
    const wired = play(engine, sim, session, valley, story, devices, parts, ending, free);
    gate = wired.gate;
    return wired.game;
  }

  // Stills and the speed test: no menu, no display, no sound.
  loaded();
  const camera = createCamera(engine.camera, valley);
  let yaw = 0;
  let pitch = 0;
  if (still) {
    // `look` turns the camera away from where she goes.
    yaw = (Number(params.get("look") ?? params.get("yaw") ?? 0) * Math.PI) / 180;
    pitch = (Number(params.get("pitch") ?? 0) * Math.PI) / 180;
  }
  // A still shows the land without anybody's words, unless it asks for them.
  const tells = !bench && ["talk", "note", "journal"].some((name) => params.has(name));
  let first = !still;
  return {
    bench: bench?.overlay,
    settle: async () => stash?.settle(),
    controls(out) {
      out.x = out.y = out.buttons = 0;
      out.yaw = camera.yaw;
      out.pitch = 0;
    },
    update({ dt, time, drawn }) {
      camera.update(sim.floats, yaw, pitch, dt);
      if (!session.paused) ending.update(engine.camera, dt);
      bench?.fly();
      for (const part of parts) part.update(dt, time);
      if (tells) story.update(session.paused ? 0 : dt, time);
      if (first && drawn) {
        first = false;
        reveal(engine);
      }
    },
  };
}

/** Takes the loading picture away once the first frame is on screen. */
function reveal(engine: Engine): void {
  requestAnimationFrame(() => void engine.context.device.queue.onSubmittedWorkDone().then(loaded));
}

/** Drops what the map keeps of a slot. */
const forget = (of: number): void => {
  try {
    localStorage.removeItem(`longshadow.pins.${of}`);
    localStorage.removeItem(`longshadow.visited.${of}`);
  } catch {
    // Without storage there is nothing to remove.
  }
};

/** The slot of the lesson: no save has it. */
const PRACTICE = -1;

/** The game as played: title, menus, map, display, sound and saves around the world. */
function play(
  engine: Engine,
  sim: Sim,
  session: Session,
  valley: Valley,
  story: Story,
  devices: ReturnType<typeof createDevices>,
  parts: Part[],
  ending: ReturnType<typeof createEnding>,
  free: boolean,
): { game: GameParts; gate: Gate } {
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  const settings = loadSettings();
  const saves = createSaves();
  const view = VIEWS["valley"]!;
  const flags = (i: number): boolean => flag(sim, i);

  /** A save slot is being played; false on the title. */
  let playing = false;
  let slot = 0;
  /** The lesson, in a game of its own that is not saved. */
  let coach: Coach | null = null;
  const seen = { map: false, journal: false };
  let played = 0;
  let wasRing = false;
  let polled = false;
  let frameDt = 0;
  let first = true;
  let wasCapturing = false;
  /** What the player touched last, for the use prompt. */
  let usedPad = false;
  let promptPad = false;
  let promptCode: string | number | undefined = "";
  let prompt = "";
  const ring = { open: false, aim: { x: 0, y: 0 } };
  /** The controls are neutral: a menu, the map or the story has them. */
  let neutral = false;
  /** The story took the Escape that would also pause. */
  let spent = false;
  let touchUse = 0;

  const hud = createHud(root);
  const look = createLook(
    canvas,
    (locked) => {
      if (!locked) pause();
    },
    1.2,
  );
  const controls = createControls(settings, look, devices);
  const touchControls = createTouchControls(
    root,
    () => pause(),
    () => openMap(),
  );
  /** What the touch buttons go by; filled once a frame. */
  const moment = blankMoment();
  const fight = createFight();
  const saveClock = createSaveClock();
  const map = createMap(root, valley);
  const mapBox = root.querySelector<HTMLElement>(".ls-map")!;
  const camera = createCamera(engine.camera, valley);
  const sound = createSound(valley, settings.volume);

  // Before the menu, which listens for Escape, too.
  const card = createKeysCard(root, {
    groups: () => keyGroups(settings),
    changed(open) {
      sync();
      if (!open && !busy()) lock();
    },
    learn: () => learn(),
  });
  const cardBox = root.querySelector<HTMLElement>(".coach-keys")!;

  const apply = (): void => {
    camera.options.fov = (settings.fov * Math.PI) / 180;
    camera.options.reduced = settings.reducedMotion;
    sound.setVolumes(settings.volume);
    root.style.setProperty("--text", String(settings.textScale));
  };

  const autosave = (): void => {
    if (!playing || coach) return;
    saveClock.saved();
    const f = sim.floats;
    let bells = 0;
    for (let h = Hour.six as number; h <= Hour.midnight; h++)
      bells += Number(flags(Flag.BELLS + h));
    const meta = {
      at: Date.now(),
      place: nearestPlace(f[Hero.pos]!, f[Hero.pos + 2]!),
      hour: sim.words[World.to]!,
      bells,
      played: Math.round(played),
    };
    if (!saves.write(slot, valley.save(), meta)) hud.notice("Could not save");
  };

  /** Hands the controls over or back. What is held then must be let go before it counts. */
  const steady = (): void => {
    const now = busy() || story.busy;
    if (now === neutral) return;
    neutral = now;
    controls.setMenu(now);
    wasRing = false;
    ring.open = false;
  };

  /** Stops or starts the world and the controls, after a menu or the map came or went. */
  const sync = (): void => {
    const open = busy();
    session.paused = open;
    steady();
    root.classList.toggle("in-menu", open);
    if (open && look.locked) look.unlock();
  };
  const busy = (): boolean => !playing || menu.isOpen || map.isOpen || card.open;

  function pause(): void {
    if (busy()) return;
    autosave();
    menu.pause();
    sync();
  }
  const lock = (): void => {
    // Refused without a click or key press: then the next click on the picture locks.
    if (!usedPad && !touchControls.shown) look.lock();
  };
  const resume = (): void => {
    menu.close();
    map.close();
    sync();
    lock();
  };
  function openMap(): void {
    if (!playing || map.isOpen) return;
    autosave();
    menu.close();
    const f = sim.floats;
    map.open({
      x: f[Hero.pos]!,
      z: f[Hero.pos + 2]!,
      yaw: camera.yaw,
      hour: sim.words[World.to]!,
      flags,
    });
    sync();
  }
  // Its own Close button.
  mapBox.addEventListener("click", () => {
    if (!map.isOpen && !menu.isOpen) resume();
  });

  /** Nothing said or open carries over into another game. */
  const hush = (): void => story.reset();

  const endLesson = (): void => {
    if (!coach) return;
    coach.destroy();
    coach = null;
    forget(PRACTICE);
  };
  const title = (): void => {
    endLesson();
    hush();
    playing = false;
    map.close();
    hud.show(false);
    menu.title();
    sync();
  };

  /** The world was changed from outside: take it in without telling of it. */
  const settle = (): void => {
    if (free) {
      for (let h = Hour.six as number; h <= Hour.midnight; h++)
        valley.command(CommandKind.setFlag, Flag.HOURS + h);
    }
    sim.step();
    sim.takeCues();
    sim.view(1);
  };

  const enter = (next: number, seconds: number): void => {
    playing = true;
    slot = next;
    spent = false;
    played = seconds;
    map.setSlot(slot);
    sound.reset();
    hud.reset();
    hud.show(true);
    fight.reset();
    saveClock.saved();
    look.yaw = yawToNeedle(sim.floats[Hero.pos]!, sim.floats[Hero.pos + 2]!);
    look.pitch = 0;
    resume();
  };

  const newGame = (next: number): void => {
    hush();
    saves.erase(next);
    forget(next);
    sim.solo(0, 1, Place.haverley);
    settle();
    enter(next, 0);
    autosave();
  };
  function learn(): void {
    autosave();
    endLesson();
    hush();
    sim.solo(0, 1, Place.haverley);
    practise(valley);
    settle();
    const given = {
      floats: sim.floats,
      words: sim.words,
      valley,
      view: () => look.yaw,
      face(yaw: number) {
        look.yaw = yaw;
        look.pitch = 0;
      },
      talking: () => story.busy,
      seen,
    };
    coach = createLesson(root, settings, given, controls.holds, {
      play() {
        title();
        const empty = saves.list().indexOf(null);
        if (empty < 0) menu.newGame();
        else newGame(empty);
      },
      leave: title,
    });
    enter(PRACTICE, 0);
  }

  const menu = createMenu(root, {
    settings,
    changed() {
      apply();
      saveSettings(settings);
    },
    reload() {
      saveSettings(settings);
      autosave();
      location.reload();
    },
    list: saves.list,
    latest: saves.latest,
    newGame,
    learn: () => learn(),
    keys: () => card.show(true),
    load(next) {
      const save = saves.read(next);
      if (!save) return false;
      hush();
      sim.solo(0, 1, save.meta.place);
      if (!valley.restore(save.bytes)) return false;
      settle();
      enter(next, save.meta.played);
      return true;
    },
    resume,
    openMap,
    quit() {
      autosave();
      sim.solo(0, 1, Place.haverley);
      title();
    },
    pages: PAGES,
    flags,
    hour: () => sim.words[World.to]!,
    lamp: () => sim.floats[Hero.lamp]! > 0,
  });

  /** Back out of whatever is open. */
  const cancel = (): void => {
    if (map.isOpen) resume();
    else menu.back();
  };

  canvas.addEventListener("click", () => {
    if (!busy()) look.lock();
  });
  const gesture = (): void => sound.resume();
  addEventListener(
    "pointerdown",
    () => {
      usedPad = false;
      gesture();
    },
    { capture: true },
  );
  const pressedKey = (): void => {
    usedPad = false;
    gesture();
  };
  // After the story's listener: an Escape that it consumed does not also pause.
  addEventListener("keydown", (e) => {
    pressedKey();
    if (e.code === "Escape") spent = e.defaultPrevented;
  });
  addEventListener("pagehide", autosave);
  // iOS may drop a page that is left: save, and wait for her to come back.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    if (busy()) autosave();
    else pause();
  });
  apply();
  title();
  if (wantsLesson()) learn();

  const poll = (dt: number): void => {
    touchControls.read();
    controls.poll(dt);
    polled = true;
  };

  /** Keys and buttons that open and close things. */
  const actions = (): void => {
    const paused = controls.taken("pause");
    const onMap = controls.taken("map");
    const journal = controls.taken("journal");
    const eaten = spent && devices.keys.has("Escape");
    spent &&= eaten;
    // The key that was just bound, or that cancelled, does nothing else.
    const captured = wasCapturing || menu.capturing;
    wasCapturing = menu.capturing;
    if (captured) return;
    if (card.open) return;
    if (!playing) {
      if (paused) menu.back();
    } else if (!busy()) {
      if (paused && !eaten) pause();
      else if (onMap) openMap();
      // The story reads keyboard J itself.
      else if (journal && !devices.keys.has("KeyJ")) story.journal();
    } else if (paused || (map.isOpen && onMap) || (menu.isOpen && journal)) cancel();
  };

  const turnLight = (): void => {
    const digit = controls.takeHourKey();
    if (digit >= 0 && flags(Flag.HOURS + digit)) valley.command(CommandKind.turnTo, digit);
    const held = controls.hourHeld;
    // Read before the display closes the ring and forgets.
    if (wasRing && !held && digit < 0) {
      const picked = hud.picked();
      if (picked >= 0) valley.command(CommandKind.turnTo, picked);
    }
    wasRing = held;
    const tapped = touch.hourPick;
    touch.hourPick = -1;
    if (tapped === 0 || (tapped > 0 && flags(Flag.HOURS + tapped)))
      valley.command(CommandKind.turnTo, tapped);
    ring.open = held;
    ring.aim.x = controls.hourAim.x;
    // The controls count up, the display down.
    ring.aim.y = -controls.hourAim.y;
  };

  /** `use` that the story does not hear by itself: another key, another pad button or a finger. */
  const tellStory = (pad: Gamepad | null): void => {
    const tapped = touch.buttons & Button.use;
    const finger = tapped !== 0 && touchUse === 0;
    touchUse = tapped;
    // It reads E and X, and A while somebody speaks.
    const heard =
      devices.keys.has("KeyE") ||
      pad?.buttons[2]?.pressed ||
      (story.busy && pad?.buttons[0]?.pressed);
    if (!(controls.taken("use") && !heard) && !finger) return;
    if (story.busy) story.next();
    else story.use();
  };

  const promptText = (): string => {
    if (touchControls.shown) return "Use";
    const code = usedPad ? settings.pad.use[0] : settings.bindings.use[0];
    if (code !== promptCode || usedPad !== promptPad) {
      promptCode = code;
      promptPad = usedPad;
      prompt = usedPad ? padLabel(code as number) : keyLabel(code as string);
    }
    return prompt;
  };

  const owns = (): boolean => {
    for (let h = Hour.six as number; h <= Hour.midnight; h++)
      if (flags(Flag.HOURS + h)) return true;
    return false;
  };
  const fillMoment = (): void => {
    const f = sim.floats;
    moment.use = f[Hero.use]!;
    moment.near = story.near;
    moment.lamp = flags(Flag.TOOLS);
    moment.parasol = flags(Flag.TOOLS + 1);
    moment.striker = flags(Flag.TOOLS + 2);
    moment.hour = owns();
    moment.act = f[Hero.act]!;
    moment.fight = fight.on;
    moment.locked = f[Hero.lock]! >= 0;
    moment.spent = (f[Hero.bits]! & HeroBit.spent) !== 0;
    moment.talking = story.busy;
  };

  const game: GameParts = {
    save: autosave,
    controls(out) {
      steady();
      poll(frameDt);
      controls.read(out);
      // Locked on to somebody, the camera leads.
      out.yaw = camera.yaw;
    },
    update({ dt, time, cues, drawn }) {
      frameDt = dt;
      if (!polled) poll(dt);
      polled = false;
      const pad = devices.gamepad();
      if (pad) {
        for (let i = 0; i < pad.buttons.length; i++) if (pad.buttons[i]!.pressed) usedPad = true;
      }
      actions();
      if (!busy()) {
        played += dt;
        tellStory(pad);
        steady();
        if (!story.busy) turnLight();
        map.walk(sim.floats[Hero.pos]!, sim.floats[Hero.pos + 2]!);
        fight.step(sim.floats, dt);
        const act = sim.floats[Hero.act]!;
        const safe = (sim.floats[Hero.bits]! & HeroBit.safe) !== 0;
        if (saveClock.step(dt, fight.on, act !== Act.down && (safe || act === Act.ground)))
          autosave();
      }
      if (playing) {
        for (let i = 0; i < cues; i++) {
          const kind = sim.cues[i * CUE_STRIDE + Cue.kind];
          if (kind === CueKind.flag || kind === CueKind.turn || kind === CueKind.wake) {
            autosave();
            break;
          }
        }
        camera.update(sim.floats, look.yaw, look.pitch, dt);
        // After a lock the view stays where it was.
        if (sim.floats[Hero.lock]! >= 0) look.yaw = camera.yaw;
        // The last sequence keeps its picture behind the menu too, and nothing lies over it but what is said.
        hud.show(!ending.update(engine.camera, session.paused ? 0 : dt));
        hud.useKey(promptText());
        const quiet = story.busy || story.near !== "";
        hud.update(sim, engine.camera, dt, cues, ring, settings.reducedMotion, quiet);
      } else {
        const { position, target } = engine.camera;
        titleEye(position, view.eye, view.at, time, settings.reducedMotion);
        target.set(view.at);
        engine.camera.roll = 0;
        engine.camera.fov = camera.options.fov;
      }
      sound.update(sim, engine.camera, cues, dt, playing && session.paused);
      for (const part of parts) part.update(dt, time);
      story.muted = menu.isOpen || map.isOpen || card.open;
      if (playing) story.update(session.paused ? 0 : dt, time);
      steady();
      if (coach) {
        seen.map ||= map.isOpen;
        seen.journal ||= menu.reads || story.writing;
        // A talk, and the journal need the room.
        coach.element.hidden = busy() || story.busy || story.writing;
        if (!coach.element.hidden) coach.update(dt);
      }
      fillMoment();
      touchControls.sync(pad, moment, dt);
      // Last: a press here may change the world.
      if (card.open) menu.tick(pad, cardBox, () => card.show(false));
      else if (menu.isOpen) menu.tick(pad, root.querySelector(".ls-menu"), cancel);
      else menu.tick(pad, map.isOpen ? mapBox : null, cancel);
      if (first && drawn) {
        first = false;
        reveal(engine);
      }
    },
  };
  const gate: Gate = () => {
    if (!busy()) return false;
    pressedKey();
    return true;
  };
  return { game, gate };
}
