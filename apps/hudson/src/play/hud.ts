/** Next to nothing on screen: numbers that fade, quiet signs, hints, a sight, and the map's credit. */
import type { Camera } from "@vektor/engine";
import { Aircraft, Flag, Plane, StepKind, TASKS, TaskState, World } from "@vektor/hudson-wasm";
import type { Sim } from "@vektor/shell";
import { type Weather, windAt } from "../weather";
import { HERE } from "../places";
import { schoolIn } from "../school/fields";
import type { Settings, Sight } from "./api";
import { keyFor } from "./bindings";
import {
  climbText,
  createFader,
  createHints,
  distanceText,
  heightIn,
  HINTS,
  speedIn,
  toGoal,
  Warning,
  warnings,
} from "./display";
import "./hud.css";
import { createMarker } from "./marker";
import type { JobRun } from "./jobs/run";
import { minutes, moodText } from "./jobs/run";
import { TASK_TEXTS, taskLine } from "./tasks";

const LESSONS = schoolIn(HERE.id) !== null;

export interface HudState {
  settings: Settings;
  weather: Weather;
  /** Metres above the ground or the roofs under the aircraft. */
  clearance(): number;
  goal(): { x: number; z: number } | null;
  /** The job that is flown. */
  job(): JobRun | null;
  /** Of the sky's wind, the share that blows here. */
  air(): number;
  camera: Camera;
  /** Signs over what one flies to. */
  marks(): boolean;
  /** Metres above the sea: the ground, at a goal of the map. */
  ground(x: number, z: number): number;
  touching(): boolean;
}

/** Seconds a sight's card stays. */
const CARD = 14;
/** Seconds the line about an ended task stays. */
const NOTE = 8;

const div = (className: string, parent: HTMLElement, text = ""): HTMLDivElement => {
  const node = document.createElement("div");
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
};

/** A helicopter has no wing to stall. */
export const signsFor = (bits: number, aircraft: number): number =>
  aircraft === Aircraft.heli ? bits & ~Warning.stall : bits;

export function createHud(root: HTMLElement, sim: Sim, state: HudState) {
  const over = div("hd-over", root);
  div("", over, "Flight over");
  const hud = div("hd-hud", root);
  const numbers = div("hd-numbers", hud);
  const speed = div("hd-value", numbers);
  const height = div("hd-value", numbers);
  const climb = div("hd-value hd-climb", numbers);
  const heading = div("hd-value", numbers);
  const goal = div("hd-value", numbers);
  const signs = div("hd-signs", hud);
  signs.setAttribute("role", "status");
  const stall = div("", signs, "Slow. Nose down, more power.");
  const wind = div("", signs, "Strong wind");
  const low = div("", signs, "Low");
  const job = div("hd-task", hud);
  const jobName = div("", job);
  const jobLine = div("", job);
  const jobPhoto = div("", job);
  const note = div("hd-note", hud);
  note.setAttribute("role", "status");
  const hintBox = div("hd-hints", hud);
  const hintLines = HINTS.keys.map(() => div("", hintBox));
  const card = div("hd-card", hud);
  card.setAttribute("role", "status");
  const cardName = document.createElement("h2");
  const cardAbout = document.createElement("p");
  const cardMark = document.createElement("small");
  card.append(cardName, cardAbout, cardMark);
  const credit = document.createElement("a");
  credit.className = "hd-credit";
  credit.href = "https://www.openstreetmap.org/copyright";
  credit.target = "_blank";
  credit.rel = "noopener";
  credit.textContent = "© OpenStreetMap contributors, Overture Maps Foundation";
  root.append(credit);
  for (const sign of [stall, wind, low]) sign.hidden = true;
  goal.hidden = true;
  card.hidden = true;
  job.hidden = true;
  note.hidden = true;

  const hints = createHints();
  const faders = [createFader(5, 4), createFader(20, 4), createFader(5, 4)] as const;
  const air: [number, number] = [0, 0];
  const to = { distance: 0, bearing: 0 };
  let cardLeft = 0;
  let shownSpeed = NaN;
  let shownHeight = NaN;
  let shownClimb = NaN;
  let shownHeading = NaN;
  let shownFar = NaN;
  let shownBearing = NaN;
  let shownUnits = "";
  let shownHints = -1;
  let shownTouch = false;
  let noteLeft = 0;
  let jobKey = "";
  let jobTask = 0;
  let jobFar = NaN;
  let jobBearing = NaN;
  let jobTime = NaN;
  let jobHold = NaN;
  let jobUnits = "";

  const marker = createMarker(hud, state.camera);
  /** Whole seconds left and tenths of the guests' mood that are on screen. */
  let jobLeft = NaN;
  let jobMood = NaN;
  let jobStep = -1;
  let shownRun: JobRun | null = null;

  /** The line of a job, `jobs/run.ts`. */
  const updateRun = (run: JobRun, units: Settings["units"]): void => {
    const f = sim.floats;
    const { stop } = run;
    if (run !== shownRun || run.step !== jobStep) {
      shownRun = run;
      jobStep = run.step;
      jobFar = NaN;
      jobTask = 0;
      jobName.textContent = run.job.title;
      jobKey =
        stop.kind !== "photo"
          ? ""
          : state.touching()
            ? "Photo button when it is large and in the middle"
            : `${keyFor(state.settings.keys, "picture")} when it is large and in the middle`;
      jobPhoto.textContent = jobKey;
      root.classList.toggle("picturing", stop.kind === "photo");
    }
    job.hidden = false;
    const at = run.seen ? stop : stop.area!;
    toGoal(to, f[Plane.pos]!, f[Plane.pos + 2]!, at.x, at.z);
    const far = Math.round(to.distance / 100);
    const bearing = Math.round(to.bearing) % 360;
    const left = run.job.seconds > 0 ? Math.ceil(run.job.seconds - run.seconds) : NaN;
    const mood = run.job.comfort > 0 ? Math.ceil(run.comfort * 20) : NaN;
    if (
      far === jobFar &&
      bearing === jobBearing &&
      Object.is(left, jobLeft) &&
      Object.is(mood, jobMood) &&
      units === jobUnits
    )
      return;
    jobFar = far;
    jobBearing = bearing;
    jobLeft = left;
    jobMood = mood;
    jobUnits = units;
    const within = !run.seen && to.distance < stop.area!.radius;
    jobLine.textContent =
      (within
        ? `${stop.name}: somewhere around here`
        : `${stop.name[0]!.toUpperCase()}${stop.name.slice(1)}, ${distanceText(to.distance, units)}, ${String(bearing).padStart(3, "0")}°`) +
      (Number.isNaN(left)
        ? ""
        : left >= 0
          ? ` · ${minutes(left)} left`
          : ` · ${minutes(-left)} late`) +
      (Number.isNaN(mood) ? "" : ` · guests ${moodText(run.comfort)}`);
  };
  /** The sign in the picture, over whatever is flown to. */
  const updateMark = (run: JobRun | null, aim: { x: number; z: number } | null): void => {
    const f = sim.floats;
    if (!state.marks()) return marker.hide();
    if (run) {
      const { stop } = run;
      if (!run.seen) {
        const { area } = stop;
        if (Math.hypot(f[Plane.pos]! - area!.x, f[Plane.pos + 2]! - area!.z) < area!.radius)
          return marker.hide();
        return marker.show(area!.x, stop.y, area!.z);
      }
      return marker.show(stop.x, stop.y + (stop.kind === "land" ? 4 : 0), stop.z);
    }
    if (sim.words[World.taskState] === TaskState.running) {
      const { kind } = TASKS[sim.words[World.task]! - 1]!;
      if (kind === "tour" || kind === "route") return marker.hide();
      return marker.show(f[Plane.target]!, f[Plane.target + 1]!, f[Plane.target + 2]!);
    }
    if (aim) marker.show(aim.x, state.ground(aim.x, aim.z) + 20, aim.z);
    else marker.hide();
  };

  let readyKeys: Settings["keys"] | null = null;
  let ready = "";
  const whenReady = (): string => {
    const { keys } = state.settings;
    if (keys !== readyKeys) ready = `${keyFor((readyKeys = keys), "picture")} when ready`;
    return ready;
  };

  const updateJob = (units: Settings["units"]): void => {
    const f = sim.floats;
    const run = state.job();
    if (run) return updateRun(run, units);
    if (shownRun) {
      shownRun = null;
      jobStep = -1;
      jobTask = 0;
    }
    const running = sim.words[World.taskState] === TaskState.running;
    const index = running ? sim.words[World.task]! : 0;
    const task = TASKS[index - 1];
    job.hidden = !task;
    const look = !!task && f[Plane.target + 5] === StepKind.look;
    root.classList.toggle("picturing", look);
    if (!task) {
      jobTask = 0;
      return;
    }
    if (index !== jobTask) {
      jobTask = index;
      jobName.textContent = TASK_TEXTS[task.id]!.name;
      jobKey = "";
      jobFar = NaN;
    }
    const press = !look ? "" : state.touching() ? "Photo button when ready" : whenReady();
    if (press !== jobKey) jobPhoto.textContent = jobKey = press;
    if (task.kind === "tour" || task.kind === "route") {
      const flying = (sim.words[World.flags]! & Flag.autopilot) !== 0;
      const line = flying ? "Flying by itself. Move the stick to take over." : "You are flying.";
      if (jobLine.textContent !== line) jobLine.textContent = line;
      return;
    }
    toGoal(to, f[Plane.pos]!, f[Plane.pos + 2]!, f[Plane.target]!, f[Plane.target + 2]!);
    const distance = f[Plane.taskDistance]!;
    const far = Math.round(distance / 100);
    const bearing = Math.round(to.bearing) % 360;
    const time = Math.floor(f[Plane.taskTime]!);
    const hold = Math.round(f[Plane.taskHold]! * 100);
    if (
      far === jobFar &&
      bearing === jobBearing &&
      time === jobTime &&
      hold === jobHold &&
      units === jobUnits
    )
      return;
    jobFar = far;
    jobBearing = bearing;
    jobTime = time;
    jobHold = hold;
    jobUnits = units;
    jobLine.textContent = taskLine(task.kind, units, distance, bearing, time, hold / 100);
  };

  return {
    hints,
    /** Where the instructor's card goes. */
    box: hud,
    /** H. */
    toggle(): void {
      hud.hidden = !hud.hidden;
    },
    note(text: string): void {
      note.textContent = text;
      note.hidden = false;
      noteLeft = NOTE;
    },
    sight(sight: Sight | null, isNew: boolean): void {
      card.hidden = !sight;
      if (!sight) return;
      cardName.textContent = sight.name;
      cardAbout.textContent = sight.text;
      cardMark.textContent = isNew ? "Found" : "";
      cardLeft = CARD;
    },
    update(dt: number): void {
      const f = sim.floats;
      const { units } = state.settings;
      over.classList.toggle("on", sim.words[World.ended] !== 0);
      if (!card.hidden && (cardLeft -= dt) <= 0) card.hidden = true;

      const v = speedIn(f[Plane.airspeed]!, units);
      const y = heightIn(f[Plane.pos + 1]!, units);
      const h = Math.round((f[Plane.heading]! * 180) / Math.PI + 360) % 360;
      const touching = state.touching();
      // Cockpit instruments are too small to read on a phone: speed and height stay.
      speed.classList.toggle("faded", !faders[0](v, dt) && !touching);
      height.classList.toggle("faded", !faders[1](y, dt) && !touching);
      heading.classList.toggle("faded", !faders[2](h, dt));
      const renamed = units !== shownUnits;
      if (renamed || v !== shownSpeed)
        speed.textContent = `${(shownSpeed = v)} ${units === "aviation" ? "kt" : "km/h"}`;
      if (renamed || y !== shownHeight)
        height.textContent = `${(shownHeight = y)} ${units === "aviation" ? "ft" : "m"}`;
      // Tenths of a metre per second: fine enough for both units.
      const rise = Math.round(f[Plane.vel + 1]! * 10);
      if (renamed || rise !== shownClimb)
        climb.textContent = climbText((shownClimb = rise) / 10, units);
      if (h !== shownHeading)
        heading.textContent = `${String((shownHeading = h)).padStart(3, "0")}°`;

      const aim = state.goal();
      goal.hidden = !aim;
      if (aim) {
        toGoal(to, f[Plane.pos]!, f[Plane.pos + 2]!, aim.x, aim.z);
        const far = Math.round(to.distance / 100);
        const bearing = Math.round(to.bearing) % 360;
        if (renamed || far !== shownFar || bearing !== shownBearing) {
          shownFar = far;
          shownBearing = bearing;
          goal.textContent = `Goal ${distanceText(to.distance, units)}, ${String(bearing).padStart(3, "0")}°`;
        }
      }
      shownUnits = units;
      updateJob(units);
      updateMark(state.job(), aim);
      if (!note.hidden && (noteLeft -= dt) <= 0) note.hidden = true;

      windAt(state.weather, f[Plane.pos + 1]!, air);
      const bits = signsFor(
        warnings(
          f[Plane.attack]!,
          Math.hypot(air[0], air[1]) * state.air(),
          state.clearance(),
          f[Plane.vel + 1]!,
        ),
        sim.words[World.aircraft]!,
      );
      stall.hidden = !(bits & Warning.stall);
      wind.hidden = !(bits & Warning.wind);
      low.hidden = !(bits & Warning.low);

      if (hints.open !== shownHints || touching !== shownTouch) {
        shownHints = hints.open;
        shownTouch = touching;
        const words = touching ? HINTS.touch : HINTS.keys;
        hintLines.forEach((line, i) => {
          line.textContent = LESSONS ? words[i]! : words[i]!.replace(/( and)? lessons,?/, "");
          line.classList.toggle("done", !(shownHints & (1 << i)));
        });
      }
    },
  };
}
