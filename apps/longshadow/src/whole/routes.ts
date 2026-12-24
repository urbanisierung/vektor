/** The game from the first minute to its endings, as somebody who knows the way plays it. */
import {
  Button,
  Flag,
  HELD_STRIDE,
  HeldKind,
  Hero,
  Hour,
  THING_STRIDE,
  THINGS_AT,
} from "@vektor/longshadow-wasm";
import { WHERE } from "../story/where";
import * as east from "./east";
import { at, duel, glide, progress, type Route, thing, visit } from "./moves";
import { seconds } from "./pilot";
import * as west from "./west";

export const opening: Route = async (p) => {
  await visit(p, WHERE.bram, "Bram");
  p.need("Bram gives the lamp", Flag.TOOLS);
  const [x, , z] = at(p, thing(p, HeldKind.wheel, WHERE.bram.at[0], 44, WHERE.bram.at[1]));
  await p.walk(x + 2.4, z + 2, 0.6);
  await p.lamp(true);
  await p.wait(90);
  p.need("the wheel turns", Flag.MILL_WHEEL);
  await visit(p, WHERE.bram, "Bram");
  await p.lamp(false);
  p.need("parasol and striker", Flag.TOOLS + 1, Flag.TOOLS + 2);
};

const TOWER = [-526, 128] as const;
const LOFT = 33.2;
const BELFRY = 39.6;
export const nine: Route = async (p) => {
  const [cx, cz] = TOWER;
  await p.walk(-468.5, 132.6, 0.4);
  await p.hop(-473.6, 134.2);
  for (const [a, b, c, d] of [
    [-475.3, 134.2, -478.8, 134],
    [-480.8, 133.8, -484.4, 133.1],
    [-486.4, 132.8, -489.6, 131.8],
    [-491.5, 131.6, -494.5, 131],
  ] as const) {
    await p.steer(a, b, 60);
    await p.hop(c, d);
  }
  await p.host.shot?.("dipper");
  await duel(p, Hour.nine, "the Dipper");
  await p.must(cx + 6, cz, { near: 0.4 });
  // The door is held water.
  await p.lamp(true);
  await p.steer(cx + 1.7, cz + 1.2, 200);
  await p.lamp(false);
  await p.wait(30);
  // Up the column, off its top.
  await p.steer(cx - 0.4, cz, 90);
  for (let i = 0; i < 600 && p.f[1]! < LOFT - 0.1; i++) await p.steer(cx + 1.25, cz, 1);
  await p.steer(cx + 2.4, cz, 90);
  if (Math.abs(p.f[1]! - LOFT) > 0.2) throw new Error(`not on the loft: ${p.pos()}`);
  await p.steer(cx + 1, cz + 1.8, 90);
  await p.lamp(true);
  const lift = thing(p, HeldKind.lift, cx - 1.15, LOFT, cz - 1.15);
  await p.steer(cx - 1.15, cz + 0.6, 90);
  await p.until("the lift is down", 700, () => progress(p, lift) < 0.05);
  await p.steer(cx - 1.15, cz - 1.15, 60);
  await p.until("the lift is up", 700, () => p.f[1]! > BELFRY - 0.1);
  await p.steer(cx + 1.5, cz - 1.15, 90);
  await p.lamp(false);
  await p.steer(cx + 1.9, cz, 60);
  await p.steer(cx, cz, 16);
  await p.press(Button.strike, 80);
  p.need("Nine rings", Flag.BELLS + Hour.nine, Flag.HOURS + Hour.nine);
  await p.host.shot?.("belfry");
};

const nineOut: Route = async (p) => {
  await p.steer(TOWER[0] + 1.9, TOWER[1] + 1, 60);
  await glide(p, TOWER[0] + 60, TOWER[1]);
  // Off the churchyard; the rest is swum.
  if (p.f[Hero.pos]! < -490) await p.go(-488, 131, { near: 1.5 });
};

const corner = (i: number): [number, number, number] => {
  const y = Math.floor(i / 2) * 11.3 + (i % 2 === 1 ? 6.55 : 0);
  return [[5.6, 5.6, -5.6, -5.6][i % 4]!, y, [7, -7, -7, 7][i % 4]!];
};
const to = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const HALL = 119.55;
const climb: Route = async (p) => {
  const g = p.nav.height(0, 0) - 0.15;
  const up = async (...list: number[]): Promise<void> => {
    for (const i of list) {
      const [x, y, z] = corner(i);
      await p.must(x, z, { y: g + y, near: 0.45, most: seconds(25) });
    }
  };
  await p.walk(0, 28, 0.6);
  await p.until("the door is open", 400, () => p.has(Flag.NEEDLE_OPEN));
  await p.wait(240);
  await p.must(0, 5);
  await up(...to(0, 6));
  p.need("first landing", Flag.LANDINGS);
  await up(7, 8);
  const lift = thing(p, HeldKind.lift, 0, g + corner(8)[1], 0);
  const o = THINGS_AT + lift * THING_STRIDE;
  await p.must(p.f[o]!, p.f[o + 2]!);
  await p.lamp(true);
  await p.until(
    "the weight is half way",
    seconds(12),
    () => progress(p, lift) > 0.47 && progress(p, lift) < 0.53,
  );
  await p.lamp(false);
  await up(10, 11);
  p.need("second landing", Flag.LANDINGS + 1);
  await up(...to(12, 16));
  const [a, b] = [g + corner(16)[1] - 1, g + corner(17)[1] + 0.7];
  const stones: [number, number, number][] = [];
  for (let i = 0; i * HELD_STRIDE < p.nav.held.length; i++) {
    const h = p.nav.held.subarray(i * HELD_STRIDE, (i + 1) * HELD_STRIDE);
    const top = h[2]! + h[6]! / 2;
    if (
      h[0] === HeldKind.rock &&
      Math.abs(h[1]!) < 16 &&
      Math.abs(h[3]!) < 12 &&
      h[6]! > 1 &&
      top >= a &&
      top < b
    )
      stones.push([h[1]!, top, h[3]!]);
  }
  for (const [x, y, z] of stones.toSorted((s, t) => t[2] - s[2])) await p.must(x, z, { y });
  await up(17, 18);
  p.need("third landing", Flag.LANDINGS + 2);
  const sit = corner(18);
  await p.steer(-3.4, sit[2] + 2, 60);
  await p.rest("on the third landing");
  await p.host.shot?.("landing");
  await p.steer(-5.6, sit[2] + 0.5, 60);
  await up(19, 20, 21);
  await duel(p, Hour.held, "the Escapement");
  await p.host.shot?.("hall");
  if (Math.abs(p.f[1]! - g - HALL) > 0.5) throw new Error(`not in the hall: ${p.pos()}`);
};

/** What Tam says to Oda, and then the last sequence to its end. */
const finish =
  (...says: string[]): Route =>
  async (p) => {
    await p.go(WHERE.oda.at[0] - 1.6, WHERE.oda.at[1] + 0.3, { near: 0.6 });
    await p.meet("Oda", says);
    await p.until("the hour strikes", 60, () => p.has(Flag.HOUR_STRUCK));
    for (let i = 0; i < 40 && !p.has(Flag.EVENING); i++) {
      for (let t = 0; t < seconds(10) && !p.has(Flag.EVENING); t++) await p.step();
      await p.host.shot?.(`end-${i}`);
    }
    p.need("the evening", Flag.EVENING);
  };

/** The evening world: somebody to talk to at the table, and the light still turns. */
const evening =
  (labels: readonly (keyof typeof EVENING)[]): Route =>
  async (p) => {
    // Off the open east side of the hall, over the Quarter.
    await p.steer(9, 0, 120);
    await glide(p, 60, 10);
    for (const who of labels) await visit(p, WHERE[who], EVENING[who]);
    const hour = [Hour.six, Hour.nine, Hour.noon, Hour.dusk, Hour.midnight].find((h) =>
      p.has(Flag.HOURS + h),
    );
    await p.turn(hour!);
    p.host.say(`${(p.ticks / 3600).toFixed(1)} min  evening, ${p.falls} falls, ${p.bells()} bells`);
  };
const EVENING = {
  odaHome: "Oda Marrel",
  inesHome: "Ines Marrel",
  osricHome: "Osric Bunn",
} as const;

const held: Route = async (p) => {
  await p.turn(Hour.held);
  await p.lamp(false);
};
const readings =
  (...done: number[]): Route =>
  async (p) => {
    for (let i = 0; i < 5; i++)
      if (p.has(Flag.READINGS + i) !== done.includes(i))
        throw new Error(`reading ${i} is ${p.has(Flag.READINGS + i)}`);
  };

export const ROUTES: Readonly<Record<string, readonly Route[]>> = {
  /** One bell, no preparation. */
  short: [
    opening,
    nine,
    nineOut,
    climb,
    finish("It is time", "put it down"),
    evening(["odaHome", "osricHome"]),
  ],
  /** Everything, west first. She tells Oda what one raised arm means, and answers with two. */
  whole: [
    opening,
    ...west.wall,
    west.lampsWest,
    ...west.warning,
    nine,
    nineOut,
    ...west.dusk,
    ...west.six,
    east.noon,
    east.tarn,
    east.road,
    east.lamps,
    east.sallow,
    east.midnight,
    readings(0, 1, 2, 3, 4),
    held,
    climb,
    finish("It is time", "not a wave", "Raise both arms"),
    evening(["odaHome", "inesHome", "osricHome"]),
  ],
  /** From the far end, half done: the road and the wall. */
  half: [
    opening,
    east.midnight,
    east.road,
    ...west.wallByTimber,
    readings(1, 2),
    held,
    climb,
    finish("It is time", "put it down"),
    evening(["odaHome", "osricHome"]),
  ],
  /** Four of five; the lens never needed; the last bell after the last reading. */
  four: [
    opening,
    east.sallow,
    ...west.warningByMirrors,
    east.tarn,
    ...west.wall,
    west.lampsWest,
    east.lamps,
    ...west.six,
    readings(0, 1, 3, 4),
    held,
    climb,
    finish("It is time", "not a wave", "the rest of it"),
    evening(["odaHome", "osricHome"]),
  ],
};
