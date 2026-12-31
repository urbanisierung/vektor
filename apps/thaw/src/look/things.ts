/** Everything in a hall that changes: ice by the minute, what swings, falls, opens, burns. */
import type { Engine } from "@vektor/engine";
import type { V3 } from "@vektor/shell";
import { Chance } from "../core/chance";
import { levelOf, type Placed } from "../core/hall";
import { HZ } from "../core/tuning";
import type { World } from "../core/world";
import { type Kit, Model } from "./kit";
import { brazier, crystals, drift, fringe } from "./parts";
import { lathe, lift, ribbon } from "./shapes";
import type { Stuff } from "./stuff";
import { DEPTH, FRONT, type Lamp } from "./set";

const { sin, cos, max, min, PI, exp } = Math;
const clamp = (v: number): number => max(0, min(1, v));
/** Pieces that fly when something breaks. */
const SHARDS = 90;

interface Part {
  i: number;
  t: Placed;
  /** Slots; what they are depends on the kind. */
  a: number;
  b: number;
  /** Of its own: how far it is open, gone, sunk, 0..1. */
  k: number;
  v: number;
}
const model = (by: (m: Model) => void): Model => {
  const m = new Model();
  by(m);
  return m;
};
export class Things {
  private readonly parts: Part[] = [];
  private readonly shards: { x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number; spin: number; size: number; life: number }[]; // prettier-ignore
  private readonly shard: number;
  private next = 0;
  private readonly waters: { slot: number; pool: number; w: number; x: number }[] = [];
  /** Lights of braziers, for the scene. */
  readonly lamps: Lamp[] = [];
  private readonly chance = new Chance(5);

  constructor(
    private readonly engine: Engine,
    private readonly kit: Kit,
    private readonly s: Stuff,
    private readonly world: World,
  ) {
    const { hall } = world;
    const models = new Map<string, number>();
    const single = (key: string, make: () => Model, count: number, shadow = true): number => {
      let slot = models.get(key);
      if (slot === undefined) models.set(key, (slot = kit.mover(make(), count, shadow)));
      return slot;
    };
    const used = new Map<string, number>();
    const pick = (key: string, make: () => Model, shadow = true): number => {
      const kind = key.split(" ")[0]!;
      const first = single(key, make, hall.things.filter((t) => t.kind === kind || kind === "crown").length, shadow); // prettier-ignore
      const n = used.get(key) ?? 0;
      used.set(key, n + 1);
      return first + n;
    };
    for (const [i, t] of hall.things.entries()) {
      const { spec } = t;
      const part: Part = { i, t, a: -1, b: -1, k: 0, v: 0 };
      const [w, h] = [t.w, t.h];
      switch (spec.kind) {
        case "ice": {
          const look = spec.look ?? "wall";
          part.a = kit.mover(model((m) => this.piece(m, look, w, h, false, i)));
          if (look !== "snow" && look !== "wreck") part.b = kit.mover(model((m) => this.piece(m, look, w, h, true, i)), 1, false); // prettier-ignore
          break;
        }
        case "floor":
          part.a = pick("floor", () => model((m) => {
            m.flat(s.through).box([0, -0.09, (FRONT + DEPTH) / 2], [0.485, 0.09, (FRONT - DEPTH) / 2], 0.02);
            m.flat(s.iceBright).box([0, -0.03, FRONT - 0.03], [0.485, 0.035, 0.05], 0.015);
            m.flat(s.iceBright).box([0, -0.12, FRONT - 0.1], [0.485, 0.02, 0.02]);
            for (const [a, c] of [[-0.3, 0.6], [0.2, -0.5], [0.1, -1.7]] as const) m.flat(s.iceBright).box([a, 0.0, c], [0.012, 0.004, 0.42], 0, a * 3);
          })); // prettier-ignore
          break;
        case "door":
          part.a = kit.mover(model((m) => {
            for (let k = 0; k < 6; k++) m.flat(s.wood).box([0, h / 2, 0.36 + k * 0.5], [0.11, h / 2 - 0.02, 0.24], 0.03);
            for (const y of [0.45, 1.5, 2.55]) m.flat(s.iron).box([0, y, 1.6], [0.14, 0.09, 1.5], 0.02);
            m.round(s.gold).pipe([[0.16, 1.5, 2.6], [0.24, 1.38, 2.6], [0.24, 1.2, 2.6], [0.16, 1.1, 2.6]], 0.025, 6);
          })); // prettier-ignore
          part.b = kit.mover(model((m) => {
            m.flat(s.ice).box([0.5, h / 2, -0.6], [0.34, h / 2 - 0.02, 1.8], 0.12);
            crystals(m, s.iceBright, new Chance(i + 3), 0.5, 0.1, 1, 0.9, 7, 0.9);
            fringe(m, s.iceBright, new Chance(i), 0.1, 0.9, h, 1.15, 1.1, 6);
          }), 1, false); // prettier-ignore
          break;
        case "gate":
          part.a = kit.mover(model((m) => {
            for (let k = 0; k < 9; k++) {
              const z = DEPTH + 0.6 + k * 0.42;
              m.round(s.iron).pipe([[0, 0.12, z], [0, h, z]], 0.05, 6);
              lathe(m.round(s.iron), [[-0.02, 0], [0.16, 0.075], [0.2, 0.05]], 6, lift(0, 0, z));
            }
            for (const y of [0.6, 1.5, 2.4]) m.flat(s.iron).box([0, y, (DEPTH + 0.6 + FRONT - 0.1) / 2 - 0.1], [0.045, 0.06, 1.75], 0.01);
          })); // prettier-ignore
          break;
        case "plate":
          part.a = pick("plate", () => model((m) => {
            m.flat(s.gold).box([0, 0.03, -0.5], [0.52, 0.05, 1.1], 0.03);
            m.flat(s.velvetDark).box([0, 0.075, -0.5], [0.36, 0.012, 0.9], 0.01);
          })); // prettier-ignore
          if (spec.frozen !== undefined) part.b = pick("plate ice", () => model((m) => {
            m.flat(s.ice).box([0, 0.2, -0.4], [0.62, 0.22, 1.3], 0.1);
            crystals(m, s.iceBright, new Chance(8), 0, 0.1, 0.3, 0.6, 7, 1);
          }), false); // prettier-ignore
          break;
        case "cascade": {
          part.a = kit.mover(model((m) => {
            const c = new Chance(i + 1);
            // Water that has stopped in its fall: folds, bulges, a skirt at the foot.
            const rows = Array.from({ length: 30 }, (_, j) => {
              const y = (j / 29) * (h + 0.15);
              const skirt = 0.75 * exp(-y * 1.8);
              return Array.from({ length: 25 }, (__, q): V3 => {
                const a = (q / 24) * PI * 2;
                const r = 0.4 + skirt + 0.055 * sin(a * 5 + sin(y * 1.3) * 1.4) + 0.045 * sin(y * 4 + a * 2);
                return [w / 2 + sin(a) * r * (w * 0.5 + 0.35), y, -0.62 + cos(a) * r];
              });
            });
            m.round(s.ice).grid(rows);
            for (let y = 1.4; y < h; y += 1.1) fringe(m, s.iceBright, c, w / 2 - 0.65, w / 2 + 0.65, y, -0.22 + c.next() * 0.1, 1, 2.6);
          })); // prettier-ignore
          part.b = kit.mover(model((m) => {
            const strip = (q: number, z: number, wide: number): void => {
              const path = Array.from({ length: 12 }, (_, j): V3 => [q + 0.04 * sin(j * 1.9 + q * 7), h - (j / 11) * h, z + 0.05 * sin(j * 1.3)]);
              ribbon(m.round(s.through), path, (j) => [wide * (0.75 + 0.05 * j), 0, 0.02]);
            };
            for (let q = 0; q < 6; q++) strip(w * ((q + 0.5) / 6) - 0.0, -0.7 + 0.14 * (q % 3), 0.17);
          }), 1, false); // prettier-ignore
          break;
        }
        case "icicle":
          part.a = pick("icicle", () => model((m) => {
            lathe(m.round(s.iceBright), [[-1.02, 0], [-0.7, 0.045], [-0.35, 0.09], [-0.05, 0.16], [0.04, 0.24]], 9, (p) => p);
            for (const [a, c, l] of [[0.17, 0.05, 0.45], [-0.15, 0.1, 0.55], [0.05, -0.16, 0.4]] as const) lathe(m.round(s.ice), [[-l, 0], [-l * 0.4, 0.035], [0.04, 0.085]], 7, lift(a, 0, c));
          })); // prettier-ignore
          break;
        case "skate": {
          const l = spec.long;
          part.a = kit.mover(model((m) => {
            m.round(s.iron).pipe([[0, 0, 0], [0, -l + 0.55, 0]], 0.045, 7);
            if (spec.bell) {
              lathe(m.round(s.gold), [[0, 0.6], [0.05, 0.64], [0.12, 0.56], [0.4, 0.42], [0.85, 0.34], [1.05, 0.2], [1.1, 0]], 22, lift(0, -l, 0));
              for (const q of [0.2, 0.74]) lathe(m.round(s.copper), [[q, 0.3], [q, 0.55 - q * 0.22], [q + 0.05, 0.3]], 22, lift(0, -l, 0));
              lathe(m.round(s.iron), [[-0.12, 0], [-0.05, 0.12], [0.06, 0.1], [0.3, 0.03]], 10, lift(0, -l, 0));
              return;
            }
            m.flat(s.iron).box([0, -l + 0.5, 0], [0.42, 0.05, 0.05], 0.02);
            for (const k of [-1, 1]) m.round(s.iron).pipe([[k * 0.34, -l + 0.5, 0], [k * 0.3, -l + 0.22, 0]], 0.035, 6);
            // The blade of a skate, bent up in front, as long as a man's arm.
            const rows = Array.from({ length: 15 }, (_, j): V3[] => {
              const a = (j / 14) * 2 - 1;
              const y = -l + 0.02 + 0.2 * a * a + (j > 11 ? 0.05 * (j - 11) ** 1.6 : 0);
              const up = 0.24 * (1 - a * a * 0.4);
              return [[a * 0.62, y, 0], [a * 0.62, y + 0.08, 0.026], [a * 0.6, y + up, 0.022], [a * 0.6, y + up, -0.022], [a * 0.62, y + 0.08, -0.026], [a * 0.62, y, 0]];
            });
            m.flat(s.steel).grid(rows);
            m.flat(s.steel).grid(rows.map((r) => r.toReversed()));
          })); // prettier-ignore
          part.b = kit.mover(model((m) => {
            m.flat(s.iron).box([0, 0.1, 0], [0.3, 0.12, 0.24], 0.04);
            lathe(m.round(s.gold), [[-0.3, 0], [-0.3, 0.1], [0.3, 0.1], [0.3, 0]], 10, ([a, b, c]) => [a, c, b]);
          })); // prettier-ignore
          break;
        }
        case "piston":
          part.a = pick(`piston ${w} ${h}`, () => model((m) => {
            const mats = [s.iceBright, s.ice] as const;
            for (let q = 0; q < 5; q++) {
              const z = -1.7 + q * 0.62;
              lathe(m.round(mats[q % 2]!), [[0.42, 0.24], [0.6, 0.3], [h + 1.2, 0.3]], 12, lift(0.5, 0, z));
              lathe(m.round(s.gold), [[0, 0], [0, 0.05], [0.42, 0.25], [0.5, 0.33], [0.62, 0.33], [0.66, 0.3]], 12, lift(0.5, 0, z));
            }
            m.flat(s.gold).box([0.5, 0.86, -0.46], [0.36, 0.06, 1.62], 0.03);
            m.flat(s.gold).box([0.5, 2.4, -0.46], [0.35, 0.05, 1.6], 0.03);
          })); // prettier-ignore
          break;
        case "breath":
          part.a = kit.mover(model((m) => {
            // Mouths in the wall behind, from which it blows.
            for (let q = 0.5; q < w; q += 1.2) for (let y = 0.7; y < h; y += 1.2) {
              lathe(m.round(s.gold), [[-0.1, 0.18], [0.1, 0.24], [0.2, 0.34], [0.22, 0.3], [0.1, 0.18], [0.02, 0]], 12, ([a, b, c]) => [q + a, y + c, DEPTH + 0.4 + b]);
              m.flat(s.iceBright).box([q, y + 0.36, DEPTH + 0.5], [0.4, 0.05, 0.1], 0.03);
            }
            m.flat(s.woodDark).box([w / 2, h / 2, DEPTH + 0.2], [w / 2, h / 2, 0.14], 0.05);
          })); // prettier-ignore
          break;
        case "brazier":
          part.a = pick("brazier", () => model((m) => brazier(m, s)));
          this.lamps.push({ x: t.x + 0.5, y: t.y + 1.35, z: -0.5, colour: [15, 6.4, 1.8], range: 9, flicker: 0.2, always: true }); // prettier-ignore
          break;
        case "bird":
          part.a = pick("bird", () => model((m) => bird(m, s)), false);
          this.lamps.push({ x: t.x + 0.5, y: t.y + 0.6, z: 0.5, colour: [1.6, 2.6, 3.4], range: 3.4, flicker: 0, always: true }); // prettier-ignore
          break;
        case "guest":
        case "eskil": {
          const big = spec.kind === "eskil";
          if (!big) this.lamps.push({ x: t.x + 1.1, y: t.y + 1.9, z: 0.9, colour: [0.9, 2.2, 3.8], range: 4, flicker: 0, always: true }); // prettier-ignore
          part.a = pick(big ? "eskil" : "guest", () => model((m) => {
            const c = new Chance(big ? 31 : 7);
            const [r, high] = big ? [1.15, 4.4] : [0.62, 2.15];
            m.flat(s.through).grid([[0, r * 0.9], [high * 0.3, r], [high * 0.75, r * 0.86], [high, r * 0.3], [high * 1.03, 0]].map(([y, q], j) => Array.from({ length: 7 }, (_, k): V3 => {
              const a = (k / 7) * PI * 2 + j * 0.2;
              return [sin(a) * q!, y!, cos(a) * q! * 0.8];
            })), true);
            crystals(m, s.ice, c, 0, 0, big ? -0.9 : -0.5, high * 0.8, big ? 14 : 7, 0.55);
            crystals(m, s.iceBright, c, 0, 0, 0.2, high * 0.24, big ? 16 : 9, 1.25);
          })); // prettier-ignore
          break;
        }
        default:
      }
      if (part.a >= 0) this.parts.push(part);
    }
    // Water in its basins: thin sheets, light from below its surface.
    for (const [p, pool] of hall.pools.entries()) {
      const slot = kit.mover(model((m) => {
        const deep = 6;
        m.round(s.water).grid([0, 1].map((j) => Array.from({ length: 9 }, (_, i): V3 => [(i / 8) * pool.w, 0, j ? FRONT - 0.04 : DEPTH + 0.02])).toReversed());
        m.flat(s.water).grid([[[0, -deep, FRONT - 0.04], [pool.w, -deep, FRONT - 0.04]], [[0, 0, FRONT - 0.04], [pool.w, 0, FRONT - 0.04]]]);
        m.flat(s.foam).box([pool.w / 2, 0, FRONT - 0.02], [pool.w / 2, 0.016, 0.012]);
      }), 1, false); // prettier-ignore
      this.waters.push({ slot, pool: p, w: pool.w, x: pool.x });
    }
    this.shard = kit.mover(model((m) => {
      m.flat(s.iceBright).grid([[[0, 0.5, 0], [0, 0.5, 0], [0, 0.5, 0], [0, 0.5, 0]], [[-0.3, 0, 0.1], [0.1, -0.1, 0.22], [0.34, 0.05, -0.06], [0, 0, -0.2]], [[0.05, -0.45, 0], [0.05, -0.45, 0], [0.05, -0.45, 0], [0.05, -0.45, 0]]].toReversed() as unknown as V3[][], true);
    }), SHARDS); // prettier-ignore
    this.shards = Array.from({ length: SHARDS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0, size: 0, life: 0 })); // prettier-ignore
  }

  /** Ice that stands for a while; `clear`: as it is shortly before it goes. */
  private piece(m: Model, look: string, w: number, h: number, clear: boolean, i: number): void {
    const { s } = this;
    const c = new Chance(i * 7 + 3);
    const mat = clear ? s.through : look === "snow" ? s.snow : s.ice;
    const mid = (FRONT + DEPTH) / 2;
    const half = (FRONT - DEPTH) / 2;
    if (look === "snow") {
      drift(m, s.snow, c, -0.3, w + 0.3, 0, DEPTH, FRONT + 0.15, h * 1.03);
      // A heap: steep at its foot, round on top, and nowhere quite even.
      const up = (a: number, d: number): number => h * (1 - a ** 6) ** 0.5 * (1 - d ** 6) ** 0.5;
      const rows = Array.from({ length: 13 }, (_, j) => Array.from({ length: 19 }, (__, k): V3 => {
        const [d, a] = [(j / 12) * 2 - 1, (k / 18) * 2 - 1];
        const y = up(a, d);
        return [w / 2 + a * (w / 2 + 0.1 * (1 - y / h)), y + 0.05 * sin(k * 1.3 + j) * (y / h), mid + d * (half + 0.12)];
      })); // prettier-ignore
      m.round(s.snow).grid(rows.toReversed());
      return;
    }
    if (look === "wreck") {
      // Slabs that came down and lie across each other, their upper side level enough to walk on.
      for (let k = 0; k < 5; k++) m.flat(k % 2 ? s.ice : s.iceBright).box([w * ((k + 0.5) / 5), h * 0.5 - 0.02, mid + (c.next() - 0.5) * 1.6], [w / 6, h * 0.47, half * (0.5 + c.next() * 0.35)], 0.05, (c.next() - 0.5) * 0.5); // prettier-ignore
      m.flat(s.iceBright).box([w / 2, h - 0.07, mid], [w / 2, 0.06, half - 0.2], 0.03);
      crystals(m, s.ice, c, w * 0.2, h * 0.3, FRONT - 0.4, 0.5, 4, 1.2);
      crystals(m, s.ice, c, w * 0.8, h * 0.3, FRONT - 0.6, 0.5, 4, 1.2);
      return;
    }
    if (look === "column") {
      lathe(m.round(mat), [[0, 0.9], [h * 0.3, 0.62], [h * 0.7, 0.66], [h * 0.96, w * 0.5]], 14, lift(w / 2, 0, -0.6)); // prettier-ignore
      m.flat(mat).box([w / 2, h - 0.08, mid], [w / 2 - 0.02, 0.08, half - 0.4], 0.04);
      if (!clear) fringe(m, s.iceBright, c, 0.05, w - 0.05, h - 0.12, FRONT - 0.6, 0.8, 3);
      return;
    }
    if (look === "frame" || look === "bridge") {
      m.flat(mat).box([w / 2, h - 0.17, mid], [w / 2 - 0.01, 0.17, half - 0.05], 0.05);
      m.flat(s.iceBright).box([w / 2, h - 0.05, FRONT - 0.04], [w / 2 - 0.01, 0.045, 0.05], 0.02);
      if (!clear) fringe(m, s.iceBright, c, 0.05, w - 0.05, h - 0.3, FRONT - 0.2, look === "frame" ? 1.1 : 0.7, 3.2); // prettier-ignore
      return;
    }
    // A wall or a block: sheets of ice that have grown together.
    m.flat(mat).box([w / 2, h / 2, mid], [w / 2 - 0.05, h / 2 - 0.01, half - 0.12], 0.09);
    if (clear) return;
    m.flat(s.iceBright).box([w / 2, 0.12, mid], [w / 2 + 0.05, 0.12, half], 0.08);
    crystals(m, s.iceBright, c, w / 2, 0.05, FRONT - 0.2, min(1.4, h * 0.4), 8, 0.8);
    fringe(m, s.iceBright, c, 0, w, h, FRONT - 0.1, min(1.2, h * 0.4), 4);
  }

  /** A thing breaks into pieces. */
  burst(x: number, y: number, wide: number, high: number, count: number, wild = 1): void {
    for (let n = 0; n < count; n++) {
      const p = this.shards[this.next++ % SHARDS]!;
      const r = (): number => this.chance.next() - 0.5;
      p.x = x + r() * wide;
      p.y = y + r() * high;
      p.z = r() * 2 - 0.2;
      p.vx = r() * 4 * wild;
      p.vy = (this.chance.next() * 3 + 0.4) * wild;
      p.vz = (r() * 2 + 0.6) * wild;
      p.turn = r() * 6;
      p.spin = r() * 16;
      p.size = 0.14 + 0.3 * this.chance.next() ** 2;
      p.life = 1.6 + this.chance.next();
    }
  }

  update(dt: number, time: number): void {
    const { world, kit } = this;
    const { effects } = this.engine;
    const m = world.minute;
    const lerp = (rate: number): number => 1 - exp(-rate * dt);
    for (const part of this.parts) {
      const { i, t, a, b } = part;
      const { spec } = t;
      const pr = world.pr[i]!;
      switch (spec.kind) {
        case "ice": {
          const [from, to] = [spec.from ?? 0, spec.to ?? 99];
          const here = world.standsNow(i);
          if (!here) {
            kit.hide(a);
            if (b >= 0) kit.hide(b);
            part.v = 0;
            break;
          }
          // In its last minutes ice gets clear and thin.
          const old = max(clamp((m - to + 7) / 7), pr);
          const grown = from > 0 ? min(1, (part.v += dt * 3)) : 1;
          const thin = 1 - 0.13 * old - 0.5 * pr * pr;
          const x = t.x + (t.w * (1 - thin)) / 2;
          const wide = spec.look === "bridge" || spec.look === "frame" ? 1 : thin;
          const tall = spec.look === "bridge" || spec.look === "frame" ? 1 : 1 - 0.8 * pr * pr;
          const px = wide === 1 ? t.x : x;
          if (b < 0 || old < 0.45) {
            kit.put(a, px, t.y, 0, 0, 0, 0, wide, tall * grown, 1);
            if (b >= 0) kit.hide(b);
          } else {
            kit.put(b, px, t.y, 0, 0, 0, 0, wide, tall, 1);
            kit.hide(a);
          }
          if (old > 0.05 && spec.look !== "snow") effects.emit(2, t.x + this.chance.next() * t.w, t.y + t.h * 0.4, FRONT - 0.2, 0, -0.5, 0, old * dt * 2.4); // prettier-ignore
          break;
        }
        case "floor": {
          if (m >= spec.to || world.st[i] === 2) {
            kit.hide(a);
            break;
          }
          const shaking = world.st[i] === 1 ? 1 : 0;
          const old = clamp((m - spec.to + 8) / 8);
          kit.put(a, t.x + 0.5, t.y + 1 - shaking * 0.03 * (1 + sin(time * 71 + i)), 0, 0, shaking * 0.02 * sin(time * 57 + i), shaking * 0.03 * sin(time * 63), 1, 1 - old * 0.5, 1); // prettier-ignore
          if (shaking) effects.emit(2, t.x + 0.5, t.y + 0.8, 0.8, 0, -0.4, 0, dt * 26);
          break;
        }
        case "door": {
          const shut = world.standsNow(i);
          part.k += ((shut ? 0 : 1) - part.k) * lerp(3.4);
          // It swings to the back, about its hinge.
          kit.put(a, t.x + 0.5, t.y, DEPTH + 0.1, part.k * 1.35);
          const left = shut ? 1 - max(pr, clamp((m - spec.to + 6) / 6) * 0.7) : 0;
          if (left > 0.02)
            kit.put(b, t.x, t.y, 0.1, 0, 0, 0, 0.7 + 0.3 * left, 0.35 + 0.65 * left, 0.6 + 0.4 * left); // prettier-ignore
          else kit.hide(b);
          break;
        }
        case "gate": {
          const open = world.tm[i]! > 0 ? 1 : 0;
          // Up in half a second; its last second it trembles.
          part.k += (open - part.k) * lerp(open ? 7 : 16);
          const last = open && world.tm[i]! < 90 ? 0.03 * sin(time * 50) : 0;
          kit.put(a, t.x + 0.5, t.y + part.k * (t.h - 0.25) + last, 0);
          break;
        }
        case "plate": {
          part.k += ((world.st[i] ? 1 : 0) - part.k) * lerp(18);
          kit.put(a, t.x + 0.5, t.y - 0.055 * part.k, 0);
          if (b >= 0) {
            const left = spec.frozen === undefined || m >= spec.frozen ? 0 : 1 - pr;
            if (left > 0.02) kit.put(b, t.x + 0.5, t.y, 0, 0, 0, 0, 0.5 + left * 0.5, left, 1);
            else kit.hide(b);
          }
          break;
        }
        case "cascade": {
          const old = clamp((m - spec.to + 7) / 7);
          if (m < spec.to) {
            kit.put(a, t.x, t.y, 0, 0, 0, 0, 1, 1, 1 - old * 0.3);
            kit.hide(b);
            if (old > 0) effects.emit(2, t.x + this.chance.next() * t.w, t.y + this.chance.next() * t.h, 0, 0, -1, 0.1, old * dt * 12); // prettier-ignore
          } else {
            kit.hide(a);
            const s = 1 + 0.05 * sin(time * 9);
            kit.put(b, t.x + 0.02 * sin(time * 13), t.y, 0, 0, 0, 0, s, 1, 1);
            for (let n = 0; n < 3; n++) effects.emit(2, t.x + this.chance.next() * t.w, t.y + t.h * this.chance.next(), -0.3, 0, -5, 0.2, dt * 20); // prettier-ignore
            effects.emit(2, t.x + this.chance.next() * t.w, t.y + 0.1, 0, (this.chance.next() - 0.5) * 2, 1.6, 0.6, dt * 40); // prettier-ignore
            effects.emit(0, t.x + 0.5, t.y + 0.3, 0, 0, 0.3, 0.1, dt * 5);
          }
          break;
        }
        case "icicle": {
          const st = world.st[i]!;
          if (m >= spec.to || st === 3) {
            kit.hide(a);
            break;
          }
          const s = m < spec.from ? 0.6 : 1 - 0.35 * clamp((m - spec.to + 14) / 14);
          const shake = st === 1 ? 0.05 * sin(time * 90) : 0;
          const y = st === 2 ? world.icicleY(i) + 1 : t.y + 1;
          kit.put(a, t.x + 0.5 + shake, y, 0.05, 0, 0, shake, s, s, s);
          if (m > spec.from) effects.emit(2, t.x + 0.5, t.y - 0.05, 0, 0, -0.3, 0, dt * 0.6);
          break;
        }
        case "skate": {
          if (m >= (spec.to ?? 99)) {
            part.k = min(1, part.k + dt * 2);
            // Its chain has given way: it hangs aslant and still.
            kit.put(a, t.x + 0.5, t.y + 1, -0.9, 0, 0, 0.9 * part.k);
          } else {
            const angle = this.angle(i);
            kit.put(a, t.x + 0.5, t.y + 1, 0, 0, 0, angle);
          }
          kit.put(b, t.x + 0.5, t.y + 1, 0);
          break;
        }
        case "piston": {
          const st = world.st[i]!;
          const want = st === 2 ? 0 : t.h - 0.45 - (st === 1 ? 0.3 : 0);
          part.k += (want - part.k) * lerp(st === 2 ? 60 : 6);
          kit.put(
            a,
            t.x,
            t.y + part.k + (st === 1 ? 0.03 * sin(time * 80) : 0),
            0,
            0,
            0,
            0,
            1,
            1,
            1,
          );
          break;
        }
        case "breath": {
          kit.put(a, t.x, t.y, 0);
          const works = m < (spec.to ?? 99) && pr < 1;
          if (world.st[i] === 1) {
            const push = (spec.push ?? 0) * 1.6;
            for (let n = 0; n < 4; n++) effects.emit(0, t.x + this.chance.next() * t.w, t.y + 0.3 + this.chance.next() * (t.h - 0.4), DEPTH + 0.8, push, 0.1, 4.2, dt * 16); // prettier-ignore
          } else if (works) effects.emit(0, t.x + this.chance.next() * t.w, t.y + 0.5, DEPTH + 0.6, 0, 0.1, 0.4, dt * 2); // prettier-ignore
          break;
        }
        case "brazier":
          kit.put(a, t.x + 0.5, t.y, -0.95);
          effects.emit(1, t.x + 0.5, t.y + 0.95, -0.95, 0, 1.2, 0, dt * (world.st[i] ? 26 : 5));
          break;
        case "bird": {
          const got = (world.run.birds & (1 << spec.id)) !== 0;
          part.k = got ? part.k + dt : 0;
          if (part.k > 2.2) {
            kit.hide(a);
            break;
          }
          // Whoever is found flies off.
          const k = part.k;
          const flap = got ? sin(k * 30) * 0.3 : 0.05 * sin(time * 2 + i);
          kit.put(a, t.x + 0.5 + k * k * 1.4, t.y + 0.25 + 0.06 * sin(time * 1.7 + i) + k * k * 1.5, 0.15 - k, 0.5 + 0.3 * sin(time * 0.8) + k, -0.2 * k, flap); // prettier-ignore
          if (got)
            effects.emit(
              1,
              t.x + 0.5 + k * k * 1.4,
              t.y + 0.4 + k * k * 1.5,
              0,
              0,
              0.3,
              0,
              dt * 30,
            );
          break;
        }
        case "guest":
        case "eskil": {
          const done = spec.kind === "guest" ? (world.run.guests & (1 << spec.who)) !== 0 : world.left === i; // prettier-ignore
          part.k += ((done ? 1 : 0) - part.k) * lerp(done ? 2.2 : 9);
          const left = (1 - part.k) * (1 - 0.25 * pr);
          if (left < 0.03) kit.hide(a);
          else kit.put(a, t.x + (spec.kind === "eskil" ? 1 : 0.5), t.y - 0.02, -0.75, 0, 0, 0, 0.5 + left * 0.5, left, 0.5 + left * 0.5); // prettier-ignore
          if (pr > 0 && left > 0.03) effects.emit(0, t.x + 0.5, t.y + 1.4, 0, 0, 0.6, 0.2, dt * 8);
          break;
        }
        default:
      }
    }
    for (const w of this.waters) {
      const p = world.hall.pools[w.pool]!;
      const y = world.level[w.pool] ?? levelOf(p, m);
      // An empty basin shows no water.
      if (y <= p.y + 0.08) kit.hide(w.slot);
      else kit.put(w.slot, w.x, y + 0.015 * sin(time * 1.6), 0, 0, 0, 0.0016 * sin(time * 1.1));
    }
    for (let n = 0; n < SHARDS; n++) {
      const p = this.shards[n]!;
      if (p.life <= 0) {
        kit.hide(this.shard + n);
        continue;
      }
      p.life -= dt;
      p.vy -= 13 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      // Pieces rest on what they fall on.
      if (
        p.vy < 0 &&
        world.cell(Math.floor(p.x), Math.floor(p.y - 0.05)) &&
        p.z < FRONT &&
        p.z > DEPTH
      ) {
        p.vy *= -0.28;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.spin *= 0.5;
        p.y = Math.floor(p.y - 0.05) + 1.06;
      }
      p.turn += p.spin * dt;
      const size = p.size * min(1, p.life * 2);
      kit.put(this.shard + n, p.x, p.y, p.z, p.turn, p.turn * 0.7, p.turn * 0.4, size);
    }
  }
  /** How far a skate hangs out, radians. */
  private angle(i: number): number {
    return this.world.swing(i) * 1.05;
  }
  static readonly hz = HZ;
}
/** Blown glass, as long as a hand. */
function bird(m: Model, s: Stuff): void {
  const g = m.round(s.pearl);
  lathe(g, [[-0.2, 0.012], [-0.1, 0.05], [0.02, 0.1], [0.12, 0.085], [0.18, 0.05], [0.2, 0]], 14, ([a, b, c]) => [a, 0.16 + c * 0.95 + b * 0.25, b]); // prettier-ignore
  lathe(
    g,
    [
      [-0.06, 0],
      [-0.03, 0.05],
      [0.02, 0.058],
      [0.06, 0.03],
      [0.07, 0],
    ],
    12,
    lift(0, 0.3, 0.16),
  );
  lathe(
    m.round(s.gold),
    [
      [0, 0.018],
      [0.07, 0],
    ],
    6,
    ([a, b, c]) => [a, 0.3 + c, 0.21 + b],
  );
  for (const k of [-1, 1]) ribbon(m.round(s.leaf), [[k * 0.07, 0.2, 0.06], [k * 0.22, 0.3, -0.02], [k * 0.36, 0.34, -0.14]], (i) => [0.01, 0, 0.09 - i * 0.034]); // prettier-ignore
  ribbon(
    m.round(s.leaf),
    [
      [0, 0.1, -0.16],
      [0, 0.07, -0.3],
      [0, 0.1, -0.42],
    ],
    (i) => [0.03 + i * 0.03, 0, 0],
  );
  void cos;
}
