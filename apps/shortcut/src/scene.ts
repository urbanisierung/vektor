/** Everything one sees, from the world and nothing else. */
import { addLight, BEAM_FLOATS, type Engine, isLean, LIGHT_FLOATS, LightKind, MAX_BEAMS, PlumeForm } from "@vektor/engine"; // prettier-ignore
import { breathe, inTurn } from "@vektor/shell";
import { Mode } from "./core/beast";
import { sight } from "./core/hunters";
import type { GardenName } from "./core/levels";
import { BLADES, HERON, sec } from "./core/tuning";
import type { NightSim } from "./core/sim";
import type { Happening, World } from "./core/world";
import { Animals, dragonParts, type Pose, TINT } from "./look/animals";
import { buildGarden, type GardenLook } from "./look/garden";
import { Grass, PRESSERS } from "./look/grass";
import { Kit, luck, Model, Pool, rgb } from "./look/kit";
import { CELL } from "./look/lie";
import { type Palette, PALETTES } from "./look/palette";
import {
  chalk,
  croquetBall,
  gate,
  hedgehog,
  mower,
  nest,
  sprinkler,
  whetstone,
} from "./look/things";

const TAU = Math.PI * 2;
/** Yaw of the four ways: z is ahead of every model. */
export const YAW = [Math.PI / 2, 0, -Math.PI / 2, Math.PI] as const;
const Puff = { clip: 0, dry: 1, dust: 2, mist: 3, leaf: 4, rust: 5, water: 6, petal: 7 } as const;
const MOTHS = 26;
const FLASHES = 60;
const LAMPS = 26;
/** Lists that every frame needs, made once. */
/** The mower, against its own measure. */
const SIZE = 1.36;
const BOTH = [-1, 1] as const;
const PAIR = [0, 1] as const;
const TRIO = [0, 1, 2] as const;
const REELS = [2.2, 3.8] as const;
const WISPS = [0, 1.9] as const;
const LAMP = [1, 0.86, 0.6] as const;
const FILL = [1, 0.82, 0.62] as const;
const EMBER = rgb(0xffa040);
const HUSH = rgb(0x7fe8d8);

export interface Scene {
  /** Builds the garden of the world that is there now. */
  build(name: GardenName): Promise<void>;
  readonly garden: GardenLook | null;
  readonly name: GardenName;
  show(event: Happening): void;
  update(dt: number, time: number): void;
  /** For pictures: grass and animals stand as the rules have them. */
  settle(): void;
  /** Where a mower is, metres. */
  where(who: number, out: { x: number; y: number; z: number; yaw: number }): void;
  /** Lines and rings that explain: off for a view of the finished garden. */
  marks: boolean;
}

export async function createScene(engine: Engine, sim: NightSim, texels?: number): Promise<Scene> {
  const { environment, lights, beams, effects, lens } = engine;
  const lean = isLean(engine.context.quality.tier);
  const kit = await inTurn(() => new Kit(engine, texels));
  // form, colour, thick, size, grows, life, rise, drag, spread
  effects.plumes([
    { form: PlumeForm.chip, color: [0.12, 0.3, 0.05], thick: 1, size: 0.045, grows: 0, life: 1.1, rise: 0, drag: 1.4, carry: 1, spread: 1.5 }, // prettier-ignore
    { form: PlumeForm.chip, color: [0.36, 0.5, 0.14], thick: 1, size: 0.035, grows: 0, life: 1.3, rise: 0, drag: 1.7, carry: 1, spread: 1.7 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.2, 0.15, 0.1], thick: 0.4, size: 0.2, grows: 0.6, life: 0.9, rise: 0.5, drag: 2.2, carry: 0.5, spread: 0.8 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.5, 0.56, 0.7], thick: 0.05, size: 1.4, grows: 1.6, life: 7, rise: 0.004, drag: 0.4, carry: 1, spread: 0.14 }, // prettier-ignore
    { form: PlumeForm.chip, color: [0.05, 0.16, 0.05], thick: 1, size: 0.07, grows: 0, life: 1.6, rise: 0, drag: 1.6, carry: 1, spread: 2.4 }, // prettier-ignore
    { form: PlumeForm.chip, color: [0.6, 0.16, 0.05], thick: 1, size: 0.06, grows: 0, life: 1.5, rise: 0, drag: 1.7, carry: 1, spread: 2.2 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.6, 0.66, 0.75], thick: 0.16, size: 0.12, grows: 0.5, life: 0.8, rise: -0.6, drag: 1.2, carry: 1, spread: 0.5 }, // prettier-ignore
    { form: PlumeForm.chip, color: [0.9, 0.85, 0.9], thick: 1, size: 0.05, grows: 0, life: 1.8, rise: 0, drag: 2.4, carry: 1, spread: 1.4 }, // prettier-ignore
  ]);
  const riders: number[][] = [];
  for (const who of [0, 1]) riders.push((await inTurn(() => mower(kit, who))).map((m, i) => kit.mover(m, i === 2 ? 4 : 1))); // prettier-ignore
  await breathe();
  const animals = await inTurn(() => new Animals(kit));
  await breathe();
  const balls: Pool[] = [];
  for (const c of [0xd83a2a, 0x2f7ab8, 0xf0b428, 0x2a2a2c]) balls.push(new Pool(kit, croquetBall(kit, c), 4)); // prettier-ignore
  const [stand, stone] = whetstone(kit).map((m) => new Pool(kit, m, 3)) as [Pool, Pool];
  const ring = new Pool(kit, chalk(kit, 0xffd890, 0.82), 3, false);
  await breathe();
  const [tap, arm] = sprinkler(kit).map((m) => new Pool(kit, m, 4)) as [Pool, Pool];
  const [arch, door] = gate(kit, [0.7, 1, 0.8]).map((m) => new Pool(kit, m, m === undefined ? 1 : 2)) as [Pool, Pool]; // prettier-ignore
  const pools = [...balls, stand, stone, ring, tap, arm, arch, door];
  const hog = hedgehog(kit).map((m) => kit.mover(m));
  const house = kit.mover(nest(kit));
  await breathe();
  const dragon = dragonParts(kit);
  const head = kit.mover(dragon.head);
  const jaw = kit.mover(dragon.jaw);
  const coils = kit.mover(dragon.body, 20);
  const wings = new Model();
  {
    const w = wings.flat(kit.material({ baseColor: [0.9, 0.85, 0.7], roughness: 0.9, translucency: 0.6, emissive: [0.25, 0.22, 0.14] })); // prettier-ignore
    w.tri([0, 0, -0.03], [0.07, 0, 0.03], [0, 0, 0.05]);
    w.tri([0.07, 0, 0.03], [0, 0, -0.03], [0, 0, 0.05]);
  }
  const moths = kit.mover(wings, MOTHS * 2, false);
  const mothAt = Array.from({ length: MOTHS }, (_, i) => ({ a: i * 2.4, r: 0.3 + (i % 5) * 0.16, h: 0.3 + (i % 4) * 0.2, s: 1.2 + (i % 7) * 0.35 })); // prettier-ignore
  await kit.ready;

  lens.contrast = 0.04;
  const point = (range: number, noAir = false): number =>
    addLight(lights, { kind: LightKind.point, position: [0, -50, 0], direction: [0, 1, 0], color: [0, 0, 0], range, noAir }) * LIGHT_FLOATS; // prettier-ignore
  const beamsOfLight = [0, 1].map(
    () => addLight(lights, { kind: LightKind.spot, position: [0, -50, 0], direction: [0, -0.3, 1], color: [0, 0, 0], range: 11, inner: 0.2, outer: 0.62, castsShadow: !lean }) * LIGHT_FLOATS, // prettier-ignore
  );
  /** Before and above a rider, on the side of the camera: near enough for a face, too far to burn it out. */
  const aura = [point(5.2, true), point(5.2, true)];
  const lampLights = Array.from({ length: lean ? 14 : LAMPS }, () => point(6));
  const sky = point(80, true);
  const glows = Array.from({ length: 4 }, () => point(5, true));
  const shine = (
    at: number,
    x: number,
    y: number,
    z: number,
    c: readonly number[],
    gain: number,
  ): void => {
    const d = lights.data;
    d[at] = x;
    d[at + 1] = y;
    d[at + 2] = z;
    d[at + 4] = c[0]! * gain;
    d[at + 5] = c[1]! * gain;
    d[at + 6] = c[2]! * gain;
  };
  const line = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    wide: number,
    c: readonly number[],
    gain: number,
  ): void => {
    // prettier-ignore
    if (beams.count >= MAX_BEAMS || gain <= 0.01) return;
    const { data } = beams;
    const o = beams.count++ * BEAM_FLOATS;
    data[o] = ax;
    data[o + 1] = ay;
    data[o + 2] = az;
    data[o + 3] = wide;
    data[o + 4] = bx;
    data[o + 5] = by;
    data[o + 6] = bz;
    data[o + 7] = -1;
    data[o + 8] = c[0]! * gain;
    data[o + 9] = c[1]! * gain;
    data[o + 10] = c[2]! * gain;
  };
  /** A part that turns on the mower: where it sits on it, and how far it has turned. */
  const part = (slot: number, x: number, up: number, z: number, c: number, s: number, pitch: number, px: number, py: number, pz: number, spin: number): void => // prettier-ignore
    kit.put(slot, x + (c * px + s * pz) * SIZE, up + (py - Math.sin(pitch) * pz) * SIZE, z + (c * pz - s * px) * SIZE, Math.atan2(s, c), spin, 0, SIZE); // prettier-ignore
  const circle = (
    x: number,
    y: number,
    z: number,
    r: number,
    n: number,
    wide: number,
    c: readonly number[],
    gain: number,
    spin = 0,
    dash = 1,
  ): void => {
    // prettier-ignore
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * TAU;
      const b = spin + ((i + dash) / n) * TAU;
      line(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, wide, c, gain); // prettier-ignore
    }
  };
  const tints = Object.fromEntries(Object.entries(TINT).map(([k, v]) => [k, rgb(v)])) as unknown as Record<keyof typeof TINT, [number, number, number]>; // prettier-ignore
  const GOLD = rgb(0xffcf70);
  const WHITE = rgb(0xf0f6ff);
  const RED = rgb(0xff4a30);
  const flashes = Array.from({ length: FLASHES }, () => ({ x: 0, y: 0, z: 0, from: 0, to: 0, age: 9, life: 1, c: GOLD as readonly number[], gain: 0 })); // prettier-ignore
  let flashed = 0;
  const flash = (
    x: number,
    y: number,
    z: number,
    from: number,
    to: number,
    life: number,
    c: readonly number[],
    gain: number,
  ): void => {
    // prettier-ignore
    Object.assign(flashes[flashed++ % FLASHES]!, { x, y, z, from, to, life, c, gain, age: 0 });
  };

  /** What moves smoothly though the rules jump. */
  const yaws = new Float32Array(16);
  const walked = new Float32Array(16);
  const runs = new Float32Array(16);
  const heads = new Float32Array(16);
  const outs = new Float32Array(16);
  const balled = new Float32Array(16);
  const leans = new Float32Array(2);
  const riderYaw = new Float32Array(2);
  const spins = new Float32Array(2);
  const lifts = new Float32Array(2);
  const parked = new Float32Array(2);
  const under = new Float32Array(2);
  const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, walked: 0, run: 0, time: 0, size: 1, extra: 0, ball: -1, mode: 0 }; // prettier-ignore
  const cutters: { x: number; z: number; r: number }[] = [];
  const cutterRoom = Array.from({ length: 2 }, () => ({ x: 0, z: 0, r: 0 }));
  let garden: GardenLook | null = null;
  let grass: Grass | null = null;
  let look: Palette = PALETTES.parterre;
  let built: World | null = null;
  let name: GardenName = "parterre";
  let open = 0;
  let [skyGlow, skyTint]: [number, readonly number[]] = [0, GOLD];
  let hogAt = 0;
  let mist = 0;
  let stoneTurn = 0;
  const r = luck(9);

  const cloud = (
    what: number,
    x: number,
    y: number,
    z: number,
    n: number,
    up = 1,
    thick = 1,
    speed = 0,
  ): void => {
    // prettier-ignore
    const a = r(0, TAU);
    effects.plume(what, x, y, z, Math.cos(a) * speed, up, Math.sin(a) * speed, n, garden ? garden.lie.y(garden.lie.cx(x), garden.lie.cy(z)) : 0, thick); // prettier-ignore
  };

  let pressers: Float32Array = new Float32Array(0);
  let pressing = 0;
  const press = (x: number, z: number, reach: number, strength: number): void => {
    if (pressing >= PRESSERS) return;
    const o = pressing++ * 4;
    pressers[o] = x;
    pressers[o + 1] = z;
    pressers[o + 2] = reach;
    pressers[o + 3] = strength;
  };

  const scene: Scene = {
    marks: true,
    get garden() {
      return garden;
    },
    get name() {
      return name;
    },
    async build(which) {
      const { world } = sim;
      garden = null;
      grass = null;
      built = world;
      name = which;
      look = PALETTES[which];
      kit.clear();
      await breathe();
      environment.sun = { direction: unit(look.sun.direction), color: look.sun.color };
      environment.sky = look.sky;
      environment.night = look.night;
      environment.lamps = 1;
      environment.clouds = look.clouds;
      environment.ambient = [...look.ambient];
      environment.fogColor = [...look.fog];
      environment.fogDensity = look.haze;
      environment.exposure = look.exposure;
      environment.wind = [0.9, 0.4];
      lens.shade = look.shade;
      lens.lit = look.lit;
      lens.saturation = look.saturation;
      const g = await buildGarden(kit, world, which, look);
      await breathe();
      const green = await inTurn(() => new Grass(kit, world, g.lie, look));
      if (sim.world !== world) return;
      garden = g;
      grass = green;
      lampLights.forEach((at, i) => {
        const l = g.lamps[i];
        if (l) {
          shine(at, l.x, l.y, l.z, l.colour, l.gain);
          lights.data[at + 3] = l.range;
        } else shine(at, 0, -50, 0, WHITE, 0);
      });
      world.beasts.forEach((b, i) => {
        yaws[i] = YAW[b.face]!;
        balled[i] = -1;
        walked[i] = runs[i] = heads[i] = outs[i] = 0;
      });
      riderYaw.fill(0);
      parked.fill(0);
      open = 0;
      skyGlow = 0;
      for (const f of flashes) f.age = 99;
      lens.cut = true;
    },
    settle() {
      grass?.settle();
    },
    where(who, out) {
      const m = built?.mowers[who] ?? built?.mowers[0];
      if (!m || !garden) return;
      const { lie } = garden;
      const cx = m.px + (m.x - m.px) * sim.alpha;
      const cy = m.py + (m.y - m.py) * sim.alpha;
      out.x = lie.x(cx);
      out.z = lie.z(cy);
      out.y = lie.y(cx, cy);
      out.yaw = riderYaw[who]!;
    },
    show(e) {
      if (!garden || !built) return;
      const { lie } = garden;
      const [x, z, y] = [lie.x(e.x), lie.z(e.y), lie.y(e.x, e.y)];
      switch (e.what) {
        case "cut":
          cloud(Puff.clip, x, y + 0.3, z, lean ? 5 : 12, 2.6, 1, 0.5);
          cloud(Puff.dry, x, y + 0.4, z, lean ? 4 : 9, 3, 1, 0.5);
          break;
        case "flower":
          cloud(Puff.petal, x, y + 0.7, z, 34, 2.6, 1, 0.8);
          flash(x, y + 0.5, z, 0.3, 1.2, 0.5, RED, 2);
          break;
        case "chain":
          flash(x, y + 0.2, z, 0.4, 1.1 + e.n * 0.1, 0.5, GOLD, 1.6 + e.n * 0.3);
          break;
        case "sharp":
          flash(x, y + 0.3, z, 0.2, 1.8, 0.7, GOLD, 5);
          flash(x, y + 0.6, z, 0.1, 1.2, 0.6, GOLD, 5);
          for (let i = 0; i < 6; i++)
            effects.emit(1, x, y + 0.5, z, r(-3, 3), r(1.5, 4), r(-3, 3), 4);
          break;
        case "clip": {
          const kind = built.beasts[e.who]!.kind;
          cloud(kind === "fox" ? Puff.rust : Puff.leaf, x, y + 0.6, z, lean ? 30 : 80, 3, 1, 1);
          cloud(
            kind === "goose" ? Puff.petal : Puff.leaf,
            x,
            y + 0.6,
            z,
            lean ? 14 : 40,
            3.5,
            1,
            1,
          );
          flash(x, y + 0.5, z, 0.3, 2.4, 0.5, tints[kind], 7);
          break;
        }
        case "grown":
          cloud(Puff.leaf, x, y + 0.5, z, 24, 2.2, 1, 0.6);
          break;
        case "caught":
          cloud(Puff.leaf, x, y + 0.6, z, 40, 3, 1, 1.2);
          cloud(Puff.dust, x, y + 0.2, z, 12, 0.7);
          flash(x, y + 0.4, z, 0.3, 2, 0.6, RED, 6);
          break;
        case "bump":
          flash(x, y + 0.4, z, 0.3, 1.8, 0.5, WHITE, 6);
          cloud(Puff.dust, x, y + 0.2, z, 8, 0.6);
          break;
        case "near":
          flash(x, y + 0.5, z, 0.5, 1.15, 0.45, WHITE, 4);
          for (let i = 0; i < 4; i++)
            effects.emit(1, x, y + 0.6, z, r(-2, 2), r(1, 3), r(-2, 2), 2);
          break;
        case "paw":
          cloud(Puff.dust, x, y + 0.1, z, 10, 0.5);
          break;
        case "charge":
          cloud(Puff.dust, x, y + 0.2, z, 16, 0.8);
          break;
        case "break": {
          const [c, d] = [Math.floor(e.n / 4), e.n % 4];
          garden.fall(c, d);
          const [bx, bz] = [x + [1, 0, -1, 0][d]!, z + [0, 1, 0, -1][d]!];
          for (let i = 0; i < 4; i++)
            cloud(Puff.leaf, bx, y + r(0.2, 0.9), bz, lean ? 14 : 34, 3, 1, 2);
          cloud(Puff.dust, bx, y + 0.3, bz, 14, 1);
          break;
        }
        case "daze":
          for (let i = 0; i < 5; i++) effects.emit(1, x, y + 1.1, z, r(-1.5, 1.5), r(1, 2), r(-1.5, 1.5), 2); // prettier-ignore
          cloud(Puff.dust, x, y + 0.3, z, 12, 0.6);
          break;
        case "honk":
          for (const k of [0, 1, 2]) flash(x, y + 0.6, z, 0.4 + k * 0.7, 3 + k * 2.6, 0.9 + k * 0.12, tints.goose, 3); // prettier-ignore
          break;
        case "see":
          flash(x, y + 1.7, z, 0.1, 0.7, 0.5, tints.heron, 8);
          break;
        case "vanish":
          cloud(Puff.leaf, x, y + 0.7, z, lean ? 5 : 12, 1.4, 1, 0.6);
          flash(x, y + 0.95, z, 1.9, 0.9, 0.5, HUSH, 3);
          break;
        case "lose":
          flash(x, y + 1.1, z, 1, 0.3, 0.7, HUSH, 3);
          break;
        case "pass":
          flash(x, y + 0.95, z, 0.6, 1.4, 0.6, HUSH, 4);
          cloud(Puff.leaf, x, y + 0.6, z, lean ? 6 : 14, 1.6, 1, 0.8);
          break;
        case "smell":
          flash(x, y + 0.5, z, 0.2, 0.9, 0.5, tints.fox, 5);
          break;
        case "tremble":
          cloud(Puff.dust, x, y + 0.1, z, 5, 0.4);
          break;
        case "up":
          cloud(Puff.dust, x, y + 0.2, z, 16, 1.6);
          cloud(Puff.leaf, x, y + 0.4, z, 14, 2.4);
          break;
        case "down":
          cloud(Puff.dust, x, y + 0.1, z, 8, 0.4);
          break;
        case "ball":
          flash(x, y + 0.4, z, 0.2, 1.5, 0.6, GOLD, 6);
          for (let i = 0; i < 5; i++)
            effects.emit(1, x, y + 0.4, z, r(-2, 2), r(2, 4), r(-2, 2), 3);
          break;
        case "cough":
          cloud(Puff.dust, x, y + 0.6, z, 9, 1.2);
          break;
        case "stone":
          flash(x, y + 0.2, z, 0.9, 0.7, 0.8, GOLD, 3);
          break;
        case "gate":
        case "home":
          for (const k of [0, 1, 2])
            flash(x, y + 0.2 + k * 0.4, z, 0.3, 1.6 + k * 0.5, 0.9, GOLD, 6);
          for (let i = 0; i < 6; i++) effects.emit(1, x, y + 1, z, r(-2, 2), r(2, 5), r(-2, 2), 4);
          break;
        case "whistle":
          break;
        case "rocket": {
          const c = [0xff7a5a, 0x6ad0ff, 0xffd060, 0xff80d0, 0x90ff90][e.n % 5]!;
          skyTint = rgb(c);
          skyGlow = 1;
          const [fx, fz] = [r(-1, 1) * garden.half[0] * 0.7, r(-0.9, 0.3) * garden.half[1]];
          for (let i = 0; i < (lean ? 18 : 46); i++) {
            const [a, q] = [r(0, TAU), r(1.5, 6)];
            effects.emit(1, fx, 7.5, fz, Math.cos(a) * q, r(0, 4), Math.sin(a) * q, 5);
          }
          for (const k of [0, 1, 2])
            flash(fx, 6.5 + k * 0.7, fz, 0.2, 2.6 + k * 1.1, 1.3, skyTint, 5);
          break;
        }
        case "segment":
          cloud(Puff.leaf, x, y + 0.7, z, lean ? 30 : 90, 3.4, 1, 1.5);
          cloud(Puff.petal, x, y + 0.9, z, 12, 3);
          break;
        case "roar":
          flash(x, y + 0.5, z, 0.4, 4, 0.8, RED, 8);
          break;
        case "wake":
          flash(x, y + 0.4, z, 0.2, 1, 0.6, GOLD, 4);
      }
    },
    update(dt, time) {
      const { world, alpha } = sim;
      beams.count = 0;
      if (!garden || !grass || built !== world) return;
      const { lie } = garden;
      const ease = 1 - Math.exp(-13 * dt);
      pressers = grass.pressers;
      pressing = 0;
      cutters.length = 0;

      // Who rides.
      for (let i = 0; i < 2; i++) {
        const m = world.mowers[i];
        const parts = riders[i]!;
        const body = parts[0]!;
        const reel = parts[1]!;
        const wheel = parts[2]!;
        const rider = parts[3]!;
        if (!m) {
          kit.hide(body);
          kit.hide(reel);
          kit.hide(rider);
          for (let k = 0; k < 4; k++) kit.hide(wheel + k);
          shine(beamsOfLight[i]!, 0, -50, 0, WHITE, 0);
          shine(aura[i]!, 0, -50, 0, WHITE, 0);
          continue;
        }
        const cx = m.px + (m.x - m.px) * alpha;
        const cy = m.py + (m.y - m.py) * alpha;
        const x = lie.x(cx);
        const z = lie.z(cy);
        const y = lie.y(cx, cy);
        const to = YAW[m.face]!;
        const before = riderYaw[i]!;
        const yaw = (riderYaw[i] = turn(before, to, 1 - Math.exp(-15 * dt)));
        const swing = dt > 0 ? (yaw - before) / dt : 0;
        leans[i] = leans[i]! + (Math.max(-0.28, Math.min(0.28, swing * 0.03)) - leans[i]!) * ease;
        const caught = world.phase === "caught";
        parked[i] = parked[i]! + ((caught ? 1 : 0) - parked[i]!) * (1 - Math.exp(-7 * dt));
        const run = m.dir < 0 || world.phase !== "ride" ? 0 : m.speed;
        spins[i] = spins[i]! + run * dt * CELL;
        lifts[i] = lifts[i]! + (Number(m.up) - lifts[i]!) * ease;
        const mows = m.mowing || (run > 0 && world.long[m.next]);
        const shake = mows ? Math.sin(time * 71) * 0.012 : Math.sin(time * 47) * 0.004;
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        const slope = (lie.y(cx + s * 0.14, cy + c * 0.14) - lie.y(cx - s * 0.14, cy - c * 0.14)) / (0.28 * CELL); // prettier-ignore
        const pitch = -Math.atan(slope) - lifts[i]! * 0.06;
        const up = y + 0.02 + shake + parked[i]! * 0.25 * Math.sin(parked[i]! * 3);
        const size = SIZE;
        const blink = m.spared > 0 && Math.floor(time * 9) % 2 === 0;
        const roll = leans[i]! + parked[i]! * 0.5;
        if (blink) {
          kit.hide(body);
          kit.hide(rider);
        } else {
          kit.put(body, x, up, z, yaw, pitch, roll, size);
          const ry = 0.34 * size;
          const rz = -0.22 * size;
          kit.put(rider, x + s * rz, up + ry - Math.sin(pitch) * rz, z + c * rz, yaw, pitch + shake * 3 - lifts[i]! * 0.08, roll * 1.9, size * 0.95); // prettier-ignore
        }
        part(reel, x, up, z, c, s, pitch, 0, 0.15 + lifts[i]! * 0.16, 0.56, m.up ? time * 2 : time * (run > 0 ? 26 : 6)); // prettier-ignore
        if (blink) kit.hide(reel);
        const roll2 = (spins[i]! / 0.19) % TAU;
        for (let k = 0; k < 4; k++) part(wheel + k, x, up, z, c, s, pitch, k % 2 ? 0.33 : -0.33, 0.19, k < 2 ? 0.26 : -0.3, roll2); // prettier-ignore
        if (blink) for (let k = 0; k < 4; k++) kit.hide(wheel + k);
        // Whoever vanishes puts out the lamp.
        under[i] = under[i]! + (Number(m.deep) - under[i]!) * (1 - Math.exp(-10 * dt));
        const dim = world.phase === "won" ? 0.5 : 1;
        const lamp = beamsOfLight[i]!;
        shine(
          lamp,
          x + s * 0.8,
          y + 0.85,
          z + c * 0.8,
          LAMP,
          (46 - 30 * lifts[i]!) * (1 - under[i]!) * dim,
        );
        const d = lights.data;
        const dx = s;
        const dz = c;
        const dl = Math.hypot(1, 0.24);
        d[lamp + 8] = dx / dl;
        d[lamp + 9] = -0.24 / dl;
        d[lamp + 10] = dz / dl;
        // Sharp blades burn golden.
        const sharp = m.sharp > 0 ? (m.sharp < sec(2) && Math.floor(time * 8) % 2 ? 0.25 : 1) : 0;
        shine(aura[i]!, x + s * 0.7, y + 2.7, z + c * 0.7 + 1.2, sharp ? GOLD : FILL, sharp ? 11 * sharp : 9 - 4 * under[i]!); // prettier-ignore
        if (scene.marks && under[i]! > 0.05) circle(x, y + 0.95, z, 1.75 - 0.75 * under[i]! + 0.04 * Math.sin(time * 2.2), 20, 0.035, HUSH, 1.5 * under[i]!, time * 0.25, 0.55); // prettier-ignore
        if (sharp > 0) {
          const bx = x + s * 0.7;
          const bz = z + c * 0.7;
          circle(bx, y + 0.24, bz, 0.5, 9, 0.03, GOLD, 6 * sharp, time * 9, 0.55);
          if (scene.marks) {
            const left = m.sharp / (BLADES.sharp + sec(2) * world.fitted.stone);
            const n = Math.ceil(left * 24);
            for (let k = 0; k < n; k++) {
              const a = (k / 24) * TAU - 1.57;
              const b = ((k + 0.8) / 24) * TAU - 1.57;
              line(x + Math.cos(a) * 1.05, y + 0.12, z + Math.sin(a) * 1.05, x + Math.cos(b) * 1.05, y + 0.12, z + Math.sin(b) * 1.05, 0.03, GOLD, 2.4); // prettier-ignore
            }
          }
          if (r() < dt * 30) effects.emit(1, bx, y + 0.25, bz, r(-1, 1), r(0.5, 2), r(-1, 1), 1);
        }
        press(x + s * 0.25, z + c * 0.25, 1.25, m.up ? 0.85 : 0.75);
        if (run > 0 && !m.up) {
          const cut = cutterRoom[i]!;
          cut.x = x + s * 0.5;
          cut.z = z + c * 0.5;
          cut.r = 0.78;
          cutters.push(cut);
          if (mows) {
            const n = dt * (lean ? 50 : 150);
            // Out to the side, in a bow.
            effects.plume(Puff.clip, x + s * 0.6 + c * 0.3, y + 0.35, z + c * 0.6 - s * 0.3, c * 1.8, 2.3, -s * 1.8, n, y); // prettier-ignore
            effects.plume(Puff.dry, x + s * 0.6 - c * 0.3, y + 0.35, z + c * 0.6 + s * 0.3, -c * 1.4, 2.4, s * 1.4, n * 0.6, y); // prettier-ignore
          }
        }
        if (run > 0 && r() < dt * 7) effects.emit(0, x - s * 0.1 + c * 0.3, y + 1.0, z - c * 0.1 - s * 0.3, 0, 0.4, 0, 0.5); // prettier-ignore
      }

      // Who hunts.
      animals.begin();
      let lamp = 0;
      for (let i = 0; i < world.beasts.length; i++) {
        const b = world.beasts[i]!;
        const cx = b.px + (b.x - b.px) * alpha;
        const cy = b.py + (b.y - b.py) * alpha;
        const x = lie.x(cx);
        const z = lie.z(cy);
        const y = lie.y(cx, cy);
        const stands = b.kind === "heron" && (b.mode === Mode.ready || b.mode === Mode.look);
        let want = YAW[b.face]!;
        if (world.glow > 0) want = 0;
        // Has lost somebody: looks to both sides.
        if (b.mode === Mode.look && (b.kind === "fox" || b.kind === "goose")) want += Math.sin(time * 6) * 0.9; // prettier-ignore
        yaws[i] = turn(yaws[i]!, want, 1 - Math.exp(-11 * dt));
        const speed = b.dir < 0 || world.phase !== "ride" || world.glow > 0 || b.ball > 0 ? 0 : b.hurry ? 2 : b.mode === Mode.hunt ? 1.2 : 0.8; // prettier-ignore
        runs[i] = runs[i]! + (Math.min(1, speed) - runs[i]!) * (1 - Math.exp(-8 * dt));
        const step = Math.hypot(b.x - b.px, b.y - b.py) * 60 * CELL;
        walked[i] = walked[i]! + (world.phase === "ride" && world.glow === 0 ? step : 0) * dt * 0.5;
        const long = b.great ? sec(4) : BLADES.ball;
        const target = b.ball > 0 ? 1 - b.ball / long : -1;
        if (target < 0 && balled[i]! >= 0) {
          balled[i] = balled[i]! + dt * 1.6;
          if (balled[i]! > 1) balled[i] = -1;
        } else balled[i] = target < 0 ? -1 : target * 0.88;
        let extra = 0;
        if (b.kind === "heron") {
          const gaze = stands ? turn(0, YAW[b.gaze]! - yaws[i]!, 1) : 0;
          heads[i] = turn(heads[i]!, gaze, 1 - Math.exp(-9 * dt));
          extra = heads[i]!;
        } else if (b.kind === "boar") extra = b.mode === Mode.ready ? 1 : 0;
        else if (b.kind === "goose") {
          heads[i] =
            heads[i]! + ((b.honked > sec(2.3) ? 1 : 0) - heads[i]!) * (1 - Math.exp(-14 * dt));
          extra = heads[i]!;
        } else if (b.kind === "mole") {
          outs[i] = outs[i]! + ((b.mode === Mode.look || b.mode === Mode.rest && b.wait > sec(2.3) ? 1 : 0) - outs[i]!) * (1 - Math.exp(-12 * dt)); // prettier-ignore
          extra = outs[i]!;
        }
        if (world.glow > 0) extra = 0;
        pose.x = x;
        pose.y = y;
        pose.z = z;
        pose.yaw = yaws[i]!;
        pose.walked = walked[i]!;
        pose.run = runs[i]!;
        pose.time = time + i * 1.7;
        pose.size = (b.great ? 1.45 + 0.12 * b.life : 1) * 1.36;
        pose.extra = extra;
        pose.ball = b.life <= 0 ? 0 : balled[i]!;
        pose.mode = b.mode;
        animals.draw(b.kind, pose);
        if (b.kind !== "mole" || b.mode !== Mode.rest) press(x, z, 1.15 * (b.great ? 1.4 : 1), 0.8);
        const c = tints[b.kind];
        if (lamp < glows.length && b.ball === 0 && b.kind !== "mole") {
          const hot = b.mode === Mode.hunt || b.mode === Mode.ready || b.hurry;
          shine(glows[lamp++]!, x, y + 1.5, z, c, hot ? 5.5 : 2);
        }
        if (!scene.marks || world.phase === "won") continue;
        // What it knows, as one can see it.
        if (b.kind === "goose" && b.ball === 0) {
          let loud = 0;
          for (const m of world.mowers) loud = Math.max(loud, m.noise);
          const reach = (b.great ? 1.7 : 1) * Math.max(loud, 0.9) * CELL;
          heads[i + 8] = heads[i + 8]! + (reach - heads[i + 8]!) * (1 - Math.exp(-6 * dt));
          circle(x, y + 0.98, z, heads[i + 8]!, 48, 0.03, c, 0.3, time * 0.15, 0.4);
        }
        if (b.kind === "heron" && b.ball === 0) {
          const d = stands ? b.gaze : b.dir < 0 ? b.face : b.dir;
          const far = sight(world, b.at, d, HERON.sees) * CELL + 0.8;
          const ux = Math.sin(YAW[d]!);
          const uz = Math.cos(YAW[d]!);
          const gain = b.mode === Mode.hunt ? 1.6 : 0.75;
          for (const k of BOTH) line(x + ux * 0.6 + uz * 0.12 * k, y + 0.16, z + uz * 0.6 - ux * 0.12 * k, x + ux * far + uz * 0.62 * k, y + 0.16, z + uz * far - ux * 0.62 * k, 0.035, c, gain); // prettier-ignore
          for (let k = 0; k < 4; k++) {
            const t = ((k / 4 + time * 0.35) % 1) * far;
            const w = 0.12 + (0.5 * t) / far;
            line(x + ux * t - uz * w, y + 0.14, z + uz * t + ux * w, x + ux * t + uz * w, y + 0.14, z + uz * t - ux * w, 0.05, c, gain * 0.7 * (1 - t / far)); // prettier-ignore
          }
        }
        if (b.kind === "boar" && b.mode === Mode.ready) {
          const ux = Math.sin(YAW[b.face]!);
          const uz = Math.cos(YAW[b.face]!);
          for (let k = 0; k < 5; k++) {
            const t = 1 + k * 1.1 + ((time * 5) % 1.1);
            for (const q of BOTH) line(x + ux * t, y + 0.2, z + uz * t, x + ux * (t - 0.4) + uz * 0.4 * q, y + 0.2, z + uz * (t - 0.4) - ux * 0.4 * q, 0.05, RED, 3 * (1 - k / 6)); // prettier-ignore
          }
        }
        if (b.hurry && r() < dt * 30) cloud(Puff.dust, x, y + 0.15, z, 2, 0.5);
        if (b.kind === "mole" && b.mode === Mode.ready) circle(x, y + 0.9, z, 0.85 + Math.sin(time * 14) * 0.08, 14, 0.04, c, 2.6, time, 0.6); // prettier-ignore
      }
      animals.end();
      for (; lamp < glows.length; lamp++) shine(glows[lamp]!, 0, -50, 0, WHITE, 0);

      // The smell of a track, where somebody has a nose for it.
      if (scene.marks && nosy(world) && world.phase === "ride") {
        // prettier-ignore
        const c = tints.fox;
        for (let cell = 0; cell < world.cells; cell++) {
          const s = world.scent[cell]!;
          if (s === 0 || beams.count > MAX_BEAMS - 40) continue;
          const age = (world.tick - s) / world.scentLife;
          if (age >= 1) continue;
          const px = cell % world.maze.w;
          const py = Math.floor(cell / world.maze.w);
          const x = lie.x(px);
          const z = lie.z(py);
          const y = lie.y(px, py) + 0.24;
          const t = time * 1.4 + cell;
          for (const k of WISPS) {
            const ax = Math.sin(t + k) * 0.3;
            const az = Math.cos(t * 0.8 + k * 2) * 0.3;
            line(x + ax, y + 0.1 * Math.sin(t + k), z + az, x + ax + Math.sin(t * 1.3 + k) * 0.22, y + 0.12, z + az + Math.cos(t + k) * 0.22, 0.045, c, 1.1 * (1 - age) ** 1.4); // prettier-ignore
          }
        }
      }

      // The dragon.
      const n = world.dragon.length;
      if (n > 0) {
        const { w } = world.maze;
        const t = world.dragonStunned > 0 ? 1 : world.dragonT;
        const [hx, hy] = world.dragonHead();
        const next = world.dragon[1] ?? world.dragon[0]!;
        const dx = (world.dragon[0]! % w) - (next % w);
        const dy = Math.floor(world.dragon[0]! / w) - Math.floor(next / w);
        yaws[15] = turn(yaws[15]!, Math.atan2(dx, dy), 1 - Math.exp(-7 * dt));
        const x = lie.x(hx);
        const z = lie.z(hy);
        const y = Math.abs(Math.sin(time * 2.4)) * 0.1;
        const angry = world.dragonStunned > 0;
        const wag = Math.sin(time * 1.7) * 0.12;
        kit.put(head, x, y, z, yaws[15]! + wag, angry ? -0.35 : Math.sin(time * 2.4) * 0.07, angry ? Math.sin(time * 30) * 0.06 : 0, 1.12); // prettier-ignore
        const c = Math.cos(yaws[15]! + wag);
        const s = Math.sin(yaws[15]! + wag);
        kit.put(jaw, x + s * 0.3, y + 0.52, z + c * 0.3, yaws[15]! + wag, 0.18 + (angry ? 0.35 : 0.12 * Math.abs(Math.sin(time * 1.9))), 0, 1.12); // prettier-ignore
        press(x, z, 1.7, 1);
        for (let k = 0; k < 20; k++) {
          if (k + 1 >= n) {
            kit.hide(coils + k);
            continue;
          }
          const a = world.dragon[k + 1]!;
          const b = world.dragon[k + 2] ?? world.dragon[k + 1]!;
          const ax = a % w;
          const ay = Math.floor(a / w);
          const bx = b % w;
          const by = Math.floor(b / w);
          const qx = bx + (ax - bx) * t;
          const qy = by + (ay - by) * t;
          const f = world.dragon[k]!;
          const yaw = Math.atan2((f % w) - bx || 0.001, Math.floor(f / w) - by || 0.001);
          const slim = 1 - 0.55 * Math.max(0, (k - n * 0.55) / (n * 0.45));
          kit.put(coils + k, lie.x(qx), Math.sin(time * 2.4 - k * 0.7) * 0.05, lie.z(qy), yaw, 0, Math.sin(time * 2 - k * 0.8) * 0.07, slim, slim, 1.02); // prettier-ignore
          if (k % 4 === 0) press(lie.x(qx), lie.z(qy), 1.5, 0.8);
        }
        shine(sky, x + s * 1.8, 1.4, z + c * 1.8, EMBER, 16);
      } else {
        kit.hide(head);
        kit.hide(jaw);
        for (let k = 0; k < 20; k++) kit.hide(coils + k);
      }

      // What lies about.
      for (const cell of world.balls) {
        const px = cell % world.maze.w;
        const py = Math.floor(cell / world.maze.w);
        const slot = balls[cell % balls.length]!.take();
        if (slot < 0) break;
        const hop = Math.abs(Math.sin(time * 2 + cell)) ** 8 * 0.25;
        kit.put(
          slot,
          lie.x(px),
          lie.y(px, py) + 0.72 + hop,
          lie.z(py),
          time * 0.7 + cell,
          0.3,
          0.2,
          1.15,
        );
        if (scene.marks) circle(lie.x(px), lie.y(px, py) + 1.02, lie.z(py), 0.62, 10, 0.03, GOLD, 1.3, time * 0.8, 0.5); // prettier-ignore
      }
      stoneTurn += dt * 3;
      for (const s of world.stones) {
        const px = s.cell % world.maze.w;
        const py = Math.floor(s.cell / world.maze.w);
        const x = lie.x(px);
        const y = lie.y(px, py);
        const z = lie.z(py);
        const ready = s.wait === 0;
        // It stands at the edge: one rides past it.
        const a = stand.take();
        const b = stone.take();
        const q = ring.take();
        if (a >= 0) kit.put(a, x + 0.62, y, z - 0.62, -0.5, 0, 0, 0.92);
        if (b >= 0) kit.put(b, x + 0.62, y + 0.48, z - 0.62, -0.5, ready ? stoneTurn : 0, 0, 0.92);
        if (q >= 0) kit.put(q, x, y + 0.2, z, time * 0.3, 0, 0, ready ? 1 : 0.001);
        if (ready && scene.marks) circle(x, y + 0.24, z, 0.8 + 0.05 * Math.sin(time * 3), 12, 0.035, GOLD, 1.8, -time * 0.5, 0.6); // prettier-ignore
      }
      for (let i = 0; i < world.maze.sprinklers.length; i++) {
        const cell = world.maze.sprinklers[i]!;
        const px = cell % world.maze.w;
        const py = Math.floor(cell / world.maze.w);
        const x = lie.x(px);
        const y = lie.y(px, py);
        const z = lie.z(py);
        const on = world.sprinkler(i) >= 0;
        const a = tap.take();
        const b = arm.take();
        const spin = time * (on ? 7 : 0);
        if (a >= 0) kit.put(a, x - 0.7, y, z - 0.7);
        if (b >= 0) kit.put(b, x - 0.7, y + 0.38, z - 0.7, spin);
        if (!on) continue;
        for (let k = 0; k < 3; k++) {
          const t = spin + (k * TAU) / 3;
          const ux = Math.cos(t);
          const uz = Math.sin(t);
          for (const q of REELS) effects.emit(2, x - 0.7 + ux * 0.3, y + 0.5, z - 0.7 + uz * 0.3, ux * q, 3.2, uz * q, dt * (lean ? 25 : 60)); // prettier-ignore
          effects.plume(Puff.water, x - 0.7 + ux * 0.4, y + 0.6, z - 0.7 + uz * 0.4, ux * 3.4, 2.4, uz * 3.4, dt * 22, y); // prettier-ignore
        }
      }
      const { goal } = world.night;
      for (const cell of world.maze.gates) {
        const px = cell % world.maze.w;
        const py = Math.floor(cell / world.maze.w);
        const x = lie.x(px);
        const y = lie.y(px, py);
        const z = lie.z(py);
        if (goal.kind === "hedgehog") {
          kit.put(house, x, y, z - 0.1, 0, 0, 0, 1);
          continue;
        }
        open += ((world.gateOpen ? 1 : 0) - open) * (1 - Math.exp(-3 * dt));
        const a = arch.take();
        const b = door.take();
        if (a >= 0) kit.put(a, x, y, z - 0.78);
        if (b >= 0) kit.put(b, x - 0.84, y, z - 0.78, open * 1.9, 0, 0, 1.9, 1, 1);
        if (world.gateOpen && scene.marks) for (const k of TRIO) circle(x, y + 0.2 + ((time * 0.7 + k / 3) % 1) * 1.2, z, 0.8, 14, 0.03, GOLD, 2 * (1 - ((time * 0.7 + k / 3) % 1))); // prettier-ignore
      }
      if (goal.kind !== "hedgehog") kit.hide(house);
      const h = world.hedgehog;
      if (h && !h.safe) {
        const cx = h.px + (h.x - h.px) * alpha;
        const cy = h.py + (h.y - h.py) * alpha;
        const walks = h.dir >= 0 && h.curled === 0;
        hogAt = turn(hogAt, YAW[h.face]!, 1 - Math.exp(-9 * dt));
        const curled = h.curled > 0 || !h.awake;
        kit.put(hog[curled ? 1 : 0]!, lie.x(cx), lie.y(cx, cy) + (walks ? Math.abs(Math.sin(time * 14)) * 0.05 : 0) + 0.12, lie.z(cy), hogAt + (walks ? Math.sin(time * 14) * 0.1 : 0), 0, walks ? Math.sin(time * 14) * 0.09 : 0, 1.15); // prettier-ignore
        kit.hide(hog[curled ? 0 : 1]!);
        if (scene.marks) circle(lie.x(cx), lie.y(cx, cy) + 0.25, lie.z(cy), 0.66, 12, 0.03, GOLD, h.awake ? 0.7 : 2, time, 0.5); // prettier-ignore
      } else for (const s of hog) kit.hide(s);
      for (const p of pools) p.rest();

      // Moths around the headlamp and the nearest lanterns.
      const first = world.mowers[0]!;
      const mx = lie.x(first.x) + Math.sin(riderYaw[0]!) * 1.6;
      const mz = lie.z(first.y) + Math.cos(riderYaw[0]!) * 1.6;
      for (let i = 0; i < MOTHS; i++) {
        const q = mothAt[i]!;
        const l =
          i < 8 || garden!.lamps.length === 0 ? null : garden!.lamps[i % garden!.lamps.length]!;
        const x = l ? l.x : mx;
        const y = l ? l.y - 0.5 : lie.y(first.x, first.y) + 0.5;
        const z = l ? l.z : mz;
        const t = time * q.s;
        const ax = Math.cos(t + q.a) * q.r + Math.sin(t * 2.7) * 0.15;
        const az = Math.sin(t * 1.1 + q.a) * q.r;
        const flap = Math.sin(time * 34 + i) * 0.9;
        for (const k of PAIR) kit.put(moths + i * 2 + k, x + ax, y + q.h + Math.sin(t * 1.9) * 0.2, z + az, t + q.a + (k ? Math.PI : 0), 0, k ? flap : flap, k ? 1 : 1, 1, k ? -1 : 1); // prettier-ignore
      }

      // Rings that spread.
      for (const f of flashes) {
        if (f.age >= f.life) continue;
        f.age += dt;
        const t = Math.min(1, f.age / f.life);
        circle(f.x, f.y, f.z, f.from + (f.to - f.from) * (1 - (1 - t) ** 2.4), 22, 0.05, f.c, f.gain * (1 - t) ** 1.6); // prettier-ignore
      }
      skyGlow = world.glow > 0 ? Math.max(skyGlow * Math.exp(-0.7 * dt), 0.12) : skyGlow * Math.exp(-3 * dt); // prettier-ignore
      if (n === 0) shine(sky, 0, 15, -garden.half[1] * 0.4, skyTint, skyGlow * 420);

      // Mist that creeps over the ground.
      mist += dt * (lean ? 1.2 : 3.2) * (name === "kitchen" ? 0.4 : name === "terraces" ? 1.7 : 1);
      while (mist > 1) {
        mist--;
        const x = r(-1.1, 1) * garden.half[0];
        const z = r(-1, 1) * garden.half[1];
        effects.plume(Puff.mist, x, smoothY(lie, x, z) + 0.35, z, 0.35, 0, 0.12, 1, -5);
      }
      if (name === "glasshouse" && r() < dt * 9) {
        // It drips from the glass.
        effects.emit(2, r(-1, 1) * garden.half[0], 4, r(-1, 1) * garden.half[1], 0, -2, 0, 1);
      }

      grass.pressing = pressing;
      grass.update(dt, cutters);
      kit.flush();
    },
  };
  return scene;
}
const nosy = (world: World): boolean => {
  for (const b of world.beasts) if (b.kind === "fox" && b.ball === 0) return true;
  return false;
};
const smoothY = (lie: GardenLook["lie"], x: number, z: number): number =>
  lie.y(lie.cx(x), lie.cy(z));
function unit(v: readonly [number, number, number]): [number, number, number] {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
}
/** From one angle towards another, the short way round. */
function turn(from: number, to: number, k: number): number {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
}
