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
import { describe, expect, it } from "vite-plus/test";
import { fieldOf, placeOn, SCHOOLS } from "./fields";
import { LESSONS, verdict } from "./lessons";
import { createSeen, type Hands, see, type Seen } from "./seen";
import { createTeacher } from "./teacher";
import { createFollow, frames, WAYS } from "./ways";

const root = new URL("../../../../packages/", import.meta.url);
const module = readFile(new URL("hudson-wasm/dist/sim.wasm", root));
const data = async (city: string, path: string) =>
  gunzipSync(await readFile(new URL(`${DATA[city]}/${path}`, root)));
/** By the keys of `SCHOOLS`, in the order of the sim's places. */
const DATA: Readonly<Record<string, string>> = {
  "new-york": "newyork/data",
  karlsruhe: "cities/data/karlsruhe",
};
const TILE = 1024;

/** A page without a picture: the sim with the city around the aircraft, and an instructor who flies as the lesson says. */
async function school(
  id: string,
  hold?: (hands: Hands, seconds: number, seen: Seen) => void,
  where = "new-york",
) {
  const lesson = LESSONS.find((l) => l.id === id)!;
  const sim = await loadSim(await module, LAYOUT);
  const city = openCity(sim, Object.keys(DATA).indexOf(where));
  city.land(await data(where, "land.bin"));
  city.landmarks(await data(where, "landmarks.bin"));
  sim.solo(0, 1, options(0, lesson.aircraft, false), 1);
  const pilot = openPilot(sim);
  const hands: Hands = { roll: 0, pitch: 0, rudder: 0, throttle: 0.65, brake: false };
  const teacher = createTeacher(pilot, {
    throttle: (v) => (hands.throttle = v),
    brake: (on) => (hands.brake = on),
    ground: city.ground,
  });
  const field = fieldOf(SCHOOLS[where]!, lesson.aircraft);
  const loaded = new Set<string>();
  const load = async (): Promise<void> => {
    const [c, r] = [sim.floats[Plane.pos]!, sim.floats[Plane.pos + 2]!].map((v) =>
      Math.floor((v + 20_480) / TILE),
    ) as [number, number];
    for (let i = c - 2; i <= c + 2; i++)
      for (let j = r - 2; j <= r + 2; j++) {
        if (i < 0 || j < 0 || i > 39 || j > 39 || loaded.has(`${i}_${j}`)) continue;
        loaded.add(`${i}_${j}`);
        const bytes = await data(where, `tiles/${i}_${j}.bin`).catch(() => null);
        if (bytes) city.tile(i, j, bytes);
      }
    // The sim forgets those further off.
    for (const key of loaded) {
      const [i, j] = key.split("_").map(Number) as [number, number];
      if (Math.abs(i - c) > 2 || Math.abs(j - r) > 2) loaded.delete(key);
    }
  };
  const seen = createSeen();
  const controls = { x: 0, y: 0, yaw: 0, pitch: 0, buttons: 0 };
  pilot.put(field.x, 300, field.z, field.heading);
  sim.step();
  sim.view(1);
  await load();
  teacher.start(id, field);
  const ground = city.ground(field.x, field.z);
  const log: string[] = [];
  let seconds = 0;
  let crashes = 0;
  let was = false;
  while (!teacher.finished && seconds < 700) {
    for (let i = 0; i < 60 && !teacher.finished; i++) {
      sim.view(1);
      see(seen, sim.floats, sim.words, field, ground, hands);
      const d = teacher.fly(seen);
      hands.roll = d.roll;
      hands.pitch = d.pitch;
      hands.rudder = d.rudder;
      if (d.throttle !== null)
        hands.throttle += Math.max(-0.02, Math.min(0.02, d.throttle - hands.throttle));
      if (d.flaps !== null) pilot.flaps(d.flaps);
      if (d.engine !== null) pilot.engine(d.engine);
      if (d.brake !== null) hands.brake = d.brake;
      hold?.(hands, seconds, seen);
      toControls(hands, controls);
      controls.buttons = hands.brake ? Button.brakes : 0;
      sim.setControls(controls);
      sim.step();
      const before = teacher.index;
      if (teacher.update(seen, 1 / 60))
        log.push(
          `${seconds} s: step ${before} done, ${seen.knots.toFixed()} kt, ${seen.feet.toFixed()} ft, along ${seen.along.toFixed()}, off ${seen.off.toFixed()}`,
        );
      if (seen.ended && !was) crashes++;
      was = seen.ended;
    }
    seconds++;
    await load();
  }
  sim.view(1);
  const marks = Array.from(sim.floats.subarray(Plane.marks, Plane.marks + 4));
  log.push(
    `${id}: ${seconds} s, ${teacher.retries} retries, note "${teacher.note}", marks ${marks.map((m) => m.toFixed(2)).join(" ")}, now ${JSON.stringify(seen, (_, v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v))}`,
  );
  return { teacher, seconds, crashes, marks, log, seen };
}

describe.each(Object.keys(SCHOOLS))("the lessons in the real %s", (where) => {
  for (const { id, marked } of LESSONS)
    it.concurrent(`${id} can be flown as it is told`, async () => {
      const { teacher, crashes, marks, log } = await school(id, undefined, where);
      if (process.env["TRACE"]) console.log(log.join("\n"));
      expect(teacher.finished, log.join("\n")).toBe(true);
      expect(crashes + teacher.retries).toBe(0);
      if (marked) expect(marks.reduce((a, b) => a + b) / 4).toBeGreaterThan(0.65);
    }, 60_000);
});
describe("the lessons", () => {
  it("a crash repeats only the last part", async () => {
    let crashed = false;
    const { teacher, crashes, log } = await school("kite-level", (hands, seconds, seen) => {
      crashed ||= seen.ended;
      if (seconds > 20 && !crashed) [hands.roll, hands.pitch, hands.throttle] = [0, -1, 0.5];
    });
    expect(crashes, log.join("\n")).toBe(1);
    expect(teacher.retries).toBe(1);
    expect(teacher.finished).toBe(true);
  }, 60_000);
});

it("every step says something, and what is flown again has a start", () => {
  const field = fieldOf(SCHOOLS["new-york"]!, 0);
  for (const { steps, id } of LESSONS) {
    expect(steps[0]!.from, id).toBeDefined();
    for (const { say } of steps) {
      const text = typeof say === "string" ? say : say(field);
      expect(text.length, text).toBeLessThan(125);
      expect(text).toMatch(/[.?!]$/);
    }
  }
  expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
});

it("a field has its axes", () => {
  const field = fieldOf(SCHOOLS["new-york"]!, 0);
  const [x, z] = placeOn(field, field.long, 0);
  expect(x).toBeCloseTo(-7623, 0);
  expect(z).toBeCloseTo(-12_068, 0);
  // Southbound, right is west.
  expect(placeOn(field, 0, 100)[0]).toBeLessThan(field.x - 90);
});

it("frames stand evenly, round the corners, and are passed one after the other", () => {
  const field = fieldOf(SCHOOLS["new-york"]!, 0);
  const all = frames(WAYS.circuit(field), 330);
  for (let i = 1; i < all.length; i++) {
    const far = Math.hypot(all[i]![0] - all[i - 1]![0], all[i]![1] - all[i - 1]![1]);
    expect(far).toBeGreaterThan(250);
    expect(far).toBeLessThan(335);
  }
  const follow = createFollow(all);
  follow.update(0, 0);
  expect(follow.next).toBe(0);
  for (const [along, off] of all.slice(0, 10)) follow.update(along + 5, off + 30);
  expect(follow.next).toBeGreaterThanOrEqual(9);
});

it("the verdict names what was weakest", () => {
  expect(verdict([1, 1, 1, 1], 0)).toBe("A landing to frame.");
  expect(verdict([0.9, 0.2, 0.9, 0.9], 0)).toContain("closer to the start");
  expect(verdict([0.9, 0.9, 0.1, 0.9], 2)).toContain("still");
});
