import { readFile } from "node:fs/promises";
import { Button, Car, Flag, LAYOUT, openDesk, openRoad, Phase, Word } from "@vektor/formula-wasm";
import { createHands } from "@vektor/racing";
import { type Controls, loadSim } from "@vektor/shell";
import { beforeAll, expect, test } from "vite-plus/test";
import { KEYS } from "../feel/controls";
import { bendsOf, keyGroups, lessonSteps } from "./learn";
import { createStore } from "./store";

const DT = 1 / 60;
const wasm = new URL("../../../../packages/formula-wasm/dist/sim.wasm", import.meta.url);
let bytes: Uint8Array<ArrayBuffer>;
beforeAll(async () => void (bytes = await readFile(wasm)));

type Held = readonly (keyof typeof KEYS)[];

async function circuit(track = 0) {
  const sim = await loadSim(bytes, LAYOUT);
  sim.solo(0, 1, track, 1);
  const desk = openDesk(sim);
  const road = openRoad(sim, track);
  const { help } = createStore({ getItem: () => null, setItem: () => {} }).settings;
  const hands: Controls = { x: 0, y: 0, buttons: 0, yaw: 0, pitch: 0 };
  const wheel = createHands();
  const steps = lessonSteps({
    sim,
    road,
    desk,
    hands,
    session: {
      alone: () => desk.trial(),
      among: () => desk.race(5, 19, 19, 0),
      without: (bits) => desk.help(help & ~bits),
    },
  });
  /** Metres per second that one may have here to meet the ideal line's speeds ahead, driven with care. */
  const n = Math.floor(road.length / 5);
  const ideal = road.ideal(Array.from({ length: n }, (_, i) => i * 5)).slice();
  const may = (s: number): number => {
    let v = 99;
    for (let k = 0; k < 60; k++) {
      const there = 0.8 * ideal[((Math.floor(s / 5) + k) % n) * 2 + 1]!;
      v = Math.min(v, Math.sqrt(there * there + 2 * 16 * k * 5));
    }
    return v;
  };
  const drives = (): Held =>
    sim.floats[Car.speed]! > may(sim.floats[Car.s]!) ? ["brake"] : ["go"];
  /** The same by somebody who stays on the brake until it is slow enough. */
  let foot: Held = ["go"];
  const brakes = (): Held => {
    const v = sim.floats[Car.speed]!;
    const most = may(sim.floats[Car.s]!);
    if (v > most) foot = ["brake"];
    else if (v < 0.8 * most) foot = ["go"];
    return foot;
  };
  /** Seconds until the step is done with what is held, or `limit`. */
  const play = (title: string, held: (t: number) => Held, limit = 60, begin = true): number => {
    const step = steps.find((s) => s.title === title)!;
    if (begin) step.begin?.();
    sim.view(1);
    for (let t = 0; t < limit; t += DT) {
      const down = held(t);
      const on = (key: keyof typeof KEYS): number => (down.includes(key) ? 1 : 0);
      const speed = sim.floats[Car.speed]!;
      wheel.update(on("right") - on("left"), on("go") - on("brake"), true, speed, DT);
      hands.x = wheel.steer;
      hands.y = wheel.pedal;
      hands.buttons = on("battery") * Button.push + on("wings") * Button.wings;
      if (down.includes("box")) desk.box(1);
      sim.setControls(hands);
      sim.step();
      sim.view(1);
      if (Number(step.done(DT)) >= 1) return t;
    }
    return limit;
  };
  return { sim, desk, play, drives, brakes };
}

test("each step ends by what it names, and not by driving without it", async () => {
  const { play, drives } = await circuit();
  expect(play("Throttle", () => [], 5)).toBe(5);
  expect(play("Throttle", () => ["go"])).toBeLessThan(8);
  expect(play("Steer", drives, 5)).toBe(5);
  expect(play("Steer", (t) => [...drives(), t % 2 < 1 ? "left" : "right"])).toBeLessThan(6);
  expect(play("Wings", drives, 20)).toBe(20);
  expect(play("Wings", () => [...drives(), "wings"])).toBeLessThan(40);
  expect(play("Battery", drives, 20)).toBe(20);
  expect(play("Battery", () => [...drives(), "battery"])).toBeLessThan(20);
});

test("braking counts before a bend, and a bend taken flat out is not a clean one", async () => {
  const { sim, play, drives, brakes } = await circuit();
  play("Throttle", () => ["go"]);
  expect(play("Brake early", () => ["go"], 12)).toBe(12);
  play("Throttle", () => ["go"]);
  expect(play("Brake early", brakes)).toBeLessThan(40);
  play("Throttle", () => ["go"]);
  expect(play("One clean bend", () => ["go"], 12)).toBe(12);
  play("Throttle", () => ["go"]);
  expect(play("One clean bend", drives)).toBeLessThan(40);
  expect(sim.words[Word.flags]! & Flag.wide).toBe(0);
});

test("a lap counts once it is whole and clean", async () => {
  const { play, drives } = await circuit();
  const lap = play("A lap that counts", drives, 200);
  expect(lap).toBeGreaterThan(60);
  expect(lap).toBeLessThan(120);
});

test("the race: one place won, then the call for a stop", async () => {
  const { sim, play, drives } = await circuit();
  expect(play("The start", () => [], 15)).toBe(15);
  expect(sim.words[Word.phase]).toBe(Phase.race);
  expect(play("The start", drives)).toBeLessThan(40);
  expect(play("The pit stop", drives, 5)).toBe(5);
  expect(play("The pit stop", () => ["go", "box"])).toBeLessThan(1);
});

test("the bends of every circuit are found", async () => {
  for (const track of Array(15).keys()) {
    const sim = await loadSim(bytes, LAYOUT);
    expect(bendsOf(openRoad(sim, track)).length, `track ${track}`).toBeGreaterThan(3);
  }
});

test("every key of the car is on the page of keys", () => {
  const rows = keyGroups().flatMap((g) => g.rows);
  for (const key of Object.keys(KEYS))
    expect(
      rows.some((r) => r.key === key),
      key,
    ).toBe(true);
});
