/** A computer player. It sees what a player sees: who winds up, when the bell will strike, and what lies on the floor. */
import { Chance } from "./chance";
import type { Foe } from "./foe";
import { Field } from "./ground";
import { DOORS, LIFTS, MOULDS } from "./map";
import { cast, mostBreath, mostLife, pour, raise, recast } from "./progress";
import { HEADS, SWINGS, TONES } from "./tuning";
import { Button, turnBetween, type World } from "./world";

export interface Skill {
  /** Ticks until it understands what a foe begins. */
  delay: number;
  /** Ticks by which it is off, more or less. */
  shaky: number;
  /** How often it does nothing about a blow, of 1. */
  dreams: number;
  /** How often it strikes when it should wait. */
  greedy: number;
}
export const SKILLS = {
  good: { delay: 14, shaky: 2, dreams: 0.04, greedy: 0.1 },
  fair: { delay: 18, shaky: 4, dreams: 0.12, greedy: 0.25 },
  clumsy: { delay: 24, shaky: 12, dreams: 0.4, greedy: 0.7 },
} as const satisfies Record<string, Skill>;

const { max, hypot, atan2, abs } = Math;

export class Pilot {
  private readonly chance: Chance;
  private readonly field: Field;
  /** By foe: which blow it has judged, and how. */
  private readonly seen = new Map<
    Foe,
    { blow: number; off: number; dream: boolean; done: boolean }
  >();
  private press = 0;
  private hold = 0;
  private wait = 0;
  private aimed = -999;
  private readonly to: [number, number] = [0, 0];
  private readonly way: [number, number] = [0, 0];
  private stuck = 0;
  private lastX = 0;
  private lastZ = 0;

  constructor(
    private readonly world: World,
    private readonly skill: Skill,
    seed = 1,
  ) {
    this.chance = new Chance(seed);
    this.field = new Field(world.ground, 0.45);
  }

  private walk(x: number, z: number): void {
    const far = hypot(x, z) || 1;
    this.world.input.x = x / far;
    this.world.input.z = z / far;
  }
  private push(button: number): void {
    // A press is a change: one tick up, then down.
    this.press = button;
  }
  /** Sets the input for the next step. */
  think(goal: { x: number; z: number } | null = null): void {
    const { world } = this;
    const { input } = world;
    input.x = input.z = 0;
    input.buttons = this.hold;
    input.buttons |= this.press;
    this.press = 0;
    this.steer(goal);
  }
  private steer(goal: { x: number; z: number } | null): void {
    const { world } = this;
    if (world.act === "fallen") return;
    const foe = this.target();
    if (this.wait > 0) this.wait--;
    if (foe) {
      world.input.view = atan2(foe.x - world.x, foe.z - world.z);
      this.fight(foe, goal);
    } else if (goal) {
      this.hold = 0;
      this.go(goal.x, goal.z);
    }
  }
  private target(): Foe | null {
    const { world } = this;
    let best: Foe | null = null;
    let least = Infinity;
    for (const f of world.foes) {
      if (!f.awake || abs(f.y - world.y) > 2.2) continue;
      const far = hypot(f.x - world.x, f.z - world.z);
      if (far > (f.boss ? 60 : 13) || (!f.boss && !world.clearTo(f.x, f.z))) continue;
      const worth =
        far + (f.doing === "hushed" ? -4 : 0) + (f.kind === "precentor" ? -2 : 0) + f.life * 0.004;
      if (worth < least) [best, least] = [f, worth];
    }
    return best;
  }
  private judge(f: Foe): { off: number; dream: boolean; done: boolean } {
    let s = this.seen.get(f);
    // A blow is new when its bell has begun again.
    if (!s || s.blow !== f.blow || f.t < 2) {
      const off = (this.chance.next() + this.chance.next() - 1) * this.skill.shaky;
      s = { blow: f.blow, off, dream: this.chance.next() < this.skill.dreams, done: false };
      this.seen.set(f, s);
    }
    return s;
  }
  /** Deals with what is coming. True when it has. */
  private guard(): boolean {
    const { world, skill } = this;
    const busy =
      world.act === "swing" && world.t < world.swing.wind + world.swing.hits + world.swing.free;
    for (const f of world.foes) {
      if (f.doing !== "wind" || f.under > 0.5) continue;
      const s = this.judge(f);
      const now = f.now!;
      if (s.dream || f.t / f.pace < skill.delay * (f.beat > 1 ? 0.3 : 1)) continue;
      const far = hypot(f.x - world.x, f.z - world.z) - f.row.size;
      const { left } = f;
      if (now.shape === "guard") continue;
      if (now.shape !== "arc" && now.shape !== "slam") continue;
      const reach = now.reach + (now.shape === "slam" ? now.wide : 0) + (now.dash ?? 0) + 0.6;
      if (far > reach) continue;
      if (now.cracked) {
        if (left < 26 && far < reach - 0.4 && left > 5) this.walk(world.x - f.x, world.z - f.z);
        if (!busy && !s.done && left <= 4 + s.off) {
          s.done = true;
          this.walk(world.x - f.x, world.z - f.z);
          this.push(Button.dodge);
        }
        if (left < 34) return true;
        continue;
      }
      if (!s.done && !busy && left <= 5 + world.ear * 0.55 + s.off) {
        s.done = true;
        // Out of breath for a tap one can still get away.
        if (world.breath > 4) this.push(Button.tap);
        else this.push(Button.dodge);
        return true;
      }
      if (left < 30) return true;
    }
    for (const w of world.waves) {
      if (!w.on || w.met) continue;
      const far = hypot(world.x - w.x, world.z - w.z);
      const ticks = (far - w.r - 0.5) / w.speed;
      if (ticks > 0 && ticks < 4 && !busy && this.chance.next() > skill.dreams) {
        this.walk(w.x - world.x, w.z - world.z);
        this.push(Button.dodge);
        return true;
      }
      if (ticks > 0 && ticks < 26) return true;
    }
    for (const s of world.shots) {
      if (!s.on || s.back) continue;
      const [dx, dz] = [world.x - s.x, world.z - s.z];
      const far = hypot(dx, dz);
      if (far > 4 || s.vx * dx + s.vz * dz < 0) continue;
      if (far < 2.5 && !busy && world.act !== "swing" && this.chance.next() > skill.dreams)
        this.push(Button.tap);
      return true;
    }
    let out = false;
    for (const m of world.marks) {
      if (!m.on) continue;
      const left = m.toll - m.t;
      if (left > 50) continue;
      const [dx, dz] = [world.x - m.x, world.z - m.z];
      const within =
        m.r > 0 ? hypot(dx, dz) < m.r + 0.5 : abs(dx) < m.hx + 0.3 && abs(dz) < m.hz + 0.3;
      if (!within) continue;
      out = true;
      if (m.r > 0) this.walk(dx || 0.1, dz);
      else if (m.hx < m.hz) this.walk(dx || 0.1, 0);
      else this.walk(0, dz || 0.1);
      if (left < 4 && !busy && this.chance.next() > skill.dreams) this.push(Button.dodge);
      break;
    }
    return out;
  }
  private fight(foe: Foe, goal: { x: number; z: number } | null): void {
    const { world, skill } = this;
    const { p } = world;
    if (this.guard()) {
      this.hold = 0;
      return;
    }
    const [dx, dz] = [foe.x - world.x, foe.z - world.z];
    const far = hypot(dx, dz) - foe.row.size;
    const life = world.life / mostLife(p);
    const calm = foe.doing === "hushed" || foe.doing === "reel" || (foe.doing === "rest" && !foe.now?.follow) || foe.under > 0.5; // prettier-ignore
    if (
      life < 0.5 &&
      world.draughts > 0 &&
      (calm || far > 6 || life < 0.25) &&
      world.act === "free"
    ) {
      this.push(Button.drink);
      return;
    }
    if (world.act === "swing" && this.hold) {
      // A charged blow is let go in time.
      const rest = foe.long - foe.t;
      if (world.charge >= 1 || rest < 22 || foe.doing !== "hushed") this.hold = 0;
      return;
    }
    if (foe.under > 0.5) {
      // Nothing to strike at: to the middle, and catch one's breath.
      const [mx, mz] = goal ? [goal.x - world.x, goal.z - world.z] : [0, 0];
      if (hypot(mx, mz) > 2) this.walk(mx, mz);
      return;
    }
    if (
      foe.now?.shape === "guard" &&
      foe.doing === "wind" &&
      this.chance.next() > skill.greedy * 0.2
    )
      return;
    const reach = SWINGS.light.reach + HEADS[p.head].reach - 0.25;
    if (far > reach) {
      if (far > 7 && !world.clearTo(foe.x, foe.z, 0.4)) this.go(foe.x, foe.z);
      else this.walk(dx, dz);
      if (far > 5 && world.breath > 50) world.input.buttons |= Button.run;
      return;
    }
    if (abs(turnBetween(world.yaw, atan2(dx, dz))) > 0.5) this.walk(dx, dz);
    if (world.act === "drink" || world.act === "hurt" || this.wait > 0) return;
    if (foe.doing === "hushed") {
      const rest = foe.long - foe.t;
      if (rest > 34 && world.breath > 25) {
        this.push(Button.heavy);
        if (rest > 60) this.hold = Button.heavy;
        this.wait = 20;
      } else if (world.breath > 15) this.press1(Button.light, 12);
      return;
    }
    const tone = p.hung.findIndex((t) => t && (t === "drone" ? world.ward === 0 : t === "echo" ? world.echo === 0 && calm : t === "peal" && !foe.boss) && world.notes >= TONES[t].notes); // prettier-ignore
    if (tone >= 0 && world.act === "free")
      return this.press1(tone ? Button.tone2 : Button.tone1, 30);
    // Enough breath stays for the answer.
    const spare = world.breath > (mostBreath(p) * 0.3 + 10) * (1 - skill.greedy * 0.7);
    const now = foe.now;
    const left = foe.doing === "rest" ? (now?.follow ? 0 : (now?.rest ?? 0) - foe.t) : foe.doing === "reel" ? foe.long - foe.t : foe.cool; // prettier-ignore
    if (spare && (left > 22 || foe.kind === "choirling" || this.chance.next() < skill.greedy * 0.08)) this.press1(Button.light, 10); // prettier-ignore
  }
  private press1(button: number, wait: number): void {
    this.push(button);
    this.wait = wait;
  }
  /** Finds its way through the city, and does with doors and lifts what one does. */
  private go(x: number, z: number): void {
    const { world, field, to } = this;
    if (to[0] !== x || to[1] !== z || world.tick - this.aimed > 240) {
      this.aimed = world.tick;
      to[0] = x;
      to[1] = z;
      // Whatever one could open counts as open.
      field.aim(x, z, (d) => {
        const door = DOORS[d]!;
        if (door.kind === "gate") return !this.rides(door.lift!);
        if (door.kind === "note") return !door.needs!.every((b) => world.p.stilled.includes(b));
        if (door.kind === "hollow") return !world.p.opened.includes(door.id);
        if (door.kind === "latch") return !world.p.opened.includes(door.id) && !this.inner(door.id);
        return world.open[d]! < 0.5;
      });
    }
    const { near } = world;
    if (near && !near.no && world.act === "free" && this.wait === 0) {
      if (near.kind === "door" || near.kind === "lever") return this.press1(Button.use, 30);
      if (near.kind === "lift" && this.lifted(near.id)) return this.press1(Button.use, 60);
    }
    if (!field.way(world.x, world.z, this.way)) {
      // The last steps.
      if (hypot(x - world.x, z - world.z) > 0.4) this.walk(x - world.x, z - world.z);
      return;
    }
    this.walk(this.way[0], this.way[1]);
    if (world.breath > 40) world.input.buttons |= Button.run;
    // On a lift that moves one waits.
    if (hypot(world.x - this.lastX, world.z - this.lastZ) < 0.01) {
      if (++this.stuck > 90) {
        this.walk(this.chance.next() - 0.5, this.chance.next() - 0.5);
        if (this.stuck > 110) this.stuck = 0;
      }
    } else this.stuck = max(0, this.stuck - 1);
    this.lastX = world.x;
    this.lastZ = world.z;
  }
  private rides(id: string): boolean {
    const i = LIFTS.findIndex((l) => l.id === id);
    const l = LIFTS[i]!;
    const [low, high] = l.ends;
    const here = abs(this.world.y - low) < abs(this.world.y - high) ? 0 : 1;
    return this.world.lifts[i]!.woken || l.at === here;
  }
  /** Whether one has come to that side of a latch from which it opens. */
  private inner(id: string): boolean {
    const d = DOORS.find((o) => o.id === id)!;
    const { x, z } = this.world;
    if (hypot(x - d.box[0], z - d.box[1]) > 30) return false;
    return d.side === "n" ? z < d.box[1] : d.side === "s" ? z > d.box[3] : d.side === "w" ? x < d.box[0] : x > d.box[2]; // prettier-ignore
  }
  /** Is the way on at the other end of this lift? */
  private lifted(id: string): boolean {
    const i = LIFTS.findIndex((l) => l.id === id);
    const { ends } = LIFTS[i]!;
    const s = this.world.lifts[i]!;
    if (s.y !== ends[s.to]) return false;
    return this.wantsEnd !== null && this.wantsEnd !== s.to;
  }
  /** The end of the next lift that one wants to get to; the journey says so. */
  wantsEnd: 0 | 1 | null = null;
}

/** Spends the bronze as somebody would who means to get on. */
export function spend(world: World): void {
  const { p } = world;
  pour(p, "clapper");
  cast(p, "drone");
  if (p.descent > 1) cast(p, "echo");
  for (let guard = 0; guard < 60; guard++) {
    const { body, arm, lungs, ear } = p.stats;
    const next = arm <= body ? "arm" : lungs * 2 < body ? "lungs" : ear * 3 < body ? "ear" : "body";
    if (p.stats.arm >= 5 && recast(p, p.head)) continue;
    if (!raise(p, next)) break;
  }
}

export type Leg =
  | { to: readonly [number, number]; near?: number }
  | { use: string; at: readonly [number, number] }
  | { ride: string; end: 0 | 1 }
  | { boss: string; at: readonly [number, number] }
  | { rest: string; at: readonly [number, number] }
  | { smash: string; at: readonly [number, number] };

/** Through the whole city, once. */
export const JOURNEY: readonly Leg[] = [
  { use: "lane", at: [-2.6, -13] },
  { use: "quay-phial", at: [15.6, -55.6] },
  { use: "terrace", at: [42, -26] },
  { use: "back", at: [35.8, -23.4] },
  { use: "wren", at: [26.4, -1.2] },
  { rest: "stairfoot", at: [1.8, 1.6] },
  { boss: "osmund", at: [-3.5, -78] },
  { rest: "yard", at: [-3.5, -70] },
  { rest: "sluice", at: [-58, -48.4] },
  { use: "sluice-phial", at: [-44, -90] },
  { rest: "sluice", at: [-58, -48.4] },
  { ride: "hoist", end: 1 },
  { use: "ropewalk", at: [-13, 2.6] },
  { rest: "stairfoot", at: [1.8, 1.6] },
  { ride: "hoist", end: 0 },
  { rest: "sluice", at: [-58, -48.4] },
  { boss: "merrow", at: [-108, -74] },
  { rest: "sluice", at: [-58, -48.4] },
  { rest: "yard", at: [-3.5, -70] },
  { rest: "lodge", at: [70.6, -50.6] },
  { smash: "shell", at: [80.6, -82.2] },
  { use: "garth-phial", at: [94, -78] },
  { use: "shell", at: [94.4, -87] },
  { rest: "lodge", at: [70.6, -50.6] },
  { boss: "prime", at: [92, -118] },
  { rest: "lodge", at: [70.6, -50.6] },
  { rest: "yard", at: [-3.5, -70] },
  { rest: "font", at: [-30, -121] },
  { use: "nave-phial", at: [10, -166] },
  { rest: "font", at: [-30, -121] },
  { boss: "cantor", at: [-3.5, -192] },
  { rest: "font", at: [-30, -121] },
  { ride: "crown-lift", end: 1 },
  { rest: "ringing", at: [42.5, -186] },
  { boss: "ashlar", at: [36, -256] },
  { use: "end", at: [36, -256] },
];

/** Plays a journey leg by leg. One `step` is one tick. */
export class Traveller {
  readonly pilot: Pilot;
  leg = 0;
  private pause = 0;
  constructor(
    readonly world: World,
    skill: Skill,
    seed = 1,
    private readonly legs: readonly Leg[] = JOURNEY,
  ) {
    this.pilot = new Pilot(world, skill, seed);
  }
  get done(): boolean {
    return this.leg >= this.legs.length;
  }
  /** Sets the input for the next step; sits down, buys and gets up by itself. */
  think(): void {
    const { world, pilot } = this;
    const { p } = world;
    const leg = this.legs[this.leg];
    if (!leg) return;
    if (world.resting) {
      spend(world);
      world.rise();
      if ("rest" in leg && leg.rest === p.cradle) this.leg++;
      return;
    }
    if (this.pause > 0) {
      this.pause--;
      world.input.buttons = 0;
      return;
    }
    if ("ride" in leg) {
      const i = LIFTS.findIndex((l) => l.id === leg.ride);
      const l = LIFTS[i]!;
      const s = world.lifts[i]!;
      pilot.wantsEnd = leg.end;
      const [low, high] = l.levers;
      if (
        abs(world.y - l.ends[leg.end]) < 0.1 &&
        s.to === leg.end &&
        world.ground.regionAt(world.x, world.z)?.id !== l.id &&
        hypot(world.x - (leg.end ? high : low)[0], world.z - (leg.end ? high : low)[1]) < 3
      ) {
        // prettier-ignore
        pilot.wantsEnd = null;
        this.leg++;
        return;
      }
      const there = abs(world.y - l.ends[leg.end]) < 0.1;
      const here = leg.end ? low : high;
      const gone = s.to === leg.end && !there;
      const on = world.ground.regionAt(world.x, world.z)?.id === l.id;
      if (there) pilot.think({ x: (leg.end ? high : low)[0], z: (leg.end ? high : low)[1] });
      else if (on) pilot.think(middle(l.id));
      else if (gone) pilot.think({ x: here[0], z: here[1] });
      else pilot.think(middle(l.id));
      return;
    }
    pilot.wantsEnd = null;
    const [x, z] = "to" in leg ? leg.to : leg.at;
    const far = hypot(x - world.x, z - world.z);
    if ("boss" in leg) {
      if (p.stilled.includes(leg.boss)) {
        this.leg++;
        return;
      }
      pilot.think({ x, z });
      return;
    }
    if ("smash" in leg) {
      if (p.opened.includes(leg.smash)) {
        this.leg++;
        return;
      }
      pilot.think({ x, z });
      if (far < 1 && world.act === "free") {
        world.input.x = 1;
        world.input.buttons = world.tick % 12 < 2 ? Button.heavy : 0;
      }
      return;
    }
    pilot.think({ x, z });
    const id = "use" in leg ? leg.use : "rest" in leg ? leg.rest : "";
    const has = "use" in leg && (MOULDS.some((m) => m.id === id) ? p.taken.includes(id) : p.names.includes(id) || p.opened.includes(id)); // prettier-ignore
    if (has || ("to" in leg && far < (leg.near ?? 1))) {
      this.leg++;
      return;
    }
    if (world.near && (world.near.id === id || (id === "end" && world.near.kind === "end")) && world.act === "free" && world.tick % 20 === 0) world.input.buttons |= Button.use; // prettier-ignore
  }
}
const middle = (lift: string): { x: number; z: number } =>
  ({
    hoist: { x: -55, z: -2 },
    "west-lift": { x: -49, z: -146 },
    "crown-lift": { x: 21, z: -192 },
  })[lift]!;
