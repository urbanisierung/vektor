/**
 * A computer player. It looks at where the ball will be, as often as its skill allows, picks a place from which a hit goes to the other
 * goal, and works stick and buttons like anybody else: it knows nothing that is not on the screen.
 */
import { Chance } from "./chance";
import { BALL, BOAT, DT, FALL, HULL, RIDE, type Skill, SKILLS } from "./tuning";
import { probe } from "./tub";
import {
  AHEAD,
  type Ball,
  blow,
  type Boat,
  flight,
  foreseeStep,
  PLACES,
  struck,
  type World,
} from "./world";

const clamp = (v: number, low = -1, high = 1): number => (v < low ? low : v > high ? high : v);

type Job = "attack" | "back" | "keep";

/** One way to go at the ball. */
interface Plan {
  /** Metres to the side of its middle at which the bow aims, and whether it goes round behind the ball first. */
  side: number;
  round: number;
  boost: boolean;
  pace: number;
  /** Seconds before the hit at which it hops, 0: not at all; whether it holds on for height. */
  hop: number;
  high: boolean;
}
const going = (side: number, more: Partial<Plan> = {}): Plan => ({ side, round: 0, boost: false, pace: 1, hop: 0, high: false, ...more }); // prettier-ignore
/** The first ones are what everybody thinks of; the better a player, the further down the list it gets. */
const PLANS: readonly Plan[] = [
  going(0),
  going(0, { round: 1 }),
  going(0.8),
  going(-0.8),
  going(0, { boost: true }),
  going(0, { round: 1.5, boost: true }),
  going(0, { hop: 0.22 }),
  going(0, { pace: 0.6 }),
  going(0.8, { boost: true }),
  going(-0.8, { boost: true }),
  going(1.5),
  going(-1.5),
  going(0, { hop: 0.36, high: true }),
  going(0.8, { hop: 0.22 }),
  going(-0.8, { hop: 0.22 }),
  going(0, { round: 2 }),
  going(0.8, { round: 1 }),
  going(-0.8, { round: 1 }),
  going(0.4, { boost: true }),
  going(-0.4, { boost: true }),
  going(0, { hop: 0.36, high: true, boost: true }),
  going(0, { hop: 0.22, boost: true }),
  going(0.8, { hop: 0.36, high: true }),
  going(-0.8, { hop: 0.36, high: true }),
  going(0.8, { pace: 0.6 }),
  going(-0.8, { pace: 0.6 }),
  going(1.5, { boost: true }),
  going(-1.5, { boost: true }),
  going(0.4),
  going(-0.4),
];
/** Where a plan leads at a moment. */
const goal = { x: 0, z: 0, left: 0 };
/** Which share of its speed it keeps for a turn: `c` is the cosine to where it wants to go. */
const throttle = (c: number, v: number): number => (c > 0.75 || v < 7 ? 1 : c > 0.2 ? 0.75 : 0.5);

export class Mind {
  readonly skill: Skill;
  private readonly chance: Chance;
  private next = 0;
  private job: Job = "attack";
  /** Where to, and in how many seconds. */
  private x = 0;
  private y = 0;
  private z = 0;
  /** Drives through the ball instead of to a place. */
  private hit = false;
  /** In the air after the ball. */
  private flying = false;
  private flown = 0;
  private miss = 0;
  private missFor = 0;
  /** Of its moods, 0..1, new ones every second. */
  private mood = 0;
  private stuck = 0;
  private backing = 0;
  private hopFor = 0;
  private ball: Ball | null = null;
  private plan: Plan = PLANS[0]!;
  /** The plan gets there, as far as it can tell. */
  private sure = false;
  /** Now is the time for a thump. */
  private wave = false;

  constructor(
    readonly boat: Boat,
    skill: number,
    seed: number,
  ) {
    this.skill = SKILLS[clamp(skill, 0, SKILLS.length - 1)]!;
    this.chance = new Chance(seed + boat.index * 977);
    this.next = boat.index * 2;
  }

  think(world: World): void {
    const { boat, skill } = this;
    const { input } = boat;
    input.x = input.y = 0;
    input.hop = input.thump = input.boost = input.skid = false;
    if (world.phase === "count" || world.phase === "over") return;
    if (--this.missFor <= 0) {
      this.missFor = 50 + this.chance.below(40);
      this.miss = this.chance.between(-skill.miss, skill.miss);
      this.mood = this.chance.next();
    }
    if (--this.next <= 0) {
      this.next = skill.look;
      this.decide(world);
    }
    if (boat.held) {
      if (this.flying && this.flown > 6) this.flying = false;
      this.sail(world);
    } else this.fly();
  }

  /** Seconds to a place, roughly. */
  private way(boat: Boat, x: number, z: number): number {
    const [dx, dz] = [x - boat.x, z - boat.z];
    const d = Math.sqrt(dx * dx + dz * dz);
    const c = (dx * boat.fx + dz * boat.fz) / (d + 0.01);
    const fast = (boat.foam > 15 ? 14 + 5 * this.skill.foam : 14) * this.skill.pace;
    return d / fast + (1 - c) * 0.42 + Math.max(0, 6 - boat.speed) * 0.05;
  }

  private decide(world: World): void {
    const { boat, skill } = this;
    const { shape } = world.tub;
    const way = boat.team === 0 ? 1 : -1;
    const own = -way * shape.long;
    // The ball that matters: near, or near the own goal.
    let ball: Ball | null = null;
    let least = 1e9;
    for (const b of world.balls) {
      if (b.away) continue;
      const cost = this.way(boat, b.x, b.z) + (Math.abs(b.x - own) < 14 ? -0.8 : 0) + (b.goes === boat.team ? -2 : 0); // prettier-ignore
      if (cost < least) {
        least = cost;
        ball = b;
      }
    }
    this.ball = ball;
    if (!ball) {
      this.hit = false;
      this.aim(own * 0.5, boat.z * 0.5);
      return;
    }
    // Who of us goes?
    const mine = this.way(boat, ball.x, ball.z) + (way * (ball.x - boat.x) < 0 ? 0.7 : 0);
    let ahead = 0;
    for (const b of world.boats) {
      if (b.team !== boat.team || b === boat) continue;
      const theirs = this.way(b, ball.x, ball.z) + (way * (ball.x - b.x) < 0 ? 0.7 : 0) + b.sunk * DT; // prettier-ignore
      if (theirs < mine || (theirs === mine && b.index < boat.index)) ahead++;
    }
    const danger = ball.goes === boat.team;
    this.job = ahead === 0 || danger || this.mood > 0.3 + 0.7 * skill.place ? "attack" : ahead === 1 ? "back" : "keep"; // prettier-ignore
    if (this.job === "attack") return this.attack(world, ball);
    this.hit = false;
    // Between ball and goal, off to the side where the ball is not.
    const near = this.job === "keep";
    const x = near ? own + way * 4 : clamp(ball.x - way * 11, -shape.long + 5, shape.long - 5);
    const z = near ? clamp(ball.z * 0.22, -2.6, 2.6) : clamp(ball.z * 0.45, -shape.wide + 5, shape.wide - 5); // prettier-ignore
    if (boat.foam < boat.most * 0.6 && this.gather(world, x, z, 15)) return;
    this.aim(x, z);
  }
  /** Fetches foam that lies on the way. */
  private gather(world: World, x: number, z: number, most: number): boolean {
    const { boat } = this;
    if (this.mood > 0.2 + 0.8 * this.skill.foam) return false;
    let best = most;
    let found = false;
    const direct = Math.sqrt((x - boat.x) * (x - boat.x) + (z - boat.z) * (z - boat.z));
    for (const c of world.clumps) {
      if (c.size < 0.4) continue;
      const to = Math.sqrt((c.x - boat.x) * (c.x - boat.x) + (c.z - boat.z) * (c.z - boat.z));
      const on = Math.sqrt((c.x - x) * (c.x - x) + (c.z - z) * (c.z - z));
      const more = to + on - direct - (c.big ? 4 : 0) + to * 0.2;
      if (more > best) continue;
      best = more;
      found = true;
      this.aim(c.x, c.z);
    }
    return found;
  }
  private aim(x: number, z: number): void {
    this.x = x;
    this.y = 0;
    this.z = z;
  }

  /** Sets `goal`: where a boat that follows a plan steers to, `i` places from now. */
  private lead(
    world: World,
    ball: Ball,
    p: Plan,
    i: number,
    x: number,
    z: number,
    v: number,
  ): void {
    const { path } = ball;
    const { long, wide } = world.tub.shape;
    const way = this.boat.team === 0 ? 1 : -1;
    let k = Math.min(PLACES - 1, Math.max(0, i));
    let [dx, dz, d] = [0, 0, 0];
    // Where they meet: twice is near enough.
    for (let n = 0; n < 2; n++) {
      dx = path[k * 3]! - x;
      dz = path[k * 3 + 2]! - z;
      d = Math.sqrt(dx * dx + dz * dz) || 0.01;
      goal.left = Math.max(0, d - 2.4) / (v + 3);
      k = Math.min(PLACES - 1, Math.max(0, i) + Math.floor(goal.left / AHEAD));
    }
    dx /= d;
    dz /= d;
    const [px, pz] = [path[k * 3]!, path[k * 3 + 2]!];
    if (p.round > 0) {
      let gx = way * (long + 1) - px;
      let gz = clamp(pz * 0.25, -1.6, 1.6) - pz;
      const l = Math.sqrt(gx * gx + gz * gz) || 1;
      gx /= l;
      gz /= l;
      const good = dx * gx + dz * gz;
      if (good < 0.8) {
        // Round on the side on which it is already.
        const side = dx * gz - dz * gx > 0 ? 1 : -1;
        const back = 4 * p.round;
        const out = good < 0.2 ? 3.4 : 0;
        goal.x = clamp(px - gx * back - side * gz * out, 2.5 - long, long - 2.5);
        goal.z = clamp(pz - gz * back + side * gx * out, 2.5 - wide, wide - 2.5);
        return;
      }
    }
    goal.x = px - dz * p.side;
    goal.z = pz + dx * p.side;
  }

  /** What comes of a plan, in points: it plays it through in its head. -999: it never gets there. */
  private worth(world: World, ball: Ball, p: Plan): number {
    const { boat, skill } = this;
    const { kind } = boat;
    const { shape } = world.tub;
    let { x, y, z, vx, vz, foam } = boat;
    let vy = 0;
    let flies = false;
    let l = Math.sqrt(boat.fx * boat.fx + boat.fz * boat.fz) || 1;
    let fx = boat.fx / l;
    let fz = boat.fz / l;
    let turning = 0;
    const r = ball.radius;
    const top = BOAT.drive * kind.speed * skill.pace * p.pace;
    for (let i = 0; i < PLACES; i++) {
      const v = Math.sqrt(vx * vx + vz * vz);
      this.lead(world, ball, p, i, x, z, v);
      const boosts = p.boost && foam > 0;
      if (!flies) {
        const [dx, dz] = [goal.x - x, goal.z - z];
        l = Math.sqrt(dx * dx + dz * dz) || 0.01;
        const c = (dx * fx + dz * fz) / l;
        const s = (dz * fx - dx * fz) / l;
        const steer = c < 0 ? (s > 0 ? 1 : -1) : clamp(s * 2.8);
        const along = vx * fx + vz * fz;
        const aside = -vx * fz + vz * fx;
        let a = along < top * throttle(c, along) ? BOAT.gain * kind.gain * (1.15 - along / top) + 1.5 : -3; // prettier-ignore
        if (boosts && c > 0.8) {
          a = BOAT.foamGain * Math.max(0, 1.1 - along / (BOAT.boost * kind.speed)) + 5;
          foam -= BOAT.burns * AHEAD;
        }
        const side = -aside * Math.min(1, BOAT.grip * AHEAD);
        vx += fx * a * AHEAD - fz * side;
        vz += fz * a * AHEAD + fx * side;
        const quick = Math.min(1, 0.3 + v / 6) * (1 - 0.34 * Math.min(1, v / 25));
        turning += (steer * BOAT.turn * kind.turn * quick - turning) * 0.5;
        const t = turning * AHEAD;
        [fx, fz] = [fx - fz * t, fz + fx * t];
        l = 1 / Math.sqrt(fx * fx + fz * fz);
        fx *= l;
        fz *= l;
        if (p.hop > 0 && goal.left < p.hop) {
          flies = true;
          vy = p.high ? 11 : BOAT.hop * kind.hop;
        }
      } else vy -= FALL * AHEAD;
      x += vx * AHEAD;
      y += vy * AHEAD;
      z += vz * AHEAD;
      if (flies && y < RIDE) return -999;
      // Up a wall: that goes on, but nobody reckons with it.
      if (probe(shape, x, Math.max(1, y), z) < 0.4) return -999;
      const [bx, by, bz] = [ball.path[i * 3]!, ball.path[i * 3 + 1]!, ball.path[i * 3 + 2]!];
      if (Math.abs(bx) > shape.long + 0.7) return -999;
      const [ox, oy, oz] = [bx - x, by - y, bz - z];
      const ahead = ox * fx + oz * fz;
      const right = oz * fx - ox * fz;
      const da = ahead - clamp(ahead, -HULL[0], HULL[0]);
      const ds = right - clamp(right, -HULL[2], HULL[2]);
      const du = oy - clamp(oy, -HULL[1], HULL[1]);
      const d = Math.sqrt(da * da + ds * ds + du * du);
      if (d > r + 0.12) continue;
      // They meet.
      const [nx, ny, nz] = d > 0.01 ? [(fx * da - fz * ds) / d, du / d, (fz * da + fx * ds) / d] : [fx, 0, fz]; // prettier-ignore
      const j3 = Math.max(0, i - 1) * 3;
      const [wx, wy, wz] = i > 0 ? [(bx - ball.path[j3]!) / AHEAD, (by - ball.path[j3 + 1]!) / AHEAD, (bz - ball.path[j3 + 2]!) / AHEAD] : [ball.vx, ball.vy, ball.vz]; // prettier-ignore
      const [rx, ry, rz] = [wx - vx, wy - vy, wz - vz];
      const vn = rx * nx + ry * ny + rz * nz;
      const j = (-1.42 * Math.min(0, vn)) / (1 / BALL.weight + 1 / kind.push);
      struck(boat, nx, ny, nz, j, Math.sqrt(rx * rx + ry * ry + rz * rz), ox, oy, oz, fx, flies ? 0.1 : 0, fz); // prettier-ignore
      flight.x = bx;
      flight.y = by;
      flight.z = bz;
      flight.vx = wx + blow.x;
      flight.vy = wy + blow.y;
      flight.vz = wz + blow.z;
      return this.outcome(world, r, (i + 1) * AHEAD);
    }
    return -999;
  }

  /** What it is worth that the ball flies as `flight` has it, `late` seconds from now. */
  private outcome(world: World, r: number, late: number): number {
    const { shape } = world.tub;
    const way = this.boat.team === 0 ? 1 : -1;
    const { fall } = world;
    let k = 0;
    for (; k < 44; k++) {
      foreseeStep(shape, r, fall, 1);
      if (Math.abs(flight.x) > shape.long + 0.7) break;
    }
    const far = flight.x * way;
    if (k < 44) return far > 0 ? 100 - (late + k * AHEAD * 0.7) * 14 : -200;
    // No goal: nearer to theirs, before it rather than in the corner, and soon.
    return far * 1.1 - Math.abs(flight.z) * (far > 0 ? 0.7 : -0.3) - late * 15;
  }
  /** What a wave would do, sent off right now. */
  private waveWorth(world: World, ball: Ball): number {
    const { boat } = this;
    if (boat.rest > 0 || !boat.held || boat.wall > 0.4) return -999;
    const l = Math.sqrt(boat.fx * boat.fx + boat.fz * boat.fz) || 1;
    const [fx, fz] = [boat.fx / l, boat.fz / l];
    const [dx, dz] = [ball.x - boat.x, ball.z - boat.z];
    const along = dx * fx + dz * fz;
    const side = -dx * fz + dz * fx;
    if (along < 3 || along > 9.5 || Math.abs(side) > 2.2 || ball.y > ball.radius + 0.5 || ball.vy > 3) return -999; // prettier-ignore
    const fast = (19 - along * 1.35) * boat.kind.thump;
    flight.x = ball.x;
    flight.y = ball.y;
    flight.z = ball.z;
    flight.vx = ball.vx * 0.5 + fx * fast - fz * side * 1.4;
    flight.vy = 2;
    flight.vz = ball.vz * 0.5 + fz * fast + fx * side * 1.4;
    return this.outcome(world, ball.radius, along / 14);
  }

  private attack(world: World, ball: Ball): void {
    const { skill } = this;
    let best = -900;
    let found: Plan | null = null;
    for (let i = 0; i < skill.plans; i++) {
      const p = PLANS[i]!;
      if (p.boost && (skill.foam < this.mood || this.boat.foam < 8)) continue;
      if (p.hop > 0 && skill.hop < this.mood) continue;
      // What it does already it goes on with, unless something is clearly better.
      const worth = this.worth(world, ball, p) + (p === this.plan ? 3 : 0);
      if (worth <= best) continue;
      best = worth;
      found = p;
    }
    this.wave = this.mood < skill.thump && this.waveWorth(world, ball) > best + 6;
    this.plan = found ?? PLANS[1]!;
    this.sure = found !== null;
    this.hit = true;
  }

  private sail(world: World): void {
    const { boat, skill, ball, plan } = this;
    const { input } = boat;
    let left = 9;
    if (this.hit && ball) {
      this.lead(world, ball, plan, 0, boat.x, boat.z, boat.speed);
      left = goal.left;
      this.x = goal.x;
      this.y = 0;
      this.z = goal.z;
      // It aims a little wrong, the more the further away it is.
      const off = this.miss * Math.min(8, Math.sqrt((goal.x - boat.x) ** 2 + (goal.z - boat.z) ** 2)); // prettier-ignore
      this.x -= boat.fz * off;
      this.z += boat.fx * off;
    }
    // Which way it is, along the surface it rides on.
    const [dx, dy, dz] = [this.x - boat.x, boat.wall > 0.5 ? this.y - boat.y : 0, this.z - boat.z];
    const rx = boat.fy * boat.uz - boat.fz * boat.uy;
    const ry = boat.fz * boat.ux - boat.fx * boat.uz;
    const rz = boat.fx * boat.uy - boat.fy * boat.ux;
    const ahead = dx * boat.fx + dy * boat.fy + dz * boat.fz;
    const aside = dx * rx + dy * ry + dz * rz;
    const far = Math.sqrt(ahead * ahead + aside * aside) || 0.01;
    const c = ahead / far;
    const s = aside / far;
    const flat = Math.sqrt(dx * dx + dz * dz);
    // Somebody in the way, or a wall.
    if (boat.speed < 1.2 && this.backing === 0 && ++this.stuck > 45) this.backing = 40;
    else if (boat.speed > 2) this.stuck = 0;
    if (this.backing > 0) {
      this.backing--;
      this.stuck = 0;
      input.y = -1;
      input.x = s > 0 ? -1 : 1;
      return;
    }
    if (c < -0.55 && flat < 6 && !this.hit) {
      input.y = -1;
      input.x = clamp(-s * 2);
    } else {
      input.x = c < 0 ? (s > 0 ? 1 : -1) : clamp(s * 2.8);
      input.y = skill.pace;
      if (c < 0.25 && boat.speed > 8) input.skid = this.mood < skill.hop + 0.1;
      if (c < 0 && boat.speed > 9) input.y = 0.2;
    }
    const along = boat.vx * boat.fx + boat.vy * boat.fy + boat.vz * boat.fz;
    if (this.hit) {
      const top = BOAT.drive * boat.kind.speed * skill.pace * plan.pace;
      if (along > top * throttle(c, along) + 1) input.y = c > 0.6 ? 0 : -0.3;
      input.boost = plan.boost && c > 0.8 && boat.foam > 3;
    } else {
      const want = this.job === "attack" ? 6 + flat * 1.7 : flat * 1.8;
      if (flat < 2.2 && this.job !== "attack") input.y = 0;
      if (along > Math.min(want, 15 * throttle(c, along) + 2) + 2.5 && c > 0.3) input.y = -0.35;
      else if (along > want) input.y = 0;
      input.boost = c > 0.9 && flat > 14 && boat.foam > 40 && this.mood < skill.foam;
    }
    if (!ball || world.phase !== "play") return;

    const [bx, bz] = [ball.x - boat.x, ball.z - boat.z];
    const off = Math.sqrt(bx * bx + bz * bz);
    const front = (bx * boat.fx + bz * boat.fz) / (off || 1);
    if (boat.wall > 0.6) {
      // Down again, and quickly if the ball waits there.
      if (boat.rest === 0 && boat.y > 2.5 && this.mood < skill.thump * 0.6) input.thump = true;
      return;
    }
    if (this.wave && this.hit) {
      this.wave = false;
      input.thump = true;
      return;
    }
    if (!this.hit) return;
    if (plan.hop > 0 && this.sure && left < plan.hop) return this.jump(plan.high);
    if (this.mood > skill.air || boat.foam < 34 || front < 0.6) return;
    // Up into the air after a ball that comes down too late for the others.
    const t = off / (boat.speed + 4);
    const k = Math.min(PLACES - 1, Math.floor(t / AHEAD)) * 3;
    if (ball.path[k + 1]! > 4.2 && t > 0.3 && t < 1.1 && !this.sure) {
      this.flying = true;
      this.flown = 0;
      this.jump(true);
    }
  }
  private jump(high: boolean): void {
    this.boat.input.hop = true;
    this.hopFor = high ? BOAT.hold : 1;
  }

  private fly(): void {
    const { boat, skill, ball } = this;
    const { input } = boat;
    this.flown++;
    if (this.hopFor > 0) {
      this.hopFor--;
      input.hop = true;
    }
    if (!ball || boat.whirl > 0 || boat.sunk > 0) return;
    const [bx, by, bz] = [ball.x - boat.x, ball.y - boat.y, ball.z - boat.z];
    const flat = Math.sqrt(bx * bx + bz * bz);
    const d = Math.sqrt(flat * flat + by * by);
    const way = boat.team === 0 ? 1 : -1;
    // A whirl into the ball, towards their goal.
    if (
      !boat.whirled &&
      this.hopFor === 0 &&
      boat.off < 4 &&
      this.flown > 5 &&
      d < ball.radius + 1.9 &&
      by > -1.2 &&
      this.mood < skill.hop * 0.9 &&
      bx * way > -0.5
    ) {
      // prettier-ignore
      const l = Math.sqrt(boat.fx * boat.fx + boat.fz * boat.fz) || 1;
      const [fx, fz] = [boat.fx / l, boat.fz / l];
      input.y = clamp((bx * fx + bz * fz) / (flat || 1));
      input.x = clamp((bz * fx - bx * fz) / (flat || 1));
      input.hop = true;
      return;
    }
    // Down onto it, or beside it for the wave.
    if (
      boat.rest === 0 &&
      boat.air > 22 &&
      by < -1.2 &&
      flat < 4.5 &&
      boat.y > 3 &&
      this.mood < skill.thump &&
      bx * way > -1
    ) {
      // prettier-ignore
      input.thump = true;
      return;
    }
    if (!this.flying) {
      // Up here by accident: down again, bow to the ball.
      if (
        boat.rest === 0 &&
        boat.air > 14 &&
        boat.y > 5.5 &&
        boat.vy < 5 &&
        this.mood < skill.place
      ) {
        input.thump = true;
        return;
      }
      if (boat.air > 8 && flat > 1) {
        const rx = boat.fy * boat.uz - boat.fz * boat.uy;
        const rz = boat.fx * boat.uy - boat.fy * boat.ux;
        input.x = clamp((2 * (bx * rx + bz * rz)) / flat) * skill.pace;
      }
      return;
    }
    // Meets the ball in the air: which push takes it there in the time that is left?
    let best = 1e9;
    let [ax, ay, az] = [0, 0, 0];
    for (let i = 2; i < PLACES; i += 2) {
      const t = (i + 1) * AHEAD;
      if (t > 2) break;
      const k = 2 / (t * t);
      const wx = k * (ball.path[i * 3]! - way * 0.8 - boat.x - boat.vx * t);
      const wy = k * (ball.path[i * 3 + 1]! - 0.3 - boat.y - boat.vy * t) + FALL;
      const wz = k * (ball.path[i * 3 + 2]! - boat.z - boat.vz * t);
      const n = Math.sqrt(wx * wx + wy * wy + wz * wz);
      // As much as foam can give, no more.
      const cost = Math.abs(n - BOAT.foamGain * 0.9) + t * 3;
      if (cost < best) {
        best = cost;
        [ax, ay, az] = [wx / n, wy / n, wz / n];
      }
    }
    if (best > 40 || this.flown > 110 || boat.foam <= 0) {
      this.flying = false;
      return;
    }
    this.point(ax, ay, az);
    const on = ax * boat.fx + ay * boat.fy + az * boat.fz;
    input.boost = on > 0.72;
  }
  /** Turns the bow to a direction. */
  private point(x: number, y: number, z: number): void {
    const { boat } = this;
    const [ex, ey, ez] = [boat.fy * z - boat.fz * y, boat.fz * x - boat.fx * z, boat.fx * y - boat.fy * x]; // prettier-ignore
    const rx = boat.fy * boat.uz - boat.fz * boat.uy;
    const ry = boat.fz * boat.ux - boat.fx * boat.uz;
    const rz = boat.fx * boat.uy - boat.fy * boat.ux;
    boat.input.y = clamp(-3 * (ex * rx + ey * ry + ez * rz));
    boat.input.x = clamp(-3 * (ex * boat.ux + ey * boat.uy + ez * boat.uz));
  }
}
/** Minds for all seats, each with a skill; `skills[i]` below 0: a person sits there. */
export const minds = (world: World, skills: readonly number[], seed: number): Mind[] =>
  world.boats.filter((b) => (skills[b.index] ?? 0) >= 0).map((b) => new Mind(b, skills[b.index] ?? 0, seed)); // prettier-ignore
