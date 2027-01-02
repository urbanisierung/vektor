/** Everything one sees, from the world and nothing else. */
import { addLight, BEAM_FLOATS, type Engine, LIGHT_FLOATS, LightKind, MAX_BEAMS, type MaterialId, type Picture } from "@vektor/engine"; // prettier-ignore
import { breathe, inTurn } from "@vektor/shell";
import { DECK, EXIT, type LiftData, UNIT as U } from "./core/room";
import type { RoomSim } from "./core/sim";
import { EYES } from "./core/tuning";
import { type Happening, NONE, SELF, type Solid, Stuff, type World } from "./core/world";
import {
  buildRoom,
  Builder,
  type Face,
  frame,
  holeWall,
  outside,
  type Wing,
  wings,
} from "./look/house";
import { Kit, type Model, Pool, rgb } from "./look/kit";
import * as look from "./look/things";

const TAU = Math.PI * 2;
/** Most digits of one number, and most signs of scales. */
const DIGITS = 46;
const SIGNS = 6;
const LOW = -4;
const HIGH = 8;
/** Pieces of a thread. */
const THREAD = 14;
const BLUE = rgb(0x4fb4ff);
const AMBER = rgb(0xffa52e);
const PALE = rgb(0xfff0d0);
const GREEN = rgb(0x8dff9a);
const RED = rgb(0xff5a3a);

interface Swell {
  /** What is drawn, and how fast it changes. */
  s: number;
  v: number;
  /** Measures that it still lags behind, after a jump. */
  lag: number;
  was: number;
  wobble: number;
}
interface Thread {
  from: number;
  to: number;
  age: number;
}
export interface Scene {
  show(event: Happening): void;
  update(dt: number, time: number): void;
  /** Builds the room that the simulation is in. */
  enter(): Promise<void>;
  /** The hand is in the picture. */
  hand: boolean;
  /** What one looks at has a frame around it. */
  frames: boolean;
  /** Where the eye is: lags behind jumps of the ground. Metres. */
  readonly eye: { x: number; y: number; z: number };
  /** Of a thing, as large as it is drawn. */
  size(of: number): number;
  readonly wing: number;
}

export async function createScene(engine: Engine, sim: RoomSim, texels?: number): Promise<Scene> {
  const { environment, lights, beams, camera, effects } = engine;
  const kit = new Kit(engine, texels);
  const all: Wing[] = wings(kit);
  // What belongs to no room: numbers, signs, the glove, the garden.
  const numbers = new Map<number, Pool>();
  for (let n = LOW; n <= HIGH; n++) {
    const picture = engine.createPicture(128, 128);
    picture.update(look.drawNumber(n));
    const material = engine.addMaterial({ baseColor: [0.8, 0.75, 0.65], roughness: 0.32, picture });
    numbers.set(n, new Pool(kit, kit.sheet(material, look.disc(), DIGITS), DIGITS));
    if (n % 3 === 0) await breathe();
  }
  const signs: { picture: Picture; material: MaterialId; slot: number; said: string }[] = [];
  for (let i = 0; i < SIGNS; i++) {
    const picture = engine.createPicture(192, 192);
    picture.update(look.drawWant(1, false, 0, false));
    const material = engine.addMaterial({ baseColor: [0.8, 0.75, 0.65], roughness: 0.4, picture });
    signs.push({ picture, material, slot: kit.sheet(material, look.disc(), 1), said: "" });
  }
  await breathe();
  const parts = look.glove(kit);
  const glove = {
    hand: kit.mover(parts.hand, 1, { shadow: false, lasting: true }),
    take: kit.mover(parts.take, 1, { shadow: false, lasting: true }),
    give: kit.mover(parts.give, 1, { shadow: false, lasting: true }),
  };
  await inTurn(() => {
    const model = outside(kit);
    for (const [material, data] of model.each())
      engine.addBatch({ mesh: engine.addMesh(data), material, transforms: kit.still, instances: new Uint32Array([0]), castsShadow: false }); // prettier-ignore
  });

  const swells: Swell[] = [];
  const mine: Swell = { s: 4, v: 0, lag: 0, was: 0, wobble: 0 };
  const eye = { x: 0, y: 0, z: 0 };
  const threads: Thread[] = Array.from({ length: 6 }, () => ({ from: NONE, to: NONE, age: 9 }));
  let thread = 0;
  /** Slots of this room's things, by thing. */
  interface Shape {
    first: number;
    debt: number;
    dot: number;
    hands: number;
  }
  let shapes: Shape[] = [];
  let decks: { slot: number; wheels: number; ropes: number[] }[] = [];
  let doors: { slot: number; bulbs: { id: string; x: number; y: number; z: number }[] }[] = [];
  let plates: { slot: number; dip: number }[] = [];
  let flowers: { petals: number; heart: number; open: number }[] = [];
  let wires: { slot: number; id: string }[] = [];
  let bulbs: { on: Pool; off: Pool } | null = null;
  let walls: { box: number[]; along: "x" | "z"; holes: number[]; said: number; remove: (() => void) | null }[] = []; // prettier-ignore
  let rayLights: number[] = [];
  let world: World = sim.world;
  let wing = all[0]!;
  let kick = [0, 0];
  let sway = 0;
  let bob = 0;
  let lastYaw = 0;
  let deny = 0;

  /** Between two rooms there is nothing to show: a room is built in many small parts. */
  let building = false;
  const enter = async (): Promise<void> => {
    building = true;
    ({ world } = sim);
    const { room } = world;
    wing = all[room.wing] ?? all[0]!;
    kit.clear();
    for (const w of walls) w.remove?.();
    environment.sun = { direction: [...wing.sun.direction], color: [...wing.sun.color] };
    environment.sky = wing.sky;
    environment.fogDensity = wing.fog;
    environment.exposure = wing.exposure;
    environment.clouds = 0.3;
    lights.count = 0;
    const work = buildRoom(kit, room, wing);
    let step = work.next();
    while (!step.done) {
      await breathe();
      step = work.next();
    }
    for (const at of step.value.lamps)
      if (wing.lamps > 0.4)
        addLight(lights, { kind: LightKind.point, position: [at[0], at[1] - 0.25, at[2]], direction: [0, 1, 0], color: [3.4 * wing.lamps, 2.5 * wing.lamps, 1.45 * wing.lamps], range: 9, castsShadow: false }); // prettier-ignore
    const { side, at, y = 0, h = EXIT.h } = room.exit;
    const [w, high, d] = room.size;
    const [ex, ez] = side === "n" ? [at, -4] : side === "s" ? [at, d + 4] : side === "w" ? [-4, at] : [w + 4, at]; // prettier-ignore
    addLight(lights, { kind: LightKind.point, position: [ex * U, (y + h - 0.7) * U, ez * U], direction: [0, 1, 0], color: [5, 3.9, 2.4], range: 6 }); // prettier-ignore
    rayLights = Array.from({ length: 4 }, () => addLight(lights, { kind: LightKind.point, position: [0, -50, 0], direction: [0, 1, 0], color: [0, 0, 0], range: 3.2 })); // prettier-ignore

    const model = (m: Model, count = 1): number => kit.mover(m, count);
    shapes = [];
    swells.length = 0;
    for (const t of world.things) {
      await breathe();
      const { kind, tint, way, w: wide = 3, owes } = t.data;
      const shape: Shape = { first: 0, debt: -1, dot: -1, hands: -1 };
      if (kind === "parcel") shape.first = model(look.parcel(kit, tint));
      else if (kind === "mirror") shape.first = model(look.mirror(kit, tint, way === "e"));
      else if (kind === "spring") shape.first = model(look.spring(kit, tint));
      else if (kind === "balloon") shape.first = model(look.balloon(kit, tint));
      else if (kind === "lamp") shape.first = model(look.lamp(kit, tint));
      else if (kind === "hole") shape.first = model(look.holeFrame(kit, tint));
      else if (kind === "ruler") shape.first = model(look.leaf(kit, tint), 8);
      else if (kind === "column") {
        shape.first = model(look.drum(kit, tint, wide, 0), 8);
        shape.hands = model(look.capital(kit, wide));
      } else {
        shape.first = model(look.clock(kit, tint));
        shape.hands = model(look.clockHand(kit));
      }
      if (owes) {
        shape.debt = model(look.debt(kit, tint));
        shape.dot = model(look.nothing(kit));
      }
      shapes.push(shape);
      swells.push({ s: t.s, v: 0, lag: 0, was: t.y, wobble: 0 });
    }
    decks = world.decks.map((deck) => {
      const wide = (deck.data as LiftData).w ?? 4;
      const trolley = deck.kind === "trolley";
      const slot = model(look.deck(kit, wide, trolley ? 0 : 4.7 * U), deck.solids.length);
      const ropes = deck.kind === "balance" ? [model(look.rope(kit), 2)] : [];
      return { slot, wheels: trolley ? model(look.wheels(kit, wide), 2) : -1, ropes };
    });
    const extra = new Builder();
    const brass = kit.of("brass", 0xd2a24c, { metallic: 1 });
    for (const { kind, data } of world.decks) {
      if (kind === "balance") {
        // A wheel for each pan, and the rope between them, right under the beams.
        const { a, b } = data as { a: readonly [number, number]; b: readonly [number, number] };
        const top = high - 1;
        for (const p of [a, b]) extra.round(brass).lathe([[-0.05, 0], [-0.05, 0.16], [-0.02, 0.13], [0.02, 0.13], [0.05, 0.16], [0.05, 0]], 24, [p[0] * U, top * U, p[1] * U], "x"); // prettier-ignore
        extra.round(kit.plain(0xa88a5a, 0.9)).pipe([[a[0] * U, top * U + 0.13, a[1] * U], [b[0] * U, top * U + 0.13, b[1] * U]], 0.013, 6); // prettier-ignore
      } else if (kind === "trolley") {
        const { from, to, w: wide = 4 } = data as { from: readonly [number, number]; to: readonly [number, number]; w?: number }; // prettier-ignore
        const iron = kit.plain(0x6a625a, 0.35, { metallic: 0.9 });
        const flat = from[1] === to[1];
        const o = wide / 2 - 0.5;
        for (const s of [-o, o]) {
          const [lo, hi] = flat ? [Math.min(from[0], to[0]) - 1.6, Math.max(from[0], to[0]) + 1.6] : [Math.min(from[1], to[1]) - 1.6, Math.max(from[1], to[1]) + 1.6]; // prettier-ignore
          if (flat) extra.box(iron, lo, 0, from[1] + s - 0.07, hi, 0.09, from[1] + s + 0.07, 0.02);
          else extra.box(iron, from[0] + s - 0.07, 0, lo, from[0] + s + 0.07, 0.09, hi, 0.02);
        }
      }
    }
    // Lamps hold on to the wall behind them.
    for (const { data } of world.things) {
      if (data.kind !== "lamp") continue;
      const [dx, dz] = turnOf(data.way);
      const [x, yy, z] = data.at;
      const back = dx > 0 ? x : dx < 0 ? w - x : dz > 0 ? z : d - z;
      if (back > 3) continue;
      const end: [number, number, number] = [(x - dx * back) * U, yy * U, (z - dz * back) * U];
      extra.round(brass).pipe([[x * U, yy * U, z * U], end], 0.035, 10);
      extra.box(brass, end[0] / U - (dx ? 0.12 : 0.5), yy - 0.5, end[2] / U - (dz ? 0.12 : 0.5), end[0] / U + (dx ? 0.12 : 0.5), yy + 0.5, end[2] / U + (dz ? 0.12 : 0.5), 0.05); // prettier-ignore
    }
    doors = world.doors.map((door) => {
      const { along, at: p, w: wide = EXIT.w, h: tall = EXIT.h, needs, clock, id } = door.data;
      const slot = model(look.shutter(kit, wide, tall));
      const flat = along === "z";
      const [c, n] = flat ? [p[0], p[2]] : [p[2], p[0]];
      // The side one comes from: towards the start.
      const start = flat ? room.start.z : room.start.x;
      const thick = id === "exit" ? 1 : 0.5;
      const out = start > n ? 1 : -1;
      const f: Face = { flat, at: n + out * thick, out, from: c - 3, to: c + 3 };
      if (id !== "exit") {
        frame(extra, wing.trim, f, c - wide / 2, p[1], c + wide / 2, p[1] + tall, 0.32);
        frame(extra, wing.trim, { ...f, at: n - out * thick, out: -out as 1 | -1 }, c - wide / 2, p[1], c + wide / 2, p[1] + tall, 0.32); // prettier-ignore
      }
      const names = clock ? [] : needs;
      const list = names.map((name, i) => {
        const [x, yy, z] = extra.spot(f, c + (i - (names.length - 1) / 2) * 0.75, p[1] + tall + 0.95, 0.12); // prettier-ignore
        return { id: name, x, y: yy, z };
      });
      if (id === "exit" && names.length === 0) {
        const [x, yy, z] = extra.spot(f, c, p[1] + tall + 0.95, 0.12);
        list.push({ id: "", x, y: yy, z });
      }
      return { slot, bulbs: list };
    });
    bulbs = { on: new Pool(kit, kit.mover(look.bulb(kit, true), 16, { shadow: false }), 16), off: new Pool(kit, kit.mover(look.bulb(kit, false), 16, { shadow: false }), 16) }; // prettier-ignore
    plates = world.plates.map((p) => {
      const wide = p.data.w ?? 3;
      const slot = model(look.plate(kit, wide));
      const still = kit.mover(look.plateFrame(kit, wide));
      const [x, yy, z] = p.data.at;
      kit.put(still, x * U, yy * U, z * U, 0, p.data.above ? Math.PI : 0);
      const stand = kit.mover(look.post(kit));
      const [sx, sz] = signAt(world, p.data);
      if (!p.data.above) kit.put(stand, sx * U, yy * U, sz * U, 0);
      return { slot, dip: 0 };
    });
    for (const sign of signs) sign.said = "";
    flowers = world.flowers.map((f) => {
      const still = kit.mover(look.stalk(kit));
      kit.put(still, f.data.at[0] * U, f.data.at[1] * U, f.data.at[2] * U);
      const shy = f.data.shy === true;
      return { petals: model(look.petals(kit, shy)), heart: model(look.heart(kit, shy)), open: 0 };
    });
    wires = wire(world, extra, brass, kit.glow(0xffc45a, 3.2)).map(({ id, model: m }) => ({ id, slot: kit.mover(m, 1, { shadow: false }) })); // prettier-ignore
    kit.place(extra.model);
    walls = holed(world);
    settle();
    engine.setLightVolume({ min: [-0.3, -0.3, -0.3], max: [w * U + 0.3, high * U + 0.1, d * U + 0.3], smallest: 0.03 }); // prettier-ignore
    engine.setReflectionProbes([{ position: [(w / 2) * U, Math.min(1.9, high * U * 0.5), (d / 2) * U], min: [0, 0, 0], max: [w * U, high * U, d * U] }]); // prettier-ignore
    engine.setMirror(kit.lean || room.wing === 4 ? null : { height: 0, min: [0, 0], max: [w * U, d * U] }); // prettier-ignore
    engine.lens.cut = true;
    building = false;
  };
  /** Nothing glides: it has only just begun. */
  const settle = (): void => {
    world.things.forEach((t, i) => Object.assign(swells[i]!, { s: t.s, v: 0, lag: 0, was: t.y }));
    Object.assign(mine, { s: world.me.s, v: 0, lag: 0, was: world.me.y });
  };

  const beam = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    wide: number,
    c: readonly number[],
    gain: number,
    veil = -1,
  ): void => {
    // prettier-ignore
    if (beams.count >= MAX_BEAMS) return;
    const { data } = beams;
    const o = beams.count++ * BEAM_FLOATS;
    data[o] = ax;
    data[o + 1] = ay;
    data[o + 2] = az;
    data[o + 3] = wide;
    data[o + 4] = bx;
    data[o + 5] = by;
    data[o + 6] = bz;
    data[o + 7] = veil;
    data[o + 8] = c[0]! * gain;
    data[o + 9] = c[1]! * gain;
    data[o + 10] = c[2]! * gain;
  };
  /** Edges of a box in measures. */
  const outline = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    wide: number,
    c: readonly number[],
    gain: number,
  ): void => {
    // prettier-ignore
    for (let i = 0; i < 4; i++) {
      const [p, q] = [i & 1, i >> 1];
      const [y, z, x] = [p ? y1 : y0, q ? z1 : z0, q ? x1 : x0];
      const zz = p ? z1 : z0;
      beam(x0 * U, y * U, z * U, x1 * U, y * U, z * U, wide, c, gain);
      beam(x * U, y0 * U, zz * U, x * U, y1 * U, zz * U, wide, c, gain);
      beam(x * U, y * U, z0 * U, x * U, y * U, z1 * U, wide, c, gain);
    }
  };
  const tips = [new Float32Array(3), new Float32Array(3)];
  const point = new Float32Array(3);
  /** The middle of a thing, metres. */
  const middle = (of: number): Float32Array => {
    if (of === SELF) {
      // Out of one's own chest.
      point.set([eye.x, eye.y - 0.3 * mine.s * U * EYES, eye.z]);
      return point;
    }
    const t = world.things[of]!;
    const k = 3 + of * 3;
    const s = swells[of]!;
    let y = sim.shown[k + 1]! + s.lag + Math.abs(s.s) / 2;
    const { kind } = t.data;
    let [x, z] = [sim.shown[k]!, sim.shown[k + 2]!];
    if (kind === "balloon") y = world.balloonY(of) + s.s / 2;
    else if (kind === "lamp") y = t.y;
    else if (kind === "ruler") {
      y = t.y;
      const [dx, dz] = turnOf(t.data.way);
      x += dx * s.s;
      z += dz * s.s;
    }
    point[0] = x * U;
    point[1] = y * U;
    point[2] = z * U;
    return point;
  };
  const string = (
    a: ArrayLike<number>,
    b: ArrayLike<number>,
    sag: number,
    c: readonly number[],
    gain: number,
    near: number,
    wide: number,
    run = -1,
  ): void => {
    // prettier-ignore
    let [px, py, pz] = [a[0]!, a[1]!, a[2]!];
    for (let i = 1; i <= THREAD; i++) {
      const t = i / THREAD;
      const x = a[0]! + (b[0]! - a[0]!) * t;
      const y = a[1]! + (b[1]! - a[1]!) * t - sag * 4 * t * (1 - t);
      const z = a[2]! + (b[2]! - a[2]!) * t;
      const lit = run < 0 ? 1 : Math.max(0.15, 1 - Math.abs(t - run) * 4);
      beam(px, py, pz, x, y, z, near + (wide - near) * t, c, gain * lit);
      [px, py, pz] = [x, y, z];
    }
  };
  const digits = (
    n: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    r: number,
    flat = false,
  ): void => {
    // prettier-ignore
    const pool = numbers.get(Math.max(LOW, Math.min(HIGH, n)))!;
    kit.put(pool.take(), x, y, z, yaw, flat ? -Math.PI / 2 : 0, 0, r);
  };
  const aim = { cam: new Float32Array(16) };
  const base = new Float32Array(16);
  const giver = new Float32Array(3);

  const drawThing = (i: number, dt: number, time: number): void => {
    const t = world.things[i]!;
    const shape = shapes[i]!;
    const swell = swells[i]!;
    // It swells a little too far, and comes back.
    for (let left = Math.min(dt, 0.05); left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      swell.v += ((t.s - swell.s) * 230 - swell.v * 15) * h;
      swell.s += swell.v * h;
    }
    const y0 = sim.shown[3 + i * 3 + 1]!;
    if (Math.abs(t.y - swell.was) > 0.9 && Math.abs(t.y - swell.was) < 2.2) swell.lag -= t.y - swell.was; // prettier-ignore
    swell.was = t.y;
    swell.lag *= Math.exp(-15 * dt);
    swell.wobble *= Math.exp(-6 * dt);
    const [x, z] = [sim.shown[3 + i * 3]! * U, sim.shown[3 + i * 3 + 2]! * U];
    const held = world.held === i;
    const y = (y0 + swell.lag) * U;
    const size = Math.abs(swell.s) * U;
    const shake = swell.wobble * Math.sin(time * 46) * 0.05;
    const n = t.s;
    const { kind, way } = t.data;
    const turn = way === "e" ? -Math.PI / 2 : way === "w" ? Math.PI / 2 : way === "s" ? Math.PI : 0;
    if (kind === "parcel" || kind === "mirror" || kind === "spring") {
      const owes = swell.s < 0;
      if (shape.debt >= 0) {
        kit.hide(owes ? shape.first : shape.debt);
        if (Math.abs(n) > 0 || held) kit.hide(shape.dot);
        else kit.put(shape.dot, x, y + 0.04, z, 0, 0, 0, 1 + 0.2 * Math.sin(time * 5));
      }
      const slot = owes ? shape.debt : shape.first;
      const [sx, sy] = kind === "spring" ? [(1 + 0.44 * Math.abs(swell.s)) * U, (0.4 + 0.2 * Math.abs(swell.s)) * U] : [size, size]; // prettier-ignore
      if (held) {
        // In front of one, low and to the left, so that one sees where it goes.
        const big = Math.min(sx, 0.62 * world.me.s * 0.25);
        const k = 0.36;
        kit.put(slot, -0.17 * k, (-0.31 + 0.012 * Math.sin(bob)) * k, -0.62 * k, 0.35, 0.12, 0, big * k * 0.62, big * (sy / sx || 1) * k * 0.62); // prettier-ignore
        kit.within(slot, aim.cam);
        if (n !== 0 && kind === "parcel") heldDigits(n, big * k * 0.62, k);
        return;
      }
      // Paper gives a little when it lands.
      const flat = 1 - 0.1 * swell.wobble * Math.abs(Math.cos(time * 26));
      kit.put(slot, x, y, z, shake, 0, 0, sx || 0.001, (sy || 0.001) * flat, sx || 0.001);
      if (n === 0) return;
      const sides = kind === "parcel" ? [0.5, 0.5, 0.21] : kind === "mirror" ? [0.482, 0.955, 0.036] : null; // prettier-ignore
      if (sides) {
        const [half, up, r] = sides as [number, number, number];
        const o = size * (half + (owes ? -0.012 : 0.013));
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + shake;
          digits(n, x + Math.sin(a) * o, y + size * up * flat, z + Math.cos(a) * o, a, size * r);
        }
        if (kind === "parcel") digits(n, x, y + size * 1.013 * flat, z, 0, size * r, true);
      } else digits(n, x, y + sy + 0.006, z, 0, sx * 0.3, true);
    } else if (kind === "hole") {
      const across = way === "e" || way === "w";
      kit.put(shape.first, x, y, z, across ? Math.PI / 2 : 0, 0, 0, Math.max(size, 0.02), Math.max(size, 0.02), 0.42); // prettier-ignore
      const r = 0.1 + size * 0.05;
      for (const s of [-1, 1]) {
        const o = 0.236 * s;
        digits(n, x + (across ? o : 0), y + size * 1.055 + 0.005, z + (across ? 0 : o), (across ? Math.PI / 2 : 0) + (s < 0 ? Math.PI : 0), r); // prettier-ignore
      }
    } else if (kind === "balloon") {
      const by = world.balloonY(i) * U + 0.02 * Math.sin(time * 1.1);
      kit.put(shape.first, x, by, z, 0.15 * Math.sin(time * 0.31) + shake, 0, 0, size);
      const r = size * 0.13;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU;
        digits(n, x + Math.sin(a) * size * 0.525, by + size * 0.56, z + Math.cos(a) * size * 0.525, a, r); // prettier-ignore
      }
    } else if (kind === "lamp") {
      const s = (0.8 + 0.2 * swell.s) * U;
      kit.put(shape.first, x, y, z, turn + shake, 0, 0, s);
      for (const a of [Math.PI / 2, -Math.PI / 2]) digits(n, x + Math.sin(a + turn) * s * 0.41, y, z + Math.cos(a + turn) * s * 0.41 - 0, a + turn, s * 0.24); // prettier-ignore
      digits(n, x, y + s * 0.612, z, 0, s * 0.001, true);
    } else if (kind === "clock") {
      const a = sim.world.room.start.z > t.z ? 0 : Math.PI;
      const yaw = way === "e" || way === "w" ? (way === "e" ? Math.PI / 2 : -Math.PI / 2) : way === "n" ? Math.PI : way === "s" ? 0 : a; // prettier-ignore
      kit.put(shape.first, x, y, z, yaw, 0, 0, size);
      kit.put(shape.hands, x, y + size / 2, z, yaw, 0, -world.clocks[i]! * TAU, size);
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
      digits(n, x + s * size * 0.056, y + size * 0.36, z + c * size * 0.056, yaw, size * 0.075);
    } else if (kind === "ruler") {
      const [dx, dz] = turnOf(way);
      const count = Math.max(1, Math.ceil(swell.s - 0.02));
      for (let k = 0; k < 8; k++) {
        if (k >= count) {
          kit.hide(shape.first + k);
          continue;
        }
        const at = Math.min(k, Math.max(0, swell.s - 1)) * 2 * U;
        kit.put(
          shape.first + k,
          x + dx * at,
          y - (k % 2) * 0.004 + 0.003,
          z + dz * at,
          turn,
          0,
          0,
          1,
        );
      }
      digits(n, x + dx * 0.42 * U, y + 0.012, z + dz * 0.42 * U, turn, 0.13, true);
    } else {
      const wide = t.data.w ?? 3;
      for (let k = 0; k < 8; k++) {
        const top = swell.s - k;
        if (top <= 0.02) {
          kit.hide(shape.first + k);
          continue;
        }
        const narrow = 1 - 0.012 * k;
        kit.put(shape.first + k, x, y + Math.max(0, Math.min(k, swell.s - 1)) * U, z, 0, 0, 0, narrow, Math.min(1, swell.s), narrow); // prettier-ignore
      }
      kit.put(shape.hands, x, y + swell.s * U + 0.001, z);
      const o = (wide / 2) * U + 0.004;
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU;
        digits(n, x + Math.sin(a) * o, y + (swell.s - 0.5) * U, z + Math.cos(a) * o, a, 0.13);
      }
      digits(n, x, y + swell.s * U + 0.006, z, 0, 0.16, true);
    }
  };
  const heldDigits = (n: number, s: number, k: number): void => {
    const pool = numbers.get(Math.max(LOW, Math.min(HIGH, n)))!;
    const slot = pool.take();
    // On its front, in the same frame.
    const o = s * 0.514;
    const [c, sn] = [Math.cos(0.35), Math.sin(0.35)];
    const [cp, sp] = [Math.cos(0.12), Math.sin(0.12)];
    const [px, py, pz] = [-0.17 * k, (-0.31 + 0.012 * Math.sin(bob)) * k, -0.62 * k];
    // up of the parcel, then its front
    const up = [sn * sp, cp, c * sp];
    const front = [sn * cp, -sp, c * cp];
    kit.put(slot, px + up[0]! * s * 0.5 + front[0]! * o, py + up[1]! * s * 0.5 + front[1]! * o, pz + up[2]! * s * 0.5 + front[2]! * o, 0.35, 0.12, 0, s * 0.21); // prettier-ignore
    kit.within(slot, aim.cam);
  };

  const scene: Scene = {
    hand: true,
    frames: true,
    eye,
    enter,
    size: (of) => (of === SELF ? mine.s : (swells[of]?.s ?? 0)),
    get wing() {
      return world.room.wing;
    },
    show(e) {
      if (building) return;
      switch (e.what) {
        case "hook":
          kick[0] = 1;
          break;
        case "give": {
          kick[1] = 1;
          Object.assign(threads[thread++ % threads.length]!, { from: e.of, to: e.other, age: 0 });
          break;
        }
        case "refuse":
          deny = 1;
          if (e.of >= 0) swells[e.of]!.wobble = 1;
          break;
        case "thud":
          if (e.of >= 0) swells[e.of]!.wobble = Math.min(1.2, e.n / 40);
          if (e.n > 30) for (let k = 0; k < 4; k++) effects.emit(0, e.x * U, (e.y - 0.5) * U, e.z * U, Math.cos(k * 1.6) * 0.8, 0.2, Math.sin(k * 1.6) * 0.8, 0.6); // prettier-ignore
          break;
        case "undo":
        case "reset":
        case "fell":
          settle();
      }
    },
    update(dt, time) {
      if (building) return;
      if (world !== sim.world) {
        // The same room in another state; a new one is built by `enter`.
        if (world.room !== sim.world.room) return;
        ({ world } = sim);
        settle();
      }
      const { me, things } = world;
      const { shown } = sim;
      beams.count = 0;
      // Oneself.
      for (let left = Math.min(dt, 0.05); left > 0; left -= 0.008) {
        const h = Math.min(left, 0.008);
        mine.v += ((me.s - mine.s) * 150 - mine.v * 15) * h;
        mine.s += mine.v * h;
      }
      if (Math.abs(me.y - mine.was) > 0.24 && Math.abs(me.y - mine.was) < 2.2) mine.lag -= me.y - mine.was; // prettier-ignore
      mine.was = me.y;
      mine.lag *= Math.exp(-13 * dt);
      const speed = me.ground ? Math.hypot(me.vx, me.vz) : 0;
      bob += (dt * speed * 2.1) / (1 + me.s * 0.38);
      const nod = Math.min(1, speed / 6) * 0.018 * me.s;
      eye.x = shown[0]! * U;
      eye.y = (shown[1]! + mine.lag + mine.s * EYES + Math.abs(Math.sin(bob * 0.5)) * nod) * U;
      eye.z = shown[2]! * U;

      // The frame of the head.
      const [yaw, pitch] = [me.yaw, me.pitch];
      const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
      const { cam } = aim;
      cam[0] = cy;
      cam[1] = 0;
      cam[2] = -sy;
      cam[4] = sy * sp;
      cam[5] = cp;
      cam[6] = cy * sp;
      cam[8] = sy * cp;
      cam[9] = -sp;
      cam[10] = cy * cp;
      cam[12] = eye.x;
      cam[13] = eye.y;
      cam[14] = eye.z;
      const shrink = me.s < 4 ? me.s / 4 : 1;

      for (let i = 0; i < things.length; i++) drawThing(i, dt, time);
      for (const pool of numbers.values()) pool.rest();

      // The hand.
      kick[0]! *= Math.exp(-9 * dt);
      kick[1]! *= Math.exp(-9 * dt);
      deny *= Math.exp(-7 * dt);
      let turned = yaw - lastYaw;
      if (Math.abs(turned) > 1) turned = 0;
      lastYaw = yaw;
      sway += (Math.max(-0.05, Math.min(0.05, turned * 0.6)) - sway) * (1 - Math.exp(-12 * dt));
      if (scene.hand) {
        const k = 0.27 * shrink;
        const wide = Math.min(1, camera.fov > 1.2 ? 0.8 : 1);
        const hx = (0.33 * wide + sway + 0.004 * Math.sin(bob * 0.5)) * k;
        const hy = (-0.3 + 0.007 * Math.sin(bob) + 0.004 * Math.sin(time * 1.3) - 0.02 * deny) * k;
        const hz = (-0.6 + 0.035 * kick[1]! + 0.03 * kick[0]!) * k;
        const [a, b, c] = [0.2 + deny * 0.12 * Math.sin(time * 50), 0.2 - 0.05 * kick[1]!, -0.12];
        kit.put(glove.hand, hx, hy, hz, a, b, c, k);
        for (let i = 0; i < 16; i++) base[i] = kit.matrices[glove.hand * 16 + i]!;
        const hooked = world.hook !== NONE ? 1 : 0;
        kit.put(glove.take, 0.052, 0.006, -0.085, -0.13 + 0.05 * hooked, 0.06 - 0.3 * kick[0]!, 0, 1); // prettier-ignore
        kit.put(glove.give, -0.052, 0.004, -0.085, 0.2 - 0.1 * kick[1]!, 0.02 - 0.32 * kick[1]!, 0, 1); // prettier-ignore
        for (const [n, slot] of [glove.take, glove.give].entries()) {
          kit.within(slot, base);
          kit.within(slot, cam);
          const { matrices: m } = kit;
          const o = slot * 16;
          for (let r = 0; r < 3; r++) tips[n]![r] = m[o + 4 + r]! * -0.007 + m[o + 8 + r]! * -0.216 + m[o + 12 + r]!; // prettier-ignore
        }
        kit.within(glove.hand, cam);
      } else
        for (const slot of [glove.hand, glove.take, glove.give]) {
          kit.hide(slot);
          tips[0]!.set([eye.x, eye.y - 0.1, eye.z]);
          tips[1]!.set(tips[0]!);
        }

      // Threads: one that holds, and those along which something flows.
      if (world.hook !== NONE && world.hook !== world.held && scene.hand) {
        const clear = world.sees(world.hook);
        string(tips[0]!, middle(world.hook), 0.05, clear ? BLUE : RED, clear ? 1.5 + 5 * kick[0]! : 0.35, 0.0009 * shrink, 0.006, clear ? -1 : (time * 0.6) % 1); // prettier-ignore
      }
      for (const t of threads) {
        if (t.age > 0.6) continue;
        const f = t.age / 0.6;
        t.age += dt;
        const gain = 16 * (1 - f);
        if (t.from >= things.length || t.to >= things.length) continue;
        giver.set(middle(t.from));
        string(giver, tips[0]!, 0.03, BLUE, gain, 0.011, 0.0012 * shrink, Math.min(1, f * 3));
        string(tips[1]!, middle(t.to), 0.03, AMBER, gain, 0.0012 * shrink, 0.013, Math.max(0, f * 3 - 0.7)); // prettier-ignore
      }
      // What the crosshair is on.
      if (scene.hand && scene.frames && world.aim !== NONE && !world.done) {
        const box = target;
        world.mark(world.aim, box);
        const o = 0.05;
        outline(box.x0 - o, box.y0 - o, box.z0 - o, box.x1 + o, box.y1 + o, box.z1 + o, 0.0035, PALE, 1.1); // prettier-ignore
      }
      if (world.spot.ok && world.held !== NONE && scene.hand) {
        const box = target;
        const h = things[world.held]!;
        world.frame(world.held, h.s || 0.3, world.spot.x, world.spot.y, world.spot.z, box);
        outline(box.x0, box.y0 + 0.02, box.z0, box.x1, box.y1, box.z1, 0.005, GREEN, 0.9);
      }

      // Scales and what they want.
      for (let i = 0; i < plates.length; i++) {
        const p = world.plates[i]!;
        const { at, needs, exact = false, above = false, id } = p.data;
        const shape = plates[i]!;
        shape.dip += ((p.load === 0 ? 0 : 1) - shape.dip) * (1 - Math.exp(-14 * dt));
        kit.put(shape.slot, at[0] * U, at[1] * U + (above ? 1 : -1) * 0.022 * shape.dip, at[2] * U, 0, above ? Math.PI : 0); // prettier-ignore
        const sign = signs[i];
        if (!sign) continue;
        const on = world.signals.get(id) ?? false;
        const said = `${needs} ${exact} ${p.load} ${on}`;
        if (said !== sign.said) {
          sign.said = said;
          sign.picture.update(look.drawWant(needs, exact, p.load, on));
        }
        const [sx, sz] = signAt(world, p.data);
        if (above) kit.put(sign.slot, sx * U, at[1] * U - 0.45, sz * U + 0.02, 0, 0, 0, 0.2);
        else kit.put(sign.slot, sx * U, at[1] * U + 0.62, sz * U + 0.024, 0, 0, 0, 0.2);
      }
      for (let i = plates.length; i < signs.length; i++) kit.hide(signs[i]!.slot);

      for (let i = 0; i < flowers.length; i++) {
        const f = world.flowers[i]!;
        const shape = flowers[i]!;
        const on = world.signals.get(f.data.id) ?? false;
        shape.open += ((on ? 1 : 0.24) - shape.open) * (1 - Math.exp(-5 * dt));
        const [x, y, z] = f.data.at;
        const tilt = 0.75 * shape.open + 0.1;
        const [hx, hy, hz] = [x * U, y * U + 0.7, z * U];
        kit.put(shape.petals, hx, hy, hz, 0, tilt, 0, shape.open, 1.4 - 0.4 * shape.open, shape.open); // prettier-ignore
        kit.put(shape.heart, hx, hy, hz, 0, tilt, 0, 0.7 + 0.3 * shape.open);
      }

      // Decks.
      let at = 3 + things.length * 3;
      const top = (world.room.size[1] - 1) * U;
      world.decks.forEach((deck, i) => {
        const shape = decks[i]!;
        const r = ((deck.data as LiftData).w ?? 4) / 2;
        deck.solids.forEach((_, k) => {
          const [x, y, z] = [(shown[at]! + r) * U, (shown[at + 1]! + DECK) * U, (shown[at + 2]! + r) * U]; // prettier-ignore
          at += 3;
          kit.put(shape.slot + k, x, y, z);
          if (shape.ropes[0] !== undefined) kit.put(shape.ropes[0] + k, x, y + 4.7 * U, z, 0, 0, 0, 1, Math.max(0.01, top + 0.13 - y - 4.7 * U), 1); // prettier-ignore
          if (shape.wheels < 0) return;
          const { from, to } = deck.data as unknown as { from: number[]; to: number[] };
          const flat = from[1] === to[1];
          for (const s of [0, 1]) {
            const o = (s ? 1 : -1) * (r - 0.9) * U;
            kit.put(shape.wheels + s, x + (flat ? o : 0), Math.max(0.13, y - 0.24), z + (flat ? 0 : o), flat ? Math.PI / 2 : 0, ((flat ? x : z) / 0.1) % TAU); // prettier-ignore
          }
        });
      });

      // Doors and their bulbs.
      world.doors.forEach((door, i) => {
        const { along, at: p, h = EXIT.h } = door.data;
        const ease = door.open * door.open * (3 - 2 * door.open);
        kit.put(doors[i]!.slot, p[0] * U, (p[1] + ease * (h - 0.12)) * U, p[2] * U, along === "z" ? 0 : Math.PI / 2); // prettier-ignore
        for (const { id, x, y, z } of doors[i]!.bulbs) {
          const not = id.startsWith("!");
          const on = id === "" || (world.signals.get(not ? id.slice(1) : id) ?? false) !== not;
          kit.put((on ? bulbs!.on : bulbs!.off).take(), x, y, z);
        }
      });
      bulbs?.on.rest();
      bulbs?.off.rest();
      for (const w of wires)
        if (world.signals.get(w.id)) kit.put(w.slot, 0, 0.004, 0);
        else kit.hide(w.slot);

      // Walls with openings that change.
      for (const wall of walls) {
        // Sizes are 0 to 8: together one number says them all.
        let said = 0;
        for (const i of wall.holes) said = said * 9 + things[i]!.s;
        if (said === wall.said) continue;
        wall.said = said;
        wall.remove?.();
        const holes = wall.holes.flatMap((i) => {
          const { s, x, y, z } = things[i]!;
          const u = wall.along === "z" ? x : z;
          return s > 0 ? [[u - s / 2, y, u + s / 2, y + s] as const] : [];
        });
        wall.remove = holeWall(kit, wing, wall.box, wall.along, [...holes, ...wallExit(world, wall)]); // prettier-ignore
      }

      // Rays of light, in the air and where they end.
      for (let i = 0; i < world.rayCount; i++) {
        const r = world.rays[i]!;
        // Whoever stands in the light is not to be blinded by it.
        const dim = Math.min(1, Math.max(0.06, (apart(r.x * U, r.y * U, r.z * U, r.tx * U, r.ty * U, r.tz * U, eye) - 0.1) * 1.6)); // prettier-ignore
        beam(r.x * U, r.y * U, r.z * U, r.tx * U, r.ty * U, r.tz * U, 0.05, PALE, 1.2 * dim, 0.6);
        beam(r.x * U, r.y * U, r.z * U, r.tx * U, r.ty * U, r.tz * U, 0.014, PALE, 4 * dim);
      }
      rayLights.forEach((n, i) => {
        const o = n * LIGHT_FLOATS;
        const r = world.rays[i];
        const on = r !== undefined && i < world.rayCount;
        const back = 0.18;
        const far = r ? Math.hypot(r.tx - r.x, r.tz - r.z) || 1 : 1;
        lights.data[o] = on ? (r.tx - ((r.tx - r.x) / far) * back) * U : 0;
        lights.data[o + 1] = on ? r.ty * U : -50;
        lights.data[o + 2] = on ? (r.tz - ((r.tz - r.z) / far) * back) * U : 0;
        const g = on ? 1.8 : 0;
        lights.data[o + 4] = g;
        lights.data[o + 5] = g * 0.8;
        lights.data[o + 6] = g * 0.5;
      });
      kit.flush();
    },
  };
  await kit.ready;
  return scene;
}
/** From a point to a piece of a line. */
function apart(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  p: { x: number; y: number; z: number },
): number {
  // prettier-ignore
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const t = ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1); // prettier-ignore
  const k = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - ax - dx * k, p.y - ay - dy * k, p.z - az - dz * k);
}
const target = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
const turnOf = (way?: string): readonly [number, number] =>
  way === "e" ? [1, 0] : way === "w" ? [-1, 0] : way === "s" ? [0, 1] : [0, -1];

/** Where the sign of a scale stands: behind it, seen from where one comes in, or beside it. */
function signAt(world: World, p: { at: readonly number[]; w?: number }): [number, number] {
  const r = (p.w ?? 3) / 2 + 0.35;
  const [x, , z] = p.at as [number, number, number];
  const [w] = world.room.size;
  const clear = (px: number, pz: number): boolean => px > 0.4 && px < w - 0.4 && pz > 0.3 && !(world.room.solids ?? []).some(({ at, by }) => px > at[0] - 0.4 && px < at[0] + by[0] + 0.4 && pz > at[2] - 0.2 && pz < at[2] + by[2] + 0.2 && p.at[1]! + 1 > at[1] && p.at[1]! < at[1] + by[1] - 0.01); // prettier-ignore
  for (const [px, pz] of [[x + r - 0.5, z - r], [x - r + 0.5, z - r], [x + r, z - 0.4], [x - r, z - 0.4], [x + r, z + r]] as const) if (clear(px, pz)) return [px, pz]; // prettier-ignore
  return [x + r, z];
}
const wallExit = (
  world: World,
  wall: { box: number[]; along: "x" | "z" },
): [number, number, number, number][] => {
  // prettier-ignore
  const { side, at, y = 0, h = EXIT.h } = world.room.exit;
  const [w, , d] = world.room.size;
  const [x0, , z0, x1, , z1] = wall.box as [number, number, number, number, number, number];
  const here = side === "n" ? z1 === 0 : side === "s" ? z0 === d : side === "w" ? x1 === 0 : x0 === w; // prettier-ignore
  return here ? [[at - EXIT.w / 2, y, at + EXIT.w / 2, y + h]] : [];
};
/** The walls that have holes in them. */
function holed(world: World) {
  const { room } = world;
  const [w, h, d] = room.size;
  const list: { box: number[]; along: "x" | "z" }[] = (room.solids ?? []).filter((s) => s.kind === "wall").map(({ at, by }) => ({ box: [at[0], at[1], at[2], at[0] + by[0], at[1] + by[1], at[2] + by[2]], along: by[0] < by[2] ? ("x" as const) : ("z" as const) })); // prettier-ignore
  list.push({ box: [0, 0, -1.1, w, h, 0], along: "z" }, { box: [-1.1, 0, 0, 0, h, d], along: "x" }, { box: [w, 0, 0, w + 1.1, h, d], along: "x" }); // prettier-ignore
  return list.flatMap(({ box, along }) => {
    const [x0, y0, z0, x1, y1, z1] = box as [number, number, number, number, number, number];
    const holes = room.things.flatMap((t, i) => {
      const [x, y, z] = t.at;
      return t.kind === "hole" && (t.way === "n" || t.way === "s" ? "z" : "x") === along && x >= x0 - 0.01 && x <= x1 + 0.01 && y >= y0 && y < y1 && z >= z0 - 0.01 && z <= z1 + 0.01 ? [i] : []; // prettier-ignore
    });
    return holes.length ? [{ box, along, holes, said: -1, remove: null as (() => void) | null }] : []; // prettier-ignore
  });
}

/** A strip of brass in the floor from everything that notices something to every door that waits for it. */
function wire(
  world: World,
  extra: Builder,
  brass: MaterialId,
  light: MaterialId,
): { id: string; model: Model }[] {
  const { room } = world;
  const lit = new Map<string, Builder>();
  const statics: Solid[] = world.solids.filter((s) => s.stuff === Stuff.stone && s.y1 < room.size[1] - 0.5 && s.y1 > -3); // prettier-ignore
  const ground = (x: number, z: number, most: number): number => {
    let y = -Infinity;
    for (const s of statics)
      if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y1 <= most && s.y1 > y) y = s.y1;
    return y;
  };
  const glow = new Map<string, readonly [number, number, number]>();
  for (const p of room.plates ?? []) glow.set(p.id, p.at);
  for (const f of room.flowers ?? []) glow.set(f.id, f.at);
  for (const door of world.doors) {
    const { at, along, needs } = door.data;
    const side = along === "z" ? Math.sign(room.start.z - at[2]) : Math.sign(room.start.x - at[0]);
    const off = (door.data.id === "exit" ? 1.35 : 0.85) * side;
    needs.forEach((need, n) => {
      const id = need.replace("!", "");
      const from = glow.get(id);
      if (!from) return;
      const b = lit.get(id) ?? new Builder();
      lit.set(id, b);
      const aside = (n - (needs.length - 1) / 2) * 0.35;
      const to = along === "z" ? [at[0] + aside, at[2] + off] : [at[0] + off, at[2] + aside];
      const most = Math.max(from[1], at[1]) + 0.3;
      const strip = (x0: number, z0: number, x1: number, z1: number): void => {
        const long = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
        const count = Math.max(1, Math.round(long / 0.5));
        let was = NaN;
        for (let i = 0; i < count; i++) {
          const [x, z] = [x0 + ((x1 - x0) * (i + 0.5)) / count, z0 + ((z1 - z0) * (i + 0.5)) / count]; // prettier-ignore
          const y = ground(x, z, most);
          if (y < -1) {
            was = NaN;
            continue;
          }
          const [hx, hz] = [Math.abs(x1 - x0) / count / 2 + 0.045, Math.abs(z1 - z0) / count / 2 + 0.045]; // prettier-ignore
          extra.box(brass, x - hx, y - 0.02, z - hz, x + hx, y + 0.012, z + hz);
          b.box(light, x - hx, y - 0.02, z - hz, x + hx, y + 0.012, z + hz);
          if (!Number.isNaN(was) && Math.abs(was - y) > 0.4) {
            const [ex, ez] = [x - (Math.sign(x1 - x0) * (hx - 0.045) + (x1 === x0 ? 0 : 0)), z - Math.sign(z1 - z0) * (hz - 0.045)]; // prettier-ignore
            const t = 0.06;
            extra.box(brass, ex - t, Math.min(was, y), ez - t, ex + t, Math.max(was, y), ez + t);
            b.box(light, ex - t - 0.004, Math.min(was, y), ez - t - 0.004, ex + t + 0.004, Math.max(was, y), ez + t + 0.004); // prettier-ignore
          }
          was = y;
        }
      };
      if (along === "z") {
        strip(from[0], from[2], to[0]!, from[2]);
        strip(to[0]!, from[2], to[0]!, to[1]!);
      } else {
        strip(from[0], from[2], from[0], to[1]!);
        strip(from[0], to[1]!, to[0]!, to[1]!);
      }
    });
  }
  return [...lit].map(([id, b]) => ({ id, model: b.model }));
}
