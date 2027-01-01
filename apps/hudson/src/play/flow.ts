/** Everything around the flight, put together: controls, display, menu, map, sights and sound. */
import type { Camera } from "@vektor/engine";
import { createDevices, isPhone } from "@vektor/engine";
import {
  Aircraft,
  Button,
  CueKind,
  type City,
  Flag,
  openPilot,
  options,
  Plane,
  TASKS,
  TaskState,
  toControls,
  World,
} from "@vektor/hudson-wasm";
import {
  type Controls,
  createKeysCard,
  CUE_STRIDE,
  type Session,
  type Sim,
  wantsLesson,
} from "@vektor/shell";
import { createSound } from "../sound/sound";
import { heavens, settle, turnTo, type Weather } from "../weather";
import type { Views } from "../aircraft/camera";
import { type Craft, lampsLit } from "../aircraft/craft";
import { type Coach, createCoach } from "../school/coach";
import { createAids } from "../school/aids";
import { fieldOf, placeOn, schoolIn } from "../school/fields";
import { windOf } from "../school/lesson";
import { LESSONS } from "../school/lessons";
import { createLogbook as createSchoolbook } from "../school/logbook";
import type { Hands } from "../school/seen";
import { createAir } from "./air";
import { askedFor } from "./jobs/board";
import { createCard } from "./jobs/card";
import { createDesk, type Desk } from "./jobs/desk";
import { createLogbook } from "./jobs/logbook";
import { createCockpit } from "./cockpit";
import type { AircraftId, Hearing, Settings, Sight } from "./api";
import { createControls, rumble } from "./controls";
import { HERE } from "../places";
import { clearOf, keepFlight, readFlight, turnedBack } from "./flight";
import { createCrossing } from "./crossing";
import { createHud } from "./hud";
import { keysFor } from "./keys";
import { createMap } from "./map";
import { createMenu } from "./menu";
import { createPad } from "./pad";
import { createPhotoPanel } from "./photo-panel";
import { createProgress } from "./progress";
import {
  hourAfter,
  type Route,
  routeOf,
  ROUTES,
  stageAddress,
  stageIn,
  stageOf,
  stageTask,
} from "./route";
import { safeStorage, saveSettings } from "./settings";
import { nearSight, SIGHTS } from "./sights";
import { createOutcome, hourFor, TASK_TEXTS } from "./tasks";
import { createTouch, touch } from "./touch";

const GLANCES = ["all", "dials", "ahead"] as const;
/** By `Aircraft`. */
const HEARD: readonly AircraftId[] = ["kite", "heron", "wasp"];

/** Of `Area` in packages/newyork. */
const [AREA_TOWN, AREA_WATER] = [0, 1];

export interface PlayHost {
  root: HTMLElement;
  sim: Sim;
  session: Session;
  weather: Weather;
  settings: Settings;
  city: City;
  camera: Camera;
  views: Views;
  craft: Craft;
}

/** As if the key had been pressed, for whoever listens. */
const press = (code: string): void => {
  for (const type of ["keydown", "keyup"]) dispatchEvent(new KeyboardEvent(type, { code }));
};

export function createPlay({
  root,
  sim,
  session,
  weather,
  settings,
  city,
  camera,
  views,
  craft,
}: PlayHost) {
  const devices = createDevices();
  const controls = createControls(devices, settings);
  const hands: Hands = { roll: 0, pitch: 0, rudder: 0, throttle: 0, brake: false };
  const school = schoolIn(HERE.id);
  const logbook = createSchoolbook();
  const pad = createTouch(root, settings, {
    hide: () => hud.toggle(),
    look: () => {
      if (views.view === "cockpit")
        views.glance = GLANCES[(GLANCES.indexOf(views.glance) + 1) % GLANCES.length]!;
      else views.set("cockpit");
    },
    note: (text) => hud.note(text),
  });
  const sound = createSound();
  const progress = createProgress();
  const coarse = matchMedia("(pointer: coarse)").matches;
  let goal: { x: number; z: number } | null = null;
  let sight: Sight | null = null;
  /** The map was opened from the menu and leads back there. */
  let fromMenu = false;
  const pilot = openPilot(sim);
  /** `coach`, once it is there. */
  let tutor: Coach | null = null;
  const isReal = (): boolean => tutor?.real ?? settings.assist === "real";
  const air = createAir(
    pilot,
    weather,
    () => isReal(),
    () => airShare(),
    (out) => {
      const wind = tutor?.air;
      if (wind === undefined || !tutor?.field) return null;
      windOf(wind, tutor.field, out);
      return wind?.gusts ?? 0;
    },
  );
  const book = createLogbook(safeStorage());
  /** `createDesk`, once it is there. */
  let jobs: Desk | null = null;
  /** Of the sky's wind: a job has its own, else as one likes it. A lesson brings what it is about. */
  const airShare = (): number => jobs?.run?.job.air ?? settings.air;
  const outcome = createOutcome(progress);
  /** The aircraft chosen; the sim's words follow at the next frame. */
  let machine: number = sim.words[World.aircraft] ?? Aircraft.light;
  /** The evening tour flies by itself until the stick is touched. */
  let touring = false;
  let real = settings.assist;
  let seated = settings.cockpit;
  if (seated) views.set("cockpit");
  // The sim begins at the first of its starts, which is New York's.
  const first = HERE.starts[0]!.index;
  if (first > 0) sim.solo(0, 1, options(first, machine, isReal()), 1);
  air.say();

  const stopTour = (): void => {
    if (!touring) return;
    touring = false;
    pilot.autopilot(false);
  };
  const dropJob = (): void => {
    if (!jobs?.run) return;
    jobs.drop();
    air.say();
  };
  const stopTask = (): void => {
    stopTour();
    dropJob();
    pilot.task(-1);
  };
  const board = (next: number): void => {
    if (next === machine) return;
    machine = next;
    pilot.aircraft(next);
  };

  const hud = createHud(root, sim, {
    settings,
    weather,
    clearance: () => {
      const f = sim.floats;
      return f[Plane.pos + 1]! - city.top(f[Plane.pos]!, f[Plane.pos + 2]!);
    },
    // While a task runs, only its own target is shown.
    goal: () => (sim.words[World.taskState] === TaskState.running || jobs?.run ? null : goal),
    job: () => jobs?.run ?? null,
    air: () => airShare(),
    camera,
    marks: () => !tutor?.lesson && !session.paused && views.view !== "photo",
    ground: city.ground,
    touching: () => touch.active || coarse,
  });

  const cockpit = createCockpit(root, {
    craft,
    camera,
    press: (id) => use(id),
    flaps: (share) => pilot.flaps(share),
    asked: (id) => coach.look(id),
    asking: () => !!coach.reads,
    paused: () => session.paused,
  });
  /** The key, the parking brake or the lights, by hand or by key. */
  const use = (id: string): void => {
    if (id === "key") pilot.engine(!(craft.flags & Flag.engine));
    else if (id === "brake") hands.brake = machine === Aircraft.light && !hands.brake;
    else if (id === "lights") craft.lights = !lampsLit(craft);
  };
  const coach = createCoach(hud.box, {
    sim,
    pilot,
    city,
    school,
    place: HERE.name,
    settings,
    logbook,
    hands,
    throttle: controls.setThrottle,
    touching: () => touch.active || coarse,
    aircraft: () => machine,
    task: () =>
      sim.words[World.taskState] === TaskState.running
        ? TASK_TEXTS[TASKS[sim.words[World.task]! - 1]!.id]!.name
        : "",
    learned: progress.learned,
    best: (id) => progress.mark(`school.${id}`),
    landing: (id, mark) => void progress.landing(`school.${id}`, mark),
    board(aircraft) {
      stopTask();
      board(aircraft);
      views.set("cockpit");
      views.glance = "all";
      cockpit.names(false);
      goal = null;
      // Daylight and a sky one can see through.
      if (weather.hour < 8 || weather.hour > 17) weather.hour = 10;
      if (weather.sky !== "clear") turnTo(weather, "scattered");
      settle(weather);
    },
    changed() {
      // Help to land somewhere takes no job away.
      if (coach.lesson && !coach.lesson.free) dropJob();
      // What a job said last has no place beside the instructor.
      if (coach.lesson && !root.classList.contains("learning")) hud.quiet();
      root.classList.toggle("learning", !!coach.lesson);
      if (coach.lesson) hud.box.hidden = false;
      air.say();
    },
    mark: cockpit.mark,
    done: progress.learn,
  });
  tutor = coach;
  const aids = createAids(root, {
    sim,
    camera,
    aids: () => coach.aids,
    field: () => coach.field!,
    ground: () => coach.ground,
    goal: () => coach.goal,
  });

  const apply = (): void => {
    root.style.setProperty("--text", String(settings.textScale));
    root.classList.toggle("calm", settings.reducedMotion);
    sound.setVolumes(settings.volume);
    sound.music(settings.music);
  };
  apply();

  const pause = (on: boolean): void => {
    session.paused = on;
    root.classList.toggle("in-menu", on);
  };
  const openMenu = (): void => {
    pause(true);
    hud.hints.menu();
    menu.open();
  };
  /** A task that the lost page was in; said once one flies again. */
  let stopped = "";
  const resume = (): void => {
    menu.close();
    pause(false);
    if (stopped) hud.note(stopped);
    stopped = "";
  };
  const openMap = (): void => {
    fromMenu = menu.isOpen;
    menu.close();
    pause(true);
    hud.hints.menu();
    map.open();
  };

  /** Seconds until the crossing shows, after a stage has ended; 0: none has. */
  let crossingIn = 0;
  /** The long way flown last. */
  let way = ROUTES[0]!;
  const crossing = createCrossing(root, {
    go: () => leave(way, stageOf(way, HERE) + 1, true),
    stay: () => pause(false),
    again: () => leave(way, 0),
  });
  /** To the page of another stage, with the aircraft and the sky there are. `flown`: the day goes on from here. */
  const leave = (to: Route, stage: number, flown = false): void => {
    const hour = flown ? hourAfter(to, stage, weather.hour) : to.hours[stage]!;
    const load = { aircraft: machine, hour, sky: weather.sky };
    location.assign(stageAddress(to, stage, load, location.href));
  };
  const handOver = (): void => {
    touring = true;
    pilot.autopilot(true);
  };

  const desk = createDesk({
    sim,
    pilot,
    city,
    camera,
    weather,
    book,
    board(aircraft) {
      coach.stop();
      stopTask();
      board(aircraft);
      hands.brake = false;
      controls.setThrottle(0.65);
      goal = null;
    },
    begun: () => air.say(),
    units: () => settings.units,
    note: (text) => hud.note(text),
    finished(what) {
      pause(true);
      hud.hints.menu();
      result.open(what);
    },
  });
  jobs = desk;
  const result = createCard(root, {
    close: () => pause(false),
    again(what) {
      pause(false);
      desk.take(what.job.code, what.day);
    },
    more: () => {
      pause(true);
      menu.open("Jobs");
    },
  });

  /** `daytime`: with the hour that suits it. */
  const startTask = (index: number, daytime = true): void => {
    coach.stop();
    dropJob();
    stopTour();
    crossingIn = 0;
    const hour = daytime ? hourFor(TASKS[index]!.id, weather) : null;
    if (hour !== null) {
      weather.hour = hour;
      heavens(weather);
      air.say();
    }
    pilot.task(index);
    way = routeOf(index) ?? way;
    if (TASKS[index]!.kind === "tour" || TASKS[index]!.kind === "route") handOver();
  };

  const menu = createMenu(root, {
    settings,
    weather,
    changed: () => {
      saveSettings(settings);
      apply();
      air.say();
      if (settings.assist !== real) {
        real = settings.assist;
        air.say();
      }
      if (settings.cockpit !== seated) {
        seated = settings.cockpit;
        views.set(seated ? "cockpit" : "behind");
      }
    },
    restart: (start) => {
      coach.stop();
      dropJob();
      hands.brake = false;
      touring = false;
      sim.solo(0, 1, options(start, machine, settings.assist === "real"), 1);
      air.say();
    },
    found: progress.found,
    aircraft: () => machine,
    fly: (next) => {
      if (next === machine) return;
      coach.stop();
      dropJob();
      const task = TASKS[sim.words[World.task]! - 1];
      if (task && !(task.machines & (1 << next))) stopTask();
      board(next);
    },
    running: () =>
      sim.words[World.taskState] === TaskState.running ? sim.words[World.task]! - 1 : -1,
    stage: (to, stage) => {
      if (stage !== stageOf(to, HERE)) leave(to, stage);
      else startTask(stageTask(to, stage, machine));
    },
    handOver,
    start: (index) => startTask(index),
    stop: stopTask,
    best: (id) => ({
      medal: progress.medalOf(id),
      time: progress.best(id),
      mark: progress.mark(id),
    }),
    learn: {
      logbook,
      aircraft: () => machine,
      lesson: () => coach.lesson?.id ?? "",
      learned: progress.learned,
      best: (id) => progress.mark(`school.${id}`),
      learn: (id, step) => coach.start(id, step === undefined ? {} : { at: step, only: true }),
      end: coach.stop,
      train: coach.train,
      stand: () => {
        const field = fieldOf(school, machine);
        if (!field) return;
        coach.stop();
        stopTask();
        const [x, z] = placeOn(field, 30, 0);
        pilot.stand(x, z, field.heading, false);
        controls.setThrottle(0);
        hands.brake = machine === Aircraft.light;
        views.set("cockpit");
        hud.note(
          touch.active
            ? "Tap the key to start the engine."
            : machine === Aircraft.light
              ? "I: engine. B: parking brake. N: all names. G: ask."
              : "I: engine. N: all names. G: ask.",
        );
      },
    },
    openMap,
    resume,
    book,
    look: desk.look,
    job: () => desk.run?.job.code ?? "",
    take: (code, day) => void desk.take(code, day),
    dropJob,
  });
  const own = { x: 0, z: 0, heading: 0 };
  const map = createMap(root, {
    state: () => {
      own.x = sim.floats[Plane.pos]!;
      own.z = sim.floats[Plane.pos + 2]!;
      own.heading = sim.floats[Plane.heading]!;
      return own;
    },
    sights: SIGHTS,
    found: progress.found,
    onGoal: (next) => (goal = next),
    onTravel: (x, z) => {
      coach.stop();
      stopTour();
      dropJob();
      pilot.put(x, Math.max(city.top(x, z) + 150, 250), z, sim.floats[Plane.heading]!);
      // Off one goes: not back to the menu.
      fromMenu = false;
    },
    onClose: () => (fromMenu ? openMenu() : resume()),
  });

  const padButtons = createPad(devices.gamepad, {
    open: () => menu.isOpen || result.isOpen || crossing.isOpen,
    photo: () => views.view === "photo",
    press,
  });
  const photo = createPhotoPanel(root, { views, weather, press });
  let wasPaused = false;
  /** The first lesson that is still to be done here; without a school the instructor answers questions. */
  const learn = (): void => {
    const here = LESSONS.filter((l) => fieldOf(school, l.aircraft));
    const next = here.find((l) => !progress.learned(l.id)) ?? here[0];
    if (next) coach.start(next.id);
    else coach.ask();
  };
  // Before the flight's own keys: its Esc opens no menu.
  createKeysCard(root, {
    groups: () => keysFor(settings.keys),
    changed(open) {
      if (open) wasPaused = session.paused;
      session.paused = open || wasPaused;
    },
    learn() {
      if (map.isOpen) map.close();
      resume();
      learn();
    },
  });

  addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    // Its own keys, `bindCamera`. Esc leads back as X does.
    if (views.view === "photo") {
      if (e.key === "Escape") press("KeyX");
      // A picture saved is a picture taken, for a task that waits for one.
      else if (e.key === "Enter" || e.code === "Enter")
        if (root.classList.contains("picturing") && !desk.run) pilot.picture();
      return;
    }
    if (crossing.isOpen) {
      if (e.key === "Escape") crossing.leave();
      return;
    }
    if (result.isOpen) {
      if (e.key === "Escape") result.leave();
      return;
    }
    // The map keeps its own keys; this is for when it has lost the focus.
    if (map.isOpen) {
      if (e.key === "Escape") map.close();
      return;
    }
    const typing = e.target instanceof HTMLSelectElement;
    if (e.key === "Escape" || (e.code === "KeyP" && !typing)) (menu.isOpen ? resume : openMenu)();
    else if (e.code === "KeyM" && !typing) openMap();
    else if (e.code === "KeyH" && !typing) hud.toggle();
    else if (session.paused) return;
    else if (e.code === "KeyI") use("key");
    else if (e.code === "KeyB") use("brake");
    else if (e.code === "KeyL") use("lights");
    else if (e.code === "KeyN") {
      views.set("cockpit");
      cockpit.names();
    } else if (e.code === "KeyO" && coach.lesson) {
      hud.note(aids.toggle() ? "Marks in the picture: on" : "Marks in the picture: off");
    } else if (coach.press(e.code)) {
      // The instructor has heard it.
    } else return;
    e.preventDefault();
  });
  // A phone may drop a hidden page: pause and keep what there is. Desktops fly on as before.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !(touch.active || isPhone())) return;
    pad.away();
    saveSettings(settings);
    if (!menu.isOpen && !map.isOpen && !crossing.isOpen && !result.isOpen) openMenu();
  });
  addEventListener("pagehide", () => book.keep());
  // iOS drops pages and takes the GPU: the flight is kept, and a phone goes on where it was.
  const store = ((): Storage | undefined => {
    try {
      return sessionStorage;
    } catch {
      return undefined;
    }
  })();
  const save = (): void => {
    // After a crash the place is inside what was hit: keep the one before.
    if (!isPhone() || sim.words[World.ended] !== 0) return;
    const f = sim.floats;
    const x = f[Plane.pos]!;
    const z = f[Plane.pos + 2]!;
    keepFlight(store, {
      at: Date.now(),
      x,
      // Only now are the roofs around here loaded.
      y: clearOf(f[Plane.pos + 1]!, city.top(x, z)),
      z,
      heading: f[Plane.heading]!,
      aircraft: machine,
      hour: weather.hour,
      sky: weather.sky,
      pace: weather.pace,
      task: sim.words[World.taskState] === TaskState.running ? sim.words[World.task]! - 1 : -1,
    });
  };
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  const comeBack = (): void => {
    const last = isPhone() ? readFlight(store, Date.now()) : null;
    if (!last) return;
    pilot.aircraft((machine = last.aircraft));
    pilot.put(last.x, clearOf(last.y, city.top(last.x, last.z)), last.z, last.heading);
    weather.hour = last.hour;
    weather.pace = last.pace;
    turnTo(weather, last.sky);
    settle(weather);
    air.say();
    const task = TASKS[last.task];
    if (task) stopped = `${TASK_TEXTS[task.id]!.name} was stopped.`;
    openMenu();
  };

  // Sound may only begin after a gesture.
  const unlock = (): void => sound.unlock();
  addEventListener("pointerdown", unlock);
  addEventListener("keydown", unlock);

  const hearing: Hearing = {
    aircraft: "kite",
    dt: 0,
    turns: 0,
    power: 0,
    airspeed: 0,
    height: 0,
    attack: 0,
    flaps: 0,
    onWater: false,
    onGround: false,
    inside: false,
    distance: 0,
    closing: 0,
    rain: 0,
    town: 1,
    coast: 1,
    sleepless: HERE.id === "new-york",
    touch: 0,
    scrape: 0,
    shake: 0,
    thud: false,
    paused: false,
  };
  const before = { x: 0, z: 0 };
  let ended = false;
  /** The cockpit's keys have been said. */
  let told = false;
  let waits = true; // the loading picture is still there
  /** Seconds until somebody who is new here is asked; 0: nobody is. */
  let offersIn = 0;
  let glance: "ahead" | "all" | null = null;

  const begun = stageIn(location.search);
  const asked = askedFor(location.search, HERE, Date.now());
  if (begun) {
    board(begun.aircraft);
    startTask(stageTask(begun.way, begun.stage, begun.aircraft), false);
    hud.note(`Stage ${begun.stage + 1} of ${begun.way.stages.length}: ${HERE.name}`);
  } else if (wantsLesson()) learn();
  else if (asked) desk.take(asked.code, asked.day);
  else {
    comeBack();
    if (!menu.isOpen && !LESSONS.some((l) => progress.learned(l.id))) offersIn = 6;
  }

  return {
    coach,
    /** What a job looks for on the water, or null. */
    lost: () => (desk.run?.stop.kind === "find" ? desk.run.stop : null),
    /** For a lost GPU, see `GameParts`. */
    save,
    controls(out: Controls): void {
      // The instructor holds the lever: it does not spring back.
      controls.read(out, machine === Aircraft.heli && !isReal() && !coach.levers);
      const { stick } = controls;
      if (coach.showing && controls.held) coach.show(false);
      if (coach.fly(stick)) {
        const { buttons } = out;
        toControls(stick, out);
        out.buttons = buttons;
      }
      hands.roll = stick.roll;
      hands.pitch = stick.pitch;
      hands.rudder = stick.rudder;
      hands.throttle = stick.throttle;
      if (hands.brake) out.buttons |= Button.brakes;
      if (controls.held) stopTour();
      // As `toControls` of @vektor/hudson-wasm packs them.
      hud.hints.flown(out.x, out.y, out.pitch / (Math.PI / 2));
    },
    /** `drawn`: a picture is on screen. */
    update(dt: number, drawn: boolean, cues = 0): void {
      if (waits && drawn) {
        waits = false;
        document.getElementById("loading")?.remove();
      }
      padButtons.update(dt);
      photo.update();
      if (controls.menuPressed()) {
        if (crossing.isOpen) crossing.leave();
        else if (result.isOpen) result.leave();
        else if (map.isOpen) map.close();
        else if (menu.isOpen) resume();
        else openMenu();
      }
      const f = sim.floats;
      const words = sim.words;
      air.update(dt);
      const picture = controls.picturePressed();
      if (picture && !session.paused && root.classList.contains("picturing")) {
        if (!desk.picture()) pilot.picture();
      }
      if (!session.paused)
        desk.update(dt, cues, (words[World.flags]! & Flag.autopilot) === 0 && !coach.showing);
      const state = words[World.taskState]!;
      const ending = outcome(
        words[World.task]!,
        state,
        words[World.medal]!,
        f[Plane.taskTime]!,
        f,
        touring,
      );
      if (ending) {
        hud.note(ending);
        const route = TASKS[words[World.task]! - 1]?.kind === "route";
        // At the end one sees the aircraft roll out first.
        if (route && state === TaskState.done)
          crossingIn = stageOf(way, HERE) + 1 < way.stages.length ? 0.5 : 5;
        else stopTour();
      }
      if (crossingIn > 0 && !session.paused && (crossingIn -= dt) <= 0) {
        crossingIn = 0;
        stopTour();
        pause(true);
        hud.hints.menu();
        crossing.open(way, stageOf(way, HERE));
      }
      const x = f[Plane.pos]!;
      const y = f[Plane.pos + 1]!;
      const z = f[Plane.pos + 2]!;
      if (HERE.end && turnedBack(x, z, before.x, before.z)) hud.note(HERE.end);
      before.x = x;
      before.z = z;

      const now = nearSight(x, z, y, sight);
      if (now !== sight) {
        sight = now;
        hud.sight(now, now !== null && progress.find(now.id));
      }
      if (!session.paused) {
        coach.update(dt);
        if (offersIn > 0 && !waits && (offersIn -= dt) <= 0) coach.offer();
      }
      // Out over the nose where a step is about the way, everything in the cockpit where it is about the dials.
      const wanted = coach.glance;
      if (wanted !== glance) {
        glance = wanted;
        if (wanted && views.view === "cockpit") views.glance = wanted;
      }
      aids.update(dt);
      // Once off the ground nobody wants it set.
      if (f[Plane.height]! > 6) hands.brake = false;
      craft.brake = hands.brake;
      cockpit.update(dt);
      if (craft.view.inside && !told && !coach.lesson && drawn) {
        told = true;
        hud.note(
          touch.active
            ? "More: Look and Names"
            : "1 ahead, 2 everything, 3 dials. Point at anything. N: all names.",
        );
      }
      hud.update(dt);
      pad.sync(
        machine,
        machine === Aircraft.heli && !isReal(),
        words[World.flags]!,
        f[Plane.height]!,
      );

      const over = sim.words[World.ended] !== 0;
      const eye = camera.position;
      const distance = Math.hypot(eye[0]! - x, eye[1]! - y, eye[2]! - z);
      hearing.closing = dt > 0 && !waits ? (distance - hearing.distance) / dt : 0;
      hearing.distance = distance;
      hearing.dt = dt;
      const flags = words[World.flags]!;
      hearing.aircraft = HEARD[words[World.aircraft]!] ?? "kite";
      hearing.onWater = (flags & Flag.floats) !== 0;
      hearing.onGround = (flags & (Flag.touches | Flag.floats)) === Flag.touches;
      hearing.turns = f[Plane.turns]!;
      hearing.power = f[Plane.power]!;
      hearing.airspeed = f[Plane.airspeed]!;
      hearing.height = f[Plane.height]!;
      hearing.attack = f[Plane.attack]!;
      hearing.flaps = f[Plane.flaps]!;
      hearing.rain = weather.rain;
      const below = words[World.surface]!;
      const slow = Math.min(1, dt * 0.15);
      // Over a river one still hears the town that lies on it.
      if (below !== AREA_WATER)
        hearing.town += ((below === AREA_TOWN ? 1 : 0) - hearing.town) * slow;
      hearing.coast += ((below === AREA_WATER ? 1 : 0) - hearing.coast) * slow;
      hearing.shake = f[Plane.shake]!;
      hearing.touch = hearing.scrape = 0;
      for (let i = 0; i < cues; i++) {
        const o = i * CUE_STRIDE;
        const kind = sim.cues[o]!;
        const strength = sim.cues[o + 8]!;
        if (kind === CueKind.touchdown || kind === CueKind.splash)
          hearing.touch = Math.max(hearing.touch, strength);
        else if (kind === CueKind.scrape) hearing.scrape = strength;
      }
      if (hearing.touch > 0) rumble(0.15 + hearing.touch * 0.15, 90);
      hearing.thud = over && !ended;
      hearing.paused = session.paused;
      ended = over;
      if (hearing.thud) rumble(0.6, 160);
      sound.update(hearing);
    },
  };
}
