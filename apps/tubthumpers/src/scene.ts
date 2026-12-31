/** Everything one sees, from the tape and the world and nothing else. */
import { addLight, BEAM_FLOATS, type Batch, type Engine, isLean, LIGHT_FLOATS, LightKind, MAX_BEAMS, PlumeForm } from "@vektor/engine"; // prettier-ignore
import { breathe } from "@vektor/shell";
import type { Mark } from "./core/drills";
import type { TubSim } from "./core/sim";
import { BF, LF, type Shown } from "./core/tape";
import { type BoatName, type TubName, TUBS } from "./core/tuning";
import type { Happening } from "./core/world";
import { ball, type BallLook } from "./look/ball";
import { boat, type Coat, KEY, paddles, WHEEL_AT, windKey } from "./look/boats";
import { Kit, rgb } from "./look/kit";
import { light, type Place, PLACES } from "./look/places";
import { Pool } from "./look/water";

const TAU = Math.PI * 2;
const BOATS = 6;
/** Looks of `plume`. */
const P = { drop: 0, mist: 1, foam: 2, wake: 3, bubble: 4, steam: 5, confettiA: 6, confettiB: 7, spark: 8, heap: 9 } as const; // prettier-ignore

export interface Dress {
  coats: readonly [Coat, Coat];
  ball: BallLook;
}
export interface Scene {
  show(event: Happening): void;
  update(dt: number, time: number, shown: Shown, marks: readonly Mark[] | null): void;
  /** Another tub, other crews. Resolves when all of it is there. */
  dress(place: TubName, boats: readonly { boat: BoatName; team: number }[], dress: Dress): Promise<void>; // prettier-ignore
  /** Nothing between the camera and the water: it looks from high up at the near side. */
  clear: boolean;
  readonly place: TubName;
}

interface Ship {
  slot: number;
  key: number;
  wheel: number;
  name: BoatName;
  /** How far key and wheel have turned; the lean that one sees; when it last went under. */
  turned: number;
  lean: number;
}

const slotOf = async (
  from: Map<string, number>,
  id: string,
  make: () => number,
): Promise<number> => {
  // prettier-ignore
  const old = from.get(id);
  if (old !== undefined) return old;
  await breathe();
  const slot = make();
  from.set(id, slot);
  return slot;
};
export async function createScene(engine: Engine, sim: TubSim, texels?: number): Promise<Scene> {
  const { effects, lights, beams } = engine;
  const lean = isLean(engine.context.quality.tier);
  const kit = new Kit(engine, texels);
  effects.plumes([
    { form: PlumeForm.cloud, color: [0.9, 0.96, 1], thick: 0.95, size: 0.06, grows: 0, life: 1.1, rise: 0, drag: 0.4, carry: 1, spread: 2.6 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.88, 0.94, 0.96], thick: 0.34, size: 0.4, grows: 1.5, life: 0.75, rise: -3, drag: 1.8, carry: 0.6, spread: 1.4 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.95, 0.97, 0.98], thick: 0.75, size: 0.24, grows: 0.55, life: 0.55, rise: 0.4, drag: 3.5, carry: 0.35, spread: 1.1 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.9, 0.95, 0.97], thick: 0.22, size: 0.3, grows: 0.9, life: 0.5, rise: -2, drag: 2, carry: 0.4, spread: 0.8 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.95, 0.98, 1], thick: 0.9, size: 0.1, grows: 0, life: 0.8, rise: 0, drag: 2.4, carry: 0.5, spread: 1.6 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [0.8, 0.76, 0.7], thick: 0.05, size: 2, grows: 4, life: 5, rise: 0.7, drag: 0.6, carry: 1, spread: 0.8 }, // prettier-ignore
    { form: PlumeForm.chip, color: [1, 0.75, 0.12], thick: 1, size: 0.13, grows: 0, life: 2.6, rise: 0, drag: 1.3, carry: 1, spread: 6 }, // prettier-ignore
    { form: PlumeForm.chip, color: [0.95, 0.2, 0.25], thick: 1, size: 0.13, grows: 0, life: 2.6, rise: 0, drag: 1.3, carry: 1, spread: 6 }, // prettier-ignore
    { form: PlumeForm.chip, color: [1, 0.95, 0.8], thick: 1, size: 0.05, grows: 0, life: 0.5, rise: 0, drag: 1, carry: 1, spread: 5 }, // prettier-ignore
    { form: PlumeForm.cloud, color: [1, 1, 1], thick: 0.95, size: 0.36, grows: 0.12, life: 1.3, rise: 0, drag: 5, carry: 0.2, spread: 1.5 }, // prettier-ignore
  ]);
  const pool = new Pool(engine, lean);
  await breathe();
  const keys = kit.mover(windKey(kit), BOATS, false);
  const balls = new Map<string, number>();
  const ships = new Map<string, number>();
  const wheels = new Map<string, number>();
  const built = new Map<TubName, Batch[]>();
  const fleet: Ship[] = [];
  const known = { place: "rolltop" as TubName, kind: PLACES.rolltop as Place, ball: 0, filled: "" };
  let base: Float32Array = new Float32Array(0);
  await kit.ready;

  const at = { x: 0, y: 0, z: 0 };
  /** A place on a boat, in the world. */
  const on = (b: Float32Array, o: number, a: number, u: number, s: number): void => {
    const [fx, fy, fz, ux, uy, uz] = [b[o + 3]!, b[o + 4]!, b[o + 5]!, b[o + 6]!, b[o + 7]!, b[o + 8]!]; // prettier-ignore
    at.x = b[o]! + fx * a + ux * u + (fy * uz - fz * uy) * s;
    at.y = b[o + 1]! + fy * a + uy * u + (fz * ux - fx * uz) * s;
    at.z = b[o + 2]! + fz * a + uz * u + (fx * uy - fy * ux) * s;
  };
  const spray = (x: number, y: number, z: number, force: number, up: number): void => {
    const n = lean ? 0.5 : 1;
    effects.plume(P.drop, x, y + 0.2, z, 0, up, 0, 26 * force * n, 0);
    effects.plume(P.drop, x, y + 0.2, z, 0, up * 1.6, 0, 12 * force * n, 0);
    effects.plume(P.mist, x, y + 0.3, z, 0, up * 0.55, 0, 7 * force * n, 0);
    effects.plume(P.foam, x, y + 0.1, z, 0, up * 0.2, 0, 8 * force * n, 0);
  };

  /** Rings that glow for a moment: x, y, z, how wide, how long still, colour, and flat or upright. */
  const rings = Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0, r: 0, grows: 0, life: 0, age: 1, c: [1, 1, 1] as readonly number[] })); // prettier-ignore
  let nextRing = 0;
  const ring = (
    x: number,
    y: number,
    z: number,
    r: number,
    grows: number,
    life: number,
    c: readonly number[],
  ): void => {
    // prettier-ignore
    Object.assign(rings[nextRing++ % rings.length]!, { x, y, z, r, grows, life, age: 0, c });
  };
  const [GOLD, WHITE, CYAN] = [rgb(0xffc24a, 3.4), rgb(0xffffff, 3.2), rgb(0x9fe8ff, 3)];
  const DIM = rgb(0xffe6b0, 0.55);
  let beam = 0;
  /** In the dark a small light goes with each ball, on the side one sees it from: the first of the two, or -1. */
  let lantern = -1;
  const line = (
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    wide: number,
    colour: readonly number[],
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
    data[o + 8] = colour[0]! * k;
    data[o + 9] = colour[1]! * k;
    data[o + 10] = colour[2]! * k;
    data[o + 11] = 0;
  };
  /** A circle of lines around (ax, ay, az), its axis. `yaw` for upright ones. */
  const circle = (
    x: number,
    y: number,
    z: number,
    r: number,
    flat: boolean,
    yaw: number,
    wide: number,
    colour: readonly number[],
    parts = 20,
    k = 1,
  ): void => {
    // prettier-ignore
    const c = -Math.sin(yaw);
    const s = Math.cos(yaw);
    let px = 0;
    let py = 0;
    let pz = 0;
    for (let i = 0; i <= parts; i++) {
      const a = (i / parts) * TAU;
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r;
      const nx = flat ? x + u : x + u * c;
      const ny = flat ? y : y + v;
      const nz = flat ? z + v : z + u * s;
      if (i > 0) line(px, py, pz, nx, ny, nz, wide, colour, k);
      px = nx;
      py = ny;
      pz = nz;
    }
  };

  const scene: Scene = {
    clear: false,
    get place() {
      return known.place;
    },
    async dress(name, boats, { coats, ball: look }) {
      const place = PLACES[name];
      if (!built.has(name)) {
        built.set(name, kit.gather());
        await place.build(kit, TUBS[name].shape);
        await breathe();
      }
      for (const [other, batches] of built) for (const b of batches) b.visible = other === name;
      if (known.filled !== name) {
        known.filled = name;
        await pool.fill(sim.world.water, place.water);
        light(engine, place);
        lantern = -1;
        if (engine.environment.night > 0.5) {
          lantern = lights.count;
          // prettier-ignore
          for (let i = 0; i < 2; i++) addLight(lights, { kind: LightKind.point, position: [0, -99, 0], direction: [0, -1, 0], color: rgb(0xfff0dc, 34), range: 8, noAir: true });
        }
        base = lights.data.slice(0, lights.count * LIGHT_FLOATS);
        const { shape } = TUBS[name];
        const { min, max } = place;
        engine.setReflectionProbes([{ position: [0, shape.rim + 2, 0], min, max }]);
        // prettier-ignore
        engine.setLightVolume(lean ? null : { min: [-shape.long - 6, -2, -shape.wide - 6], max: [shape.long + 6, 26, shape.wide + 6], smallest: 0.05 });
      }
      known.place = name;
      known.kind = place;
      pool.teams(rgb(coats[0].hull), rgb(coats[1].hull));
      for (const slot of [...ships.values(), ...wheels.values(), ...balls.values()]) kit.hide(slot);
      fleet.length = 0;
      for (const [i, b] of boats.entries()) {
        const coat = coats[b.team]!;
        const nth = boats.slice(0, i).filter((o) => o.team === b.team && o.boat === b.boat).length;
        const id = `${b.boat} ${coat.hull} ${coat.trim} ${nth}`;
        const slot = await slotOf(ships, id, () => kit.mover(boat(kit, b.boat, coat)));
        const wheel = b.boat === "wheel" ? await slotOf(wheels, id, () => kit.mover(paddles(kit, coat))) : -1; // prettier-ignore
        fleet.push({ slot, wheel, key: keys + i, name: b.boat, turned: i, lean: 0 });
      }
      for (let i = fleet.length; i < BOATS; i++) kit.hide(keys + i);
      const soap = sim.world.setup.twist === "soap";
      const kind = soap ? "soap" : look;
      known.ball = await slotOf(balls, kind, () => kit.mover(ball(kit, kind), 2));
      for (const s of [0, 1]) kit.hide(known.ball + s);
      engine.lens.cut = true;
    },
    show(e) {
      const { x, y, z, n } = e;
      switch (e.what) {
        case "touch":
          if (n > 5) effects.plume(P.bubble, x, y, z, 0, 2, 0, Math.min(18, n), 0);
          if (n > 14) ring(x, y, z, 0.4, 7, 0.3, WHITE);
          if (y < 1.4) spray(x, 0, z, Math.min(1, n / 22), 4);
          break;
        case "splash":
          spray(x, y, z, Math.min(1.4, n / 10), 2.5 + n * 0.35);
          break;
        case "slam":
          spray(x, y, z, 2.2 * n, 8);
          ring(x, y + 0.4, z, 1.4, 13, 0.45, CYAN);
          break;
        case "thump":
          spray(x, y, z, 1.1 * n, 5);
          ring(x, y + 0.3, z, 0.8, 8, 0.3, CYAN);
          break;
        case "hop":
        case "crest":
          spray(x, y - 0.4, z, e.what === "crest" ? 1.4 : 0.6, e.what === "crest" ? 6 : 3.4);
          if (e.what === "crest") ring(x, y, z, 0.8, 9, 0.4, GOLD);
          break;
        case "whirl":
          effects.plume(P.bubble, x, y, z, 0, 0, 0, 24, 0);
          break;
        case "kick":
          effects.plume(P.mist, x, y, z, 0, 0, 0, 8, 0);
          effects.plume(P.drop, x, y, z, 0, 2, 0, 24, 0);
          break;
        case "dunk":
          spray(x, 0, z, 1.8, 6);
          effects.plume(P.bubble, x, 0.3, z, 0, 1.5, 0, 40, 0);
          break;
        case "bump":
          spray(x, y, z, Math.min(0.8, n / 20), 3);
          break;
        case "bounce":
          effects.plume(P.drop, x, y, z, 0, 1, 0, Math.min(16, n * 1.2), 0);
          break;
        case "film":
          ring(x, y, z, 0.6, 6, 0.6, CYAN);
          break;
        case "scoop":
          effects.plume(P.bubble, x, y + 0.3, z, 0, 2, 0, n > 1 ? 26 : 12, 0);
          if (n > 1) ring(x, y + 0.2, z, 1, 5, 0.35, WHITE);
          break;
        case "geyser":
          for (const up of [6, 11, 16]) spray(x, 0.2, z, 1.6, up);
          break;
        case "drop":
          spray(x, 0, z, 2, 7);
          ring(x, 0.4, z, 1, 10, 0.5, CYAN);
          break;
        case "goal":
          for (const kind of [P.confettiA, P.confettiB]) effects.plume(kind, x * 0.93, 2.5, z, -Math.sign(x) * 10, 9, 0, 120, 0); // prettier-ignore
          spray(x * 0.95, 0.5, z, 3, 10);
          for (const k of [0, 1, 2]) ring(x * 0.94, 1.5, z, 1 + k * 1.6, 12, 0.8, GOLD);
          break;
        default:
      }
    },
    update(dt, time, shown, marks) {
      const { world } = sim;
      const { boats, balls: B } = shown;
      beam = 0;
      for (const { batch, group } of kit.before) batch.visible = !scene.clear && built.get(known.place) === group; // prettier-ignore
      pool.update(shown, time, fleet.length);
      fleet.forEach((ship, i) => {
        const o = i * BF;
        const speed = boats[o + 13]!;
        const held = boats[o + 12]!;
        const [fx, fy, fz] = [boats[o + 3]!, boats[o + 4]!, boats[o + 5]!];
        let [ux, uy, uz] = [boats[o + 6]!, boats[o + 7]!, boats[o + 8]!];
        // It leans into the turn.
        const tilt = held > 0 ? boats[o + 14]! * Math.min(1, speed / 12) * 0.3 : 0;
        ship.lean += (tilt - ship.lean) * Math.min(1, dt * 8);
        const s = ship.lean;
        const [rx, ry, rz] = [fy * uz - fz * uy, fz * ux - fx * uz, fx * uy - fy * ux];
        const l = 1 / Math.sqrt(1 + s * s);
        [ux, uy, uz] = [(ux + rx * s) * l, (uy + ry * s) * l, (uz + rz * s) * l];
        const under = boats[o + 11]! > 0.5 ? 0.16 : 0;
        const grown = 1.12;
        const y = boats[o + 1]! - 0.12 - under;
        kit.pose(ship.slot, boats[o]!, y, boats[o + 2]!, fx, fy, fz, ux, uy, uz, grown);
        ship.turned += dt * (1.5 + speed * 0.55);
        // Key and wheel turn about their own axes.
        const [px, py, pz] = KEY[ship.name];
        const [c, d] = [Math.cos(ship.turned), Math.sin(ship.turned)];
        const [wx, wy, wz] = [fy * uz - fz * uy, fz * ux - fx * uz, fx * uy - fy * ux];
        const place = (slot: number, a: number, u: number, q: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void => // prettier-ignore
          kit.pose(slot, boats[o]! + (fx * a + ux * u + wx * q) * grown, y + (fy * a + uy * u + wy * q) * grown, boats[o + 2]! + (fz * a + uz * u + wz * q) * grown, ax, ay, az, bx, by, bz, grown); // prettier-ignore
        place(ship.key, px, py, pz, fx, fy, fz, ux * c + wx * d, uy * c + wy * d, uz * c + wz * d);
        if (ship.wheel >= 0) {
          const [e, f] = [Math.cos(-ship.turned * 1.4), Math.sin(-ship.turned * 1.4)];
          place(ship.wheel, ...(WHEEL_AT as [number, number, number]), fx * e + ux * f, fy * e + uy * f, fz * e + uz * f, ux * e - fx * f, uy * e - fy * f, uz * e - fz * f); // prettier-ignore
        }
        // Bow waves, wakes and bubbles.
        if (held > 0 && speed > 5) {
          for (const side of [-1, 1]) {
            on(boats, o, 1.15, -0.25, side * 0.45);
            const out = side * speed * 0.2;
            effects.plume(P.drop, at.x, at.y, at.z, wx * out + fx * speed * 0.35, 1.1 + speed * 0.1, wz * out + fz * speed * 0.35, dt * speed * 1.6, 0); // prettier-ignore
          }
          on(boats, o, -1.4, -0.3, 0);
          effects.plume(P.wake, at.x, at.y, at.z, 0, 0.9, 0, dt * speed * 0.9, 0);
        }
        if (boats[o + 9]! > 0.5) {
          for (const side of [-0.3, 0.3]) {
            on(boats, o, -1.6, 0, side);
            effects.plume(P.foam, at.x, at.y, at.z, -fx * 6, -fy * 6 + 0.4, -fz * 6, dt * 42, 0);
            effects.plume(P.bubble, at.x, at.y, at.z, -fx * 7, -fy * 7, -fz * 7, dt * 26, 0);
          }
        }
        if (boats[o + 11]! > 0.5)
          effects.plume(P.bubble, boats[o]!, boats[o + 1]! + 0.6, boats[o + 2]!, 0, 2, 0, dt * 26, 0); // prettier-ignore
      });
      for (let i = 0; i < 2; i++) {
        const o = i * LF;
        if (B[o + 8]! < 0.5 || i >= world.balls.length) {
          kit.hide(known.ball + i);
          if (lantern >= 0) lights.data[(lantern + i) * LIGHT_FLOATS + 1] = -99;
          continue;
        }
        if (lantern >= 0) {
          const { position: eye } = engine.camera;
          const dx = eye[0]! - B[o]!;
          const dy = eye[1]! - B[o + 1]!;
          const dz = eye[2]! - B[o + 2]!;
          const k = (B[o + 7]! + 2) / Math.max(1, Math.hypot(dx, dy, dz));
          const to = (lantern + i) * LIGHT_FLOATS;
          lights.data[to] = B[o]! + dx * k;
          lights.data[to + 1] = B[o + 1]! + dy * k + 1.2;
          lights.data[to + 2] = B[o + 2]! + dz * k;
        }
        const [x, y, z, w] = [B[o + 3]!, B[o + 4]!, B[o + 5]!, B[o + 6]!];
        kit.pose(known.ball + i, B[o]!, B[o + 1]!, B[o + 2]!, 1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), B[o + 7]!); // prettier-ignore
      }
      // Foam to pick up: heaps of bubbles are in the water's own picture, a ring of light says that they are worth it.
      for (const c of world.clumps) {
        if (c.size < 0.2) continue;
        const r = (c.big ? 1.15 : 0.6) * c.size;
        effects.plume(P.heap, c.x, c.y + 0.12, c.z, 0, 0.25, 0, dt * (c.big ? 15 : 6) * c.size, 0);
        circle(c.x, c.y + 0.3 + (c.big ? 0.25 : 0.12) * Math.sin(time * 2.4 + c.x), c.z, r, true, 0, c.big ? 0.035 : 0.025, c.big ? GOLD : DIM, c.big ? 10 : 7); // prettier-ignore
      }
      const { doing, tub } = world;
      if (doing.tick > -100 && tub.weather !== "gust" && tub.weather !== "jets") {
        const k = doing.tick < 0 ? 0.5 + 0.5 * Math.sin(time * 14) : 0;
        if (k > 0)
          circle(doing.x, 0.4, doing.z, 2.6 - doing.tick * -0.012, true, 0, 0.06, CYAN, 14, k);
        if (tub.weather === "tap" && doing.on)
          for (const s of [0, 1, 2]) {
            effects.plume(
              P.wake,
              doing.x,
              12.4 - s * 3.4,
              doing.z,
              0,
              -13 - s * 4,
              0,
              dt * 60,
              0,
              2,
            );
            effects.plume(P.drop, doing.x, 11 - s * 3, doing.z, 0, -14, 0, dt * 60, 0);
            effects.plume(P.mist, doing.x, 0.4, doing.z, 0, 3.4, 0, dt * 14, 0);
          }
        if (tub.weather === "boil" && doing.tick < 0) effects.plume(P.bubble, doing.x, 0.1, doing.z, 0, 2.5, 0, dt * 40, 0); // prettier-ignore
        if (tub.weather === "drip" && doing.tick >= 0 && doing.tick < 40) {
          const h = 22 * (1 - (doing.tick / 40) ** 2);
          effects.plume(P.drop, doing.x, h, doing.z, 0, -20, 0, dt * 240, 0);
          effects.plume(P.wake, doing.x, h, doing.z, 0, -20, 0, dt * 90, 0, 2);
        }
      }
      if (tub.weather === "boil") effects.plume(P.steam, (Math.random() - 0.5) * 40, 0.5, (Math.random() - 0.5) * 26, 0, 1, 0, dt * 5, 0); // prettier-ignore
      if (marks)
        for (const m of marks) {
          if (m.state === 2) continue;
          circle(m.x, m.y, m.z, m.radius, m.flat, m.yaw, m.state === 1 ? 0.13 : 0.05, m.state === 1 ? GOLD : DIM, 18); // prettier-ignore
        }
      for (const r of rings) {
        if (r.age >= r.life) continue;
        r.age += dt;
        const f = Math.max(0, 1 - r.age / r.life);
        circle(r.x, r.y, r.z, r.r + r.grows * r.age, true, 0, 0.07 * f + 0.01, r.c, 18, f);
      }
      beams.count = beam;
      // Candles and signs flicker.
      known.kind.lamps.forEach(({ flicker = 0 }, i) => {
        if (!flicker) return;
        const o = i * LIGHT_FLOATS;
        const t = time * 7 + i * 13;
        const k =
          1 -
          flicker *
            0.3 *
            (0.5 + 0.5 * Math.sin(t) * Math.sin(t * 1.7 + 2) + 0.3 * Math.sin(t * 3.1));
        for (let c = 4; c < 7; c++) lights.data[o + c] = base[o + c]! * k;
      });
      kit.flush();
    },
  };
  return scene;
}
