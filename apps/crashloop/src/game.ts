/** Joins the building, the player, the cluster, the story and the screens. Who may act is decided here. */
import "./ui.css";
import "./game.css";
import { createDevices, type Engine, isPhone } from "@vektor/engine";
import type { Place, Prop, TerminalId } from "@vektor/incidents";
import {
  type Coach,
  coarsen,
  createKeysCard,
  createLook,
  wantsLesson,
  type GameParts,
  type Session,
  type Sim,
} from "@vektor/shell";
import { createStands, pagesAt, standOf } from "./book/stands";
import { type Building, createBuilding } from "./building/building";
import type { Mood } from "./building/mood";
import { ahead, type Area, type AreaId, PLACE_PLAN, spotOf, type V3 } from "./building/plan";
import { startCluster } from "./cluster/client";
import { el } from "./dom";
import { createMachines } from "./machines";
import { createMenu } from "./menu";
import { createHud } from "./play/hud";
import { createLabel } from "./play/label";
import { createLesson, keyGroups, SHOWS_PODS } from "./play/learn";
import { createPad, turnLook } from "./play/pad";
import { rayThrough, watchTaps } from "./play/tap";
import { createTouch, drag, fovFor } from "./play/touch";
import { areaAt, type Thing, thingAt } from "./play/things";
import { startProps } from "./props/client";
import { closer, presentIn } from "./props/present";
import { type Action, actionOf, keyName, loadSettings, saveSettings } from "./settings";
import { createSound, type SoundState } from "./sound/sound";
import type { LessonStep } from "./story/ui/lesson";
import { loadContent, problemOf, problemsOf } from "./story/content";
import { whoGrants } from "./story/forbidden";
import { load, store } from "./story/store";
import { createOverlay } from "./terminal/overlay";
import { createScreens } from "./terminal/screens";
import { Glide, stationAt } from "./terminal/stations";
import { readControls } from "./walk/controls";
import { createFeel } from "./walk/feel";
import { Walk, type WalkSim } from "./walk/walk";

const MOUSE = 0.0022;
/** Metres and radians after which somebody has learned to walk, to run and to look around. */
const LEARNED = { walk: 1, run: 4, look: 1.5 } as const;

/** Milliseconds a tapped machine keeps its label. */
const PINNED = 6000;
/** Cosine between a tap and a screen: the crosshair's own is wider than a finger means. */
const TAPPED = 0.9;

/** Puts the camera at the player's eye. The look comes straight from the mouse, without the wait for a tick. */
function eyes({ camera }: Engine, sim: Sim): (yaw: number, pitch: number) => void {
  camera.fov = 1.2;
  camera.near = 0.05;
  return (yaw, pitch) => {
    const { floats } = sim;
    const flat = Math.cos(pitch);
    camera.position[0] = floats[Walk.pos]!;
    camera.position[1] = floats[Walk.eye]!;
    camera.position[2] = floats[Walk.pos + 2]!;
    camera.target[0] = camera.position[0]! - Math.sin(yaw) * flat;
    camera.target[1] = camera.position[1]! + Math.sin(pitch);
    camera.target[2] = camera.position[2]! - Math.cos(yaw) * flat;
    camera.roll = 0;
  };
}

/** Doors, lamps and screens for where the player stands: call the result once per frame. */
function liven(building: Building, { floats }: Sim): (dt: number) => void {
  return (dt) => building.update(dt, floats[0]!, floats[1]!, floats[2]!);
}

/** For stills: a cluster in this thread, broken as `?fault=` says. */
async function createStill(engine: Engine, sim: Sim): Promise<GameParts> {
  const { createBrokenCluster } = await import("./machines/faults");
  const params = new URLSearchParams(location.search);
  const building = createBuilding(engine, sim.solids, (sim as WalkSim).passable, {
    only: params.get("only") as AreaId | null,
    ...(params.has("tex") && { texels: Number(params.get("tex")) }),
  });
  if (params.has("alarm")) building.ring(1e9);
  building.mood = (params.get("mood") as Mood | null) ?? "day";
  const live = liven(building, sim);
  const cluster = await createBrokenCluster(params.get("fault") ?? "none");
  const machines = createMachines(engine, cluster);
  createScreens(engine);
  createStands(engine).show(new Set(PLACE_PLAN.map((p) => p.id)));
  const props = params.has("bare")
    ? null
    : (await import("./props/still")).createStillProps(engine, params.get("only"));
  const gaze = [0, 0, 0];
  const follow = eyes(engine, sim);
  let owed = 0;
  return {
    controls() {},
    update({ dt }) {
      // The camera of the still, from the frame before; the player's own comes next.
      const { position, target } = engine.camera;
      for (let i = 0; i < 3; i++) gaze[i] = target[i]! - position[i]!;
      props?.update(dt, position, gaze);
      follow(sim.floats[Walk.yaw]!, sim.floats[Walk.pitch]!);
      live(dt);
      for (owed += dt; owed >= 1; owed--) void cluster.run(1);
      machines.update(dt);
    },
  };
}

export async function create(
  engine: Engine,
  sim: Sim,
  session: Session,
  still: boolean,
): Promise<GameParts> {
  const phone = engine.context.quality.tier === "phone";
  coarsen(phone);
  if (still) return createStill(engine, sim);
  // Its worker makes them while the building and the cluster start.
  const props = startProps(engine);
  const building = createBuilding(engine, sim.solids, (sim as WalkSim).passable);
  const live = liven(building, sim);
  const example = new URLSearchParams(location.search).has("example");
  const content = loadContent(example);
  const stored = load();
  const cluster = startCluster({
    example,
    later: isPhone(),
    ...(stored.story && { save: stored.story }),
  });
  await cluster.ready;
  const machines = createMachines(engine, cluster);
  (sim as WalkSim).obstacles = machines;
  const stands = createStands(engine);
  // Before the first frame, all meshes get one buffer of the right size. Later it would grow, and a phone
  // had to hold two.
  if (phone) await props.made;
  const { camera } = engine;
  const follow = eyes(engine, sim);
  const feel = createFeel(sim.solids, (sim as WalkSim).passable);
  const root = document.getElementById("hud")!;
  const canvas = document.getElementById("view")!;
  // Before the devices: its keys are nobody else's.
  const card = createKeysCard(root, {
    groups: () => keyGroups(settings),
    changed: (open) => reads(open),
    learn: () => learnToPlay(),
  });
  const devices = createDevices();
  const pad = createPad();
  // First of all in the HUD, so that everything else lies over it.
  const touch = createTouch(root, {
    use: () => !paused && act("use"),
    phone: () => act("phone"),
    book: () => act("book"),
    map: () => act("map"),
    menu: () => act("pause"),
  });
  const glide = new Glide();
  const sound = createSound();
  const settings = loadSettings();
  const dot = el("div", "dot");
  const label = createLabel();
  root.append(dot, label.element);
  root.classList.add("in-menu");
  let paused = true;
  /** At a terminal, or on the way to it. */
  let atScreen = false;

  // --- the mouse: it looks around only when nothing else needs it ----------------------------------
  const busy = (): boolean => atScreen || hud.side !== null || hud.dialog !== null;
  /** The first movement after the mouse is caught is its way from the button to the middle: not a look. */
  let jump = false;
  document.addEventListener(
    "mousemove",
    (e) => {
      if (jump) e.stopImmediatePropagation();
      jump = false;
    },
    { capture: true },
  );
  const look = createLook(canvas, (locked) => {
    jump = locked;
    if (!locked && !paused && !busy()) pause(true);
  });
  look.yaw = spotOf("desk", "start").yaw;
  const grab = (): void => {
    // When the browser refuses, a click does it.
    if (!paused && !busy() && !touch.on) look.lock();
  };
  const pause = (value: boolean): void => {
    paused = session.paused = value;
    root.classList.toggle("in-menu", value);
    cluster.pause(value);
    sound.pause(value);
    if (value) menu.show();
    else {
      menu.hide();
      if (atScreen) overlay.focus();
      else grab();
    }
  };

  /** The page of keys is open: the building waits, without the menu. */
  const reads = (open: boolean): void => {
    if (menu.open) return;
    paused = session.paused = open;
    cluster.pause(open);
    sound.pause(open);
    if (open) look.unlock();
    // The page lets go of the keys right after this.
    else if (atScreen) queueMicrotask(() => overlay.focus());
    else grab();
  };

  // --- the lesson ----------------------------------------------------------------------------------
  let coach: Coach | null = null;
  const did = new Set<LessonStep>();
  const endLesson = (): void => {
    coach?.destroy();
    coach = null;
    root.classList.remove("learning");
  };
  const learnToPlay = (): void => {
    endLesson();
    while (hud.close());
    leave();
    const start = spotOf("desk", "start");
    (sim as WalkSim).place(start);
    look.yaw = start.yaw;
    look.pitch = 0;
    root.classList.add("learning");
    const given = {
      floats: sim.floats,
      yaw: () => look.yaw,
      get screen() {
        return atScreen;
      },
      get side() {
        return hud.side;
      },
      get dialog() {
        return hud.dialog;
      },
      did,
    };
    const holds = (action: Action): boolean =>
      settings.bindings[action].some((code) => devices.keys.has(code));
    coach = createLesson(root, settings, given, holds, {
      play() {
        endLesson();
        // Its first minutes in one line would say the same again.
        hud.skipLesson();
      },
      leave() {
        endLesson();
        pause(true);
      },
    });
    pause(false);
  };

  const hud = createHud(root, content, cluster, sound, stored, {
    free(mouse) {
      overlay.fit();
      if (mouse) look.unlock();
      else if (atScreen) overlay.focus();
      else grab();
    },
    finished: () => leave(),
    did: (step) => did.add(step),
    copied(command) {
      if (!touch.on || !overlay.open) return;
      if (!overlay.type(command)) hud.quest.say("Copied. Paste puts it in.");
      // Beside the terminal there is no room on a phone.
      if (innerWidth < 800) hud.close();
    },
    changed(view) {
      rights.clear();
      for (const right of view.save.badges) rights.add(right);
      overlay.note(view.phase === "broken" ? (problemOf(content, view)?.alert ?? "") : "");
      const has = new Set(hud.book.pages);
      stands.show(
        new Set(
          PLACE_PLAN.map((p) => p.id).filter((id) => pagesAt(content, id, view, has).length > 0),
        ),
      );
      props.show(presentIn(view, content.incidents, problemsOf));
      menu.stuck(view.phase === "broken");
    },
  });

  // --- terminals -----------------------------------------------------------------------------------
  /** Problems in which the player was told whom to ask. */
  const told = new Set<string>();
  const forbidden = (): void => {
    const { view } = hud;
    if (view?.phase !== "broken") return;
    const problem = problemOf(content, view);
    const who = whoGrants(problem, view.talks);
    if (!problem || !who || told.has(problem.id)) return;
    told.add(problem.id);
    const name = content.characters.get(who)?.name.split(" ")[0] ?? who;
    const where = touch.on ? "On the phone." : "On the phone (F2).";
    hud.quest.say(`Forbidden. ${name} can change that. ${where}`);
  };
  const leave = (): void => {
    if (!atScreen) return;
    atScreen = false;
    overlay.hide();
    root.classList.remove("at-screen");
    glide.back();
    sound.play("terminal-off");
    hud.did("leave");
    grab();
  };
  const overlay = createOverlay(root, cluster, {
    touch: () => root.classList.contains("touching"),
    leave,
    book: () => hud.toggle("book"),
    phone: () => hud.toggle("phone"),
    written: (id: TerminalId) => screens.written(id),
    ran(_, line) {
      heard.kubectl++;
      if (SHOWS_PODS.test(line)) hud.did("pods");
    },
    forbidden,
  });
  const screens = createScreens(engine, overlay.rows);

  // --- the menu lies over everything ---------------------------------------------------------------
  const apply = (): void => {
    look.sensitivity = MOUSE * settings.sensitivity;
    look.invert = settings.invertY;
    root.style.setProperty("--text", `${settings.textSize}px`);
    root.classList.toggle("calm", settings.calm);
    overlay.size(settings.terminalSize);
    sound.volume(settings.volume);
  };
  const menu = createMenu(root, {
    play: () => pause(false),
    learn: () => learnToPlay(),
    keys: () => card.show(true),
    settings,
    changed(now) {
      saveSettings(now);
      apply();
    },
    again() {
      cluster.deed({ type: "reset" });
      pause(false);
    },
    reset() {
      erased = true;
      store(null);
      // What was saved meanwhile goes, too.
      setTimeout(() => {
        store(null);
        location.reload();
      }, 900);
    },
  });
  apply();
  cluster.pause(true);

  // --- the phone is put away: iOS may drop the page ------------------------------------------------
  /** The progress was deleted: nothing brings it back. */
  let erased = false;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    if (!paused && touch.on) pause(true);
    if (!erased) hud.save();
  });

  // --- things to use -------------------------------------------------------------------------------
  const key = (action: Action): string =>
    touch.on && action === "use" ? "Use" : keyName(settings.bindings[action][0] ?? "");
  const { rights, states } = building.doors;
  const things: Thing[] = [
    ...states.flatMap(({ opening: { at, needs } }): Thing[] =>
      needs
        ? [
            {
              at: [at[0], at[1] + 1.4, at[2]],
              prompt: () => (rights.has(needs) ? null : `${key("use")}  ask Bob for the badge`),
              use: () => hud.knock(needs),
            },
          ]
        : [],
    ),
    {
      at: ahead(spotOf("noc", "board"), 1.5),
      prompt: () => `${key("use")}  look at the incident board`,
      use: () => hud.open("board"),
    },
    ...PLACE_PLAN.map(({ id }): Thing => {
      const here = (): string[] => pagesAt(content, id, hud.view, new Set(hud.book.pages));
      return {
        at: standOf(id),
        prompt() {
          const { length } = here();
          if (length === 0) return null;
          return `${key("use")}  take ${length === 1 ? "a handbook page" : `${length} handbook pages`}`;
        },
        use: () => hud.take(here()),
      };
    }),
  ];
  let station: ReturnType<typeof stationAt> = null;
  const gaze = [0, 0, 0];
  let sinceLabel = 0;
  let thing: Thing | null = null;
  /** The prop in view, when nothing else is there to use. */
  let prop: Prop | null = null;

  const sit = (at: NonNullable<typeof station>): void => {
    atScreen = true;
    // A finger may sit down where the crosshair does not look.
    station = at;
    glide.to(at);
    look.unlock();
    sound.play("terminal-on");
    if (at.id === "laptop") hud.did("laptop");
  };
  const examine = (found: Prop): void => {
    hud.quest.say(closer(found));
    cluster.deed({ type: "find", prop: found.id });
  };

  const act = (action: Action | "back"): void => {
    switch (action) {
      case "use":
        if (busy()) return;
        if (station) sit(station);
        else if (thing) thing.use();
        else if (prop) examine(prop);
        return;
      case "phone":
      case "book":
        if (!hud.dialog) hud.toggle(action);
        return;
      case "map": {
        if (hud.dialog === "map") return void hud.close();
        const { floats } = sim;
        const [x, y, z] = [floats[Walk.pos]!, floats[Walk.pos + 1]!, floats[Walk.pos + 2]!];
        return hud.open("map", { x, y, z, yaw: look.yaw });
      }
      case "hint":
        return hud.hint();
      case "back":
      case "pause":
        if (hud.close()) return;
        if (atScreen) return leave();
        if (action === "pause") pause(true);
    }
  };

  // --- a finger on something in the world ----------------------------------------------------------
  const ray = [0, 0, 0];
  /** Until when the label stays at what was tapped. */
  let pinned = 0;
  const unpin = (): void => {
    pinned = 0;
    label.at(0, null);
    label.show(null);
  };
  const tapped = (x: number, y: number): void => {
    const { position, target, fov } = camera;
    rayThrough(x, y, canvas.clientWidth, canvas.clientHeight, fov, position, target, ray);
    const yaw = Math.atan2(-ray[0]!, -ray[2]!);
    const pitch = Math.asin(ray[1]!);
    const screen = stationAt(position, yaw, pitch);
    if (screen) {
      const way = screen.screen.map((v, i) => v - position[i]!);
      const along = way.reduce((sum, v, i) => sum + v * ray[i]!, 0);
      if (along / Math.hypot(...way) > TAPPED) return sit(screen);
    }
    const found = thingAt(position, yaw, pitch, things);
    if (found) return found.use();
    const seen = props.inspect(position, ray)?.prop;
    if (seen) return examine(seen);
    const info = machines.inspect(position, ray);
    if (!info) return unpin();
    pinned = performance.now() + PINNED;
    label.at(x, y);
    label.show(info);
  };
  watchTaps(
    window,
    (on) =>
      touch.on &&
      !paused &&
      !busy() &&
      on instanceof Element &&
      (on === canvas || on.matches(".pad-move, .pad-look")),
    tapped,
  );

  canvas.addEventListener("click", () => {
    // Beside an open panel: back to walking.
    if (!paused && !atScreen && !hud.dialog && hud.side) hud.close();
    else grab();
  });
  addEventListener(
    "keydown",
    (e) => {
      if (paused) return;
      // Also from a terminal, where letters are letters.
      const tab = e.code === "F3" ? "book" : e.code === "F2" ? "phone" : null;
      if (!tab) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat && !hud.dialog) hud.toggle(tab);
    },
    { capture: true },
  );
  addEventListener("keydown", (e) => {
    if (paused) return;
    const typing = e.target instanceof Element && e.target.closest("input, textarea");
    if (e.code === "Escape") {
      // A terminal wants it twice, and counts itself.
      if (typing && overlay.open && e.target instanceof Element && e.target.closest(".machine"))
        return;
      e.preventDefault();
      return act("pause");
    }
    if (typing || overlay.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Space" || e.code.startsWith("Arrow")) if (!busy()) e.preventDefault();
    if (e.repeat) return;
    if (e.code === "KeyX") hud.skipLesson();
    const action = actionOf(e.code, settings.bindings);
    if (!action || action === "forward" || action === "jump") return;
    // Or the search field and the terminal start with this letter.
    if (action === "use" || action === "book" || action === "phone") e.preventDefault();
    act(action);
  });

  // --- once per frame ------------------------------------------------------------------------------
  const heard: SoundState = {
    place: null,
    metres: 0,
    speed: 0,
    crouched: false,
    alarm: false,
    kubectl: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
  };
  const learned = { walk: 0, run: 0, look: 0, yaw: look.yaw, metres: 0 };
  let area: Area | null = null;
  const arrive = (now: Area): void => {
    area = now;
    if (PLACE_PLAN.some((p) => p.id === now.id))
      cluster.deed({ type: "visit", place: now.id as Place });
  };
  const learn = (): void => {
    const walked = heard.metres - learned.metres;
    learned.metres = heard.metres;
    learned.look += Math.abs(look.yaw - learned.yaw);
    learned.yaw = look.yaw;
    if (walked > 0) {
      learned.walk += walked;
      if (heard.speed > 4) learned.run += walked;
    }
    if (learned.walk > LEARNED.walk) hud.did("walk");
    if (learned.run > LEARNED.run) hud.did("run");
    if (learned.look > LEARNED.look) hud.did("look");
  };

  let wasAlarm = false;
  // For `scripts/errand.mjs`, which has no time to walk.
  if (new URLSearchParams(location.search).has("drive")) {
    const { placeProps } = await import("./props/make");
    Object.assign(globalThis, {
      drive: {
        stand(at: V3, yaw: number, pitch: number) {
          (sim as WalkSim).place({ at, yaw });
          look.yaw = yaw;
          look.pitch = pitch;
        },
        things,
        placed: placeProps(),
        states,
        seen: () => prop?.id,
      },
    });
  }
  if (wantsLesson()) learnToPlay();
  return {
    save: () => hud.save(),
    controls: (out) =>
      readControls(devices, look, !busy(), out, settings.bindings, pad.read(), touch.pad),
    update({ dt }) {
      const gamepad = pad.read();
      if (gamepad) {
        const pressed = pad.pressed();
        for (let i = 0; i < pressed.length; i++) {
          if (!paused) act(pressed[i]!);
          else if (pressed[i] === "pause") pause(false);
        }
        if (!paused && !busy()) turnLook(look, gamepad, dt, settings);
      }
      if (!paused && !busy()) drag(look, touch.pad);
      else touch.pad.lookX = touch.pad.lookY = 0;
      camera.fov = fovFor(canvas.clientWidth / canvas.clientHeight, touch.on);
      follow(look.yaw, look.pitch);
      live(dt);
      const { floats } = sim;
      const { position, target } = camera;
      camera.roll = feel.apply(dt, floats, look.yaw, look.pitch, position, target, settings.calm);
      if (!atScreen) {
        station = stationAt(camera.position, look.yaw, look.pitch);
        thing = station ? null : thingAt(camera.position, look.yaw, look.pitch, things);
      }
      heard.x = camera.position[0]!;
      heard.y = floats[Walk.pos + 1]!;
      heard.z = camera.position[2]!;
      heard.yaw = look.yaw;
      heard.metres = floats[Walk.bob]!;
      heard.speed = floats[Walk.speed]!;
      heard.crouched = floats[Walk.crouched]! > 0.5;
      heard.alarm = hud.view?.phase === "broken";
      const now = areaAt(heard.x, heard.y + 0.5, heard.z);
      if (now && now !== area) arrive(now);
      heard.place = area?.id ?? null;
      sound.update(dt, heard);
      if (!paused) learn();

      glide.update(dt, camera.position, camera.target);
      if (atScreen && glide.there && !overlay.open && station) {
        overlay.show(station.id);
        root.classList.add("at-screen");
      }
      overlay.progress(cluster.progress);
      // On a phone nothing is fetched yet while this is 0.
      menu.loading(isPhone() && cluster.progress === 0 ? 1 : cluster.progress);
      screens.update(dt);
      live(dt);
      for (let i = 0; i < 3; i++) gaze[i] = camera.target[i]! - camera.position[i]!;
      props.update(dt, camera.position, gaze);
      if (heard.alarm && !wasAlarm) building.ring(20);
      wasAlarm = heard.alarm;
      machines.update(dt);

      if (coach) {
        // A dialog, or a panel on a phone, has the screen for itself.
        coach.element.hidden = paused || hud.dialog !== null || (touch.on && hud.side !== null);
        if (!paused) coach.update(dt);
      }

      const idle = paused || busy();
      dot.hidden = idle;
      if (pinned && (idle || performance.now() > pinned)) unpin();
      sinceLabel += dt;
      if (idle || station || thing) {
        if (!pinned) label.show(null);
        prop = null;
      } else if (sinceLabel > 0.12) {
        // Reading a label takes a moment anyway, and every one makes some objects.
        sinceLabel = 0;
        prop = props.inspect(camera.position, gaze)?.prop ?? null;
        if (!pinned) label.show(machines.inspect(camera.position, gaze));
      }
      if (idle) hud.quest.prompt("");
      else if (station) hud.quest.prompt(`${key("use")}  use the terminal`);
      else if (thing) hud.quest.prompt(thing.prompt() ?? "");
      else if (prop) hud.quest.prompt(`${key("use")}  look closer`);
      else hud.quest.prompt(look.locked || gamepad || touch.on ? "" : "Click  to look around");
      const useful = !!(station || thing || prop);
      touch.sync(idle, gamepad, useful, hud.phone.unread > 0);
    },
  };
}
