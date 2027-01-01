/** The jobs in the page: takes one, sets sky, hour and aircraft for it, feeds it with the flight, and writes the logbook. */
import type { Camera } from "@vektor/engine";
import {
  Aircraft,
  type City,
  CueKind,
  Flag,
  type Pilot,
  Plane,
  siteOf,
  TaskState,
  World,
} from "@vektor/hudson-wasm";
import { CUE_STRIDE, type Sim } from "@vektor/shell";
import { HERE } from "../../places";
import { settle, turnTo, type Weather } from "../../weather";
import type { Units } from "../api";
import { type Mark, aimAt } from "../marker";
import { type Job, makeJob, type Stop } from "./job";
import { type Award, AWARDS, type Book, RANKS } from "./logbook";
import { createRun, type JobRun, landingText, type Moment, pictureOf, type Result } from "./run";

const AREA_WATER = 1;
/** Metres of climb without an engine for the award. */
const SOAR = 200;
/** Seconds between two savings of the hours flown. */
const KEEP = 30;
/** Seconds between the end of a job and its card. */
const PAUSE = 1.6;

export interface Finished {
  job: Job;
  result: Result;
  /** The day it was the flight of, or null. */
  day: number | null;
  points: number;
  /** Name of the rank one has just got, or "". */
  rank: string;
  awards: Award[];
}
export interface DeskHost {
  sim: Sim;
  pilot: Pilot;
  city: City;
  camera: Camera;
  weather: Weather;
  book: Book;
  /** Before a job begins: whatever else was flown ends, and one sits in this aircraft. */
  board(aircraft: number): void;
  /** The job is there: the air is to be told. */
  begun(): void;
  note(text: string): void;
  units(): Units;
  finished(what: Finished): void;
}

/** How large the thing in the picture is, at least, for what is flat: a lake, a park, a square. */
const FLAT = 60;

export function createDesk({
  sim,
  pilot,
  city,
  camera,
  weather,
  book,
  board,
  begun,
  note,
  units,
  finished,
}: DeskHost) {
  const land = {
    ground: city.ground,
    water: (x: number, z: number) => city.cover(x, z) === AREA_WATER,
    site: (task: number) => siteOf(sim, task),
  };
  let run: JobRun | null = null;
  let day: number | null = null;
  let done: Finished | null = null;
  let wait = 0;
  let keep = KEEP;
  let ended = false;
  /** Hardest touch since the aircraft was last in the air. */
  let sink = 0;
  let across = 0;
  /** Lowest energy, as metres, since the engine was idle; NaN: it is not. */
  let low = NaN;
  const last = { x: NaN, z: NaN };
  const seen: Mark = { x: 0, y: 0, inside: false };
  const now: Moment = {
    dt: 0,
    x: 0,
    y: 0,
    z: 0,
    load: 1,
    bank: 0,
    scare: false,
    landed: null,
    picture: null,
  };

  /** How good a picture of the stop would be from here. */
  const judge = (stop: Stop): number => {
    const { position: p, fov } = camera;
    const ground = city.ground(stop.x, stop.z);
    const tall = Math.max(FLAT, stop.y - ground);
    const middle = ground + (stop.y - ground) / 2;
    const [dx, dy, dz] = [stop.x - p[0]!, middle - p[1]!, stop.z - p[2]!];
    const away = Math.hypot(dx, dy, dz);
    // A hill before it hides it.
    for (let i = 1; i < 24; i++) {
      const s = i / 24;
      if (away * (1 - s) > 200 && p[1]! + dy * s < city.ground(p[0]! + dx * s, p[2]! + dz * s))
        return 0;
    }
    aimAt(seen, camera, 1, stop.x, middle, stop.z);
    if (!seen.inside) return 0;
    const half = fov / 2;
    const off = Math.atan(Math.hypot(seen.x, seen.y) * Math.tan(half));
    return pictureOf(off, tall / away / fov, camera.roll, half);
  };
  const honours = (awards: readonly Award[]): void => {
    if (awards.length > 0)
      note(`New in your logbook: ${awards.map((a) => AWARDS[a].name).join(", ")}`);
  };

  const drop = (): void => {
    run = null;
    done = null;
    day = null;
  };

  return {
    /** The job that is flown, or null. */
    get run(): JobRun | null {
      return run;
    },
    /** What the job of a code is, for the menu; of this place only. */
    look: (code: string): Job | null => makeJob(code, land),
    take(code: string, of: number | null = null): boolean {
      const job = makeJob(code, land);
      if (!job || job.place !== HERE) return false;
      drop();
      board(job.aircraft);
      weather.hour = job.hour;
      weather.pace = 0;
      turnTo(weather, job.sky);
      settle(weather);
      const { x, y, z, heading } = job.from;
      pilot.put(x, y, z, heading);
      run = createRun(job);
      day = of;
      ended = false;
      begun();
      note(job.about);
      return true;
    },
    drop,
    /** The camera button, while the job wants a picture. */
    picture(): boolean {
      if (run?.stop.kind !== "photo") return false;
      now.picture = judge(run.stop);
      return true;
    },
    /**
     * Once per frame. `mine`: the player flies, not the autopilot and not the instructor. `cues`: how many of them
     * `sim.cues` holds.
     */
    update(dt: number, cues: number, mine: boolean): void {
      if (dt <= 0) return;
      const f = sim.floats;
      const flags = sim.words[World.flags]!;
      const aircraft = sim.words[World.aircraft]!;
      const x = f[Plane.pos]!;
      const y = f[Plane.pos + 1]!;
      const z = f[Plane.pos + 2]!;
      const height = f[Plane.height]!;
      const over = sim.words[World.ended] !== 0;
      let landed = false;
      let mark = 0;
      for (let i = 0; i < cues; i++) {
        const o = i * CUE_STRIDE;
        const kind = sim.cues[o]!;
        if (kind === CueKind.touchdown || kind === CueKind.splash) {
          sink = Math.max(sink, sim.cues[o + 8]!);
          const heading = f[Plane.heading]!;
          across = Math.abs(
            f[Plane.wind]! * Math.cos(heading) + f[Plane.wind + 2]! * Math.sin(heading),
          );
        } else if (kind === CueKind.landed) {
          landed = true;
          mark = sim.cues[o + 8]!;
        }
      }
      const way = Math.hypot(x - last.x, z - last.z);
      last.x = x;
      last.z = z;
      const flying = height > 3 && !over;
      if (flying && mine) {
        // Put elsewhere, that is no way flown.
        book.fly(aircraft, dt, way < 200 ? way : 0);
        if ((keep -= dt) <= 0) {
          keep = KEEP;
          book.keep();
        }
      }
      // Speed is height that one still has.
      const speed = f[Plane.airspeed]!;
      const energy = y + (speed * speed) / 19.6;
      const idle = f[Plane.power]! < 0.06 && aircraft !== Aircraft.heli && flying && mine;
      if (!idle || !(way < 200)) low = NaN;
      else {
        low = Number.isNaN(low) ? energy : Math.min(low, energy);
        if (energy - low > SOAR && !book.has("buzzard")) honours(book.soared());
      }
      if (landed && mine) {
        // A task or a job has its own say.
        if (!run && sim.words[World.taskState] !== TaskState.running)
          note(landingText(sink, units()));
        honours(
          book.land({
            aircraft,
            sink: Math.max(0.05, sink),
            across,
            lamps: weather.lamps,
            sky: weather.sky,
            place: HERE.id,
          }),
        );
      }

      if (done) {
        if ((wait -= dt) <= 0) {
          const what = done;
          drop();
          finished(what);
        }
      } else if (run) {
        now.dt = dt;
        now.x = x;
        now.y = y;
        now.z = z;
        // On the ground every bump would count: only the touch does.
        now.load = (flags & (Flag.touches | Flag.floats)) !== 0 || over ? 1 : f[Plane.load]!;
        now.bank = f[Plane.bank]!;
        now.scare = over && !ended;
        now.landed = landed ? { sink, mark } : null;
        const news = over && !now.scare ? null : run.hear(now);
        now.picture = null;
        if (news?.kind === "done") {
          const { job } = run;
          const { points, rank, promoted, awards } = book.finish(
            { ...job, place: job.place.id },
            news.result,
            day,
          );
          done = {
            job,
            result: news.result,
            day,
            points,
            rank: promoted ? RANKS[rank]!.name : "",
            awards,
          };
          wait = PAUSE;
          note("Done.");
        } else if (news) note(news.text);
      }
      if (landed || height > 12) sink = 0;
      ended = over;
    },
  };
}
export type Desk = ReturnType<typeof createDesk>;
