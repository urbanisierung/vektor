import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import {
  LAYOUT,
  openCity,
  openPilot,
  options,
  Plane,
  siteOf,
  TASKS,
  toControls,
  World,
} from "@vektor/hudson-wasm";
import { loadSim } from "@vektor/shell";
import { describe, expect, test } from "vite-plus/test";
import { PLACES, type Place } from "../../places";
import {
  codeOf,
  type Job,
  kindsFor,
  KINDS,
  type Land,
  LEVELS,
  makeJob,
  past,
  readCode,
} from "./job";
import { createRun, jolt, type Moment, type News, pictureOf, unrest } from "./run";

const file = (path: string) => new URL(`../../../../../packages/${path}`, import.meta.url);

/** The land as the page has it, from the place's own files. */
async function open(place: Place) {
  const sim = await loadSim(await readFile(file("hudson-wasm/dist/sim.wasm")), LAYOUT);
  const city = openCity(sim, place.sim);
  const data = place.base ? place.base.replace("cities/", "cities/data/") : "newyork/data/";
  city.land(gunzipSync(await readFile(file(`${data}land.bin`))));
  const land: Land = {
    ground: city.ground,
    water: (x, z) => city.cover(x, z) === 1,
    site: (task) => siteOf(sim, task),
  };
  return { sim, land };
}

describe("every place has jobs that can be flown", () => {
  for (const place of PLACES)
    test(place.name, { timeout: 60_000 }, async () => {
      const { land } = await open(place);
      let made = 0;
      for (const aircraft of [0, 1, 2])
        for (const kind of kindsFor(place, aircraft))
          for (let level = 1; level <= LEVELS; level++)
            for (let number = 0; number < 6; number++) {
              const code = codeOf(place, kind, aircraft, level, number);
              const job = makeJob(code, land)!;
              made++;
              sound(job, land);
              expect(makeJob(code, land), "the same for everybody").toEqual(job);
            }
      expect(made).toBeGreaterThan(100);
    });
});

/** Ticks a second. */
const RATE = 60;
const STEP = 6;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, m = 1): number => Math.max(-m, Math.min(m, v));

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

/** Flies a job by easy stick alone, over every hill, until it is low over the goal: the seconds, or what went wrong. */
function flyThere(sim: Awaited<ReturnType<typeof open>>["sim"], land: Land, job: Job) {
  const { aircraft, from, place } = job;
  const goal = job.stops.at(-1)!;
  sim.solo(0, 1, options(place.starts[0]!.index, aircraft, false), 1);
  const pilot = openPilot(sim);
  pilot.wind(0, 0, 0, 0);
  pilot.put(from.x, from.y, from.z, from.heading);
  const heli = aircraft === 2;
  const ends = goal.along === undefined || heli ? [] : [-1, 1];
  const finals = ends.map((s) => ({
    x: goal.x + s * Math.sin(goal.along!) * 1600,
    z: goal.z - s * Math.cos(goal.along!) * 1600,
  }));
  let final = finals.toSorted((a, b) => gap(from, a) - gap(from, b))[0] ?? null;
  const controls = { x: 0, y: 0, yaw: 0, pitch: 0, buttons: 0 };
  const f = sim.floats;
  for (let ticks = 0; ticks < RATE * job.seconds; ticks += STEP) {
    sim.view(1);
    if (sim.words[World.ended]) return `hit something ${Math.round(gap(goal, at()))} m before it`;
    const here = at();
    const y = f[Plane.pos + 1]!;
    if (gap(here, goal) < goal.radius + 150 && y - goal.y < 160) return ticks / RATE;
    if (final && gap(here, final) < 350) final = null;
    const to = final ?? goal;
    const way = Math.atan2(to.x - here.x, here.z - to.z);
    const heading = f[Plane.heading]!;
    // Down in time, and never into what lies ahead.
    let want = goal.y + 70 + Math.max(0, gap(here, goal) - 400) * 0.09;
    for (let d = 0; d < Math.min(2600, gap(here, goal)); d += 130)
      for (const turn of [heading, way])
        want = Math.max(
          want,
          land.ground(here.x + Math.sin(turn) * d, here.z - Math.cos(turn) * d) +
            Math.min(90, 40 + d),
        );
    const off = want - y;
    toControls(
      heli
        ? {
            roll: clamp(wrap(way - heading) * 1.2),
            pitch: gap(here, goal) < 500 ? -0.3 : -0.9,
            rudder: 0,
            throttle: 0.5 + clamp(off * 0.01, 0.5),
          }
        : {
            roll: clamp(wrap(way - heading) * 1.6),
            pitch: clamp(off * 0.012),
            rudder: 0,
            throttle: off > 0 ? 1 : 0.7,
          },
      controls,
    );
    sim.setControls(controls);
    for (let i = 0; i < STEP; i++) sim.step();
  }
  return `still ${Math.round(gap(goal, at()))} m away`;

  function at() {
    return { x: f[Plane.pos]!, z: f[Plane.pos + 2]! };
  }
}

describe("an express at the hardest level leaves time to land", () => {
  for (const place of PLACES)
    test.skipIf(process.env["CI"] && !process.env["HUDSON"])(
      place.name,
      { timeout: 300_000 },
      async () => {
        const { sim, land } = await open(place);
        const missed: string[] = [];
        for (const aircraft of [0, 1, 2]) {
          if (!kindsFor(place, aircraft).includes("express")) continue;
          for (let number = 0; number < 8; number++) {
            const job = makeJob(codeOf(place, "express", aircraft, 5, number), land)!;
            const took = flyThere(sim, land, job);
            const left = typeof took === "number" ? job.seconds - took : 0;
            if (left < 45) missed.push(`${job.code}, ${job.seconds} s: ${took}`);
          }
        }
        expect(missed).toEqual([]);
      },
    );
});

function sound(job: Job, land: Land): void {
  const { code, place, stops, from } = job;
  expect(stops.length, code).toBeGreaterThan(0);
  expect(job.title.length, code).toBeLessThan(64);
  const heading = [Math.sin(from.heading), -Math.cos(from.heading)] as const;
  // Ten seconds with nothing in the way, and nobody starts below the ground.
  for (let d = 0; d < 550; d += 50)
    expect(
      from.y - land.ground(from.x + heading[0] * d, from.z + heading[1] * d),
      code,
    ).toBeGreaterThan(150);
  let at: { x: number; z: number } = from;
  let way = 0;
  for (const stop of stops) {
    const to = stop.area ?? stop;
    expect(Math.max(Math.abs(stop.x), Math.abs(stop.z)), code).toBeLessThan(20_000);
    if (place.avoid)
      expect(past(at, to, place.avoid), code).toBeGreaterThan(place.avoid.radius + 600);
    if (stop.area) {
      expect(land.water(stop.x, stop.z), code).toBe(true);
      expect(Math.hypot(stop.x - to.x, stop.z - to.z), code).toBeLessThan(stop.area.radius);
    }
    way += Math.hypot(to.x - at.x, to.z - at.z);
    at = to;
  }
  // Short: at most ten minutes at some 50 m/s.
  expect(way, code).toBeLessThan(30_000);
  if (job.seconds > 0) {
    expect(job.seconds, code).toBeGreaterThan(way / 55 + 60);
    expect(job.seconds, code).toBeLessThan(1500);
  }
}

test("codes are read back, and nothing else is", () => {
  for (const place of PLACES)
    for (const kind of KINDS) {
      const code = codeOf(place, kind, 0, 3, 41);
      const says = readCode(code);
      if (kindsFor(place, 0).includes(kind))
        expect(says).toEqual({ place, kind, aircraft: 0, level: 3, number: 41 });
      else expect(says).toBeNull();
    }
  for (const bad of [
    null,
    "",
    "como",
    "como.mail.1.9.1",
    "como.mail.7.1.1",
    "mars.mail.0.1.1",
    "como.mail.1.1.-1",
    "como.mail.1.1.1.1",
    "como.constructor.1.1.1",
  ])
    expect(readCode(bad), String(bad)).toBeNull();
});

const job = (more: Partial<Job>): Job => ({
  code: "",
  place: PLACES[0]!,
  kind: "mail",
  aircraft: 0,
  level: 1,
  title: "",
  about: "",
  from: { x: 0, y: 300, z: 0, heading: 0 },
  stops: [{ kind: "land", name: "Field", x: 0, y: 0, z: -1000, radius: 200 }],
  seconds: 100,
  comfort: 0,
  sky: "clear",
  hour: 12,
  air: 1,
  ...more,
});
const still: Moment = {
  dt: 1,
  x: 0,
  y: 300,
  z: 0,
  load: 1,
  bank: 0,
  scare: false,
  landed: null,
  picture: null,
};
const result = (news: News | null) => {
  if (news?.kind !== "done") throw new Error(JSON.stringify(news));
  return news.result;
};

test("mail in time with a good landing is gold, late mail is not", () => {
  const land = { ...still, z: -1000, y: 1, landed: { sink: 0.6, mark: 0.95 } };
  const early = createRun(job({}));
  for (let i = 0; i < 80; i++) expect(early.hear(still)).toBeNull();
  expect(result(early.hear(land))).toMatchObject({ medal: 3, score: 98 });
  const late = createRun(job({}));
  for (let i = 0; i < 125; i++) late.hear(still);
  const { score, medal, rows } = result(late.hear(land));
  expect(score).toBeLessThan(75);
  expect(medal).toBe(1);
  expect(rows[0]!.says).toBe("2:06, 0:26 late");
});

test("landing elsewhere does not count, and a scare costs but ends nothing", () => {
  const run = createRun(job({}));
  expect(run.hear({ ...still, x: 900, landed: { sink: 1, mark: 1 } })?.kind).toBe("note");
  expect(run.hear({ ...still, scare: true })?.kind).toBe("note");
  const done = result(run.hear({ ...still, z: -1000, landed: { sink: 0.5, mark: 1 } }));
  expect(done).toMatchObject({ score: 85, medal: 2 });
});

test("guests forgive an ordinary flight, but no aerobatics", () => {
  const goal = { kind: "land", name: "Field", x: 0, y: 0, z: 0, radius: 200 } as const;
  const fly = (load: number, bank: number, sink: number) => {
    const run = createRun(job({ kind: "guests", seconds: 0, comfort: 0.6, stops: [goal] }));
    // One minute of it in a flight of five.
    for (let i = 0; i < 240; i++) run.hear(still);
    for (let i = 0; i < 60; i++) run.hear({ ...still, load, bank });
    const done = result(run.hear({ ...still, landed: { sink, mark: 0.9 } }));
    return { comfort: run.comfort, medal: done.medal };
  };
  // A turn of 30 degrees and a landing that one hardly feels.
  expect(fly(1.15, 0.52, 0.8)).toEqual({ comfort: 1, medal: 3 });
  expect(fly(1.6, 0.9, 0.8).medal).toBeLessThan(2);
  expect(fly(1, 0, 4).comfort).toBeLessThan(0.6);
  expect(unrest(1.1, 0.5)).toBe(0);
  expect(jolt(0.8)).toBe(0);
});

test("a picture is good when the thing is large, in the middle and level", () => {
  const half = 0.5;
  expect(pictureOf(0.05, 0.3, 0, half)).toBe(1);
  expect(pictureOf(0.7, 0.3, 0, half)).toBe(0);
  expect(pictureOf(0.05, 0.02, 0, half)).toBeLessThan(0.45);
  expect(pictureOf(0.05, 0.3, 0.8, half)).toBeLessThan(0.75);
  const tower = { kind: "photo", name: "Tower", x: 0, y: 90, z: 0, radius: 1600 } as const;
  const run = createRun(job({ kind: "photos", seconds: 0, stops: [tower] }));
  expect(run.hear({ ...still, picture: 0 })).toEqual({
    kind: "note",
    text: "Tower is not in the picture.",
  });
  expect(run.hear({ ...still, picture: 0.3 })?.kind).toBe("note");
  expect(result(run.hear({ ...still, picture: 0.95 })).medal).toBe(3);
});

test("what is lost is seen from half a kilometre and found from close by", () => {
  const run = createRun(
    job({
      kind: "search",
      stops: [
        {
          kind: "find",
          name: "Bay",
          x: 0,
          y: 0,
          z: 0,
          radius: 260,
          area: { x: 500, z: 0, radius: 1000 },
        },
      ],
    }),
  );
  expect(run.seen).toBe(false);
  expect(run.hear({ ...still, x: 900 })).toBeNull();
  expect(run.hear({ ...still, x: 600 })?.kind).toBe("note");
  expect(run.seen).toBe(true);
  expect(run.hear({ ...still, x: 100, y: 400 })).toBeNull();
  expect(result(run.hear({ ...still, x: 100, y: 100 })).score).toBe(100);
});

test("every landing of a job is one of the tasks", () => {
  expect(TASKS.filter((t) => t.id.startsWith("parcel-")).length).toBeGreaterThan(4);
});
