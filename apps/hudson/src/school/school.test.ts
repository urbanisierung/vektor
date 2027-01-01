import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { fieldOf, nearestRunway, placeOn, SCHOOLS, schoolIn } from "./fields";
import { LESSONS, SKILLS } from "./lessons";
import { createSeen } from "./seen";
import { trainingLesson, type WindName, WINDS } from "./trainer";
import { guided, practise, type Pupil, stubborn, told, wobbly } from "./world";
import { createFollow, frames, WAYS } from "./ways";

/** Those of the heavy ones that CI leaves to its own workflow. */
const heavy = !process.env["CI"] || !!process.env["HUDSON"];
/** `TRACE=file`: when each step was done, what was said, where it went wrong. */
const trace = (log: string[]): void => {
  if (process.env["TRACE"]) appendFileSync(process.env["TRACE"], `${log.join("\n")}\n\n`);
};
const ONLY = process.env["ONLY"];
const mine = LESSONS.filter((l) => !ONLY || ONLY.split(",").includes(l.id));
const places = Object.keys(SCHOOLS).filter(
  (p) => !process.env["PLACE"] || p === process.env["PLACE"],
);
const mean = (marks: number[]): number => marks.reduce((a, b) => a + b, 0) / 4;

describe.runIf(heavy && mine.length > 0).each(places)("the lessons in the real %s", (where) => {
  for (const { id, marked, aircraft } of mine) {
    if (!fieldOf(schoolIn(where), aircraft)) continue;
    it.concurrent(`${id} can be flown as it is told`, async () => {
      const { teacher, crashes, marks, log } = await practise(id, told, where);
      trace(log);
      expect(teacher.finished, log.join("\n")).toBe(true);
      expect(crashes + teacher.retries, log.join("\n")).toBe(0);
      expect([...teacher.faults], log.join("\n")).toEqual([]);
      if (marked) expect(mean(marks), log.join("\n")).toBeGreaterThan(0.65);
    }, 300_000);
  }
});

const PUPILS = {
  "on keys, late and too much": () => wobbly(),
  "always too slow, nose up": () => stubborn(0.16, -0.16),
  "always too high and fast": () => stubborn(0.05, 0.2),
};
describe.runIf(heavy).each(Object.keys(PUPILS) as (keyof typeof PUPILS)[])("a pupil %s", (kind) => {
  for (const { id, check } of mine)
    // A check flight is for those who can already.
    if (!check)
      it.concurrent(`gets through ${id}`, async () => {
        const { teacher, log } = await practise(id, PUPILS[kind](), "new-york", { most: 1800 });
        trace(log);
        expect(teacher.finished, log.join("\n")).toBe(true);
        expect(teacher.retries, log.join("\n")).toBeLessThan(14);
      }, 300_000);
});

it("every step says something short, and what is flown again has a start", () => {
  const field = fieldOf(SCHOOLS["new-york"]!, 0)!;
  const seen = createSeen();
  const tally = { time: 0, feet: 0, heading: 0, tried: 0, round: 0, asked: "", way: null };
  for (const { steps, id } of LESSONS) {
    expect(steps[0]!.from, id).toBeDefined();
    for (const { say, hints } of steps) {
      const text = typeof say === "string" ? say : say(field, seen, tally);
      expect(text.length, text).toBeLessThan(125);
      expect(text).toMatch(/[.?!]$/);
      for (const h of hints ?? []) expect(h.text.length, h.text).toBeLessThan(80);
    }
  }
  expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  const skills = SKILLS.flat().flatMap((s) => s.lessons);
  expect(skills.toSorted()).toEqual(LESSONS.map((l) => l.id).toSorted());
});

it("a field has its axes", () => {
  const field = fieldOf(SCHOOLS["new-york"]!, 0)!;
  const [x, z] = placeOn(field, field.long, 0);
  expect(x).toBeCloseTo(-7623, 0);
  expect(z).toBeCloseTo(-12_068, 0);
  // Southbound, right is west.
  expect(placeOn(field, 0, 100)[0]).toBeLessThan(field.x - 90);
});

it("the nearest runway is one against the wind, and circuits go to the side one comes from", () => {
  const one = [0, 0, 0, 1500] as const;
  const calm = nearestRunway([one], 500, -4000, [0, 0])!;
  expect(calm.heading).toBeCloseTo(Math.PI);
  // Eight metres a second southwards: then northwards, from the other end.
  const blown = nearestRunway([one], 500, -4000, [0, 8])!;
  expect([blown.z, blown.heading]).toEqual([1500, 0]);
  expect(blown.side).toBe(1);
  expect(nearestRunway([], 0, 0, [0, 0])).toBeNull();
});

it("frames stand evenly, round the corners, and are passed one after the other", () => {
  const field = fieldOf(SCHOOLS["new-york"]!, 0)!;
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

/** Dives into the ground as often as said, then does as told. */
const diver = (times: number): Pupil => {
  let dives = 0;
  let was = false;
  let diving = false;
  return (hands, d, s, t) => {
    const down = s.ended || (diving && s.carried);
    if (down && !was) dives++;
    was = down;
    diving = !down && dives < times && (diving || s.up > 400);
    told(hands, d, s, t);
    if (diving) [hands.roll, hands.pitch] = [0, -1];
  };
};

/** Never pulls or pushes unasked, and has never heard of a glide path. */
const literal: Pupil = (hands, _, s, { teacher }) => {
  const at = teacher.index;
  const wish = Math.max(-25, Math.min(25, -s.off * 0.25)) - s.turned;
  const steers = at === 7 || at === 8 ? Math.sign(wish) * Number(Math.abs(wish) > 3) : 0;
  const across = Math.abs(s.bank) > 14 && s.bank * steers > 0 ? 0 : steers;
  hands.roll = at === 0 ? -1 : at === 1 ? 1 : across;
  hands.pitch = at === 3 ? -1 : at === 4 || (at === 8 && s.up < 25) ? 1 : 0;
  hands.rudder = 0;
  if (at === 6 && teacher.tally.time > 2) hands.throttle = 0.3;
  if (at === 9) hands.brake = true;
};

describe("somebody who does only what the card says", () => {
  it("flies the first flight at the first go", async () => {
    const { teacher, crashes, marks, log } = await practise("kite-first", literal);
    expect([teacher.finished, crashes, teacher.retries], log.join("\n")).toEqual([true, 0, 0]);
    expect(mean(marks), log.join("\n")).toBeGreaterThan(0.65);
  }, 60_000);
});

describe("the instructor adapts", () => {
  it("a crash repeats only the last part", async () => {
    const { teacher, crashes, log } = await practise("kite-slow", diver(1));
    expect([crashes, teacher.retries, teacher.finished], log.join("\n")).toEqual([1, 1, true]);
  }, 60_000);
  it("lends a control, then shows it, then it is the learner's turn", async () => {
    const { teacher, log, shows } = await practise("kite-slow", diver(3));
    const said = log.join("\n");
    expect(teacher.finished, said).toBe(true);
    expect(said).toMatch(/This time I hold the power/);
    expect(said).toMatch(/Watch me once/);
    expect(said).toMatch(/Now you/);
    expect(shows).toBe(1);
    expect(teacher.rough.size).toBeGreaterThan(0);
  }, 60_000);
  it("never helps on a check flight, but notes what went wrong", async () => {
    const { teacher, log } = await practise("kite-check", diver(4), "new-york", { most: 1200 });
    expect(teacher.finished, log.join("\n")).toBe(true);
    expect(log.join("\n")).not.toMatch(/I hold|Watch me/);
  }, 60_000);
  it("gives up a control as soon as the learner takes it", async () => {
    let took = false;
    const { teacher, log } = await practise("kite-turns", (hands, d, s, t) => {
      if (!took) {
        expect(t.teacher.helps.has("nose")).toBe(true);
        t.teacher.help("nose", false);
        took = true;
      }
      if (!t.teacher.finished) expect(t.teacher.helps.has("nose")).toBe(false);
      told(hands, d, s, t);
    });
    expect(teacher.finished, log.join("\n")).toBe(true);
  }, 60_000);
});

describe("the landing trainer", () => {
  for (const aircraft of [0, 1, 2])
    for (const wind of Object.keys(WINDS) as WindName[])
      it.concurrent(`${["Kite", "Heron", "Wasp"][aircraft]}, wind ${wind}: every start can be landed`, async () => {
        for (const [count, distance] of (["short", "usual", "long"] as const).entries()) {
          const what = trainingLesson(aircraft, { distance, wind, help: 3 }, 3, count);
          const { teacher, marks, crashes, log } = await practise(what);
          expect(teacher.finished, log.join("\n")).toBe(true);
          expect(crashes + teacher.retries, log.join("\n")).toBe(0);
          expect(mean(marks), log.join("\n")).toBeGreaterThan(0.6);
        }
      }, 120_000);
});

describe("the guide leads down from anywhere", () => {
  const starts = [
    [-6000, 9000, 12],
    [2000, -13_000, 200],
    [-9000, -6000, 90],
    [-7500, -13_000, 0],
  ] as const;
  for (const [x, z, heading] of starts)
    it.concurrent(`the Kite from ${x}, ${z}`, async () => {
      const { teacher, crashes, marks, log } = await guided("new-york", 0, x, z, heading);
      expect(teacher.finished, log.join("\n")).toBe(true);
      expect(crashes, log.join("\n")).toBe(0);
      expect(mean(marks), log.join("\n")).toBeGreaterThan(0.6);
    }, 120_000);
  for (const [where, aircraft, x, z, heading] of [
    ["new-york", 1, -4000, 2000, 90],
    ["new-york", 2, -2000, 4000, 30],
    ["karlsruhe", 0, 2000, 2000, 90],
    ["karlsruhe", 1, -8000, 0, 200],
    ["latium", 0, 2000, -2000, 270],
    ["cinqueterre", 0, 5000, 0, 90],
    ["dolomites", 2, 7500, -6800, 242],
  ] as const)
    it.concurrent(`${["the Kite", "the Heron", "the Wasp"][aircraft]} in ${where}`, async () => {
      const { teacher, crashes, log } = await guided(where, aircraft, x, z, heading);
      expect(teacher.finished, log.join("\n")).toBe(true);
      expect(crashes, log.join("\n")).toBe(0);
    }, 120_000);
});
