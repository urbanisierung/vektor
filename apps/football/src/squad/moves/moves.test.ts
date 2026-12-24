import { readFile } from "node:fs/promises";
import { About, Body, LAYOUT, Match, Now, Part } from "@vektor/football-wasm";
import { bone, createRig } from "@vektor/people";
import { loadSim } from "@vektor/shell";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import { blank, play, REST, SCENES } from "../scenes";
import { type Measured, measure, share } from "./match";
import { Mover } from "./mover";

const wasm = new URL("../../../../../packages/football-wasm/dist/sim.wasm", import.meta.url);
const all = !process.env["CI"] || process.env["FOOTBALL"];

/** Largest way of head, hands and feet against the body in a frame; whether everything is a number. */
function watch(
  name: string,
  numbers: Record<string, number>,
  seconds = 4,
): { far: number; sound: boolean; lowest: number } {
  const seen = blank();
  const mover = new Mover(createRig(REST), 5);
  const joints = ["head", "handL", "handR", "footL", "footR"].map((n) => bone(n) * 3);
  const old = new Float32Array(joints.length * 3);
  let [far, sound, lowest] = [0, true, 9];
  let first = true;
  play(
    SCENES[name]!((key, or) => numbers[key] ?? or),
    seconds,
    seen,
    () => {
      mover.update(seen, 0, Match.players, Now.players);
      const { at } = mover.rig;
      joints.forEach((j, n) => {
        const now = [at[j]! - mover.x, at[j + 1]!, at[j + 2]! - mover.z] as const;
        const way = Math.hypot(...now.map((v, c) => v - old[n * 3 + c]!));
        if (!first) far = Math.max(far, way);
        sound &&= Number.isFinite(way);
        lowest = Math.min(lowest, now[1]);
        old.set(now, n * 3);
      });
      first = false;
    },
  );
  return { far, sound, lowest };
}

it("time may stand still at the very moment a foot meets the ball", () => {
  for (const part of [Part.leftFoot, Part.rightFoot, Part.head, Part.bothHands]) {
    const seen = blank();
    const mover = new Mover(createRig(REST), 5);
    let due = 0.2;
    play(
      SCENES["run"]!((_, or) => or),
      0.5,
      seen,
      () => {
        const f = Match.players;
        seen.floats[f + Body.meetIn] = due = Math.max(0, due - seen.dt);
        for (let c = 0; c < 3; c++)
          seen.floats[f + Body.meetAt + c] = seen.floats[f + c]! + (c === 1 ? 0.11 : 0.4);
        seen.words[Now.players + About.part] = part;
        if (due === 0) seen.dt = 0;
        mover.update(seen, 0, f, Now.players);
        expect(mover.rig.at.every(Number.isFinite)).toBe(true);
      },
    );
  }
});

describe("every move", () => {
  const cases: [string, Record<string, number>][] = [
    ...[
      "idle",
      "run",
      "start",
      "stop",
      "pass",
      "shoot",
      "loft",
      "volley",
      "tackle",
      "dribble",
      "trap",
      "slide",
      "hold",
    ].map((name): [string, Record<string, number>] => [name, {}]),
    ...["catch", "punch", "throw", "throwin"].map((name): [string, Record<string, number>] => [
      name,
      {},
    ]),
    ...[0, 1, 2].map((variant): [string, Record<string, number>] => [
      "head",
      { variant, meet: 0.3, long: 1.6 },
    ]),
    ...[0, 1].map((variant): [string, Record<string, number>] => ["dive", { variant }]),
    ...[0, 1, 2].map((variant): [string, Record<string, number>] => ["fall", { variant }]),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((variant): [string, Record<string, number>] => [
      "trick",
      { variant },
    ]),
    ...[0, 1, 2, 3, 4, 5].map((variant): [string, Record<string, number>] => [
      "celebrate",
      { variant },
    ]),
    ...[0, 1, 2, 3, 4].map((variant): [string, Record<string, number>] => ["react", { variant }]),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((variant): [string, Record<string, number>] => [
      "signal",
      { variant },
    ]),
  ];
  it.each(cases)("%s %o flows and stays on the grass", (name, numbers) => {
    const { far, sound, lowest } = watch(name, numbers);
    expect(sound).toBe(true);
    // Feet that kick are quickest: 0.55 m in a frame is 33 m/s.
    expect(far).toBeLessThan(0.55);
    expect(lowest).toBeGreaterThan(-0.05);
  });
});

it("a foot stands still while the body goes over it", () => {
  const seen = blank();
  const mover = new Mover(createRig(REST), 3);
  const toe = bone("toeL") * 3;
  let [x, z, still, most] = [0, 0, 0, 0];
  play(
    SCENES["run"]!((key, or) => (key === "v" ? 6 : or)),
    3,
    seen,
    (t) => {
      mover.update(seen, 0, Match.players, Now.players);
      const { at } = mover.rig;
      const way = Math.hypot(at[toe]! - x, at[toe + 2]! - z);
      [x, z] = [at[toe]!, at[toe + 2]!];
      if (t > 0 && mover.gait.feet[0].is === 0) {
        still++;
        if (still > 1) most = Math.max(most, way);
      } else still = 0;
    },
  );
  expect(most).toBeLessThan(0.03);
});

it("rests for one frame, never for two, and never when the ball comes", () => {
  const seen = blank();
  const mover = new Mover(createRig(REST), 3);
  const f = Match.players;
  seen.floats[f + Body.meetIn] = 99;
  mover.update(seen, 0, f, Now.players);
  expect(mover.pause(seen, f)).toBe(true);
  expect(mover.pause(seen, f)).toBe(false);
  mover.update(seen, 0, f, Now.players);
  expect(mover.dt).toBeCloseTo(2 / 60);
  seen.floats[f + Body.meetIn] = 0.2;
  expect(mover.pause(seen, f)).toBe(false);
});

describe.runIf(all)("a minute and a half of a match", { timeout: 120_000 }, () => {
  let m: Measured;
  beforeAll(async () => {
    m = measure(await loadSim(await readFile(wasm), LAYOUT), 3, 5400);
  }, 120_000);
  it("feet, heads and hands meet the ball within 4 cm", () => {
    const met = [...m.gaps.values()].flat();
    expect(met.length).toBeGreaterThan(100);
    // Balls that somebody else took are out of reach; so are the few that the match announces a frame ahead.
    const reached = met.filter((gap) => gap < 0.75);
    expect(met.length - reached.length).toBeLessThan(met.length * 0.06);
    expect(share(reached, 0.5)).toBeLessThan(0.01);
    expect(share(reached, 0.95)).toBeLessThan(0.04);
  });
  it("standing feet do not slide", () => {
    expect(share(m.slides, 0.5)).toBeLessThan(0.002);
    expect(share(m.slides, 0.98)).toBeLessThan(0.02);
  });
  it("nobody jumps in a frame", () => {
    // 5400 frames of 25 people: all but a handful stay below half a metre.
    expect(m.leaps.filter((l) => l.far > 0.5).length).toBeLessThan(60);
    expect(m.leaps[0]!.far).toBeLessThan(1.1);
  });
  it("nobody sinks into the grass", () => {
    for (const [who, deep] of m.deep) expect(deep, who).toBeLessThan(0.17);
  });
});
