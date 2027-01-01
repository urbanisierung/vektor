/** Everything one sees, from the world of the rules and from nothing else. */
import { addLight, BEAM_FLOATS, type Batch, type Engine, isLean, type Light, LightKind, MAX_BEAMS, MAX_LIGHTS, PlumeForm } from "@vektor/engine"; // prettier-ignore
import { breathe, inTurn } from "@vektor/shell";
import { ahead, colour, Driver, spec, type Vehicle } from "../core/car";
import { clamp } from "../core/chance";
import { palmouth } from "../core/city";
import { DOG, Mood, type Walker } from "../core/folk";
import type { Goal } from "../core/job";
import { ME } from "../core/police";
import type { CitySim } from "../core/sim";
import { lights as signal } from "../core/traffic";
import { COATS, FLOAT, KINDS, PAINTS, POLICE, SCOOTER } from "../core/tuning";
import { CROSSING, type Happened } from "../core/world";
import { car, load, paints } from "./cars";
import { ground } from "./ground";
import { houses, palette } from "./houses";
import { Colours, Kit, Model, Pool, rgb } from "./kit";
import { body, cloth, hound } from "./people";
import { places } from "./places";
import { bits, props } from "./props";
import { createSky } from "./sky";
import { street } from "./street";

type V3 = [number, number, number];
/** How much larger than in life people are, and their heads once more. */
const BIG = 1.3;
const HEAD_BIG = 1.35;
const TAU = Math.PI * 2;
/** Looks of `plume`: first a cloud for each paint. */
const P = { smoke: 10, spray: 11, foam: 12, chimney: 13, confetti: 14, spark: 15 } as const;
const LOADS = ["piano", "statue", "barrels", "lens", "band"] as const;
const SPORTS = KINDS.findIndex((k) => k.id === "sports");
const BUS = KINDS.findIndex((k) => k.id === "bus");
const FLATBED = KINDS.findIndex((k) => k.id === "flatbed");
const YELLOW = rgb(0xffc62e, 3.2);
const RED = rgb(0xff3a2a, 4);
const WHITE = rgb(0xffffff, 2.4);
const AMBER = rgb(0xffa02c, 3);
const HEAD = rgb(0xffe9c0, 1);

export interface Scene {
  show(event: Happened): void;
  /** `x`, `z`: where the camera looks. */
  update(dt: number, time: number, x: number, z: number): void;
  goal: Goal | null;
  /** No marks and arrows: for pictures. */
  plain: boolean;
}

const round = (a: number, y: number, r: number): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r]; // prettier-ignore
const PIGEONS = 26;
export async function createScene(engine: Engine, sim: CitySim, texels?: number): Promise<Scene> {
  const { effects, lights, beams } = engine;
  const lean = isLean(engine.context.quality.tier);
  effects.plumes([
    ...PAINTS.map((p) => ({ form: PlumeForm.cloud, color: rgb(p.hex), thick: 0.55, size: 0.35, grows: 1.5, life: 0.9, rise: 0.4, drag: 2.4, carry: 1, spread: 1.1 })), // prettier-ignore
    { form: PlumeForm.cloud, color: [0.78, 0.76, 0.73], thick: 0.2, size: 0.35, grows: 1.8, life: 1.3, rise: 0.8, drag: 1.6, carry: 0.25, spread: 0.6 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.8, 0.86, 0.9], thick: 0.16, size: 0.25, grows: 1.1, life: 0.5, rise: -2, drag: 2, carry: 0.4, spread: 0.9 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.92, 0.96, 0.97], thick: 0.85, size: 0.5, grows: 1.6, life: 1.2, rise: -4, drag: 1.2, carry: 1, spread: 3.2 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.72, 0.7, 0.68], thick: 0.16, size: 0.5, grows: 3, life: 6, rise: 0.6, drag: 0.5, carry: 1, spread: 0.3 }, // prettier-ignore
    { form: PlumeForm.chip, color: [1, 0.75, 0.12], thick: 1, size: 0.16, grows: 0, life: 2.4, rise: 0, drag: 1.4, carry: 1, spread: 6 }, // prettier-ignore
    { form: PlumeForm.chip, color: [1, 0.85, 0.5], thick: 1, size: 0.05, grows: 0, life: 0.4, rise: 0, drag: 1, carry: 1, spread: 5 }, // prettier-ignore
  ] as never);
  const kit = await inTurn(() => new Kit(engine, texels));
  const city = await inTurn(() => palmouth());
  const p = palette(kit);
  await ground(kit, city);
  await houses(kit, city, p);
  const spots = await places(kit, city, p);
  const things = await street(kit, city, p);
  await inTurn(() => props(kit, city, p));
  const metal = paints(kit);
  const light = bits(kit, p).map((m) => new Pool(kit, m, 40));
  const cars: Colours[] = [];
  for (const k of KINDS) {
    await breathe();
    const dyes = PAINTS.map((q) => kit.of("lacquer", q.hex, { clearcoat: 1, tiling: 0.5 }));
    cars.push(new Colours(kit, kit.shapes(car(k.id, metal)), metal.body, (c) => dyes[c]!, k.id === "engine" || k.id === "tram" ? 2 : 6)); // prettier-ignore
  }
  await breathe();
  const loads = new Map(LOADS.map((l) => [l as string, new Pool(kit, load(kit, metal, l), 1)]));
  const small = (make: (m: Model) => void, count: number): Pool => {
    const m = new Model();
    make(m);
    return new Pool(kit, m, count, false);
  };
  const stop = kit.glow(0xff2414, 8);
  const brakes = small((m) => { for (const s of [-1, 1]) m.flat(stop).box([0, 0, s * 0.62], [0.05, 0.09, 0.17], 0); }, 40); // prettier-ignore
  const blue = kit.glow(0x4f8dff, 14);
  const beacons = small((m) => m.round(blue).lathe([[0, 0.16], [0.12, 0.16], [0.24, 0]], 8, [0, 0, 0], "y"), 24); // prettier-ignore
  const calm = small((m) => m.round(kit.plain(0x5f86c8, 0.3)).lathe([[0, 0.15], [0.12, 0.15], [0.22, 0]], 8, [0, 0, 0], "y"), 16); // prettier-ignore
  // People.
  const parts = body(kit);
  const dyes = COATS.map((c) => cloth(kit, c.hex));
  const coats = new Colours(kit, kit.shapes(parts.coat), parts.blank, (c) => dyes[c]!, 16);
  const arms = new Colours(kit, kit.shapes(parts.arm), parts.blank, (c) => dyes[c]!, 32);
  const legs = new Pool(kit, parts.leg, lean ? 120 : 420);
  const heads = parts.heads.map((h, i) => new Pool(kit, h, i === 5 ? 1 : i === 4 ? 16 : 56));
  await breathe();
  const basset = hound(kit);
  const [dogs, tails] = [new Pool(kit, basset.trunk, 1), new Pool(kit, basset.tail, 1)];
  // In the rain: a hat of oilcloth and a cape, yellow as a buoy.
  const oilskin = new Model();
  const oil = kit.plain(0xf0b41e, 0.25);
  oilskin.round(oil).lathe([[1.66, 0], [1.66, 0.4], [1.7, 0.41], [1.78, 0.24], [1.92, 0.19], [1.98, 0]], 14, [-0.05, 0.02, 0], "y"); // prettier-ignore
  oilskin.round(oil).lathe(
    [
      [1, 0.42],
      [1.02, 0.43],
      [1.4, 0.3],
      [1.52, 0.2],
    ],
    12,
    [0, 0, 0],
    "y",
  );
  const oilskins = new Pool(kit, oilskin, 130);
  // Pigeons of the square: a body, a tail, wings while they fly.
  const pigeon = new Model();
  const grey = kit.of("cloth", 0x7c8595);
  pigeon.round(grey).lathe([[-0.2, 0.02], [-0.1, 0.09], [0.06, 0.1], [0.15, 0.05], [0.2, 0.055], [0.26, 0]], 8, [0, 0.12, 0], "x"); // prettier-ignore
  pigeon.flat(kit.of("cloth", 0x3c4454)).box([-0.24, 0.12, 0], [0.09, 0.012, 0.06], 0.005);
  const pigeons = kit.mover(pigeon, PIGEONS, true);
  const flap = new Model();
  flap.flat(kit.of("cloth", 0xa9b2bf)).box([0, 0, 0], [0.09, 0.01, 0.34], 0.005);
  const flaps = kit.mover(flap, PIGEONS, false);
  /** Seconds in the air of each. */
  const flight = new Float32Array(PIGEONS);
  // The helicopter.
  const fly = new Model();
  fly.round(metal.white).lathe([[-1.6, 0], [-1.2, 0.7], [0, 1.15], [1.3, 0.95], [2, 0.3], [2.1, 0]], 14, [0, 0, 0], "x"); // prettier-ignore
  fly.round(metal.glass).lathe([[0.7, 1.08], [1.4, 0.95], [2.05, 0.35], [2.15, 0]], 14, [0.03, 0.02, 0], "x"); // prettier-ignore
  fly.round(metal.white).pipe(
    [
      [-1.4, 0.3, 0],
      [-5.2, 0.8, 0],
    ],
    0.22,
    8,
  );
  fly.flat(metal.black).box([-5.2, 1.2, 0], [0.4, 0.7, 0.05], 0.03);
  for (const s of [-1, 1]) fly.round(metal.chrome).pipe([[-1.5, -1.5, s], [1.8, -1.5, s], [2.2, -1.2, s]], 0.06, 5); // prettier-ignore
  const copter = kit.mover(fly);
  const blades = new Model();
  const blade = kit.plain(0x24272b, 0.5);
  for (const a of [0, Math.PI / 2]) blades.flat(blade).box([0, 0, 0], [5.2, 0.025, 0.16], 0, a);
  const rotor = kit.mover(blades);
  // Gulls.
  const wings = [-1, 1].map((s) => {
    const m = new Model();
    m.flat(p.white).face([[0.25, 0, 0], [-0.15, 0, 0], [-0.25, 0.02, s * 1.0], [0.05, 0.02, s * 0.75]], [0, 1, 0]); // prettier-ignore
    if (s > 0) m.round(p.white).lathe([[-0.35, 0], [-0.05, 0.09], [0.35, 0.05], [0.45, 0]], 6, [0, 0, 0], "x"); // prettier-ignore
    return kit.mover(m, 14, false);
  });
  // The arrow over a goal, a paper boat of light.
  const pointer = new Model();
  const shine = kit.glow(0xffc62e, 3.4);
  for (let i = 0; i < 4; i++) {
    const [t, u] = [(i / 4) * TAU, ((i + 1) / 4) * TAU];
    pointer.flat(shine).face([[0, 0, 0], round(t, 1.5, 0.9), round(u, 1.5, 0.9)], [Math.cos(t + 0.8), -0.4, Math.sin(t + 0.8)]); // prettier-ignore
    pointer.flat(shine).face([[0, 1.9, 0], round(t, 1.5, 0.9), round(u, 1.5, 0.9)], [0, 1, 0]);
  }
  const needle = kit.mover(pointer, 1, false);
  await kit.ready;
  const sky = createSky(engine);

  // ------------------------------------------------------------ lines of light

  let beam = 0;
  const line = (
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    wide: number,
    hue: readonly number[],
    k = 1,
  ): void => {
    // prettier-ignore
    if (beam >= MAX_BEAMS) return;
    const o = beam++ * BEAM_FLOATS;
    const { data } = beams;
    data[o] = x;
    data[o + 1] = y;
    data[o + 2] = z;
    data[o + 3] = wide;
    data[o + 4] = a;
    data[o + 5] = b;
    data[o + 6] = c;
    data[o + 7] = -1;
    data[o + 8] = hue[0]! * k;
    data[o + 9] = hue[1]! * k;
    data[o + 10] = hue[2]! * k;
    data[o + 11] = 0;
  };
  const ring = (
    x: number,
    z: number,
    r: number,
    hue: readonly number[],
    n = 28,
    k = 1,
    share = 1,
  ): void => {
    // prettier-ignore
    let [px, py, pz] = [0, 0, 0];
    for (let i = 0; i <= n * share; i++) {
      const a = (i / n) * TAU - Math.PI / 2;
      const [qx, qz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      const qy = city.high(qx, qz) + 0.3;
      if (i > 0) line(px, py, pz, qx, qy, qz, 0.13, hue, k);
      [px, py, pz] = [qx, qy, qz];
    }
  };

  // ------------------------------------------------------------ light

  const lamp: Omit<Light, "position" | "direction" | "color"> & { position: V3; direction: V3; color: V3 } = { kind: LightKind.point, position: [0, 0, 0], direction: [0, -1, 0], color: [0, 0, 0], range: 10, inner: 0.3, outer: 0.6, noAir: true, castsShadow: false }; // prettier-ignore
  const most = Math.min(MAX_LIGHTS, lean ? 44 : 190);
  const glow = (
    x: number,
    y: number,
    z: number,
    hue: readonly number[],
    k: number,
    range: number,
  ): void => {
    // prettier-ignore
    if (lights.count >= most) return;
    lamp.kind = LightKind.point;
    lamp.position[0] = x;
    lamp.position[1] = y;
    lamp.position[2] = z;
    lamp.color[0] = hue[0]! * k;
    lamp.color[1] = hue[1]! * k;
    lamp.color[2] = hue[2]! * k;
    lamp.range = range;
    lamp.castsShadow = false;
    lamp.noAir = true;
    addLight(lights, lamp);
  };
  const cone = (
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    k: number,
    range: number,
    outer: number,
    air = false,
    shadow = false,
  ): void => {
    // prettier-ignore
    if (lights.count >= most) return;
    const l = Math.hypot(dx, dy, dz);
    lamp.kind = LightKind.spot;
    lamp.position[0] = x;
    lamp.position[1] = y;
    lamp.position[2] = z;
    lamp.direction[0] = dx / l;
    lamp.direction[1] = dy / l;
    lamp.direction[2] = dz / l;
    for (let c = 0; c < 3; c++) lamp.color[c] = HEAD[c]! * k;
    lamp.range = range;
    lamp.inner = outer * 0.5;
    lamp.outer = outer;
    lamp.noAir = !air;
    lamp.castsShadow = shadow;
    addLight(lights, lamp);
  };

  // ------------------------------------------------------------ people

  const person = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    coat: number,
    head: number,
    step: number,
    moving: number,
    mood: number,
    time: number,
    seated = false,
    /** Where they point, a yaw: what they have just seen. */
    points = NaN,
  ): void => {
    // prettier-ignore
    const k = BIG;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const bob = Math.abs(Math.sin(step)) * 0.05 * moving;
    const at = coats.take(coat);
    kit.stand(at, x, y + bob - (seated ? 0.55 : 0), z, yaw, k);
    const h = heads[head]!.take();
    // Heads larger than in life: from above they are most of a person.
    if (h >= 0) kit.stand(h, x, y + bob - (seated ? 0.55 : 0) - 1.5 * k * (HEAD_BIG - 1), z, yaw + (mood === Mood.look ? Math.sin(time * 1.7) * 0.4 : 0), k * HEAD_BIG); // prettier-ignore
    const pointing = !Number.isNaN(points);
    const cross = mood === Mood.scold || mood === Mood.leap;
    for (const side of [-1, 1]) {
      const swing = Math.sin(step + (side > 0 ? 0 : Math.PI)) * 0.6 * moving;
      // Whoever scolds shakes a fist.
      const lift = pointing && side > 0 ? 1.5 + Math.sin(time * 9) * 0.08 : cross ? (side > 0 ? 2.3 + Math.sin(time * 14) * 0.35 : 0.5) : seated ? 1.1 : -swing * 0.8; // prettier-ignore
      const a = arms.take(coat);
      const [ox, oz] = [-s * side * 0.31 * k, c * side * 0.31 * k];
      const [cl, sl] = [Math.cos(lift), Math.sin(lift)];
      const to = pointing && side > 0 ? points : yaw;
      const [ac, as] = [Math.cos(to), Math.sin(to)];
      kit.pose(a, x + ox, y + bob + (seated ? 0.85 : 1.36) * k, z + oz, ac * cl, sl, as * cl, -ac * sl, cl, -as * sl, pointing && side > 0 ? k * 1.25 : k); // prettier-ignore
      if (seated) continue;
      const l = legs.take();
      if (l < 0) continue;
      const [cw, sw] = [Math.cos(swing), Math.sin(swing)];
      const [lx, lz] = [-s * side * 0.12 * k, c * side * 0.12 * k];
      kit.pose(l, x + lx, y + bob + 0.6 * k, z + lz, c * cw, sw, s * cw, -c * sw, cw, -s * sw, k);
    }
  };

  /** They peck around the fountain, and are off as soon as anybody comes near. */
  const birds = (dt: number, time: number): void => {
    const { me, vehicles } = sim.world;
    const awake = sky.lamps < 0.6 && sim.world.rain < 0.5;
    for (let i = 0; i < PIGEONS; i++) {
      const a = i * 2.4;
      const r = 5.6 + (i % 7) * 1.5;
      const hx = 56 + Math.cos(a) * r * 1.35 + Math.sin(time * 0.13 + i) * 0.7;
      const hz = 22 + Math.sin(a) * r * 0.85 + Math.cos(time * 0.11 + i * 2) * 0.6;
      if (!awake || Math.hypot(hx - me.x, hz - me.z) > 110) {
        kit.hide(pigeons + i);
        kit.hide(flaps + i);
        continue;
      }
      const long = 7 + (i % 5) * 0.5;
      let near = Math.hypot(me.x - hx, me.z - hz) < (me.car ? 11 : 4.2);
      if (!near) for (const v of vehicles) if (Math.abs(v.x - hx) < 7 && Math.abs(v.z - hz) < 7 && Math.hypot(v.vx, v.vz) > 2) near = true; // prettier-ignore
      if (flight[i]! <= 0 && near) flight[i] = long;
      flight[i] = Math.max(0, flight[i]! - dt);
      // Up, a round over the roofs, and down again.
      const up = Math.min(1, flight[i]! / 2.2, (long - flight[i]!) / 1.5);
      const k = flight[i]! > 0 ? up * up * (3 - 2 * up) : 0;
      const t = time * 1.1 + i * 0.35;
      const x = hx + (56 + Math.cos(t) * 19 - hx) * k;
      const z = hz + (22 + Math.sin(t) * 13 - hz) * k;
      const y = city.land(hx, hz) + 0.05 + k * (12 + (i % 4));
      const yaw = k > 0.05 ? t + Math.PI / 2 : i * 1.7 + Math.floor(time * 0.4 + i * 0.37) * 0.9;
      kit.stand(pigeons + i, x, y, z, yaw, 1.5);
      if (k > 0.05) {
        const w = Math.sin(time * 26 + i) * 0.7;
        kit.pose(flaps + i, x, y + 0.24, z, Math.cos(yaw), 0, Math.sin(yaw), Math.sin(w) * Math.sin(yaw), Math.cos(w), -Math.sin(w) * Math.cos(yaw), 1.6); // prettier-ignore
      } else kit.hide(flaps + i);
    }
  };

  // ------------------------------------------------------------ cars

  const wheelsOf = new Map<number, number>();
  const drawCar = (v: Vehicle, a: number, dt: number, time: number, near: boolean): void => {
    const k = spec(v);
    const x = v.px + (v.x - v.px) * a;
    const z = v.pz + (v.z - v.pz) * a;
    const y = v.py + (v.y - v.py) * a;
    let turn = v.yaw - v.pyaw;
    turn -= Math.round(turn / TAU) * TAU;
    const yaw = v.pyaw + turn * a;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const l = k.long * 0.34;
    const now = ahead(v);
    // Nose up on a slope; it dips when it brakes, and leans out of a bend.
    let pitch = 0;
    if (v.sunk > 0) pitch = -Math.min(0.7, v.sunk * 0.5);
    else if (v.flying) pitch = clamp(v.vy * 0.03, -0.35, 0.3);
    else pitch = Math.atan2(city.high(x + c * l, z + s * l) - city.high(x - c * l, z - s * l), l * 2); // prettier-ignore
    if (Math.abs(pitch) > 0.6 && v.sunk === 0) pitch = 0;
    if (v.brakes) pitch -= 0.025;
    const roll = v.sunk > 0 ? 0.2 * Math.min(1, v.sunk) : clamp(v.spin * now * (k.high > 2 ? 0.0055 : 0.0032), -0.12, 0.12); // prettier-ignore
    const bump = v.wear > 0.72 ? Math.sin(time * 31 + v.id) * 0.012 : 0;
    const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
    const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
    // Up leans to the outside.
    const [ux, uy, uz] = [-c * sp * cr + -s * sr, cp * cr, -s * sp * cr + c * sr];
    const base = v.flying || v.sunk > 0 ? y : Math.max(y, city.high(x, z));
    const slot = cars[v.kind]!.take(colour(v));
    kit.pose(slot, x, base + 0.12 + bump, z, c * cp, sp, s * cp, ux, uy, uz);
    const top = (up: number, f: number): number => base + 0.12 + up * uy + f * sp;
    if (v.load && loads.has(v.load)) {
      const g = loads.get(v.load)!.take();
      const [f, h] = v.kind === FLATBED ? [-1, 1.05] : v.kind === BUS ? [0, 3.05] : [-0.6, 2.25];
      if (g >= 0) kit.pose(g, x + c * f, top(h, f), z + s * f, c * cp, sp, s * cp, ux, uy, uz);
    }
    if (!near || v.sunk > 0.8) return;
    // Who sits in the open is seen, coat and all.
    if (v.coat >= 0 && (v.kind === SCOOTER || v.kind === SPORTS || v.kind === FLOAT)) {
      const [f, side, h] = v.kind === SCOOTER ? [-0.3, 0, 0.42] : v.kind === SPORTS ? [-0.32, -0.36, 0.42] : [0.85, 0, 0.5]; // prettier-ignore
      person(x + c * f - s * side, top(h, f), z + s * f + c * side, yaw, v.coat, v.driver === Driver.me ? 5 : v.driver === Driver.police ? 4 : (v.id % 4), 0, 0, 0, time, true); // prettier-ignore
    }
    if (v.brakes && v.kind !== SCOOTER) {
      const b = brakes.take();
      const f = -k.long / 2 - 0.02;
      if (b >= 0) kit.stand(b, x + c * f, top(k.high > 2 ? 0.9 : 0.72, f), z + s * f, yaw, 1);
    }
    const siren = v.siren || v.kept === "block";
    if (v.kind === POLICE) {
      const on = siren && Math.sin(time * 13 + v.id) > -0.1;
      const b = (on ? beacons : calm).take();
      if (b >= 0) kit.stand(b, x - c * 0.2, top(1.6, 0), z - s * 0.2, yaw, 1);
      if (on) glow(x, base + 3.4, z, [0.18, 0.4, 1], 70, 17);
    } else if (siren && Math.sin(time * 13 + v.id) > 0) {
      const b = beacons.take();
      if (b >= 0) kit.stand(b, x + c * 2.6, top(k.high - 0.5, 2.6), z + s * 2.6, yaw, 1.2);
      glow(x, base + 3.6, z, [0.18, 0.4, 1], 60, 15);
    }
    if (sky.lamps > 0.35 && v.driver !== Driver.none) {
      const f = k.long / 2 + 0.1;
      cone(x + c * f, base + 1.1, z + s * f, c, -0.16, s, 260 * sky.lamps, 26, 0.5, false, v.driver === Driver.me); // prettier-ignore
    }
    // Smoke of tyres, spray of puddles, black marks.
    const quick = Math.hypot(v.vx, v.vz);
    if (v.slip > 2.6 && !v.flying && quick > 3) effects.plume(P.smoke, x - c * l, base + 0.15, z - s * l, v.vx * 0.3, 0.2, v.vz * 0.3, Math.min(1.6, v.slip * 0.16) * dt * 60 * 0.5, base); // prettier-ignore
    if (engine.environment.wetness > 0.4 && quick > 7) effects.plume(P.spray, x - c * l, base + 0.1, z - s * l, v.vx * 0.4, 0.8, v.vz * 0.4, quick * 0.02 * dt * 60, base); // prettier-ignore
    if (v.wear > 0.72) effects.plume(P.smoke, x + c * k.long * 0.4, base + 0.9, z + s * k.long * 0.4, 0, 1, 0, 0.35 * dt * 60, base, 0.8); // prettier-ignore
    const mark = wheelsOf.get(v.id);
    if (mark !== undefined) {
      const w = k.wide * 0.4;
      for (let i = 0; i < 4; i++) {
        const [f, d] = [i < 2 ? l : -l, i % 2 ? w : -w];
        effects.skid(mark * 4 + i, x + c * f - s * d, base + 0.17, z + s * f + c * d, v.flying || v.slip < 2.2 || i < 2 ? 0 : Math.min(0.8, v.slip * 0.11)); // prettier-ignore
      }
    }
  };
  let tall = -1;
  const veil = (cover: number): void => {
    if (cover === tall) return;
    tall = cover;
    for (const [c, batches] of spots.roofs)
      for (const b of batches as Batch[]) b.visible = c !== cover;
  };

  const scene: Scene = {
    goal: null,
    plain: false,
    show(e) {
      const y = city.high(e.x, e.z);
      switch (e.kind) {
        case "spray":
        case "sprayed":
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * TAU;
            effects.plume(e.value, e.x + Math.cos(a), y + 1.1, e.z + Math.sin(a), Math.cos(a) * 2.2, 1.6, Math.sin(a) * 2.2, 7, y); // prettier-ignore
          }
          break;
        case "miss":
          effects.plume(e.value, e.x, y + 0.8, e.z, 0, 1, 0, 16, y);
          break;
        case "washed":
          effects.plume(P.foam, e.x, y + 1.4, e.z, 0, 3, 0, 40, y);
          break;
        case "splash":
          effects.plume(P.foam, e.x, -1.4, e.z, 0, 7, 0, 90, -1.7);
          effects.plume(P.foam, e.x, -1.4, e.z, 0, 3, 0, 60, -1.7);
          break;
        case "bump":
          effects.plume(P.spark, e.x, y + 0.6, e.z, 0, 2, 0, Math.min(26, e.value * 3), y);
          break;
        case "scatter": {
          const [n, hue] = [
            [26, 1],
            [8, 4],
            [6, 9],
            [22, 2],
            [14, 1],
            [6, 4],
            [10, 8],
            [12, 9],
            [26, 2],
          ][e.value]!;
          effects.plume(e.value === 0 || e.value === 3 || e.value === 8 ? P.confetti : P.spark, e.x, y + 0.7, e.z, sim.world.me.vx * 0.5, 4, sim.world.me.vz * 0.5, n!, y); // prettier-ignore
          effects.plume(hue!, e.x, y + 0.6, e.z, 0, 1, 0, 5, y, 0.5);
          break;
        }
        case "land":
          effects.plume(P.smoke, e.x, y + 0.2, e.z, 0, 0.6, 0, 22, y);
          break;
        case "mural":
        case "done":
          effects.plume(P.confetti, e.x, y + 2.4, e.z, 0, 6, 0, 70, y);
          break;
        case "coat":
          effects.plume(P.smoke, e.x, y + 0.9, e.z, 0, 0.5, 0, 9, y);
          break;
        default:
      }
    },
    update(dt, time, cx, cz) {
      const { world, alpha: a } = sim;
      const { me } = world;
      sky.update(world.hour, world.rain, world.wet);
      lights.count = 0;
      beam = 0;
      const mx = me.car ? me.car.px + (me.car.x - me.car.px) * a : me.px + (me.x - me.px) * a;
      const mz = me.car ? me.car.pz + (me.car.z - me.car.pz) * a : me.pz + (me.z - me.pz) * a;
      veil(city.coverAt(mx, mz));

      // My own car and the police leave marks.
      let n = 0;
      for (const v of world.vehicles) {
        const has = v === me.car || v.driver === Driver.police;
        if (has && n < 16) wheelsOf.set(v.id, n++);
        else if (wheelsOf.has(v.id)) wheelsOf.delete(v.id);
      }
      if (me.car && !scene.plain && !me.car.flying && sky.lamps > 0.35)
        glow(mx, me.y + 4.5, mz, HEAD, 22, 13);
      for (const v of world.vehicles) if (v.sunk < 5) drawCar(v, a, dt, time, Math.hypot(v.x - cx, v.z - cz) < 95); // prettier-ignore
      for (const c of cars) c.rest();
      for (const l of loads.values()) l.rest();

      const wetHour = world.rain > 0.25;
      const draw = (w: Walker): void => {
        const x = w.px + (w.x - w.px) * a;
        const z = w.pz + (w.z - w.pz) * a;
        if (Math.hypot(x - cx, z - cz) > (lean ? 52 : 78)) return;
        const hop = w.hop > 0 ? Math.sin((1 - w.hop / 0.42) * Math.PI) * 0.85 : 0;
        const moving = Math.min(1, Math.hypot(w.x - w.px, w.z - w.pz) * 34);
        if (w.hat === DOG) {
          const slot = dogs.take();
          if (slot < 0) return;
          const y = w.y + hop + Math.abs(Math.sin(w.step * 1.6)) * 0.07 * moving;
          const [c, s] = [Math.cos(w.yaw), Math.sin(w.yaw)];
          kit.stand(slot, x, y, z, w.yaw, 1.5);
          const wag = w.yaw + Math.sin(time * 13) * 0.55;
          kit.stand(tails.take(), x - c * 0.7, y + 0.62, z - s * 0.7, wag, 1.5);
          return;
        }
        person(
          x,
          w.y + hop,
          z,
          w.yaw,
          w.coat,
          w.constable ? 4 : w.hat,
          w.step,
          moving,
          w.mood,
          time,
          w.sits,
          w.telling > 0 && w.mood === Mood.look ? Math.atan2(mz - z, mx - x) : NaN,
        );
        if (wetHour && !w.constable && w.id % 3) {
          const b = oilskins.take();
          if (b >= 0) kit.stand(b, x, w.y + hop - (w.sits ? 0.55 : 0), z, w.yaw, BIG);
        }
      };
      for (const w of world.folk) draw(w);
      if (!me.car && me.wet <= 0) {
        const quick = Math.min(1.3, Math.hypot(me.vx, me.vz) * 0.4);
        person(mx, me.y, mz, me.yaw, me.coat, 5, me.step, quick, 0, time);
        if (!scene.plain) ring(mx, mz, 0.95, WHITE, 18, 0.5);
      }
      for (let i = 0; i < city.bits.length; i++) {
        const b = city.bits[i]!;
        if (Math.abs(b.x - cx) > 62 || Math.abs(b.z - cz) > 48 || (world.scattered.get(i) ?? 0) > world.tick) continue; // prettier-ignore
        const slot = light[b.kind]!.take();
        if (slot >= 0) kit.stand(slot, b.x, city.land(b.x, b.z) + 0.06, b.z, -b.yaw, 1.15);
      }
      birds(dt, time);
      for (const l of light) l.rest();
      effects.plume(P.foam, 56, city.land(56, 22) + 4, 22, 0, 3.2, 0, Math.hypot(56 - cx, 22 - cz) < 70 ? 0.9 * dt * 60 : 0, 0.5, 0.5); // prettier-ignore
      coats.rest();
      arms.rest();
      legs.rest();
      oilskins.rest();
      dogs.rest();
      tails.rest();
      brakes.rest();
      beacons.rest();
      calm.rest();
      for (const h of heads) h.rest();

      // The lights at the crossings.
      for (let i = 0; i < things.signals.length; i++) {
        const q = things.signals[i]!;
        const on = Math.hypot(q.x - cx, q.z - cz) < 110 ? signal(city, world.tick, q.node, q.phase) : -1; // prettier-ignore
        for (let k = 0; k < 3; k++) {
          const slot = things.glass[k]! + i;
          if (k === on) kit.stand(slot, q.x, q.y + 4.42, q.z, 0, 1.5);
          else kit.hide(slot);
        }
      }
      for (let i = 0; i < city.murals.length; i++) {
        const done = world.restored.has(i);
        for (const b of things.faded[i]!) b.visible = !done;
        for (const b of things.bright[i]!) b.visible = done;
      }
      const f = world.ferry;
      kit.stand(things.ferry, f.x, -1.75 + Math.sin(time * 0.9) * 0.06, f.z, f.yaw + (f.back && f.t > 0 ? Math.PI : 0)); // prettier-ignore
      if (f.t > 0 && f.t < CROSSING) effects.plume(P.foam, f.x - Math.cos(f.yaw) * (f.back ? -9 : 9), -1.6, f.z - Math.sin(f.yaw) * (f.back ? -9 : 9), 0, 0.3, 0, 0.8 * dt * 60, -1.7); // prettier-ignore

      // What turns by itself.
      const wheel = city.place("wheel");
      const spin = time * 0.12;
      const [wy, wc, ws] = [city.land(wheel.x, wheel.z) + 16.6, Math.cos(wheel.yaw), -Math.sin(wheel.yaw)]; // prettier-ignore
      kit.pose(spots.wheel, wheel.x, wy, wheel.z, wc * Math.cos(spin), Math.sin(spin), ws * Math.cos(spin), -wc * Math.sin(spin), Math.cos(spin), -ws * Math.sin(spin)); // prettier-ignore
      for (let i = 0; i < 12; i++) {
        const t = spin + (i / 12) * TAU;
        kit.stand(spots.gondolas + i, wheel.x + wc * Math.cos(t) * 14, wy + Math.sin(t) * 14, wheel.z + ws * Math.cos(t) * 14, -wheel.yaw, 1); // prettier-ignore
      }
      const house = city.place("lighthouse");
      if (sky.lamps > 0.5)
        kit.stand(spots.beacon, house.x, city.land(house.x, house.z) + 21.7, house.z, time * 0.7, 1); // prettier-ignore
      else kit.hide(spots.beacon);
      const dock = city.place("dock");
      kit.stand(spots.crane, dock.x, city.land(dock.x, dock.z) + 13.4, dock.z, -1.35 + Math.sin(time * 0.07) * 0.7, 1); // prettier-ignore
      let k = 0;
      for (const id of ["wash-lantern", "wash-pointer"]) {
        const q = city.place(id);
        const busy = me.car !== null && city.coverAt(mx, mz) === q.cover;
        for (const s of [-1, 1]) {
          const [c, si] = [Math.cos(q.yaw), Math.sin(q.yaw)];
          const [lx, lz] = [s * (busy ? 2.2 : 3.6), busy ? Math.sin(time * 2.6) * 2.4 : -2];
          kit.stand(spots.brushes + k++, q.x + lx * c + lz * si, city.land(q.x, q.z), q.z - lx * si + lz * c, time * s * (busy ? 11 : 0.6)); // prettier-ignore
        }
      }
      for (let i = 0; i < 14; i++) {
        const home =
          i < 9 ? [30 + i * 9 - 120 * (i % 3), -300 + i * 17] : [330 + i * 4, -60 + i * 8];
        const t = time * (0.16 + (i % 4) * 0.03) + i * 2.1;
        const r = 16 + (i % 5) * 6;
        const [gx, gz] = [home[0]! + Math.cos(t) * r, home[1]! + Math.sin(t) * r * 0.8];
        const beat = Math.sin(time * 7 + i) * 0.4 * (Math.sin(time * 0.6 + i * 3) > 0 ? 1 : 0.15);
        const [c, s] = [-Math.sin(t), Math.cos(t)];
        for (const side of [0, 1]) {
          const w = (side ? 1 : -1) * beat;
          kit.pose(wings[side]! + i, gx, 21 + (i % 4) * 2, gz, c, 0, s, -s * -Math.sin(w), Math.cos(w), c * -Math.sin(w), 1.3); // prettier-ignore
        }
      }
      if (!lean) for (let i = 0; i < things.smoke.length; i += 3) {
        const [x, y, z] = [things.smoke[i]!, things.smoke[i + 1]!, things.smoke[i + 2]!];
        if (Math.hypot(x - cx, z - cz) < 70) effects.plume(P.chimney, x, y, z, 1.1, 0.8, 0.4, 0.045 * dt * 60, y); // prettier-ignore
      } // prettier-ignore

      // The helicopter and what it lights.
      const { air } = world;
      if (air.on) {
        const [x, z] = [air.px + (air.x - air.px) * a, air.pz + (air.z - air.pz) * a];
        const yaw = Math.atan2(air.lz - air.z, air.lx - air.x);
        const tilted = clamp(Math.hypot(air.vx, air.vz) * 0.012, 0, 0.25);
        const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
        kit.pose(copter, x, 34, z, c * Math.cos(tilted), -Math.sin(tilted), s * Math.cos(tilted), c * Math.sin(tilted), Math.cos(tilted), s * Math.sin(tilted), 1.25); // prettier-ignore
        kit.stand(rotor, x, 35.8, z, time * 34, 1.25);
        cone(x, 33, z, air.lx - x, -33, air.lz - z, 5200, 70, 0.19, true, true);
        ring(air.lx, air.lz, 8.6, air.sure > 0.5 ? RED : WHITE, 26, 0.5 + air.sure * 0.5);
      } else {
        kit.hide(copter);
        kit.hide(rotor);
      }
      // Lamps near by, the nearest first as they lie along the streets.
      if (sky.lamps > 0.05) {
        for (const l of city.lamps) {
          const d = Math.hypot(l.x - cx, l.z - cz);
          if (d > (lean ? 34 : 78)) continue;
          const reach = l.kind ? 0.9 : 2.7;
          glow(l.x + l.dx * reach, city.high(l.x, l.z) + (l.kind ? 3.9 : 6.7), l.z + l.dz * reach, AMBER, (l.kind ? 44 : 110) * sky.lamps, l.kind ? 15 : 23); // prettier-ignore
        }
        for (const list of [spots.signs, things.signs])
          for (let i = 0; i < list.length; i += 6) {
            if (Math.hypot(list[i]! - cx, list[i + 2]! - cz) > (lean ? 34 : 74)) continue;
            glow(list[i]!, list[i + 1]! + 0.4, list[i + 2]! + 1.2, [list[i + 3]!, list[i + 4]!, list[i + 5]!], 70 * sky.lamps, 19); // prettier-ignore
          }
      }

      // Where to go, and who looks at me: only what the rules know.
      const { goal } = scene;
      if (
        goal &&
        !scene.plain &&
        goal.how !== "lose" &&
        goal.how !== "lead" &&
        goal.how !== "look"
      ) {
        const pulse = 0.75 + 0.25 * Math.sin(time * 4);
        const target = goal.car;
        const [gx, gz] = target ? [target.x, target.z] : [goal.x, goal.z];
        const own = target !== null && target === me.car;
        const gy = city.high(gx, gz);
        if (!own) {
          ring(gx, gz, target ? spec(target).long * 0.62 + 0.5 : Math.min(goal.r, 6), YELLOW, 32, pulse); // prettier-ignore
          const high = (target ? spec(target).high + 1.2 : 2.6) + Math.sin(time * 3) * 0.35;
          kit.stand(needle, gx, gy + high, gz, time * 1.6, 1.25);
        } else kit.hide(needle);
      } else kit.hide(needle);
      if (!scene.plain) {
        for (const c of world.cops) {
          const o = c.car ?? c.walker!;
          const after = c.target === ME;
          if (!after && (c.eyeing !== ME || c.sure < 0.04)) continue;
          const [ox, oz] = [o.px + (o.x - o.px) * a, o.pz + (o.z - o.pz) * a];
          const d = Math.hypot(mx - ox, mz - oz);
          if (d > 90) continue;
          // A line that fills up while they compare me with the slip.
          const y = city.high(ox, oz) + 2.4;
          const share = after ? 1 : c.sure;
          const dashes = Math.max(3, Math.round(d / 2.4));
          for (let i = 1; i < dashes; i++) {
            if (after ? (i + Math.floor(time * 14)) % 3 : i / dashes > share) continue;
            const t = i / dashes;
            line(ox + (mx - ox) * t, y, oz + (mz - oz) * t, ox + (mx - ox) * (t + 0.55 / dashes), y, oz + (mz - oz) * (t + 0.55 / dashes), 0.12, after ? RED : AMBER, after ? 0.5 : 1); // prettier-ignore
          }
        }
        if (me.grabbed > 0) ring(mx, mz, 3.6, RED, 32, 1, me.grabbed);
      }
      beams.count = beam;
      kit.flush();
    },
  };
  return scene;
}
