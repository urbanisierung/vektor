/** Everything one sees, from the world and nothing else. */
import { addLight, BEAM_FLOATS, type Engine, LIGHT_FLOATS, LightKind, MAX_BEAMS } from "@vektor/engine"; // prettier-ignore
import { breathe, inTurn } from "@vektor/shell";
import { personOf } from "./core/folk";
import type { NightSim } from "./core/sim";
import { D, DREAMS, M, MOST, PACE, S, SONG } from "./core/tuning";
import { F, type Happening } from "./core/world";
import { CELL, createGround, FRONT, type Ground } from "./look/ground";
import { COLOURS } from "./look/icons";
import { Kit, Model, Pool, rgb } from "./look/kit";
import { createPeople, type Pose } from "./look/people";
import { createThings, floor, placeThings } from "./look/things";
import {
  ball,
  none,
  placeBackdrop,
  placeMoon,
  placeStage,
  placeTown,
  type Standing,
} from "./look/town";

const TAU = Math.PI * 2;
const C = CELL;
/** Rings that spread for a moment. */
const RINGS = 40;
/** Lamps that wander with the dreamers. */
const DREAMERS = 8;
const DOORS = 4;
const BEDS = 4;
const LAMPS = 10;

export interface Scene {
  show(event: Happening): void;
  update(dt: number, time: number): void;
  /** Whom an order would reach, -1 for nobody, and the dream in hand. */
  chosen: number;
  dream: number;
  /** Whether that dream can be given to them now. */
  ready: boolean;
  /** How fast they walk just now, 0: time stands still. */
  pace: number;
  /** Shows how far one hears everything that makes noise. */
  ears: boolean;
  /** Where the middle of somebody is, in metres. */
  where(who: number, out: { x: number; y: number }): boolean;
}
const colours = DREAMS.map((d) => rgb(COLOURS[d]));
const RED = rgb(0xff5038);
const PALE = rgb(0xb8d2ff);
const GOLD = rgb(0xffcf7a);
const WARM = rgb(0xffd9b0);

function mark(kit: Kit): Model {
  const m = new Model();
  const c = kit.glow(0xfff0c0, 4);
  // An arrow that points down, on a ring for the feet.
  m.flat(c).prism([[0, -0.2], [0.2, 0.08], [0.07, 0.08], [0.07, 0.26], [-0.07, 0.26], [-0.07, 0.08], [-0.2, 0.08]], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.04); // prettier-ignore
  return m;
}
function zed(kit: Kit): Model {
  const m = new Model();
  const f = m.flat(kit.glow(0xcfe0ff, 1.5));
  const [w, h, t] = [0.09, 0.11, 0.028];
  f.box([0, h, 0], [w, t, 0.012]);
  f.box([0, -h, 0], [w, t, 0.012]);
  f.prism([[-w, -h], [-w + 0.06, -h], [w, h], [w - 0.06, h]], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.012); // prettier-ignore
  return m;
}
function alarm(kit: Kit): Model {
  const m = new Model();
  const f = m.flat(kit.glow(0xff6a48, 4));
  f.prism([[-0.045, -0.06], [0.045, -0.06], [0.08, 0.3], [-0.08, 0.3]], [0, 0, 0], [1, 0, 0], [0, 1, 0], 0.035); // prettier-ignore
  f.box([0, -0.16, 0], [0.055, 0.055, 0.035]);
  return m;
}

export async function createScene(engine: Engine, sim: NightSim, texels?: number): Promise<Scene> {
  const { environment, lights, beams, effects } = engine;
  const kit = new Kit(engine, texels);
  engine.reserveMeshes?.(kit.lean ? 48 << 20 : 110 << 20);
  // The moon hangs in the picture, but its light comes from where we sit: it is a theatre.
  environment.sun = { direction: [0.42, 0.6, 0.62], color: [3.6, 4, 5.4] };
  environment.sky = 0.09;
  environment.night = 1;
  environment.lamps = 1;
  environment.clouds = 0.12;
  environment.ambient = [0.1, 0.13, 0.24];
  environment.fogDensity = 0.006;
  environment.fogColor = [0.02, 0.035, 0.1];
  environment.exposure = 1.3;

  placeMoon(kit);
  const people = await inTurn(() => createPeople(kit));
  const things = await inTurn(() => createThings(kit));
  const arrow = new Pool(kit, mark(kit), 2, false);
  const zeds = new Pool(kit, zed(kit), 40, false);
  const alarms = new Pool(kit, alarm(kit), MOST, false);
  const flake = new Model();
  ball(flake.round(kit.glow(0xdfe8ff, 0.8)), [0, 0, 0], 0.035, 0.035, 0.035, 5);
  const flakes = new Pool(kit, flake, kit.lean ? 60 : 160, false);
  await breathe();
  await kit.ready;

  const point = (range: number, noAir = false): number =>
    addLight(lights, { kind: LightKind.point, position: [0, -50, 0], direction: [0, 1, 0], color: [0, 0, 0], range, noAir }) * LIGHT_FLOATS; // prettier-ignore
  const bedLights = Array.from({ length: BEDS }, () => [point(3, true), point(7)] as const);
  const doorLights = Array.from({ length: DOORS }, () => point(5));
  const lampLights = Array.from({ length: LAMPS }, () => point(5.5));
  const dreamLights = Array.from({ length: DREAMERS }, () => point(3.2, true));
  // Lamps in the wings, so that the curtains and all faces are seen.
  const wings = [-1, 1].map(() => point(16, true));
  const light = (
    at: number,
    x: number,
    y: number,
    z: number,
    c: readonly number[],
    gain: number,
  ): void => {
    // prettier-ignore
    lights.data[at] = x;
    lights.data[at + 1] = y;
    lights.data[at + 2] = z;
    lights.data[at + 4] = c[0]! * gain;
    lights.data[at + 5] = c[1]! * gain;
    lights.data[at + 6] = c[2]! * gain;
  };
  const rings = Array.from({ length: RINGS }, () => ({ x: 0, y: 0, r: 0, age: 1, life: 0, c: PALE, gain: 0 })); // prettier-ignore
  let nextRing = 0;
  const ring = (
    x: number,
    y: number,
    r: number,
    c: readonly number[],
    gain: number,
    life: number,
  ): void => {
    // prettier-ignore
    const f = rings[nextRing++ % RINGS]!;
    f.x = x;
    f.y = y;
    f.r = r;
    f.c = c as [number, number, number];
    f.gain = gain;
    f.life = life;
    f.age = 0;
  };
  const circle = (
    x: number,
    y: number,
    z: number,
    r: number,
    wide: number,
    c: readonly number[],
    gain: number,
    dashed = false,
  ): void => {
    // prettier-ignore
    const n = Math.min(40, Math.max(12, Math.round(r * 8)));
    const { data } = beams;
    for (let i = 0; i < n && beams.count < MAX_BEAMS; i += dashed ? 2 : 1) {
      const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
      const o = beams.count++ * BEAM_FLOATS;
      data[o] = x + Math.cos(a) * r;
      data[o + 1] = y + Math.sin(a) * r;
      data[o + 2] = z;
      data[o + 3] = wide;
      data[o + 4] = x + Math.cos(b) * r;
      data[o + 5] = y + Math.sin(b) * r;
      data[o + 6] = z;
      data[o + 7] = -1;
      data[o + 8] = c[0]! * gain;
      data[o + 9] = c[1]! * gain;
      data[o + 10] = c[2]! * gain;
    }
  };

  const placed = none();
  let ground: Ground | null = null;
  let standing: Standing = { smoke: [], lamps: [] };
  let round = -1;
  const yaws = new Float32Array(MOST);
  const steps = new Float32Array(MOST);
  const sizes = new Float32Array(MOST);
  /** Where each is drawn, for the pointer. */
  const at = new Float32Array(MOST * 2);
  /** Step at which each came home, by bed. */
  const who = new Int32Array(MOST);
  const backdrop = none();
  let part = -1;
  const build = (): void => {
    const { level } = sim.night.world;
    if (level.part !== part) {
      kit.clear(backdrop);
      placeBackdrop(kit, (part = level.part), backdrop);
    }
    kit.clear(placed);
    ground?.clear();
    ground = createGround(kit, level, placed);
    standing = placeTown(kit, level, placed);
    placeThings(kit, level, placed);
    placeStage(kit, level.w, level.h, placed);
    things.begin(level);
    round = sim.round;
    for (const f of rings) f.age = f.life = 0;
    for (let i = 0; i < MOST; i++) {
      who[i] = personOf(sim.number, i);
      const door = level.doors[sim.night.world.doorOf[i] ?? 0];
      yaws[i] = (door?.dir ?? 1) * 0.98;
      sizes[i] = 1;
    }
    bedLights.forEach(([near, far], i) => {
      const b = level.beds[i];
      light(near, b ? (b.x + 0.5) * C : 0, b ? floor(b.y) + 1.25 : -50, -1.6, GOLD, b ? 7 : 0);
      light(far, b ? (b.x + 0.5) * C : 0, b ? floor(b.y) + 1.1 : -50, 0.5, GOLD, b ? 7 : 0);
    });
    doorLights.forEach((l, i) => {
      const d = level.doors[i];
      light(l, d ? (d.x + 0.5) * C : 0, d ? floor(d.y) + 1.5 : -50, 0.1, GOLD, d ? 5 : 0);
    });
    wings.forEach((l, i) => light(l, i ? level.w * C + 1 : -1, level.h * C * 0.4, 8, WARM, 60));
    lampLights.forEach((l, i) => {
      const s = standing.lamps[i];
      light(l, s?.x ?? 0, s ? s.y : -50, (s?.z ?? 0) + 0.5, GOLD, s ? 9 : 0);
    });
  };
  await inTurn(build);

  const pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, reach: 0, step: 0, stride: 0, size: 1, nod: 0, dream: 0, glow: 1 }; // prettier-ignore
  let pulse = 0;
  const scene: Scene = {
    chosen: -1,
    dream: 0,
    ready: false,
    ears: false,
    pace: 1,
    where(i, out) {
      const { world } = sim.night;
      if (i < 0 || i >= world.count || !world.active(i)) return false;
      out.x = at[i * 2]!;
      out.y = at[i * 2 + 1]!;
      return true;
    },
    show(e) {
      const [x, y] = [(e.x + 0.5) * C, floor(e.y)];
      switch (e.what) {
        case "give":
        case "pass":
          ring(x, y + 0.7, e.what === "give" ? 1.1 : 0.8, colours[e.n - 1]!, 4, 0.5);
          pulse = 1;
          for (let k = 0; k < 3; k++) effects.emit(1, x, y + 1.6, 0.2, (k - 1) * 0.8, 1, 0.3, 1);
          break;
        case "take":
          ring(x, y + 1.4, 0.5, PALE, 2, 0.4);
          break;
        case "home":
          ring(x, y + 0.8, 1.6, GOLD, 5, 0.9);
          for (let k = -2; k <= 2; k++)
            effects.emit(1, x + k * 0.2, y + 1, -0.6, k * 0.5, 1.6, 0.6, 2);
          break;
        case "wake":
          ring(x, y + 0.8, 0.7, RED, 5, 0.4);
          break;
        case "shout":
        case "hiss":
        case "bell":
        case "cock":
        case "glass":
        case "board":
        case "thud":
        case "splash":
          ring(x, y + 0.6, e.n * C, RED, 3.2, 0.9);
          ring(x, y + 0.6, e.n * C * 0.6, RED, 2.2, 0.7);
          if (e.what === "splash") for (let k = -2; k <= 2; k++) effects.emit(2, x + k * 0.12, y, 0.1, k * 0.7, 2.6, 0.3, 5); // prettier-ignore
          if (e.what === "thud" || e.what === "board") for (let k = -2; k <= 2; k++) effects.emit(0, x, y, 0.3, k * 0.6, 0.5, 0.4, 2); // prettier-ignore
          if (e.what === "glass") for (let k = -3; k <= 3; k++) effects.emit(1, x + k * 0.2, y, 0.2, k * 0.6, 1.4, 0.5, 4); // prettier-ignore
          break;
        case "land":
          for (const k of [-1, 1])
            effects.emit(0, x, y, 0.2, k * 0.7, 0.2, 0.2, Math.min(3, e.n / 6));
          break;
        case "dig":
        case "spoon":
          for (const k of [-1, 1]) effects.emit(0, x, y + 0.3, 0.7, k * 0.5, 0.5, 0.6, 0.7);
          break;
        case "swim":
          effects.emit(2, x, y, 0.2, 0, 1.2, 0.2, 4);
          break;
        case "lost":
          effects.emit(0, x, Math.max(0, y), 0.2, 0, 0.6, 0.2, 3);
          break;
        case "slide":
          for (let k = -3; k <= 3; k++) effects.emit(0, x + k * 0.5, y, 0.4, k * 0.3, 0.3, 0.6, 3);
      }
    },
    update(dt, time) {
      if (round !== sim.round) build();
      const { world } = sim.night;
      const { level, s } = world;
      ground!.update(world);
      const now = Math.max(0, world.tick - 1 + sim.alpha);
      const share = world.tick === 0 ? 0 : sim.alpha;
      beams.count = 0;
      pulse = Math.max(0, pulse - dt * 3);
      const ease = 1 - Math.exp(-9 * dt);
      let lamp = 0;
      let z = 0;
      for (let i = 0; i < world.count; i++) {
        const o = i * 19;
        const state = s[o + F.state]!;
        const since = now - s[o + F.since]!;
        if (state === S.waiting) continue;
        const p = who[i]!;
        const t = Math.min(1, Math.max(0, since / Math.max(1, s[o + F.long]!)));
        const [px, py] = [s[o + F.px]!, s[o + F.py]!];
        let x = (px + (s[o + F.x]! - px) * t + 0.5) * C;
        let y = floor(py + (s[o + F.y]! - py) * t);
        const dir = state === S.stand ? s[o + F.face]! : s[o + F.dir]!;
        const dream = s[o + F.dream]!;
        const lane = (((i * 5) % 7) / 7 - 0.43) * 0.5;
        pose.z = lane;
        pose.roll = pose.nod = pose.reach = 0;
        pose.stride = 1;
        pose.dream = dream;
        let yaw = dir * 0.98;
        let rate = 0.105;
        switch (state) {
          case S.walk: {
            const age = now - world.comes[i]!;
            if (age < 40) pose.z = lane - 1.5 * (1 - age / 40) ** 1.5;
            pose.reach = -0.05 + 0.08 * Math.sin(time * 1.3 + i);
            pose.nod = 0.1 * Math.sin(time * 0.9 + i * 1.7);
            break;
          }
          case S.fall:
            pose.reach = 1.1;
            pose.stride = 0.5;
            rate = 0.3;
            pose.roll = -dir * 0.12;
            break;
          case S.float:
            pose.reach = 0.35 + 0.1 * Math.sin(time * 2 + i);
            pose.stride = 0.25;
            rate = 0.05;
            pose.roll = 0.16 * Math.sin(time * 1.8 + i);
            x += 0.08 * Math.sin(time * 1.8 + i);
            break;
          case S.climb:
            pose.reach = 0.9 + 0.35 * Math.sin(now * 0.12);
            pose.stride = 0.8;
            pose.roll = -dir * 0.1;
            x += dir * 0.06;
            break;
          case S.swim: {
            const toe = since < 0 || (s[o + F.long]! !== PACE.swim && s[o + F.wait]! > PACE.swim);
            pose.reach = toe ? 0 : 0.5 * Math.sin(now * 0.1);
            pose.roll = toe ? 0 : -dir * 1.05;
            y -= toe ? 0.05 : 0.42;
            x -= toe ? 0 : dir * 0.5;
            pose.stride = toe ? 0.2 : 1.5;
            if (!toe && world.tick % 20 === 0 && share > 0.9) effects.emit(2, x, y + 0.45, 0.3, -dir, 0.5, 0.2, 1); // prettier-ignore
            break;
          }
          case S.lay:
            pose.reach = -0.7 + 0.8 * Math.abs(Math.sin(now * 0.12));
            pose.stride = 0.5;
            break;
          case S.dig:
            pose.reach = 0.7 * Math.sin(now * 0.5);
            pose.stride = 0.4;
            break;
          case S.spoon:
            pose.reach = -0.9 + 0.35 * Math.sin(now * 0.4);
            pose.stride = 0.2;
            pose.nod = 0.25;
            break;
          case S.stand:
            pose.stride = 0;
            pose.reach = 0.55;
            yaw = dir * 0.75;
            break;
          case S.ride:
            pose.reach = 1.35;
            pose.stride = 0.15;
            pose.roll = -dir * 0.3 + 0.1 * Math.sin(now * 0.15);
            break;
          case S.fly: {
            const k = level.storks[s[o + F.left]!]!;
            const p2 = t * t * (3 - 2 * t);
            x = (k.x + (k.tx - k.x) * p2 + 0.5) * C;
            y = floor(k.y + (k.ty - k.y) * p2) + 1.4 * Math.sin(t * Math.PI) - 0.02;
            pose.stride = 0;
            pose.z = 0;
            pose.roll = 0.08 * Math.sin(now * 0.1);
            break;
          }
          case S.awake: {
            yaw = 0.15 * Math.sin(time * 9 + i);
            pose.reach = -0.9;
            pose.stride = 0;
            y += 0.03 * Math.abs(Math.sin(time * 11 + i));
            const a = alarms.take();
            if (a >= 0) kit.put(a, x, y + 1.72 + 0.05 * Math.sin(time * 8), 0.2, 0, 0, 0, 1.1);
            break;
          }
          case S.home: {
            // In at the door of the room; then a head on the pillow.
            const b = level.beds.findIndex((q) => Math.abs(q.x - s[o + F.x]!) <= 2 && Math.abs(q.y - s[o + F.y]!) <= 3); // prettier-ignore
            const bed = level.beds[Math.max(0, b)]!;
            const q = since / 50;
            if (q >= 1) continue;
            const bx = (bed.x + 0.5) * C;
            x += (bx - x) * q;
            y = floor(bed.y) + 0.45 * Math.max(0, q - 0.4);
            pose.z = lane + (-1.75 - lane) * q;
            pose.stride = 1;
            yaw = Math.PI;
            break;
          }
          case S.lost: {
            if (since > 70) continue;
            const wet = world.cell(s[o + F.x]!, s[o + F.y]! - 1) === M.water;
            const q = since / 70;
            // Wide awake, and off on foot; or up to the neck in water.
            pose.reach = 1.1;
            yaw = 0;
            if (wet) y -= 0.5 + 0.5 * q;
            else {
              pose.z = lane + (y < 0.5 ? 0 : -1.2 * q);
              yaw = q > 0.35 ? Math.PI : 0;
            }
            sizes[i] = Math.max(0.01, 1 - Math.max(0, q - 0.6) * 2.5);
            break;
          }
        }
        let turn = (yaw - yaws[i]!) % TAU;
        if (turn > Math.PI) turn -= TAU;
        if (turn < -Math.PI) turn += TAU;
        // Round by the front, with the face to us.
        yaws[i]! += (Math.abs(yaw) > 3 || Math.abs(yaws[i]!) > 2 ? turn : yaw - yaws[i]!) * ease;
        steps[i]! += rate * dt * 60 * scene.pace;
        const grown = dream === D.giant ? 1.42 : 1;
        if (state !== S.lost) sizes[i]! += (grown - sizes[i]!) * ease;
        pose.x = x;
        pose.y = y;
        pose.yaw = yaws[i]!;
        pose.size = sizes[i]!;
        pose.step = steps[i]! + i * 1.9;
        pose.glow = 1 + 0.1 * Math.sin(time * 3 + i) + (dream ? 0.35 * pulse : 0);
        people.show(p, pose);
        at[i * 2] = x;
        at[i * 2 + 1] = y + 0.75 * sizes[i]!;
        if (dream && lamp < DREAMERS && state !== S.home) light(dreamLights[lamp++]!, x, y + 1.7, 0.9, colours[dream - 1]!, 3.5); // prettier-ignore
        if (dream === D.song) {
          for (let k = 0; k < 4; k++) {
            const q = (time * 0.4 + k / 4) % 1;
            people.medal(D.song, x + dir * (0.4 + q * 1.2) * (k % 2 ? 1 : -0.7), y + 1.2 + q * 1.1, 0.4, 0.42 * Math.sin(q * Math.PI)); // prettier-ignore
          }
          if (scene.ears) circle(x, y + 0.6, FRONT, SONG.x * C, 0.012, colours[8]!, 0.7, true);
        }
        // Snoring, each at its own time.
        if (state === S.walk && z < 34 && !dream) {
          const q = (time * 0.35 + i * 0.377) % 2.4;
          if (q < 1) {
            const n = zeds.take();
            z++;
            if (n >= 0) kit.put(n, x + 0.12 + 0.18 * q + 0.05 * Math.sin(q * 9), y + 1.45 + q * 0.6, 0.2, 0, 0, 0.2 * Math.sin(q * 6), 0.4 + 0.75 * q * (1 - q) * 2); // prettier-ignore
          }
        }
        if (i === scene.chosen && world.active(i)) {
          const n = arrow.take();
          const c = scene.dream && scene.ready ? colours[scene.dream - 1]! : PALE;
          const up = (dream ? 2.62 : 1.78) * sizes[i]!;
          if (n >= 0) kit.put(n, x, y + up + 0.07 * Math.sin(time * 5), 0.25, 0, 0, 0, 1.15);
          circle(x, y + 0.68 * sizes[i]!, FRONT + 0.1, 0.86 * sizes[i]!, 0.022, c, 3.4);
        }
      }
      for (; lamp < DREAMERS; lamp++) light(dreamLights[lamp]!, 0, -50, 0, PALE, 0);

      // Heads on the pillows: the last four in each bed.
      level.beds.forEach((b, k) => {
        let n = 0;
        for (let i = world.count - 1; i >= 0 && n < 4; i--) {
          const o = i * 19;
          if (s[o + F.state] !== S.home || now - s[o + F.since]! < 50) continue;
          if (Math.abs(b.x - s[o + F.x]!) > 2 || Math.abs(b.y - s[o + F.y]!) > 3) continue;
          const breath = Math.sin(time * 1.6 + i);
          people.asleep(who[i]!, (b.x + 0.5) * C - 0.66 + n * 0.44, floor(b.y) + 0.72, -1.95 + 0.02 * breath, breath); // prettier-ignore
          n++;
        }
        // A house is warmer the more there are in it.
        if (k < BEDS) {
          const warm = 6 + 5 * Math.min(1, world.slept(k) / 10) + 0.4 * Math.sin(time * 7 + k);
          light(bedLights[k]![1], (b.x + 0.5) * C, floor(b.y) + 1.1, 0.5, GOLD, world.full(k) ? 1 : warm); // prettier-ignore
        }
      });
      if (scene.ears) {
        for (let i = 0; i < level.cats.length; i++) if (world.catThere(i)) circle((level.cats[i]!.x + 0.5) * C, floor(level.cats[i]!.y) + 0.3, FRONT + 0.1, 15 * C, 0.014, RED, 0.9, true); // prettier-ignore
        for (const b of level.bells) circle((b.x + 0.5) * C, (b.y + 0.5) * C, FRONT + 0.1, b.r * C, 0.014, RED, 0.9, true); // prettier-ignore
        for (const c of level.cocks) circle((c.x + 0.5) * C, c.y * C, FRONT + 0.1, c.r * C, 0.014, RED, 0.9, true); // prettier-ignore
      }
      for (const f of rings) {
        if (f.age >= f.life) continue;
        f.age += dt;
        const q = Math.min(1, f.age / f.life);
        circle(f.x, f.y, FRONT + 0.15, f.r * (1 - (1 - q) ** 3), 0.03, f.c, f.gain * (1 - q));
      }
      things.show(world, time, sim.alpha - 1);
      // Smoke from the chimneys, snow from the sky.
      for (const c of standing.smoke) effects.emit(0, c.x, c.y, c.z, 0.12, 0.55, 0, dt * 2.2);
      const n = kit.lean ? 60 : 160;
      const [wide, high] = [level.w * C, level.h * C + 2];
      for (let i = 0; i < n; i++) {
        const f = (time * (0.025 + 0.012 * ((i * 0.37) % 1)) + i * 0.618) % 1;
        const x = (((i * 0.7548) % 1) * wide + 0.6 * Math.sin(time * 0.6 + i) + time * 0.12) % wide;
        kit.put(flakes.take(), x, high * (1 - f), -6 + ((i * 0.569) % 1) * 7.5, 0, 0, 0, 0.7 + 0.6 * ((i * 0.91) % 1)); // prettier-ignore
      }
      people.rest();
      for (const p of [arrow, zeds, alarms, flakes]) p.rest();
      kit.flush();
    },
  };
  return scene;
}
