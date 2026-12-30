import { readFile } from "node:fs/promises";
import {
  Button,
  Car,
  CAR_STRIDE,
  chooseCity,
  Flag,
  LAYOUT,
  openDesk,
  openLate,
  Phase,
  Word,
} from "@vektor/greenwave-wasm";
import { createHands } from "@vektor/racing";
import { type Controls, loadSim } from "@vektor/shell";
import { beforeAll, expect, test } from "vite-plus/test";
import { placeAt, readCourse } from "../course/course";
import { KEYS } from "./keys";
import { keyGroups, lessonSteps } from "./learn";
import { advise } from "./wave";

const DT = 1 / 60;
const CITIES = [
  "new-york",
  "san-francisco",
  "paris",
  "london",
  "tokyo",
  "chicago",
  "hong-kong",
  "rome",
  "sydney",
  "vienna",
];
const file = (path: string) => new URL(`../../${path}`, import.meta.url);
let bytes: Uint8Array<ArrayBuffer>;
beforeAll(
  async () => void (bytes = await readFile(file("../../packages/greenwave-wasm/dist/sim.wasm"))),
);

type Held = readonly (keyof typeof KEYS)[];

const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

async function street(city = 0) {
  const sim = await loadSim(bytes, LAYOUT);
  chooseCity(sim, city);
  sim.solo(0, 1, 0, 1);
  const desk = openDesk(sim);
  const course = readCourse(JSON.parse(await readFile(file(`data/${CITIES[city]}.json`), "utf8")));
  const late = openLate(sim, course.signals.length);
  const hands: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const wheel = createHands();
  const steps = lessonSteps({ sim, desk, course, hands });
  const { floats, words } = sim;
  const speed = (): number => Math.hypot(floats[Car.vel]!, floats[Car.vel + 2]!);
  const spot: [number, number, number, number] = [0, 0, 0, 0];
  /** By keys towards the middle of the road, around whoever is ahead, slower before a bend; `most` m/s. */
  const drives = (most = 40): Held => {
    const s = floats[Car.s]!;
    const v = speed();
    const [x, y, z, w] = floats.subarray(Car.rot, Car.rot + 4) as unknown as [
      number,
      number,
      number,
      number,
    ];
    const nose = Math.atan2(-2 * (x * z + w * y), -(1 - 2 * (x * x + y * y)));
    placeAt(course, s + 6 + v * 0.6, spot);
    let aside = 0;
    for (let i = 1; i < words[Word.count]!; i++) {
      const way = floats[i * CAR_STRIDE + Car.s]! - s;
      if (way > 0 && way < 25) aside = floats[i * CAR_STRIDE + Car.d]! > 0 ? -3 : 3;
    }
    // To the right of the way that `spot[3]` tells.
    spot[0] -= Math.cos(spot[3]) * aside;
    spot[2] += Math.sin(spot[3]) * aside;
    const off = turn(Math.atan2(spot[0] - floats[Car.pos]!, spot[2] - floats[Car.pos + 2]!) - nose);
    placeAt(course, s, spot);
    const here = spot[3];
    placeAt(course, s + 10 + v * 2, spot);
    const bend = Math.abs(turn(spot[3] - here));
    const may = bend > 0.5 ? 14 : bend > 0.2 ? 24 : most;
    return [
      v > may ? "brake" : "go",
      ...(off > 0.03 ? ["left"] : off < -0.03 ? ["right"] : []),
    ] as Held;
  };
  /** The same as fast as the display says that it meets the green. */
  const rides = (): Held => {
    const next = words[Word.next]!;
    const way = course.signals[next]!.s - floats[Car.s]!;
    const good = [40, 36, 32, 28, 24, 20, 16, 13].find(
      (v) => advise(late[next]!, words[Word.race]!, way, v) === "good",
    );
    return drives(good ?? 13);
  };
  /** Seconds until the step is done with what is held, or `limit`. */
  const play = (title: string, held: (t: number) => Held, limit = 60): number => {
    const step = steps.find((s) => s.title === title)!;
    step.begin?.();
    sim.view(1);
    for (let t = 0; t < limit; t += DT) {
      const down = held(t);
      const on = (key: keyof typeof KEYS): number => (down.includes(key) ? 1 : 0);
      wheel.update(on("right") - on("left"), on("go") - on("brake"), true, speed(), DT);
      hands.x = wheel.steer;
      hands.y = wheel.pedal;
      hands.buttons = on("boost") * Button.boost + on("drift") * Button.handbrake;
      sim.setControls(hands);
      sim.step();
      sim.view(1);
      if (Number(step.done(DT)) >= 1) return t;
    }
    return limit;
  };
  return { sim, desk, course, speed, play, drives, rides };
}

test("each step ends by what it names, and not by driving without it", async () => {
  const { speed, play, drives } = await street();
  expect(play("Drive", () => [], 6)).toBe(6);
  expect(play("Drive", () => drives())).toBeLessThan(12);
  expect(play("Steer", () => ["go"], 2)).toBe(2);
  expect(play("Steer", (t) => ["go", t % 1.2 < 0.6 ? "left" : "right"])).toBeLessThan(4);
  play("Drive", () => drives());
  let foot: Held = ["go"];
  expect(
    play("Brake", () => (foot = speed() > 24 ? ["brake"] : foot[0] === "go" ? drives() : foot)),
  ).toBeLessThan(15);
  expect(play("Boost", () => drives(), 15)).toBe(15);
  expect(play("Boost", () => [...drives(), "boost"])).toBeLessThan(8);
});

test("the handbrake makes the slide that counts", async () => {
  const { play, drives } = await street();
  play("Drive", () => drives());
  expect(play("Drift", () => drives(), 15)).toBe(15);
  expect(
    play("Drift", (t) =>
      t % 6 < 3.5 ? drives() : t % 6 < 4.2 ? ["go", "right", "drift"] : ["go", "right"],
    ),
  ).toBeLessThan(20);
});

test("in every city a light is met on green, then three in a row, then somebody is passed", async () => {
  for (const city of CITIES.keys()) {
    const { sim, play, rides, drives } = await street(city);
    const name = CITIES[city];
    expect(
      play("Green", () => [], 8),
      name,
    ).toBe(8);
    expect(play("Green", rides), name).toBeLessThan(60);
    expect(play("The wave", rides, 200), name).toBeLessThan(200);
    expect(sim.words[Word.chain], name).toBeGreaterThan(2);
    expect(
      play("Race", () => [], 8),
      name,
    ).toBe(8);
    expect(sim.words[Word.count], name).toBe(6);
    expect(
      play("Race", () => [...drives(60), "boost"]),
      name,
    ).toBeLessThan(60);
  }
});

test("the lesson never drives over the finish", async () => {
  const { sim, desk, course, play } = await street();
  play("Drive", () => []);
  desk.put(course.points.length * 4 - 460, 40);
  play("Boost", () => ["go"], 8);
  expect(sim.words[Word.phase]).toBe(Phase.race);
  expect(sim.words[Word.flags]! & Flag.done).toBe(0);
  expect(sim.floats[Car.s]).toBeLessThan(1000);
});

test("every key of the car is on the page of keys", () => {
  const rows = keyGroups().flatMap((g) => g.rows);
  for (const key of Object.keys(KEYS))
    expect(
      rows.some((r) => r.key === key),
      key,
    ).toBe(true);
});
