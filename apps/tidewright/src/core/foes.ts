/** What comes out of the water at night. Light, walls, bells and dawn send it back. */
import { B, STOPS, T } from "./blocks";
import { around, cellOf, columnAt, COLUMNS, HIGH, inside, SEA, STEP, yOf } from "./grid";
import { HZ } from "./tide";
import type { World } from "./world";

export const Foe = { nipper: 0, drifter: 1, siltback: 2 } as const;
export const FOES = [
  { name: "Nipper", life: 2, speed: 2.1, wide: 0.42, high: 0.55, bite: 1 },
  { name: "Drifter", life: 1, speed: 1.1, wide: 0.45, high: 0.8, bite: 2 },
  { name: "Siltback", life: 6, speed: 0.8, wide: 0.85, high: 1, bite: 2 },
] as const;
export const MOST_FOES = 12;

export interface Creature {
  kind: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  life: number;
  /** Steps until it bites again. */
  rest: number;
  /** Steps that it still runs away. */
  fear: number;
  /** Steps that it has been there. */
  age: number;
  /** 0 nobody. */
  alive: boolean;
  vx: number;
  vz: number;
}

export class Foes {
  readonly all: Creature[] = Array.from({ length: MOST_FOES }, () => ({ kind: 0, x: 0, y: 0, z: 0, yaw: 0, life: 0, rest: 0, fear: 0, age: 0, alive: false, vx: 0, vz: 0 })); // prettier-ignore
  constructor(private readonly world: World) {}

  at(x: number, y: number, z: number): number {
    for (let i = 0; i < this.all.length; i++) {
      const f = this.all[i]!;
      if (!f.alive) continue;
      const kind = FOES[f.kind]!;
      if (y > f.y - 0.1 && y < f.y + kind.high && (x - f.x) ** 2 + (z - f.z) ** 2 < kind.wide ** 2)
        return i;
    }
    return -1;
  }
  near(x: number, z: number, radius: number): boolean {
    return this.all.some((f) => f.alive && (f.x - x) ** 2 + (f.z - z) ** 2 < radius * radius);
  }
  strike(i: number, n: number): void {
    const f = this.all[i]!;
    const { world } = this;
    f.life -= n;
    const d = Math.hypot(f.x - world.x, f.z - world.z) || 1;
    const push = f.kind === Foe.siltback ? 1.5 : 4 + n * 2;
    f.vx = ((f.x - world.x) / d) * push;
    f.vz = ((f.z - world.z) / d) * push;
    f.fear = 50 * n;
    world.say("hit", f.x, f.y + 0.3, f.z, f.kind);
    if (f.life > 0) return;
    f.alive = false;
    world.say("gone", f.x, f.y + 0.3, f.z, f.kind);
    if (f.kind === Foe.drifter) world.give("jelly");
    else world.give("shell", f.kind === Foe.nipper ? 1 : 5);
  }
  scare(x: number, z: number, radius: number): void {
    for (const f of this.all)
      if (f.alive && (f.x - x) ** 2 + (f.z - z) ** 2 < radius * radius) f.fear = 14 * HZ;
  }

  step(): void {
    const { world } = this;
    const { night, mode, day, chance } = world;
    if (mode === "quiet" || mode === "free") return;
    if (night > 0.7 && world.tick % 60 === 0) {
      const great = world.isGreat;
      const most = Math.min(MOST_FOES, great ? 12 : 2 + Math.floor(day * 0.7));
      const there = this.all.reduce((n, f) => n + Number(f.alive), 0);
      if (there < most && chance.next() < (great ? 0.4 : 0.16)) this.come();
    }
    for (const f of this.all) if (f.alive) this.live(f);
  }
  /** One more rises out of the water, not where one stands and not in the light. */
  private come(): void {
    const { world } = this;
    const { chance } = world;
    const f = this.all.find((g) => !g.alive);
    if (!f) return;
    for (let i = 0; i < 12; i++) {
      const a = chance.next() * 6.283;
      const d = 12 + chance.next() * 14;
      const [x, z] = [world.x + Math.sin(a) * d, world.z + Math.cos(a) * d];
      const c = columnAt(x, z);
      if (!inside(c)) continue;
      const y = world.topOf(c);
      const deep = world.water.surface(c, y) - y;
      if (deep < 0.5 || deep > 5 || world.isLit(x, yOf(y), z, 2)) continue;
      const luck = chance.next();
      f.kind = luck < 0.3 ? Foe.drifter : luck > 0.88 && world.day >= 4 ? Foe.siltback : Foe.nipper;
      Object.assign(f, { x, z, y: yOf(y), yaw: a, life: FOES[f.kind]!.life, rest: 60, fear: 0, age: 0, alive: true, vx: 0, vz: 0 }); // prettier-ignore
      return;
    }
  }
  private live(f: Creature): void {
    const { world } = this;
    const kind = FOES[f.kind]!;
    f.age++;
    if (f.rest > 0) f.rest--;
    if (f.fear > 0) f.fear--;
    const dx = world.x - f.x;
    const dz = world.z - f.z;
    const away = Math.hypot(dx, dz) || 1;
    if ((world.night < 0.3 && f.age > 120) || away > 45) {
      // Dawn: back into the water.
      f.alive = false;
      world.say("gone", f.x, f.y, f.z, -1 - f.kind);
      return;
    }
    const lit = world.isLit(f.x, f.y, f.z);
    if (lit && f.fear < 30) f.fear = 30;
    const flees = f.fear > 0;
    // A lit place is as good as a wall: they wait at its edge.
    const seen = away < 17 && !world.asleep;
    let [wx, wz] = [0, 0];
    if (flees) [wx, wz] = [-dx / away, -dz / away];
    else if (seen) [wx, wz] = [dx / away, dz / away];
    else [wx, wz] = [Math.sin(f.yaw + Math.sin(f.age * 0.01) * 0.02), Math.cos(f.yaw)];
    const speed = kind.speed * (flees ? 1.5 : seen ? 1 : 0.4);
    f.vx += (wx * speed - f.vx) * 0.08;
    f.vz += (wz * speed - f.vz) * 0.08;
    if (Math.abs(wx) + Math.abs(wz) > 0.1) f.yaw = Math.atan2(f.vx, f.vz);
    const nx = f.x + f.vx / HZ;
    const nz = f.z + f.vz / HZ;
    if (f.kind === Foe.drifter) this.drift(f, nx, nz, flees);
    else this.crawl(f, nx, nz, flees);
    // Whoever stands near gets bitten, after a moment to step back.
    const close = Math.hypot(world.x - f.x, world.z - f.z);
    const level = f.y < world.y + 1.7 && f.y + kind.high > world.y - 0.2;
    if (close < kind.wide + 0.55 && level && f.rest === 0 && !flees) {
      f.rest = 100;
      if (world.hurt(kind.bite)) {
        world.say(f.kind === Foe.drifter ? "sting" : "hit", f.x, f.y + 0.4, f.z, 9);
        const push = 5 / (close || 1);
        world.vx += (world.x - f.x) * push;
        world.vz += (world.z - f.z) * push;
      }
      f.fear = 45;
    }
    if (f.kind === Foe.siltback && f.age % 200 === 0 && !flees) this.shove(f);
  }
  /** Over the ground: a step up at most, and not into the light. */
  private crawl(f: Creature, x: number, z: number, flees: boolean): void {
    const { world } = this;
    const to = columnAt(x, z);
    const feet = Math.round(f.y / STEP) + SEA;
    const top = world.topOf(to, Math.min(HIGH - 1, feet + 1));
    const o = cellOf(to, top);
    const wall = top > feet + 1 || STOPS[world.blocks[o]!] || STOPS[world.blocks[o + 1]!] || world.thing[to] === T.pine || world.thing[to] === T.oak; // prettier-ignore
    if (wall || top < feet - 4 || !inside(to) || (!flees && world.isLit(x, yOf(top), z))) {
      // Along the wall.
      const turn = f.age % 240 < 120 ? 1 : -1;
      [f.vx, f.vz] = [f.vz * 0.6 * turn, -f.vx * 0.6 * turn];
      return;
    }
    f.x = x;
    f.z = z;
    f.y += (yOf(top) - f.y) * 0.2;
  }
  /** Over the water, a hand above it. */
  private drift(f: Creature, x: number, z: number, flees: boolean): void {
    const { world } = this;
    const to = columnAt(x, z);
    if (to < 0 || to >= COLUMNS || !inside(to)) return;
    const y = world.topOf(to);
    const surface = world.water.surface(to, y);
    // A little way over the shore it goes, no further.
    const wet = surface > y + 0.1 || around(to).some((o) => world.water.isWet(cellOf(to + o, world.topOf(to + o)))); // prettier-ignore
    if (!wet || y > world.water.level + 1 || (!flees && world.isLit(x, yOf(y), z))) {
      f.vx *= -0.5;
      f.vz *= -0.5;
      return;
    }
    f.x = x;
    f.z = z;
    f.y += (yOf(surface) + 0.55 + 0.18 * Math.sin(f.age * 0.03) - f.y) * 0.05;
  }
  /** The heavy one pushes loose ground away. */
  private shove(f: Creature): void {
    const { world } = this;
    const c = columnAt(f.x, f.z);
    const y = Math.round(f.y / STEP) + SEA;
    for (const o of around(c))
      for (const h of [y, y + 1]) {
        const cell = cellOf(c + o, h);
        if (world.loose.has(cell) && world.blocks[cell] !== B.air) return world.washAway(cell);
      }
  }
}
