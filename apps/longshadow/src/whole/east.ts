/** Parts of the way through the game that lie in the east: each starts on foot anywhere in the valley, after the opening. */
import { Button, Flag, HELD_STRIDE, HeldKind, Hero, Hour } from "@vektor/longshadow-wasm";
import { Told } from "../story/told";
import { WHERE } from "../story/where";
import { at, duel, glide, near, progress, type Route, thing, visit } from "./moves";
import { type Pilot, seconds, wrap } from "./pilot";

/** The use key where the story does not take it: near somebody it talks instead. */
const use = async (p: Pilot, what: string, rest = 40): Promise<void> => {
  await p.wait(25);
  if (p.host.near()) throw new Error(`${what}: the key goes to "${p.host.near()}"`);
  if (p.f[Hero.use] === 0)
    throw new Error(
      `${what}: nothing to use at ${p.pos()}, act ${p.act()}, foe ${p.danger()}, lamps ${lampsGiven(p)}`,
    );
  await p.press(Button.use, rest);
};
/** Three mowers in the open meadows: whoever has seen them once goes round. */
const meadows = (p: Pilot): void => p.nav.shun(200, 330, 52);

/** The court of the Stair: `stair::frame`. */
const COURT = [60, -700] as const;
export const noon: Route = async (p) => {
  const [cx, cz] = COURT;
  const y = p.nav.height(cx, cz);
  await p.walk(cx - 14.6, cz + 2.6);
  await p.rest("with the weather watchers");
  await p.walk(cx + 22, cz + 13, 1);
  await duel(p, Hour.noon, "the Leveller");
  await p.walk(cx + 1, cz - 20);
  await p.must(cx + 1, cz - 29, { y: y + 10.5 });
  await p.must(cx + 13.4, cz - 30, { y: y + 10.5 });
  await use(p, "the shutter", 300);
  await p.must(cx + 9, cz - 30.6, { y: y + 10.5 });
  await p.wait(200);
  await p.must(cx + 9, cz - 37.9, { y: y + 22 });
  await p.press(Button.strike, 80);
  p.need("Noon rings", Flag.BELLS + Hour.noon, Flag.HOURS + Hour.noon);
  await p.must(cx + 14, cz - 37, { y: y + 22 });
  await glide(p, cx + 24, cz + 5);
  p.need("down again", Flag.BELLS + Hour.noon);
};

/** Middle of the cistern of the Burn, and how far from it its stair and its walls are. */
const PIT = [632, 401] as const;
const STAIR = 6.9;
const TOP = 90;
/** A point of the shaft, `turn` in twelfths of a circle from the north against the clock. */
const shaft = (turn: number, r = STAIR): [number, number] => {
  const a = (turn * Math.PI) / 6;
  return [PIT[0] - Math.sin(a) * r, PIT[1] - Math.cos(a) * r];
};
/** Turns mirror `i` by hand until it looks to a point; `way` 1 is to the left. */
const aim = async (p: Pilot, i: number, x: number, z: number, way: number): Promise<void> => {
  const yaw = p.nav.held[i * HELD_STRIDE + 4]!;
  const [mx, , mz] = at(p, i);
  const want = Math.atan2(mx - x, mz - z);
  await p.until(
    "the mirror looks there",
    seconds(20),
    () => Math.abs(wrap(yaw + progress(p, i) * 2 * Math.PI - want)) < 0.02,
    { buttons: Button.use, x: -way },
  );
};
/** A jump with a run, as far as she gets. */
const leap = async (p: Pilot, x: number, z: number): Promise<void> => {
  for (let t = 0; t < 70; t++) {
    const buttons = Button.sprint | (t > 8 && t < 40 ? Button.jump : 0);
    await p.step({ y: Math.min(1, p.off(x, z) / 1.2), yaw: p.facing(x, z), buttons });
  }
};
export const midnight: Route = async (p) => {
  meadows(p);
  const [cx, cz] = PIT;
  await p.walk(656, 376);
  await p.rest("in the mine of the Burn");
  await p.walk(cx + 13, cz - 22, 1);
  await duel(p, Hour.midnight, "the Sinker");
  await p.walk(cx, cz + 10.6);
  await p.go(cx, cz + 9.6);
  const one = thing(p, HeldKind.mirror, cx, TOP + 1.9, cz + 8.6);
  const two = thing(p, HeldKind.mirror, cx, TOP - 7.3, cz + 0.7);
  await aim(p, one, cx, cz, 1);
  await p.go(cx, cz + 14);
  await p.walk(...shaft(1, 13));
  for (const n of [1, 2, 3, 4, 5]) await p.must(...shaft(n), { near: 0.6 });
  await p.steer(...shaft(5.4), 40);
  await leap(p, ...shaft(6.7));
  await p.must(...shaft(7.6, 6.2), { near: 0.5 });
  await leap(p, cx + 1, cz + 0.7);
  const weight = shaft(8, 7.3);
  await aim(p, two, ...weight, -1);
  await p.wait(400);
  await p.lamp(true);
  await p.steer(...shaft(8, 3.2), 200);
  await p.must(...shaft(8, 5.5));
  await p.press(Button.strike, 80);
  p.need("Midnight rings", Flag.BELLS + Hour.midnight, Flag.HOURS + Hour.midnight);
  // Up what is left of the stair, then the bare wall between its turns.
  await p.must(...shaft(8, 3.5));
  await p.must(...shaft(5.3));
  await p.hop(...shaft(4.2));
  for (const n of [4, 3, 2, 1]) await p.must(...shaft(n), { near: 0.6 });
  await p.must(...shaft(0.4), { near: 0.5 });
  await p.wait(200);
  await p.must(...shaft(0.2, 11), { y: TOP, most: seconds(40) });
  await p.must(...shaft(0.2, 14));
  await p.walk(656, 376);
  await p.rest("in the mine of the Burn");
  p.host.say(`${(p.ticks / 3600).toFixed(1)} min  out of the cistern, ${p.f[Hero.embers]} embers`);
};

/** Points of a place that is turned by `yaw`, as `Frame::out` in Rust. */
const frame =
  (x: number, z: number, yaw: number) =>
  (a: number, b: number): [number, number] => [
    x + Math.cos(yaw) * a + Math.sin(yaw) * b,
    z - Math.sin(yaw) * a + Math.cos(yaw) * b,
  ];
const TARN = 214;
export const tarn: Route = async (p) => {
  await visit(p, WHERE.emmet, "Brother Emmet", ["But slightly what?", "How do I let it out?"]);
  const sluice = frame(347, -561, 0.35);
  await p.walk(...sluice(0, -9), 1);
  await p.must(...sluice(-1, -5), { y: TARN + 1.6 });
  await p.must(...sluice(-1.9, -3.4), { y: TARN + 1.6 });
  await p.must(...sluice(-1.9, 1.6), { y: TARN + 1.6 });
  await p.lamp(true);
  await p.until("the sluice opens", seconds(12), () => p.has(Flag.TARN_SLUICE));
  p.need("the sluice is open", Flag.TARN_SLUICE);
  await p.lamp(false);
  await p.must(...sluice(-1.9, -3.4), { y: TARN + 1.6 });
  await p.must(...sluice(0, -9), { near: 1 });
  const channel = frame(275, -529.8, 0.5);
  await p.walk(...channel(8, 0), 1.5);
  await p.lamp(true);
  await p.steer(...channel(4.2, 0), 60);
  await p.until("the stone falls", seconds(6), () => p.has(Flag.TARN_CHANNEL));
  p.need("the channel is free", Flag.TARN_CHANNEL);
  await p.lamp(false);
  const weir = frame(176, -462, 0.65);
  await p.walk(...weir(0, 9), 1);
  await p.wait(60); // She may come down the bank in a roll.
  await p.must(...weir(0, 5), { near: 0.35 });
  await use(p, "the lever of the weir");
  p.need("the water goes to the lake", Flag.TARN_TO_LAKE, Flag.READINGS);
};

/** `sallow::frame`: x runs along the street, away from the Needle. */
const street = frame(430, -115, Math.PI / 12);
export const road: Route = async (p) => {
  meadows(p);
  await visit(p, WHERE.marit, "Marit Lind", ["The bridge below Sallow", "Where are the planks?"]);
  await visit(p, WHERE.dov, "Dov Lind", ["Eleven planks"]);
  p.need("eleven planks", Flag.PLANKS);
  await p.walk(...street(-49.6, 0), 0.6);
  await use(p, "the bridge", 200);
  p.need("the bridge is whole", Flag.BRIDGE);
  await p.walk(...street(-111, -13), 1);
  const y = p.nav.height(...street(-111, -7.4)) + 4.4;
  await p.must(...street(-111, -7), { y, most: seconds(30) });
  await p.must(...street(-111.5, -6), { y, near: 0.6 });
  await p.lamp(true);
  await p.until("the rock comes down", seconds(8), () => p.has(Flag.ROAD_CLEAR));
  await p.lamp(false);
  await p.wait(120);
  p.need("the road is clear", Flag.ROAD_CLEAR, Flag.READINGS + 2);
  // Along the road, over what lay there, and over the bridge.
  await p.go(...street(-121, -7), { near: 1.5 });
  await p.walk(...street(-122, 0), 1);
  for (const x of [-104, -96, -80, -52, -44, -32]) await p.must(...street(x, 0), { near: 1.2 });
};

const lampsGiven = (p: Pilot): number =>
  Array.from({ length: 10 }, (_, i) => p.has(Flag.LAMPS + i)).filter(Boolean).length;
/** Lamp posts by `sallow::POSTS`, from the middle of the street. */
const POSTS = [
  [-62, 1.6],
  [-49.4, -1.6],
  [-25, 2],
  [-15, -2.6],
  [2.6, 2.4],
  [15.5, -3.6],
] as const;
const hang = async (p: Pilot): Promise<void> => {
  for (const [i, spot] of POSTS.entries()) {
    const hung = POSTS.filter((_, k) => p.has(Flag.LAMP_POSTS + k)).length;
    if (p.has(Flag.LAMP_POSTS + i) || hung >= lampsGiven(p)) continue;
    await p.walk(...street(spot[0], spot[1]), 0.4);
    await p.wait(10);
    await use(p, `lamp post ${i}`);
    p.need(`lamp post ${i} burns`, Flag.LAMP_POSTS + i);
  }
};
const LAMP = ["I need a lamp"];
export const lamps: Route = async (p) => {
  meadows(p);
  const fromWest = lampsGiven(p);
  await visit(p, WHERE.pim, "Pim", ["What do you do with somebody", ...LAMP]);
  await p.meet("Pim", LAMP);
  await visit(p, WHERE.marit, "Marit Lind", LAMP);
  await visit(p, WHERE.dov, "Dov Lind", LAMP);
  if (fromWest === 0) await visit(p, WHERE.aune, "Captain Aune", LAMP);
  await hang(p);
  if (lampsGiven(p) < POSTS.length) {
    await visit(p, WHERE.halla, "Sister Halla", LAMP);
    await visit(p, WHERE.emmet, "Brother Emmet", LAMP);
    await hang(p);
  }
  await p.wait(5);
  p.need("six lamps burn", Flag.READINGS + 3);
  // Awake by themselves now.
  await visit(p, WHERE.tobias, "Talk to Tobias Finch");
  await visit(p, WHERE.ilse, "Talk to Ilse Garr");
};

/** The hilltops in the order in which she walks them. */
const HILLS = [
  [2, WHERE.plate2],
  [1, WHERE.plate1],
  [0, WHERE.plate0],
  [3, WHERE.plate3],
] as const;
export const sallow: Route = async (p) => {
  await visit(p, WHERE.ines, "Look at Ines Marrel");
  await p.lamp(true);
  await p.meet("Talk to Ines Marrel", ["I'm Tam."]);
  await p.wait(5);
  if (p.f[Hero.lamp]! > 0) throw new Error("the lamp is covered after Ines has turned to run");
  await near(p, { at: [398.4, -105.1] }, 0.4);
  await p.lamp(true);
  await p.meet("Talk to Veit Holt");
  await visit(p, WHERE.lotte, "Talk to Lotte Weir");
  await p.wait(5);
  if (p.f[Hero.lamp]! > 0) await p.lamp(false);
  await visit(p, WHERE.lotte, "Look at Lotte Weir");
  for (const [i, plate] of HILLS) {
    await visit(p, plate, "Read: A brass plate");
    p.need(`sign ${i}`, Told.signs + i);
    if (p.has(Flag.HELIOGRAPHS + i)) continue;
    // The second one gets no sun from the right side at twenty to five.
    const other = [Hour.six, Hour.nine, Hour.noon].find((h) => p.has(Flag.HOURS + h));
    if (i === 1 && other === undefined) continue;
    await p.turn(i === 1 ? other! : Hour.held);
    await near(p, { at: [plate.at[0] + 2.85, plate.at[1] - 2.85] }, 0.4);
    await p.wait(4);
    if (p.host.near()) throw new Error(`mirror ${i}: the key goes to "${p.host.near()}"`);
    await p.until("the mirror finds the next", seconds(16), () => p.has(Flag.HELIOGRAPHS + i), {
      buttons: Button.use,
    });
    p.need(`mirror ${i} shines`, Flag.HELIOGRAPHS + i);
  }
  await p.turn(Hour.held);
};
