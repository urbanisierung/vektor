/** The game from the first minute to its endings, as somebody who knows the way plays it. */
import {
  awake,
  Button,
  Flag,
  Foe,
  FoeAct,
  FOE_STRIDE,
  FOES_AT,
  FoeKind,
  HELD_STRIDE,
  HeldKind,
  Hero,
  Hour,
  MAX_FOES,
  Thing,
  THING_STRIDE,
  THINGS_AT,
} from "@vektor/longshadow-wasm";
import { WHERE } from "../story/where";
import { type Pilot, seconds } from "./pilot";

type Route = (p: Pilot) => Promise<void>;
type Spot = { at: readonly [number, number]; y?: number };

const near = (p: Pilot, spot: Spot, by = 1.6) => p.walk(spot.at[0], spot.at[1], by);
const visit = async (p: Pilot, spot: Spot, label: string, wants?: string[]): Promise<void> => {
  await near(p, spot);
  await p.meet(label, wants);
};
/** The held thing that `is` accepts and that stands nearest to a point. */
const thing = (p: Pilot, kind: number, x: number, y: number, z: number): number => {
  let best = -1;
  let least = Infinity;
  const all = p.nav.held;
  for (let i = 0; i * HELD_STRIDE < all.length; i++) {
    const o = i * HELD_STRIDE;
    if (all[o] !== kind) continue;
    const d = Math.hypot(all[o + 1]! - x, all[o + 2]! - y, all[o + 3]! - z);
    if (d < least) [best, least] = [i, d];
  }
  return best;
};
const at = (p: Pilot, i: number): [number, number, number] => {
  const o = i * HELD_STRIDE;
  return [p.nav.held[o + 1]!, p.nav.held[o + 2]!, p.nav.held[o + 3]!];
};
const progress = (p: Pilot, i: number): number => p.f[THINGS_AT + i * THING_STRIDE + Thing.progress]!;

/** The bell warden here, until it lies broken. */
const duel = async (p: Pilot, hour: number, what: string): Promise<void> => {
  if (p.has(Flag.BELL_WARDENS + hour)) return;
  for (let tries = 1; tries <= 3; tries++) {
    const find = (): number => {
      for (let i = 0; i < MAX_FOES; i++) {
        const o = FOES_AT + i * FOE_STRIDE;
        if (p.f[o] === FoeKind.bell && p.f[o + Foe.extra] === hour) return i;
      }
      return -1;
    };
    await p.until(`${what} is there`, 300, () => find() >= 0);
    const begun = p.ticks;
    const lost = p.falls;
    await p.fight(find(), seconds(600)).catch((e) => {
      if (tries === 3) throw e;
    });
    await p.wait(30);
    if (p.has(Flag.BELL_WARDENS + hour)) {
      const left = p.f[Hero.embers];
      return p.need(`${what} broken in ${((p.ticks - begun) / 60).toFixed(0)} s, ${left} embers left`, Flag.BELL_WARDENS + hour);
    }
    throw new Error(`${what} has beaten her: ${p.falls - lost} falls, ${p.pos()}`);
  }
};

const opening: Route = async (p) => {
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
const nine: Route = async (p) => {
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

/** Out of a height: a jump, the parasol, and down to a point. */
const glide = async (p: Pilot, x: number, z: number): Promise<void> => {
  for (let t = 0; t < seconds(90); t++) {
    const a = p.act();
    if (p.off(x, z) < 6 && a === 0) return;
    const jump = t % 50 < 6 && t < 200;
    const open = a === 1 && t % 30 < 2 && t > 12;
    await p.step({ y: 1, yaw: p.facing(x, z), buttons: (jump ? Button.jump : 0) | (open ? Button.parasol : 0) });
    if (t > 200 && a === 0) return;
  }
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
const HALL = 119.55;
const climb: Route = async (p) => {
  const g = p.nav.height(0, 0) - 0.15;
  const up = async (...list: number[]): Promise<void> => {
    for (const i of list) {
      const [x, y, z] = corner(i);
      await p.must(x, z, { y: g + y, near: 0.45, most: seconds(25) });
    }
  };
  const to = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i);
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
  await p.until("the weight is half way", seconds(12), () => progress(p, lift) > 0.47 && progress(p, lift) < 0.53);
  await p.lamp(false);
  await up(10, 11);
  p.need("second landing", Flag.LANDINGS + 1);
  await up(...to(12, 16));
  const [a, b] = [g + corner(16)[1] - 1, g + corner(17)[1] + 0.7];
  const stones: [number, number, number][] = [];
  for (let i = 0; i * HELD_STRIDE < p.nav.held.length; i++) {
    const h = p.nav.held.subarray(i * HELD_STRIDE, (i + 1) * HELD_STRIDE);
    const top = h[2]! + h[6]! / 2;
    if (h[0] === HeldKind.rock && Math.abs(h[1]!) < 16 && Math.abs(h[3]!) < 12 && h[6]! > 1 && top >= a && top < b)
      stones.push([h[1]!, top, h[3]!]);
  }
  for (const [x, y, z] of stones.sort((s, t) => t[2] - s[2])) await p.must(x, z, { y });
  await up(17, 18);
  p.need("third landing", Flag.LANDINGS + 2);
  const sit = corner(18);
  await p.steer(-3.4, sit[2] + 2, 60);
  await p.rest("on the third landing");
  await p.host.shot?.("landing");
  await p.steer(-5.6, sit[2] + 0.5, 60);
  await up(19, 20, 21);
  await p.steer(2, -3, 120);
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
    await p.until("the evening", seconds(400), () => p.has(Flag.EVENING));
    p.need("the evening", Flag.EVENING);
  };

void awake;
void FoeAct;
export const ROUTES: Readonly<Record<string, Route | readonly Route[]>> = {
  /** One bell, no preparation. */
  short: [opening, nine, nineOut, climb, finish("It is time", "put it down")],
};
