/** Everything around the flight, put together: controls, display, menu, map, sights and sound. */
import type { Camera } from "@vektor/engine";
import { createDevices, isPhone } from "@vektor/engine";
import {
  Aircraft,
  type City,
  Flag,
  openPilot,
  options,
  Plane,
  TASKS,
  TaskState,
  World,
} from "@vektor/hudson-wasm";
import type { Controls, Session, Sim } from "@vektor/shell";
import { createSound } from "../sound/sound";
import { heavens, settle, turnTo, type Weather } from "../weather";
import { createAir } from "./air";
import type { AircraftId, Hearing, Settings, Sight } from "./api";
import { createControls, rumble } from "./controls";
import { HERE } from "../places";
import { clearOf, keepFlight, readFlight, turnedBack } from "./flight";
import { createHud } from "./hud";
import { createMap } from "./map";
import { createMenu } from "./menu";
import { createProgress } from "./progress";
import { saveSettings } from "./settings";
import { nearSight, SIGHTS } from "./sights";
import { createOutcome, hourFor, TASK_TEXTS } from "./tasks";
import { createTouch, touch } from "./touch";

/** By `Aircraft`. */
const HEARD: readonly AircraftId[] = ["kite", "heron", "wasp"];

export interface PlayHost {
  root: HTMLElement;
  sim: Sim;
  session: Session;
  weather: Weather;
  settings: Settings;
  city: City;
  camera: Camera;
}

export function createPlay({ root, sim, session, weather, settings, city, camera }: PlayHost) {
  const controls = createControls(createDevices(), settings);
  const pad = createTouch(root, settings, {
    hide: () => hud.toggle(),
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
  const air = createAir(pilot, weather, () => settings.assist === "real");
  const outcome = createOutcome(progress);
  /** The aircraft chosen; the sim's words follow at the next frame. */
  let machine: number = sim.words[World.aircraft] ?? Aircraft.light;
  /** The evening tour flies by itself until the stick is touched. */
  let touring = false;
  let real = settings.assist;
  air.say();

  const stopTour = (): void => {
    if (!touring) return;
    touring = false;
    pilot.autopilot(false);
  };
  const stopTask = (): void => {
    stopTour();
    pilot.task(-1);
  };

  const hud = createHud(root, sim, {
    settings,
    weather,
    clearance: () => {
      const f = sim.floats;
      return f[Plane.pos + 1]! - city.top(f[Plane.pos]!, f[Plane.pos + 2]!);
    },
    // While a task runs, only its own target is shown.
    goal: () => (sim.words[World.taskState] === TaskState.running ? null : goal),
    touching: () => touch.active || coarse,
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

  const menu = createMenu(root, {
    settings,
    weather,
    changed: () => {
      saveSettings(settings);
      apply();
      if (settings.assist !== real) {
        real = settings.assist;
        air.say();
      }
    },
    restart: (start) => {
      touring = false;
      sim.solo(0, 1, options(start, machine, settings.assist === "real"), 1);
      air.say();
    },
    found: progress.found,
    aircraft: () => machine,
    fly: (next) => {
      if (next === machine) return;
      const task = TASKS[sim.words[World.task]! - 1];
      if (task && !(task.machines & (1 << next))) stopTask();
      machine = next;
      pilot.aircraft(next);
    },
    running: () =>
      sim.words[World.taskState] === TaskState.running ? sim.words[World.task]! - 1 : -1,
    start: (index) => {
      stopTour();
      const hour = hourFor(TASKS[index]!.id, weather);
      if (hour !== null) {
        weather.hour = hour;
        heavens(weather);
        air.say();
      }
      pilot.task(index);
      if (TASKS[index]!.kind !== "tour") return;
      touring = true;
      pilot.autopilot(true);
    },
    stop: stopTask,
    best: (id) => ({
      medal: progress.medalOf(id),
      time: progress.best(id),
      mark: progress.mark(id),
    }),
    openMap,
    resume,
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
      stopTour();
      pilot.put(x, Math.max(city.top(x, z) + 150, 250), z, sim.floats[Plane.heading]!);
      // Off one goes: not back to the menu.
      fromMenu = false;
    },
    onClose: () => (fromMenu ? openMenu() : resume()),
  });

  addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    // The map keeps its own keys; this is for when it has lost the focus.
    if (map.isOpen) {
      if (e.key === "Escape") map.close();
      return;
    }
    const typing = e.target instanceof HTMLSelectElement;
    if (e.key === "Escape" || (e.code === "KeyP" && !typing)) (menu.isOpen ? resume : openMenu)();
    else if (e.code === "KeyM" && !typing) openMap();
    else if (e.code === "KeyH" && !typing) hud.toggle();
    else return;
    e.preventDefault();
  });
  // A phone may drop a hidden page: pause and keep what there is. Desktops fly on as before.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !(touch.active || isPhone())) return;
    pad.away();
    saveSettings(settings);
    if (!menu.isOpen && !map.isOpen) openMenu();
  });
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
    thud: false,
    paused: false,
  };
  const before = { x: 0, z: 0 };
  let ended = false;
  let waits = true; // the loading picture is still there

  comeBack();

  return {
    /** For a lost GPU, see `GameParts`. */
    save,
    controls(out: Controls): void {
      controls.read(out, machine === Aircraft.heli && settings.assist === "easy");
      if (controls.held) stopTour();
      // As `toControls` of @vektor/hudson-wasm packs them.
      hud.hints.flown(out.x, out.y, out.pitch / (Math.PI / 2));
    },
    /** `drawn`: a picture is on screen. */
    update(dt: number, drawn: boolean): void {
      if (waits && drawn) {
        waits = false;
        document.getElementById("loading")?.remove();
      }
      if (controls.menuPressed()) {
        if (map.isOpen) map.close();
        else if (menu.isOpen) resume();
        else openMenu();
      }
      const f = sim.floats;
      const words = sim.words;
      air.update(dt);
      const picture = controls.picturePressed();
      if (picture && !session.paused && root.classList.contains("picturing")) pilot.picture();
      const state = words[World.taskState]!;
      const ending = outcome(words[World.task]!, state, words[World.medal]!, f[Plane.taskTime]!, f);
      if (ending) {
        hud.note(ending);
        stopTour();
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
      hud.update(dt);
      pad.sync(
        machine,
        machine === Aircraft.heli && settings.assist === "easy",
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
      hearing.thud = over && !ended;
      hearing.paused = session.paused;
      ended = over;
      if (hearing.thud) rumble(0.6, 160);
      sound.update(hearing);
    },
  };
}
