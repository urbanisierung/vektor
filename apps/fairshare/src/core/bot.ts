/**
 * A player that is a program. It gets the way through a room in words and does what a person would do with the same eyes, legs and
 * hands: it writes nothing but `World.input`.
 *
 *   go 8 12         walk there in a straight line        hop 8 12      the same with a jump first
 *   flow red blue 2 hold on to red, give blue two        me            stands for oneself
 *   take red / give blue 2                               pick red      put 8 0 12 (what one looks at)
 *   until door      a signal is on, `!door` off          wait 1.5      seconds
 *   high 4 / low 4  one stands at least / at most there  exit          out
 *   clock tick 0.5  the clock has just come to there     deck lift 8 12   the deck is there and still
 */
import type { TrolleyData } from "./room";
import { type Box, Button, NONE, SELF, World } from "./world";

const box: Box = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
/** Steps after which something has failed. */
const PATIENCE = 60 * 14;

export class Bot {
  at = 0;
  failed: string | null = null;
  private ticks = 0;
  private presses = 0;
  private rest = 0;
  private try = 0;
  private lastX = 0;
  private lastZ = 0;
  private stuck = 0;
  /** `turn`: radians a step that the head turns at most. */
  constructor(
    readonly world: World,
    readonly plan: readonly string[],
    readonly turn = Infinity,
  ) {}
  get over(): boolean {
    return this.world.done || this.at >= this.plan.length || this.failed !== null;
  }
  private next(): void {
    this.at++;
    this.ticks = this.presses = this.try = this.stuck = 0;
  }
  private fail(why: string): void {
    this.failed = `${this.at}: "${this.plan[this.at]}": ${why}`;
  }
  private thing(name: string): number {
    if (name === "me") return SELF;
    const i = this.world.things.findIndex((t) => t.data.id === name);
    if (i < 0) throw new Error(`no ${name} in ${this.world.room.id}`);
    return i;
  }
  /** Turns the head to a place; true when it looks there. */
  private look(x: number, y: number, z: number): boolean {
    const { me, input } = this.world;
    const [dx, dy, dz] = [x - me.x, y - this.world.eyeY(), z - me.z];
    const flat = Math.hypot(dx, dz);
    let yaw = flat < 1e-3 ? input.yaw : Math.atan2(-dx, -dz);
    const pitch = Math.max(-1.5, Math.min(1.5, Math.atan2(dy, flat)));
    yaw = input.yaw + (((((yaw - input.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI); // prettier-ignore
    const [a, b] = [yaw - input.yaw, pitch - input.pitch];
    const far = Math.max(Math.abs(a), Math.abs(b));
    const part = far > this.turn ? this.turn / far : 1;
    input.yaw += a * part;
    input.pitch += b * part;
    return part === 1;
  }
  /** Looks at a thing, at another corner of it each time it does not see it. */
  private point(i: number): boolean {
    const { world } = this;
    if (i === SELF) return true;
    if (i === world.held) {
      // The thing in one's hands is meant when one looks at nothing.
      const a = this.try * 0.785;
      const { me } = world;
      const up = [30, 4, 0, -3][this.try % 4]!;
      if (!this.look(me.x + Math.sin(a + this.try) * 5, world.eyeY() + up, me.z + Math.cos(a) * 5)) return false; // prettier-ignore
      if (world.aim === NONE && this.ticks > 2) return true;
      if (this.ticks % 3 === 2) this.try = (this.try + 1) % 16;
      if (this.ticks > 60) this.fail("there is something everywhere");
      return false;
    }
    world.mark(i, box);
    const k = this.try;
    const f = k === 0 ? 0 : 0.38;
    // Holes by their frame: what is behind the opening would be meant otherwise.
    if (world.things[i]!.data.kind === "hole" && k === 0) box.y0 = box.y1 = box.y1 + 0.2;
    const ok = this.look(
      (box.x0 + box.x1) / 2 + (box.x1 - box.x0) * f * (k & 1 ? 1 : -1),
      (box.y0 + box.y1) / 2 + (box.y1 - box.y0) * f * (k & 2 ? -1 : 1),
      (box.z0 + box.z1) / 2 + (box.z1 - box.z0) * f * (k & 4 ? 1 : -1),
    );
    if (!ok) return false;
    // What is aimed at is known a step later.
    if (world.aim === i && this.ticks % 3 === 2) return true;
    // It takes a step until the eyes have followed.
    if (this.ticks % 3 === 2) this.try = (this.try + 1) % 8;
    if (this.ticks > 60) this.fail("cannot be seen from here");
    return false;
  }
  private toward(x: number, z: number, speed = 1): void {
    const { me, input } = this.world;
    const [dx, dz] = [x - me.x, z - me.z];
    const far = Math.hypot(dx, dz) || 1;
    const [c, s] = [Math.cos(input.yaw), Math.sin(input.yaw)];
    // Slower near the end, or one overshoots.
    const by = Math.min(1, far * 1.2) * speed;
    input.x = ((dx * c - dz * s) / far) * by;
    input.y = ((-dx * s - dz * c) / far) * by;
  }
  /** Once before each step of the world. */
  think(): void {
    const { world } = this;
    const { me, input } = world;
    input.x = input.y = input.buttons = 0;
    if (this.over) return;
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    const [verb, ...rest] = this.plan[this.at]!.split(" ");
    const n = rest.map(Number);
    if (this.ticks++ > PATIENCE) return this.fail("takes too long");
    switch (verb) {
      case "go":
      case "hop": {
        const [x, z, near = 0.35] = n as [number, number, number?];
        const far = Math.hypot(x - me.x, z - me.z);
        if (this.turn < 9 && far > 1) this.look(x, world.eyeY() - 0.6, z);
        if (verb === "hop" && this.ticks === 7) input.buttons = Button.jump;
        this.toward(x, z);
        if (far < near && (verb === "go" || (me.ground && this.ticks > 9))) return this.next();
        this.stuck = Math.hypot(me.x - this.lastX, me.z - this.lastZ) < 0.004 ? this.stuck + 1 : 0;
        [this.lastX, this.lastZ] = [me.x, me.z];
        if (this.stuck > 70) this.fail(`stands at ${me.x.toFixed(1)} ${me.y.toFixed(1)} ${me.z.toFixed(1)}`); // prettier-ignore
        return;
      }
      case "flow":
      case "take":
      case "give": {
        const flow = verb === "flow";
        const to = this.thing(rest[flow ? 1 : 0]!);
        if (verb === "take" || (flow && this.presses === 0)) {
          const i = this.thing(rest[0]!);
          if (!this.point(i)) return;
          input.buttons = i === SELF ? Button.takeSelf : Button.take;
          this.rest = 1;
          if (!flow) return this.next();
          this.presses = 1;
          this.ticks = this.try = 0;
          return;
        }
        const times = (flow ? n[2] : n[1]) || 1;
        if (this.check >= 0 && world.count === this.check)
          return this.fail("there was no room for that");
        this.check = -1;
        if (this.presses - (flow ? 1 : 0) >= times) {
          this.rest = 5;
          return this.next();
        }
        if (!this.point(to)) return;
        const why = world.refusal(world.hook, to);
        if (why) return this.fail(why);
        this.presses++;
        this.ticks = 0;
        const before = world.count;
        input.buttons = to === SELF ? Button.giveSelf : Button.give;
        this.rest = 2;
        this.check = before;
        return;
      }
      case "pick": {
        const i = this.thing(rest[0]!);
        if (world.held === i) return this.next();
        if (!this.point(i)) return;
        input.buttons = Button.use;
        this.rest = 2;
        if (this.presses++ > 2) this.fail("cannot be picked up");
        return;
      }
      case "put": {
        if (world.held === NONE) return this.presses > 0 ? this.next() : this.fail("empty hands");
        const [x, y, z] = n as [number, number, number];
        if (!this.look(x, y, z)) return;
        if (this.ticks < 3) return;
        input.buttons = Button.use;
        this.rest = 2;
        if (this.presses++ > 2) this.fail("there is no room for it");
        return;
      }
      case "wait":
        if (this.ticks > n[0]! * 60) this.next();
        return;
      case "until": {
        const not = rest[0]!.startsWith("!");
        const id = not ? rest[0]!.slice(1) : rest[0]!;
        const door = world.doors.find((d) => d.data.id === id);
        const on = door ? door.open > 0.95 : (world.signals.get(id) ?? false);
        if (on !== not) this.next();
        return;
      }
      case "high":
        if (me.y >= n[0]! - 0.02) this.next();
        return;
      case "low":
        if (me.y <= n[0]! + 0.02 && me.ground) this.next();
        return;
      case "clock": {
        const c = world.clocks[this.thing(rest[0]!)]!;
        if (Math.abs(c - n[1]!) < 0.03) this.next();
        return;
      }
      case "deck": {
        const deck = world.decks.find((d) => (d.data as TrolleyData).id === rest[0]);
        if (!deck) return this.fail("no such deck");
        const s = world.solids[deck.solids[0]!]!;
        const [x, z] = [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2];
        if (Math.hypot(x - n[1]!, z - n[2]!) < 0.4) this.next();
        return;
      }
      case "jump":
        input.buttons = Button.jump;
        return this.next();
      case "undo":
      case "reset":
        input.buttons = Button[verb];
        this.rest = 2;
        return this.next();
      case "exit": {
        const { side, at } = world.room.exit;
        const [w, , d] = world.room.size;
        const door = world.doors.at(-1)!;
        const by = side === "n" ? -me.z : side === "s" ? me.z - d : side === "w" ? -me.x : me.x - w; // prettier-ignore
        const flat = side === "n" || side === "s";
        const off = Math.abs((flat ? me.x : me.z) - at);
        const near = off > 0.25 && by < -0.9 ? -1.6 : door.open > 0.95 ? 5 : -0.9;
        const [x, z] = side === "n" ? [at, -near] : side === "s" ? [at, d + near] : side === "w" ? [-near, at] : [w + near, at]; // prettier-ignore
        if (this.turn < 9) this.look(x, world.eyeY() - 0.3, z);
        this.toward(x, z);
        return;
      }
      default:
        this.fail("is no word that I know");
    }
  }
  /** Transfers before the last press, -1 when there was none. */
  private check = -1;
}

/** Plays a plan to its end. What went wrong, or null: it is out. */
export function play(
  world: World,
  plan: readonly string[],
  most = 60 * 240,
  seen?: () => void,
): string | null {
  const bot = new Bot(world, plan);
  const { sum } = world;
  for (let i = 0; i < most && !bot.over; i++) {
    bot.think();
    world.step();
    seen?.();
    world.eventCount = 0;
    if (world.sum !== sum) return `the sum is ${world.sum}, and was ${sum}`;
  }
  return bot.failed ?? (world.done ? null : bot.over ? "it is not out" : "too long");
}
