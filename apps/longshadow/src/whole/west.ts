/** Parts of ways through the west of the valley. Each begins anywhere on foot, with the opening done. */
import {
  Act,
  Button,
  Flag,
  HELD_STRIDE,
  HeldKind,
  Hero,
  HeroBit,
  Hour,
  UseKind,
} from "@vektor/longshadow-wasm";
import { WHERE } from "../story/where";
import { at, duel, glide, progress, type Route, thing, visit } from "./moves";
import { type Pilot, seconds } from "./pilot";

type Point = readonly [x: number, y: number, z: number];

/** The held things of one look, in their order. */
const looks = (p: Pilot, look: number): number[] => {
  const all = p.nav.held;
  const list: number[] = [];
  for (let i = 0; i * HELD_STRIDE < all.length; i++)
    if (all[i * HELD_STRIDE + 8] === look) list.push(i);
  return list;
};
/** So many metres from `a` on the way to `b`, seen from above. */
const along = (a: Point, b: Point, far: number): Point => {
  const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
  return [a[0] + ((b[0] - a[0]) / d) * far, a[1], a[2] + ((b[2] - a[2]) / d) * far];
};
const off = (p: Pilot, to: Point): number => p.off(to[0], to[2]);
const stands = (p: Pilot, to: Point, within: number): boolean =>
  (p.act() === Act.ground || p.act() === Act.roll) &&
  Math.abs(p.f[1]! - to[1]) < 0.4 &&
  off(p, to) < within;
const fixed = (p: Pilot): string =>
  p
    .pos()
    .map((v) => v.toFixed(1))
    .join();
/** The whole stick towards a point, up whatever stands there, until `done`. */
const push = async (
  p: Pilot,
  to: Point,
  what: string,
  done: () => boolean,
  most = seconds(20),
  buttons = 0,
): Promise<void> => {
  for (let t = 0; t < most && !done(); t++)
    await p.step({ y: 1, yaw: p.facing(to[0], to[2]), buttons });
  if (!done()) throw new Error(`${what}: not reached, at ${fixed(p)}, act ${p.act()}`);
};
/** Along the ground to a point, and to a stop there. */
const step = async (p: Pilot, to: Point, near = 0.2): Promise<void> => {
  await p.must(to[0], to[2], { near, most: seconds(6) });
  await p.wait(15);
};
/** Walks to `from`, jumps and comes to stand at `to`. */
const leap = async (p: Pilot, from: Point, to: Point, within: number, what: string) => {
  await step(p, from);
  for (let t = 0; t < 150; t++) {
    const there = off(p, to) < 0.25;
    await p.step({ y: there ? 0 : 1, yaw: p.facing(to[0], to[2]), buttons: Button.jump });
    if (t > 3 && stands(p, to, within)) break;
  }
  await p.wait(20);
  if (!stands(p, to, within + 0.3)) throw new Error(`${what}: missed, at ${fixed(p)}`);
};
/** The use key for a thing of the valley. In the game a talk or a note nearby would take it. */
const use = async (p: Pilot, what: string, kind: number = UseKind.flag): Promise<void> => {
  await p.wait(4);
  const said = p.host.near();
  if (said !== "") throw new Error(`${what}: the key goes to "${said}", at ${fixed(p)}`);
  if (p.f[Hero.use] !== kind)
    throw new Error(`${what}: is offered ${p.f[Hero.use]}, at ${fixed(p)}`);
  await p.press(Button.use, 30);
};
const rest = async (p: Pilot, x: number, z: number, what: string): Promise<void> => {
  await p.walk(x, z, 0.4);
  await p.until("the use key is free", 10, () => p.host.near() === "");
  await p.rest(what);
};
const planted = (p: Pilot): boolean => (p.f[Hero.bits]! & HeroBit.planted) !== 0;
const lands = (p: Pilot): Promise<void> =>
  p.until("lands", seconds(8), () => p.act() === Act.ground);

// Corrie Wood, `places::corrie`.
const TREE = [-590, -497] as const;
const LOOK = { root: 30, leaf: 31, limb: 32, logs: 34, wave: 40, hatch: 41, mirror: 42, lift: 44 };
const HUT_LAMP = [-539.2, -466.2] as const;
/** Round the great beech: compass degrees, metres out and up. */
const round = (p: Pilot, az: number, out: number, up: number): Point => {
  const a = (az * Math.PI) / 180;
  return [TREE[0] + Math.sin(a) * out, p.nav.height(...TREE) + up, TREE[1] - Math.cos(a) * out];
};
/** The middle of a leaf that lies level. */
const leaf = (p: Pilot, i: number): Point => {
  const o = looks(p, LOOK.leaf)[i]! * HELD_STRIDE;
  const [x, y, z, yaw, , , deep] = p.nav.held.subarray(o + 1, o + 8) as unknown as number[];
  return [x! - (Math.sin(yaw!) * deep!) / 2, y! + 0.07, z! - (Math.cos(yaw!) * deep!) / 2];
};

const topper: Route = async (p) => {
  await rest(p, ...HUT_LAMP, "at Corvin's hut");
  await p.walk(-548, -457, 1);
  await duel(p, Hour.six, "the Topper");
};

const beech: Route = async (p) => {
  const root = looks(p, LOOK.root)[0]!;
  const door = round(p, 90, 6.5, 0);
  await p.walk(door[0], door[2], 0.4);
  await p.lamp(true);
  await p.until("the root is out of the door", seconds(8), () => progress(p, root) >= 1);
  await p.lamp(false);
  await step(p, round(p, 0, 0, 0), 0.4);
  const sill = round(p, 45, 4.2, 8);
  await push(p, sill, "up inside to the knothole", () => stands(p, sill, 1));
  let from = sill;
  for (let i = 0; i < 6; i++) {
    const to = leaf(p, i);
    await leap(p, along(from, to, i === 0 ? 0.6 : 0.7), to, 1.1, `leaf ${i}`);
    from = to;
  }
  const on = round(p, 84, 3.8, 16.3);
  await leap(p, along(from, on, 0.7), on, 1.2, "the lower shelf");
  for (let az = 100; az < 213; az += 15) await step(p, round(p, az, 3.4, 16.3), 0.4);
  await step(p, round(p, 213, 8.4, 16.3));
  await step(p, round(p, 213, 7.4, 16.3));
  await p.press(Button.parasol, 30);
  const last = looks(p, LOOK.leaf)[6]!;
  await p.until("the leaf lies level", seconds(6), () => progress(p, last) >= 1);
  const bough = round(p, 213, 6.4, 16.3);
  const shelf = round(p, 205, 3, 19.2);
  const sunny = leaf(p, 6);
  await leap(p, along(sunny, bough, 1.7), sunny, 1.1, "the leaf in the sun");
  await leap(p, along(sunny, shelf, 0.7), shelf, 1.6, "the upper shelf");
  const fork = round(p, 0, 0, 25.6);
  await push(
    p,
    fork,
    "up the bark to the fork",
    () => p.act() === Act.ground && p.f[1]! > fork[1] - 0.6,
  );
};

const bellOfSix: Route = async (p) => {
  const limb = looks(p, LOOK.limb)[0]!;
  await step(p, round(p, 80, 1.2, 25.6), 0.3);
  await p.lamp(true);
  await p.until("the limb is down", seconds(10), () => progress(p, limb) >= 1);
  const platform = round(p, 80, 13.4, 25.6);
  await step(p, platform);
  await p.lamp(false);
  await p.host.shot?.("beech");
  const yaw = (-80 * Math.PI) / 180;
  const there = (x: number, z: number): Point => [
    platform[0] + x * Math.cos(yaw) + z * Math.sin(yaw),
    platform[1],
    platform[2] - x * Math.sin(yaw) + z * Math.cos(yaw),
  ];
  const bell = there(-1.05, -0.2);
  await step(p, along(bell, platform, 1));
  for (let t = 0; t < 3 && !p.has(Flag.BELLS + Hour.six); t++) {
    await p.step({ y: 0.4, yaw: p.facing(bell[0], bell[2]) });
    await p.press(Button.strike, 80);
  }
  p.need("Six rings", Flag.BELLS + Hour.six, Flag.HOURS + Hour.six);
};

/** Back for the parasol, and with it down. */
const beechOut: Route = async (p) => {
  await step(p, round(p, 80, 1.2, 25.6), 0.3);
  const shelf = round(p, 205, 3, 19.2);
  await push(p, shelf, "off the fork", () => p.act() !== Act.ground, 200);
  await lands(p);
  await step(p, shelf, 0.4);
  const bough = round(p, 213, 5, 16.3);
  await push(p, bough, "off the shelf", () => p.act() !== Act.ground, 200);
  await lands(p);
  await step(p, bough, 0.4);
  if (!planted(p)) throw new Error("the parasol is gone");
  await use(p, "the parasol", UseKind.parasol);
  p.host.say(`takes the parasol, ${p.f[Hero.embers]} embers`);
  const far = round(p, 213, 30, 0);
  await push(p, far, "off the bough", () => p.act() === Act.air, 300);
  await p.press(Button.parasol, 4);
  await push(p, far, "down", () => p.act() === Act.ground, seconds(40));
};

export const six: readonly Route[] = [topper, beech, bellOfSix, beechOut];

// Saltreach, `places::saltreach`.
const TAVERN_LAMP = [161.2, 781] as const;
/** The stair down the chalk: its turns, from the lip to the sand. */
const STAIR = [
  [152, 795],
  [150, 811],
  [150, 816],
  [149.2, 827.4],
  [165.8, 827.4],
  [165.8, 838.3],
  [149.2, 838.3],
  [149.2, 841.7],
  [165.8, 841.7],
  [165.8, 844.6],
  [149.2, 844.6],
  [149.2, 851],
  [165.8, 851],
  [165.8, 853.4],
  [149.2, 853.4],
  [149.2, 855.3],
  [161.8, 855.3],
  [161.8, 868],
] as const;
type Turn = (typeof STAIR)[number];
const [HATCH, CAPSTAN] = [176, 177];
/** From the middle of the wreck. */
const ship = (x: number, y: number, z: number): Point => [300 + x, y, 893 + z];

const downTheStair: Route = async (p) => {
  await rest(p, ...TAVERN_LAMP, "at the tavern of Saltreach");
  await p.walk(...STAIR[0], 0.6);
  for (const [x, z] of STAIR.slice(1)) await p.must(x, z, { near: 0.5 });
  if (p.f[1]! > 1.5) throw new Error(`not on the sand: ${fixed(p)}`);
};
const upTheStair: Route = async (p) => {
  const [foot, ...up] = STAIR.toReversed() as [Turn, ...Turn[]];
  await p.walk(foot[0], foot[1], 0.6);
  for (const [x, z] of up) await p.must(x, z, { near: 0.5 });
  if (p.f[1]! < 36) throw new Error(`not up the chalk: ${fixed(p)}`);
};

const rake: Route = async (p) => {
  await p.walk(243, 878, 1.5);
  await duel(p, Hour.dusk, "the Rake");
};

/** Over the high side of the after part, through the hatch, and the lens out of its crate. */
const hold: Route = async (p) => {
  const hatch = looks(p, LOOK.hatch)[0]!;
  const beside = ship(10.2, 0, 7);
  await p.walk(beside[0], beside[2], 0.6);
  await push(p, ship(10.2, 0, 0), "up her side", () => stands(p, ship(10.2, 3.8, 0.8), 0.8));
  await p.lamp(true);
  await p.until("the hatch is free", seconds(8), () => p.has(HATCH) && progress(p, hatch) >= 1);
  await p.lamp(false);
  await step(p, ship(8.7, 0, -0.6), 0.3);
  await push(p, ship(6.7, 0, -0.9), "through the hatch", () => p.f[1]! < 0.6, 300);
  await p.wait(40);
  if (p.has(Flag.LENS)) return;
  // Past the crates that lead out again.
  await push(p, ship(8.7, 0, -1.4), "past the crates", () => off(p, ship(8.7, 0, -1.4)) < 0.3);
  await push(p, ship(10.4, 0, -0.4), "to the crate", () => off(p, ship(10.4, 0, -0.4)) < 0.3);
  await use(p, "the lens");
  p.need("the lens", Flag.LENS);
};

const outOfTheHold: Route = async (p) => {
  await push(p, ship(5.2, 0, 0.1), "to the crates", () => off(p, ship(5.2, 0, 0.1)) < 0.3);
  for (let tries = 0; tries < 8 && p.f[1]! < 2.1; tries++) {
    await p.steer(...flat(ship(7.6, 0, 0)), 20);
    await p.steer(...flat(ship(7.6, 0, 0)), 30, Button.jump);
    await p.wait(15);
  }
  for (let tries = 0; tries < 6 && p.f[1]! < 2.5; tries++) {
    await p.steer(...flat(ship(7.4, 0, -3)), 30, Button.jump);
    await p.wait(30);
  }
  if (p.f[1]! < 2.4) throw new Error(`still in the hold: ${fixed(p)}`);
};
const flat = (to: Point): [number, number] => [to[0], to[2]];

const foremast: Route = async (p) => {
  const stand = ship(5.1, 0, 0.4);
  await push(p, ship(8.7, 0, -1.4), "past the crates", () => off(p, ship(8.7, 0, -1.4)) < 0.3);
  await push(p, ship(5.1, 0, -1.4), "past the crates", () => off(p, ship(5.1, 0, -1.4)) < 0.3);
  await push(p, stand, "to the mirror", () => off(p, stand) < 0.25);
  await p.wait(10);
  await p.until("the evening is on the windlass", seconds(15), () => p.has(CAPSTAN), {
    buttons: Button.use,
  });
  await p.wait(20, Button.use);
  await outOfTheHold(p);
  const pallet = ship(-11, 0, -3.97);
  const beside = ship(-11, 0, -7);
  await p.walk(beside[0], beside[2], 0.4);
  const lift = looks(p, LOOK.lift)[0]!;
  await p.until("the pallet is down", seconds(15), () => progress(p, lift) < 0.03);
  await step(p, pallet, 0.3);
  await p.until("the pallet is up", seconds(15), () => p.f[1]! > 5.4);
  // It leans to the land: the way up is on its back.
  for (const [x, z] of [
    [-12.4, -1.4],
    [-12.4, 1.2],
    [-11, 1.2],
  ] as const)
    await step(p, ship(x, 5.5, z), 0.3);
  await push(
    p,
    ship(-11, 14, -5),
    "up the foremast",
    () => p.f[1]! > 13.9 && p.act() === Act.ground,
    seconds(25),
  );
};

const bellOfDusk: Route = async (p) => {
  const bell = ship(-11, 14, -4.6);
  await step(p, ship(-11, 14, -3.7));
  await p.host.shot?.("foremast");
  for (let t = 0; t < 3 && !p.has(Flag.BELLS + Hour.dusk); t++) {
    await p.step({ y: 0.4, yaw: p.facing(bell[0], bell[2]) });
    await p.press(Button.strike, 80);
  }
  p.need("Dusk rings", Flag.BELLS + Hour.dusk, Flag.HOURS + Hour.dusk);
  await glide(p, 270, 870);
};

export const dusk: readonly Route[] = [downTheStair, rake, hold, foremast, bellOfDusk, upTheStair];

// The old wall above Sallow. Reading 1.
const HOIST = [-420.4, 383.3] as const;
const SLIDE = [-518, -458] as const;
/** In front of the gap, `sallow::GAP`. */
const GAP = [414.5, -155.6] as const;
const CAPSTONE = 78;

const masons: Route = async (p) => {
  await visit(p, WHERE.bram, "Bram", ["old stones", "didn't know", "Take it down", "north wall"]);
  p.need("Bram gives his north wall", Flag.MASONS);
};
/** Once by hand, the rest by the wheel. */
const stones: Route = async (p) => {
  await p.walk(...HOIST, 0.4);
  await p.wait(seconds(4));
  await use(p, "the crank");
  if (p.f[Hero.breath]! > 0.4) throw new Error("the crank cost no breath");
  const [x, , z] = at(p, thing(p, HeldKind.wheel, WHERE.bram.at[0], 44, WHERE.bram.at[1]));
  await p.walk(x + 2.4, z + 2, 0.6);
  await p.lamp(true);
  await p.until("the stones leave", seconds(20), () => p.has(Flag.WALL_STONES));
  await p.lamp(false);
  p.need("the stones are on their way", Flag.WALL_STONES);
};
const timber: Route = async (p) => {
  await visit(p, WHERE.corvin, "Corvin", ["stumps", "timber"]);
  p.need("Corvin gives timber", Flag.TIMBER);
  await p.walk(...SLIDE, 0.6);
  await p.lamp(true);
  await p.until("the props go down", seconds(12), () => p.has(Flag.WALL_TIMBER));
  await p.lamp(false);
  p.need("the props are on their way", Flag.WALL_TIMBER);
};
const gap: Route = async (p) => {
  await p.walk(...GAP, 0.6);
  await use(p, "to fill the gap");
  p.need("the gap is filled", Flag.WALL_LAID);
  const cap = looks(p, CAPSTONE)[0]!;
  for (let tries = 0; tries < 5 && !p.has(Flag.WALL_GAP); tries++) {
    await p.lamp(true);
    await p.until("the capstone swings home", seconds(10), () => {
      const now = progress(p, cap);
      return now > 0.44 && now < 0.5;
    });
    await p.lamp(false);
    await use(p, "the capstone");
  }
  p.need("the wall is whole", Flag.WALL_GAP, Flag.READINGS + 1);
};

export const wall: readonly Route[] = [masons, stones, timber, gap];
/** With only one of the two: either will do. */
export const wallByTimber: readonly Route[] = [timber, gap];

// The lighthouse, `map::LIGHTHOUSE`. Reading 4.
const LIGHT = [215, 815] as const;
const GALLERY = 16.8;

/** Down and up again for it. Round the Rake, which need not be met for this. */
const lens: Route = async (p) => {
  if (p.has(Flag.LENS)) return;
  await downTheStair(p);
  for (const [x, z] of [
    [240, 858],
    [290, 860],
    [328, 880],
  ] as const)
    await p.walk(x, z, 1);
  await hold(p);
  await p.lamp(true);
  await push(p, ship(8.7, 0, -1.4), "past the crates", () => off(p, ship(8.7, 0, -1.4)) < 0.3);
  await push(p, ship(5.1, 0, -1.4), "past the crates", () => off(p, ship(5.1, 0, -1.4)) < 0.3);
  await outOfTheHold(p);
  await p.lamp(false);
  await upTheStair(p);
};
const lampRoom: Route = async (p) => {
  const [x, z] = LIGHT;
  const floor = p.nav.height(x, z) + GALLERY;
  await p.walk(x + 4.5, z, 0.4);
  await push(
    p,
    [x, 0, z],
    "up the lighthouse",
    () => p.act() === Act.ground && p.f[1]! > floor - 0.2,
    seconds(50),
  );
  await step(p, [x + 1.4, floor, z + 0.6], 0.3);
  await use(p, "the old lamp");
  p.need("the lighthouse shines", Flag.LIGHTHOUSE);
  await p.host.shot?.("lighthouse");
  // It is shuttered to the land.
  await step(p, [x + 3, floor, z + 0.6], 0.3);
  await glide(p, x + 25, z - 45);
};
/** The mirror on hilltop `i`, by hand, until its light is on the next. */
const heliograph =
  (i: number, spot: { at: readonly [number, number] }): Route =>
  async (p) => {
    await visit(p, spot, "Read");
    await p.walk(spot.at[0] + 2.85, spot.at[1] - 2.85, 0.4);
    await p.wait(4);
    if (p.host.near() !== "") throw new Error(`the key goes to ${p.host.near()}, at ${fixed(p)}`);
    if (p.f[Hero.use] !== UseKind.turn) throw new Error(`no mirror to turn, at ${fixed(p)}`);
    await p.until("the mirror finds the next", seconds(16), () => p.has(Flag.HELIOGRAPHS + i), {
      buttons: Button.use,
    });
    p.need(`mirror ${i}`, Flag.HELIOGRAPHS + i);
  };

const aunesWatch: Route = async (p) => {
  await visit(p, WHERE.aune, "Aune", ["dark on the land side", "shines inland", "still know"]);
};
const SIGNAL = ["flashes once"];
const signal: Route = async (p) => {
  await visit(p, WHERE.bram, "Bram", SIGNAL);
  await visit(p, WHERE.nettie, "Nettie", SIGNAL);
  await visit(p, WHERE.jory, "Jory", SIGNAL);
  await visit(p, WHERE.corvin, "Corvin", SIGNAL);
  p.need("the valley is warned", Flag.READINGS + 4);
};

export const warning: readonly Route[] = [aunesWatch, lens, lampRoom, signal];
export const warningByMirrors: readonly Route[] = [
  heliograph(0, WHERE.plate0),
  heliograph(3, WHERE.plate3),
  async (p) => p.need("the mirrors light the lamp room", Flag.LIGHTHOUSE),
  aunesWatch,
  signal,
];

const LAMP = ["Your mother is in Sallow", "all woke", "I need a lamp"];
/** Five of the six that the road needs; the others are in the east. */
export const lampsWest: Route = async (p) => {
  await visit(p, WHERE.nettie, "Nettie", LAMP);
  await p.meet("Nettie", LAMP);
  await visit(p, WHERE.bram, "Bram", LAMP);
  await visit(p, WHERE.jory, "Jory", LAMP);
  await visit(p, WHERE.corvin, "Corvin", LAMP);
  await visit(p, WHERE.aune, "Aune", LAMP);
  p.need("five lamps", ...[0, 1, 2, 5, 8].map((i) => Flag.LAMPS + i));
};
