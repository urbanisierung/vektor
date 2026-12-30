import { Button, flag, Flag, Hero, HeldKind, Hour, World } from "@vektor/longshadow-wasm";
import type { Controls } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { WHERE } from "../story/where";
import { type Bare, bare } from "../whole/bare";
import { at, thing } from "../whole/moves";
import { createPilot } from "../whole/pilot";
import { ACTIONS } from "./api";
import { type Given, keyGroups, lessonSteps, practise } from "./learn";
import { defaultSettings } from "./settings";

const DT = 1 / 60;
const jump = (t: number): number => (t % 2 < 0.2 ? Button.jump : 0);
const both = (t: number): number => jump(t) | (t % 2 > 0.32 && t % 2 < 0.36 ? Button.parasol : 0);
type Hands = (t: number) => Partial<Controls>;

async function haverley() {
  const b: Bare = await bare();
  const { floats, valley } = b;
  let yaw = 0;
  const seen = { map: false, journal: false };
  const given: Given = {
    floats,
    words: b.sim.words,
    valley,
    view: () => yaw,
    face: (to) => (yaw = to),
    talking: () => b.busy(),
    seen,
  };
  practise(valley);
  const steps = lessonSteps(given);
  const step = (title: string) => steps.find((s) => s.title === title)!;
  const move = async (hands: Partial<Controls>) => {
    yaw = hands.yaw ?? yaw;
    await b.step({ x: 0, y: 0, buttons: 0, pitch: 0, ...hands, yaw });
  };
  /** Seconds until the step is done with what `hands` hold, or `limit`. */
  const play = async (title: string, hands: Hands, limit = 20): Promise<number> => {
    const it = step(title);
    it.begin?.();
    for (let t = 0; t < limit; t += DT) {
      await move(hands(t));
      if (Number(it.done(DT)) >= 1) return t;
    }
    return limit;
  };
  /** Follows a pilot's way until the step is done. */
  const follow = async (title: string, way: () => Promise<void>): Promise<boolean> => {
    const it = step(title);
    it.begin?.();
    let done = false;
    const real = b.step;
    b.step = async (c) => {
      await real(c);
      done ||= Number(it.done(DT)) >= 1;
    };
    await way();
    b.step = real;
    return done;
  };
  return { b, given, seen, steps, play, follow };
}

test("each move is done by the keys that it names, and not without", async () => {
  const { play } = await haverley();
  const title = "Walk and run";
  expect(await play(title, () => ({}), 3)).toBe(3);
  expect(await play(title, () => ({ y: 1, yaw: Math.PI }), 4)).toBe(4);
  expect(await play(title, () => ({ y: 1, yaw: 0, buttons: Button.sprint }))).toBeLessThan(5);
  expect(await play("Look round", () => ({ yaw: 1 }), 2)).toBe(2);
  expect(await play("Look round", (t) => ({ yaw: 1 - t }))).toBeLessThan(5);
});

test("she climbs the next wall, and glides out of a plain jump", async () => {
  const { play } = await haverley();
  expect(await play("Climb", () => ({}), 2)).toBe(2);
  expect(await play("Climb", () => ({ y: 1, yaw: (22.5 * Math.PI) / 180 }))).toBeLessThan(12);
  const fresh = await haverley();
  expect(await fresh.play("Glide", (t) => ({ y: 1, buttons: jump(t) }), 4)).toBe(4);
  expect(await fresh.play("Glide", (t) => ({ y: 1, buttons: both(t) }))).toBeLessThan(5);
});

test("Bram is spoken to, and sends her to the wheel, which her lamp wakes", async () => {
  const { b, follow } = await haverley();
  const p = createPilot(b, b.nav);
  expect(
    await follow("Talk", async () => {
      await p.walk(WHERE.bram.at[0], WHERE.bram.at[1], 1.6);
      await p.meet("Bram");
    }),
  ).toBe(true);
  expect(b.log.join()).toContain("Under the mill");
  const wheel = thing(p, HeldKind.wheel, WHERE.bram.at[0], 44, WHERE.bram.at[1]);
  const there = async (): Promise<void> => {
    const [x, , z] = at(p, wheel);
    await p.walk(x + 2.4, z + 2, 0.6);
    await p.wait(60);
  };
  expect(await follow("Wake the wheel", there)).toBe(false);
  const lit = async (): Promise<void> => {
    await p.lamp(true);
    await there();
  };
  expect(await follow("Wake the wheel", lit)).toBe(true);
  await p.lamp(false);
  // Taken again, the wheel stands again.
  expect(await follow("Wake the wheel", () => p.wait(30))).toBe(false);
});

test("any other hour will do", async () => {
  const { b, play } = await haverley();
  expect(await play("Turn the light", () => ({}), 2)).toBe(2);
  const turned = await play("Turn the light", (t) => {
    if (t === 0) b.turn(Hour.nine);
    return {};
  });
  expect(turned).toBeLessThan(5);
  expect(b.words[World.to]).toBe(Hour.nine);
});

test("the mower is met by the shield, then broken, at any hour before", async () => {
  const { b, given, play } = await haverley();
  await play("Turn the light", (t) => (t === 0 ? (b.turn(Hour.midnight), {}) : {}));
  const facing = (): number => {
    const o = given.floats;
    return Math.atan2(o[0]! - mower()[0], o[2]! - mower()[1]);
  };
  const mower = (): [number, number] => {
    const i = 36;
    return [given.floats[i + 1]!, given.floats[i + 3]!];
  };
  expect(await play("Shield", () => ({}), 4)).toBe(4);
  const guard = () => ({ yaw: facing(), buttons: Button.guard });
  expect(await play("Shield", guard)).toBeLessThan(12);
  expect(await play("Strike", () => ({}), 3)).toBe(3);
  let tick = 0;
  const fight = () => b.fight(0, tick++);
  expect(await play("Strike", fight, 60)).toBeLessThan(40);
  expect(given.floats[Hero.embers]).toBeGreaterThan(0);
});

test("beaten, she finds the mower before her again", async () => {
  const { given, play } = await haverley();
  // Nobody defends her: it takes all embers.
  let down = false;
  let again = false;
  await play(
    "Strike",
    () => {
      down ||= given.floats[Hero.embers] === 0;
      again ||= down && given.floats[Hero.embers] === 5 && given.floats[36] === 1;
      const o = given.floats;
      return { yaw: 0, y: Math.hypot(o[37]! - o[0]!, o[39]! - o[2]!) > 2 ? 0.4 : 0 };
    },
    90,
  );
  expect(down).toBe(true);
  expect(again).toBe(true);
});

test("map and journal both have to be opened", async () => {
  const { seen, play } = await haverley();
  expect(await play("Map and journal", () => ({}), 1)).toBe(1);
  seen.map = true;
  expect(await play("Map and journal", () => ({}), 1)).toBe(1);
  let t = 0;
  const open = () => ((seen.map = seen.journal = ++t > 1), {});
  expect(await play("Map and journal", open, 1)).toBeLessThan(1);
});

test("she has everything that the lesson needs, but no bell has rung", async () => {
  const { b } = await haverley();
  await b.step({ x: 0, y: 0, yaw: 0, pitch: 0, buttons: 0 });
  for (let i = 0; i < 3; i++) expect(flag(b.sim, Flag.TOOLS + i)).toBe(true);
  for (let h = 1; h < 6; h++) {
    expect(flag(b.sim, Flag.HOURS + h)).toBe(true);
    expect(flag(b.sim, Flag.BELLS + h)).toBe(false);
  }
});

test("every key that can be set is on the page of keys", () => {
  const rows = keyGroups(defaultSettings()).flatMap((g) => g.rows);
  // Four for one row of walking; the mouse, the hours by number and the page itself.
  expect(rows).toHaveLength(ACTIONS.length - 3 + 3);
});
