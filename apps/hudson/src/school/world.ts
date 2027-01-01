/** A school without a page, for the tests: the sim, the real city around the aircraft, and pupils of several kinds. */
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import {
  Button,
  LAYOUT,
  openCity,
  openPilot,
  options,
  Plane,
  toControls,
} from "@vektor/hudson-wasm";
import { loadSim } from "@vektor/shell";
import { assist } from "./cabin";
import { createRecorder } from "./debrief";
import type { Doing } from "./demo";
import { type Field, fieldOf, schoolIn } from "./fields";
import { clearOver, havenOf, landHere } from "./guide";
import { type Lesson, windOf } from "./lesson";
import { LESSONS } from "./lessons";
import { createSeen, type Hands, see, type Seen } from "./seen";
import { createTeacher, type Run, type Teacher } from "./teacher";

const root = new URL("../../../../packages/", import.meta.url);
const module = readFile(new URL("hudson-wasm/dist/sim.wasm", root));
/** In the order of the sim's places, `Place` in crates/hudson/src/place.rs. */
const PLACES = [
  "new-york",
  "karlsruhe",
  "allgaeu",
  "dolomites",
  "venice",
  "montblanc",
  "costabrava",
  "barcelona",
  "como",
  "cinqueterre",
  "latium",
];
const TILE = 1024;

export async function openWorld(where: string, aircraft: number) {
  const folder = where === "new-york" ? "newyork/data" : `cities/data/${where}`;
  const data = async (path: string) =>
    gunzipSync(await readFile(new URL(`${folder}/${path}`, root)));
  const sim = await loadSim(await module, LAYOUT);
  const city = openCity(sim, PLACES.indexOf(where));
  city.land(await data("land.bin"));
  city.landmarks(await data("landmarks.bin"));
  sim.solo(0, 1, options(0, aircraft, false), 1);
  const loaded = new Set<string>();
  return {
    sim,
    city,
    pilot: openPilot(sim),
    /** The tiles around the aircraft. */
    async load(): Promise<void> {
      const [c, r] = [sim.floats[Plane.pos]!, sim.floats[Plane.pos + 2]!].map((v) =>
        Math.floor((v + 20_480) / TILE),
      ) as [number, number];
      for (let i = c - 2; i <= c + 2; i++)
        for (let j = r - 2; j <= r + 2; j++) {
          if (i < 0 || j < 0 || i > 39 || j > 39 || loaded.has(`${i}_${j}`)) continue;
          loaded.add(`${i}_${j}`);
          const bytes = await data(`tiles/${i}_${j}.bin`).catch(() => null);
          if (bytes) city.tile(i, j, bytes);
        }
      // The sim forgets those further off.
      for (const key of loaded) {
        const [i, j] = key.split("_").map(Number) as [number, number];
        if (Math.abs(i - c) > 2 || Math.abs(j - r) > 2) loaded.delete(key);
      }
    },
  };
}

export type World = Awaited<ReturnType<typeof openWorld>>;

/** Moves the hands. `d` is how the instructor would fly; what a pupil makes of it is their own affair. */
export type Pupil = (
  hands: Hands,
  d: Doing,
  s: Seen,
  t: { teacher: Teacher; seconds: number; flaps(v: number): void; engine(on: boolean): void },
) => void;

const lever = (from: number, to: number): number =>
  from + Math.max(-0.02, Math.min(0.02, to - from));

/** Does what the instructor would. */
export const told: Pupil = (hands, d, s, { flaps, engine, teacher }) => {
  hands.roll = d.roll;
  hands.pitch = d.pitch;
  hands.rudder = d.rudder;
  // A lever that the instructor holds is left alone.
  if (d.throttle !== null && !teacher.helps.has("power"))
    hands.throttle = lever(hands.throttle, d.throttle);
  if (d.flaps !== null) flaps(d.flaps);
  if (d.engine !== null) engine(d.engine);
  if (d.brake !== null) hands.brake = d.brake;
  if (teacher.real && !teacher.step?.raw) byRudder(hands, d, s);
};

const within = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

const pressed = (v: number): number => (Math.abs(v) < 0.18 ? 0 : Math.sign(v));

const ease = (from: number, to: number): number => from + (to - from) * 0.13;

/** The wishes of easy flight as what the rudders need for them. */
function byRudder(hands: Hands, d: Doing, s: Seen): void {
  if (s.carried) {
    hands.roll = 0;
    // Off the ground at ten degrees, no more.
    hands.pitch = d.pitch > 0 ? Math.max(0, Math.min(1, (9 - s.pitch) * 0.12)) : 0;
    return;
  }
  hands.roll = within((within(d.roll * 50, -28, 28) - s.bank) * 0.03, -1, 1);
  // Not steeper than the speed allows, and gently out of the way down.
  const wanted = within(d.pitch * (d.pitch > 0 ? 10 : 14), -8, (s.knots - 56) * 0.45);
  const path = s.up < 22 && s.throttle < 0.5 ? -1.1 : wanted;
  hands.pitch = within((path + within(s.attack, -2, 9) - s.pitch) * 0.09, -0.8, 0.9);
}

/** On keys, late and too much: every correction overshoots. */
export function wobbly(late = 0.35, more = 2.2): Pupil {
  const ticks = Math.round(late * 60);
  const past: [number, number, number][] = Array.from({ length: ticks }, () => [0, 0, 0]);
  let i = 0;
  return (hands, d, s, t) => {
    const [roll, pitch, rudder] = past[i]!;
    past[i] = [d.roll * more, d.pitch * more, d.rudder * more];
    i = (i + 1) % ticks;
    const kept = [hands.roll, hands.pitch, hands.rudder] as const;
    told(hands, d, s, t);
    hands.roll = ease(kept[0], pressed(roll));
    hands.pitch = ease(kept[1], pressed(pitch));
    hands.rudder = ease(kept[2], pressed(rudder));
  };
}

/** Gets one thing wrong all the time, and sets it right only while told so. */
export function stubborn(pitch: number, throttle: number): Pupil {
  let listens = 0;
  let own = 0;
  return (hands, d, s, t) => {
    if (t.teacher.hint) listens = 2;
    listens -= 1 / 60;
    told(hands, d, s, t);
    if (listens > 0 || t.teacher.helps.has("power")) {
      own = hands.throttle;
      return;
    }
    hands.pitch = Math.max(-1, Math.min(1, d.pitch + pitch));
    if (d.throttle !== null) {
      own = lever(own || hands.throttle, Math.max(0, Math.min(1, d.throttle + throttle)));
      hands.throttle = own;
    }
  };
}

export interface Flown {
  teacher: Teacher;
  seconds: number;
  crashes: number;
  marks: number[];
  seen: Seen;
  /** Helps that were lent, hints that were said, parts that were shown. */
  lent: number;
  hints: number;
  shows: number;
  log: string[];
}

/** Flies a lesson to its end, or for `most` seconds. */
export async function practise(
  what: string | Lesson,
  pupil: Pupil = told,
  where = "new-york",
  {
    most = 900,
    run,
    field: at,
    world,
  }: { most?: number; run?: Run; field?: Field; world?: World } = {},
): Promise<Flown> {
  const lesson = typeof what === "string" ? LESSONS.find((l) => l.id === what)! : what;
  const { sim, city, pilot, load } = world ?? (await openWorld(where, lesson.aircraft));
  const hands: Hands = { roll: 0, pitch: 0, rudder: 0, throttle: 0.65, brake: false };
  const throttle = (v: number): void => void (hands.throttle = v);
  const teacher = createTeacher(pilot, {
    throttle,
    brake: (on) => (hands.brake = on),
    ground: city.ground,
  });
  const field = at ?? fieldOf(schoolIn(where), lesson.aircraft)!;
  const seen = createSeen();
  const recorder = createRecorder();
  const controls = { x: 0, y: 0, yaw: 0, pitch: 0, buttons: 0 };
  if (!lesson.free) pilot.put(field.x, 300, field.z, field.heading);
  sim.step();
  sim.view(1);
  await load();
  teacher.start(lesson, field, run);
  const ground = city.ground(field.x, field.z);
  const wind: [number, number] = [0, 0];
  const log: string[] = [];
  const out: Flown = {
    teacher,
    seconds: 0,
    crashes: 0,
    marks: [],
    seen,
    lent: 0,
    hints: 0,
    shows: 0,
    log,
  };
  let was = false;
  let hint = "";
  let note = "";
  let helped = 0;
  let showed = false;
  while (!teacher.finished && out.seconds < most) {
    pilot.real(teacher.real);
    windOf(teacher.air, field, wind);
    pilot.wind(wind[0], wind[1], teacher.air?.gusts ?? 0, 0);
    for (let i = 0; i < 60 && !teacher.finished; i++) {
      sim.view(1);
      see(seen, sim.floats, sim.words, field, ground, hands);
      const d = teacher.fly(seen);
      if (!teacher.showing)
        pupil(hands, d, seen, {
          teacher,
          seconds: out.seconds,
          flaps: pilot.flaps,
          engine: pilot.engine,
        });
      assist(teacher, d, hands, throttle, pilot, hands);
      if (seen.up > 6 * 3.28) hands.brake = false;
      toControls(hands, controls);
      controls.buttons = hands.brake ? Button.brakes : 0;
      sim.setControls(controls);
      sim.step();
      const before = teacher.index;
      recorder.update(seen, 1 / 60);
      if (teacher.update(seen, 1 / 60)) {
        log.push(
          `${out.seconds} s: step ${before} done, ${seen.knots.toFixed()} kt, ${seen.feet.toFixed()} ft, along ${seen.along.toFixed()}, off ${seen.off.toFixed()}`,
        );
        pilot.real(teacher.real);
        windOf(teacher.air, field, wind);
        pilot.wind(wind[0], wind[1], teacher.air?.gusts ?? 0, 0);
      }
      if (teacher.hint !== hint && (hint = teacher.hint)) {
        out.hints++;
        log.push(
          `${out.seconds} s: hint "${hint}" (step ${teacher.index}, ${seen.feet.toFixed()} ft, ${seen.knots.toFixed()} kt, along ${seen.along.toFixed()}, off ${seen.off.toFixed()})`,
        );
      }
      if (teacher.note !== note && (note = teacher.note))
        log.push(`${out.seconds} s: note "${note}"`);
      if (teacher.helps.size > helped && note) out.lent++;
      helped = teacher.helps.size;
      if (teacher.showing && !showed) out.shows++;
      showed = teacher.showing;
      if (seen.ended && !was) {
        out.crashes++;
        log.push(`${out.seconds} s: ended, ${JSON.stringify(rounded(seen))}`);
      }
      was = seen.ended;
    }
    out.seconds++;
    await load();
  }
  out.marks = [...(recorder.landing(lesson.aircraft, null)?.marks ?? [0, 0, 0, 0])];
  log.push(
    `${lesson.id} in ${where}: ${out.seconds} s, ${teacher.retries} retries, ${out.hints} hints, marks ${out.marks.map((m) => m.toFixed(2)).join(" ")}, step ${teacher.index}, now ${JSON.stringify(rounded(seen))}`,
  );
  return out;
}
/** From a place in the air down by the guide's words. */
export async function guided(
  where: string,
  aircraft: number,
  x: number,
  z: number,
  degrees: number,
): Promise<Flown> {
  const world = await openWorld(where, aircraft);
  const { city, pilot, sim, load } = world;
  const heading = (degrees * Math.PI) / 180;
  const put = async (): Promise<void> => {
    pilot.put(x, Math.max(city.top(x, z) + 200, 350), z, heading);
    sim.step();
    sim.view(1);
    await load();
  };
  await put();
  await put();
  const field = havenOf(city, aircraft, x, z, heading, [0, 0]);
  if (!field) throw new Error(`nowhere to land in ${where}`);
  return practise(landHere(aircraft, field, clearOver(city, field)), told, where, { field, world });
}

const rounded = (s: Seen) =>
  Object.fromEntries(
    Object.entries(s)
      .filter(([, v]) => v !== false && v !== 0)
      .map(([k, v]) => [k, typeof v === "number" ? Math.round(v * 10) / 10 : v]),
  );
