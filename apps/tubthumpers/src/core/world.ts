/** The rules: boats, ball, foam, what a tub does by itself, goals and the clock. 60 steps a second, the same in every browser. */
import { Chance, wave } from "./chance";
import {
  BALL,
  BOAT,
  type BoatKind,
  type BoatName,
  BOATS,
  DT,
  FALL,
  HULL,
  HZ,
  RIDE,
  type Tub,
  type TubName,
  TUBS,
  type Twist,
} from "./tuning";
import { hit, PIPE, probe } from "./tub";
import { spot, Water } from "./water";

export interface Input {
  /** -1..1: to the right, ahead. In the air: turn, nose down. */
  x: number;
  y: number;
  hop: boolean;
  thump: boolean;
  boost: boolean;
  skid: boolean;
}
export const still = (): Input => ({ x: 0, y: 0, hop: false, thump: false, boost: false, skid: false }); // prettier-ignore

/** Who sails, and under which name. */
export interface Crew {
  name: string;
  boat: BoatName;
}
export interface Setup {
  tub: TubName;
  seed: number;
  /** Two teams of one to three. Team 0 attacks towards +x. */
  teams: readonly [readonly Crew[], readonly Crew[]];
  twist: Twist;
  /** Seconds of a match; 0: a drill, without clock and kick-off. */
  seconds: number;
}

export type What =
  | "count"
  | "go"
  | "touch"
  | "shot"
  | "save"
  | "goal"
  | "hop"
  | "crest"
  | "whirl"
  | "thump"
  | "slam"
  | "kick"
  | "dive"
  | "land"
  | "dunk"
  | "bump"
  | "scoop"
  | "splash"
  | "bounce"
  | "film"
  | "weather"
  | "geyser"
  | "drop"
  | "plug"
  | "gulp"
  | "golden"
  | "over";
export interface Happening {
  what: What;
  x: number;
  y: number;
  z: number;
  /** How strong, or a number that belongs to it. */
  n: number;
  /** Index of the boat, -1 for none. */
  who: number;
}

export interface Tally {
  goals: number;
  assists: number;
  saves: number;
  shots: number;
  touches: number;
  /** Goals after a touch in the air, thumps that moved the ball, hops from a crest. */
  air: number;
  waves: number;
  crests: number;
  dunks: number;
}
const none = (): Tally => ({ goals: 0, assists: 0, saves: 0, shots: 0, touches: 0, air: 0, waves: 0, crests: 0, dunks: 0 }); // prettier-ignore
export const pointsOf = (t: Tally): number =>
  t.goals * 100 + t.assists * 50 + t.saves * 60 + t.shots * 20 + t.touches * 2 + t.dunks * 10;

export const FULL = 100;
const START_FOAM = 40;
/** Ticks for which a shot counts as one, whoever touches the ball after it. */
const SHOT = 240;

export class Boat {
  readonly kind: BoatKind;
  readonly input: Input = still();
  x = 0;
  y = RIDE;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** Ahead and up, unit. Right is ahead x up. */
  fx = 1;
  fy = 0;
  fz = 0;
  ux = 0;
  uy = 1;
  uz = 0;
  /** Turning, radians a second: nose up, to the left, to the right side down. */
  pitch = 0;
  yaw = 0;
  roll = 0;
  foam = START_FOAM;
  /** On water or wall. */
  held = true;
  /** 0 water, 1 wall: what it rides on. */
  wall = 0;
  /** Way in from the wall or up from the water that it rides on. */
  nx = 0;
  ny = 1;
  nz = 0;
  /** Ticks in the air. */
  air = 0;
  /** Ticks of a whirl that are left; whether this flight had one. */
  whirl = 0;
  whirled = false;
  whirlWay = 1;
  diving = false;
  /** Ticks until the next thump; under water after a dunk; for which a hop still grows. */
  rest = 0;
  sunk = 0;
  growing = 0;
  /** Just off: nothing holds it. */
  off = 0;
  /** It burns foam right now. */
  boosting = false;
  /** How far the hull is under, for spray. */
  dip = 0;
  readonly tally = none();
  private hopWas = false;
  private thumpWas = false;
  /** Pressed in this very tick. */
  hopNow = false;
  thumpNow = false;

  constructor(
    readonly index: number,
    readonly team: 0 | 1,
    readonly crew: Crew,
  ) {
    this.kind = BOATS[crew.boat];
  }
  get speed(): number {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy + this.vz * this.vz);
  }
  get most(): number {
    return FULL * this.kind.foam;
  }
  read(): void {
    const { hop, thump } = this.input;
    this.hopNow = hop && !this.hopWas;
    this.thumpNow = thump && !this.thumpWas;
    this.hopWas = hop;
    this.thumpWas = thump;
  }
  /** Turns by a small angle about an axis; both make one vector. */
  turn(x: number, y: number, z: number): void {
    const { fx, fy, fz, ux, uy, uz } = this;
    let nx = fx + y * fz - z * fy;
    let ny = fy + z * fx - x * fz;
    let nz = fz + x * fy - y * fx;
    let l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    nx *= l;
    ny *= l;
    nz *= l;
    let vx = ux + y * uz - z * uy;
    let vy = uy + z * ux - x * uz;
    let vz = uz + x * uy - y * ux;
    const d = vx * nx + vy * ny + vz * nz;
    vx -= d * nx;
    vy -= d * ny;
    vz -= d * nz;
    l = 1 / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1);
    this.fx = nx;
    this.fy = ny;
    this.fz = nz;
    this.ux = vx * l;
    this.uy = vy * l;
    this.uz = vz * l;
  }
  stand(x: number, z: number, dx: number, dz: number): void {
    const l = Math.sqrt(dx * dx + dz * dz) || 1;
    Object.assign(this, { x, y: RIDE, z, vx: 0, vy: 0, vz: 0, fx: dx / l, fy: 0, fz: dz / l, ux: 0, uy: 1, uz: 0, pitch: 0, yaw: 0, roll: 0, held: true, wall: 0, nx: 0, ny: 1, nz: 0, air: 0, whirl: 0, whirled: false, diving: false, rest: 0, sunk: 0, growing: 0, off: 0, boosting: false }); // prettier-ignore
  }
}

/** So many places ahead are known, `AHEAD` seconds apart. */
export const PLACES = 60;
export const AHEAD = 0.05;
export class Ball {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** Its turning as a matrix would have it is kept by the picture; here only how fast, about each axis. */
  wx = 0;
  wy = 0;
  wz = 0;
  radius: number = BALL.radius;
  /** Not in play: it has gone down a pipe, or waits above. */
  away = false;
  /** Ticks until it drops from above, 0: it does not. */
  above = 0;
  /** Where it will be: x, y, z after each `AHEAD`. */
  readonly path = new Float64Array(PLACES * 3);
  /** Into whose goal it is on its way: 0 or 1, -1 for none; and in how many places. */
  goes = -1;
  goesIn = 0;
  /** The last ones who touched it, newest first, and when. */
  touched: number[] = [];
  when: number[] = [];
  /** The last touch was in the air; ticks since a thump's wave had it. */
  flown = false;
  wave = -1;
}

/** A ball that is only thought of; `foreseeStep` moves it by `AHEAD`. */
export const flight = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
export function foreseeStep(shape: Tub["shape"], r: number, fall: number, parts = 2): void {
  const f = flight;
  const part = AHEAD / parts;
  for (let k = 0; k < parts; k++) {
    f.vy -= fall * part;
    const under = r - f.y;
    if (under > 0) {
      const s = Math.min(1, under / (2 * r));
      const wet = Math.min(1, s * 5);
      f.vy += (s * 60 - f.vy * 3 * wet) * part;
      f.vx *= 1 - 0.5 * wet * part;
      f.vz *= 1 - 0.5 * wet * part;
    }
    f.x += f.vx * part;
    f.y += f.vy * part;
    f.z += f.vz * part;
    const d = probe(shape, f.x, f.y, f.z);
    if (d >= r) continue;
    f.x += hit.x * (r - d);
    f.y += hit.y * (r - d);
    f.z += hit.z * (r - d);
    const vn = f.vx * hit.x + f.vy * hit.y + f.vz * hit.z;
    if (vn >= 0) continue;
    const e = vn > -1.2 ? 1 : hit.film ? 1.5 : 1.7;
    f.vx -= hit.x * vn * e;
    f.vy -= hit.y * vn * e;
    f.vz -= hit.z * vn * e;
  }
}

export interface Clump {
  x: number;
  z: number;
  y: number;
  /** 0 gone, up to 1. */
  size: number;
  /** Ticks until it comes again. */
  wait: number;
  vx: number;
  vz: number;
  big: boolean;
}
const CLUMPS = 16;
const BIG = 4;

/** What the tub does by itself. `tick` below 0: it is announced. */
export interface Doing {
  x: number;
  z: number;
  /** Direction or side. */
  way: number;
  tick: number;
  on: boolean;
}
const WARN = 100;
const PLUG = { every: 1500, lasts: 480, reach: 11 } as const;

/** What a hit adds to the ball's speed. */
export const blow = { x: 0, y: 0, z: 0 };
/** A hit goes where the bow points, more than physics would have it: that is what one can aim with. */
export function struck(
  b: Boat,
  nx: number,
  ny: number,
  nz: number,
  j: number,
  rel: number,
  ox: number,
  oy: number,
  oz: number,
  fx: number,
  fy: number,
  fz: number,
): void {
  const hx = ox * 0.8 + fx * 0.5;
  const hy = oy * 0.45 + fy * 0.6 + b.kind.lift * 2.2;
  const hz = oz * 0.8 + fz * 0.5;
  const l = 1 / (Math.sqrt(hx * hx + hy * hy + hz * hz) || 1);
  const share = rel < 8 ? 0.5 : rel < 20 ? 0.5 - (rel - 8) * 0.0125 : 0.35;
  const more = (rel * share * b.kind.push + (b.whirl > 0 ? 5 : 0)) * l;
  blow.x = (nx * j) / BALL.weight + hx * more;
  blow.y = (ny * j) / BALL.weight + hy * more;
  blow.z = (nz * j) / BALL.weight + hz * more;
}

const towards = (now: number, want: number, rate: number): number => now + (want - now) * Math.min(1, rate * DT); // prettier-ignore
const within = (v: number, m: number): number => (v < -m ? -m : v > m ? m : v);
export type Phase = "count" | "play" | "goal" | "over";
const COUNT = 180;
export const CHEER = 150;

export class World {
  readonly tub: Tub;
  readonly water: Water;
  readonly boats: Boat[] = [];
  readonly balls: Ball[] = [];
  readonly clumps: Clump[] = [];
  readonly score: [number, number] = [0, 0];
  readonly chance: Chance;
  readonly doing: Doing = { x: 0, z: 0, way: 1, tick: -9999, on: false };
  /** Of the drain in the middle: ticks that it still runs, or below 0 until it opens. */
  plug = -PLUG.every;
  tick = 0;
  phase: Phase = "count";
  /** Ticks in this phase. */
  since = 0;
  /** Ticks left; beyond that in golden time it counts up. */
  clock: number;
  golden = false;
  /** Who scored last: team, boat, helper (-1), own goal. */
  last = { team: 0, who: -1, help: -1, own: false, speed: 0 };
  readonly events: Happening[] = [];
  eventCount = 0;
  /** Where the events of the last step begin; those before it are older and not yet shown. */
  recent = 0;
  /** A drill that takes a goal itself. */
  onGoal: ((team: 0 | 1, ball: Ball) => void) | null = null;

  constructor(readonly setup: Setup) {
    this.tub = TUBS[setup.tub];
    this.chance = new Chance(setup.seed);
    this.water = new Water(this.tub.shape);
    this.clock = setup.seconds * HZ;
    setup.teams.forEach((team, t) => {
      for (const crew of team) this.boats.push(new Boat(this.boats.length, t as 0 | 1, crew));
    });
    const balls = setup.twist === "two" ? 2 : 1;
    for (let i = 0; i < balls; i++) this.balls.push(new Ball());
    for (let i = 0; i < CLUMPS; i++)
      this.clumps.push({ x: 0, y: 0, z: 0, size: 0, wait: i < 9 ? 1 : 120 + i * 50, vx: 0, vz: 0, big: i < BIG }); // prettier-ignore
    for (let i = 0; i < 256; i++) this.events.push({ what: "go", x: 0, y: 0, z: 0, n: 0, who: -1 });
    this.kickOff();
    if (setup.seconds === 0) this.phase = "play";
    this.nextWeather();
  }

  tell(what: What, x: number, y: number, z: number, n = 0, who = -1): void {
    if (this.eventCount >= this.events.length) return;
    const e = this.events[this.eventCount++]!;
    e.what = what;
    e.x = x;
    e.y = y;
    e.z = z;
    e.n = n;
    e.who = who;
  }

  kickOff(): void {
    const { long, wide } = this.tub.shape;
    this.phase = "count";
    this.since = 0;
    this.water.settle(0.1);
    // The same places for both sides, mirrored through the middle.
    const plan = this.chance.below(3);
    for (const boat of this.boats) {
      const seat = this.boats.filter((b) => b.team === boat.team && b.index < boat.index).length;
      const side = boat.team === 0 ? -1 : 1;
      const [back, off] = (
        [
          [[0.42, 0.42], [0.62, 0], [0.42, -0.42]],
          [[0.55, 0], [0.45, 0.5], [0.45, -0.5]],
          [[0.45, -0.3], [0.45, 0.3], [0.7, 0]],
        ] as const
      )[plan]![seat % 3]!; // prettier-ignore
      const [x, z] = [side * long * back, side * wide * off];
      boat.stand(x, z, -x, -z);
      boat.foam = Math.max(boat.foam, START_FOAM);
      if (this.setup.seconds > 0) boat.foam = START_FOAM;
    }
    this.balls.forEach((ball, i) => {
      const off = this.balls.length > 1 ? (i ? 5 : -5) : 0;
      this.put(ball, 0, 2.6, off);
    });
  }
  /** The ball rests at a place. */
  put(ball: Ball, x: number, y: number, z: number): void {
    const { twist } = this.setup;
    Object.assign(ball, { x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, away: false, above: 0, goes: -1, flown: false, wave: -1 }); // prettier-ignore
    ball.radius = twist === "giant" ? 2.15 : twist === "soap" ? 1.5 : BALL.radius;
    ball.touched.length = ball.when.length = 0;
    this.foresee(ball);
  }

  step(): void {
    this.tick++;
    this.since++;
    this.recent = this.eventCount;
    const { phase } = this;
    if (phase === "count") {
      if (this.since % HZ === 1 && this.since < COUNT)
        this.tell("count", 0, 3, 0, 3 - Math.floor(this.since / HZ));
      if (this.since >= COUNT) {
        this.phase = "play";
        this.since = 0;
        this.tell("go", 0, 3, 0);
      }
    } else if (phase === "goal" && this.since >= CHEER) this.kickOff();
    this.water.step(this.tub.calm);
    if (this.phase !== "count" && this.phase !== "over") this.weather();
    this.foams();
    const halted = this.phase === "count" || this.phase === "over";
    for (const boat of this.boats) {
      if (halted) Object.assign(boat.input, { x: 0, y: 0, hop: false, thump: false, boost: false, skid: false }); // prettier-ignore
      boat.read();
      this.sail(boat);
    }
    this.bumps();
    for (const ball of this.balls) this.roll(ball);
    if (this.tick % 5 === 0) for (const ball of this.balls) this.foresee(ball);
    if (this.phase === "play" && this.setup.seconds > 0) {
      if (this.golden) this.clock++;
      else if (--this.clock <= 0) {
        if (this.score[0] !== this.score[1]) this.finish();
        else {
          this.golden = true;
          this.clock = 0;
          this.tell("golden", 0, 3, 0);
        }
      }
    }
  }
  private finish(): void {
    this.phase = "over";
    this.since = 0;
    this.tell("over", 0, 3, 0);
  }

  // ---------------------------------------------------------------- boats

  private sail(b: Boat): void {
    const { shape } = this.tub;
    const { water } = this;
    const { input } = b;
    if (b.rest > 0) b.rest--;
    if (b.off > 0) b.off--;
    let { x: steer, y: gas } = input;
    let { boost, skid } = input;
    if (b.sunk > 0) {
      b.sunk--;
      steer = gas = 0;
      boost = skid = false;
    }
    water.at(b.x, b.z);
    const swell = spot.h;
    const rising = spot.v;
    // Metres over the water, and the way up from it.
    let l = 1 / Math.sqrt(1 + spot.sx * spot.sx + spot.sz * spot.sz);
    const over = (b.y - swell) * l;
    let nx = -spot.sx * l;
    let ny = l;
    let nz = -spot.sz * l;
    const inside = probe(shape, b.x, b.y, b.z);
    // Water and wall run into each other in a hollow.
    const SOFT = 1.3;
    let wall = 0.5 + (0.5 * (over - inside)) / SOFT;
    wall = wall < 0 ? 0 : wall > 1 ? 1 : wall;
    if (hit.film) wall = 0;
    const far = hit.film ? over : over + (inside - over) * wall - SOFT * wall * (1 - wall);
    nx += (hit.x - nx) * wall;
    ny += (hit.y - ny) * wall;
    nz += (hit.z - nz) * wall;
    l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    nx *= l;
    ny *= l;
    nz *= l;
    const was = b.held;
    const reach = was ? RIDE + 0.28 + 0.35 * wall : RIDE + 0.05;
    const float = b.sunk > 0 ? -1 : RIDE;
    b.held = b.off === 0 && far < reach;
    b.dip = float - far;
    let ax = 0;
    let ay = -FALL;
    let az = 0;
    const vn = b.vx * nx + b.vy * ny + b.vz * nz - rising * (1 - wall) * ny;
    if (b.held) {
      if (!was) this.land(b, vn, wall);
      b.air = 0;
      b.whirled = false;
      b.wall = wall;
      b.nx = nx;
      b.ny = ny;
      b.nz = nz;
      // The film of water on the wall carries a part of the weight.
      ay += FALL * 0.62 * wall;
      const deep = float - far;
      let push: number;
      if (deep > 0) {
        push = deep * (150 + 260 * wall) - vn * (vn < 0 ? 15 + 12 * wall : 3 + 14 * wall);
        const most = 120 + 300 * wall;
        if (push > most) push = most;
      } else push = -(3 + 15 * wall) - vn * (1 + 9 * wall);
      if (b.sunk > 0 && push > 40) push = 40;
      ax += nx * push;
      ay += ny * push;
      az += nz * push;
      this.drive(b, steer, gas, boost, skid);
      // The hull comes to lie on what carries it.
      const lie = 11 * DT;
      b.turn(
        (b.uy * nz - b.uz * ny) * lie,
        (b.uz * nx - b.ux * nz) * lie,
        (b.ux * ny - b.uy * nx) * lie,
      );
      b.pitch = b.roll = 0;
      if (b.hopNow && b.sunk === 0) this.hop(b, swell, rising);
      else if (b.thumpNow && b.rest === 0 && b.sunk === 0) this.thump(b);
    } else {
      b.wall = 0;
      b.air++;
      if (b.growing > 0) {
        if (input.hop) {
          b.growing--;
          ax += b.nx * BOAT.holdGain;
          ay += b.ny * BOAT.holdGain;
          az += b.nz * BOAT.holdGain;
        } else b.growing = 0;
      }
      this.fly(b, steer, gas, boost, skid);
    }
    b.vx += ax * DT;
    b.vy += ay * DT;
    b.vz += az * DT;
    // The water on a slope runs down, and what swims goes with it.
    const v = b.speed;
    if (v > BOAT.most) {
      const s = BOAT.most / v;
      b.vx *= s;
      b.vy *= s;
      b.vz *= s;
    }
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    b.z += b.vz * DT;
    this.contain(b);
    if (b.held && wall < 0.5) {
      // A hull ploughs.
      const s = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
      if (s > 4) {
        water.push(b.x - b.fx, b.z - b.fz, 1.3, -s * 0.012);
        if (this.tick % 2 === 0) water.froth(b.x - b.fx * 1.4, b.z - b.fz * 1.4, 1, s * 0.0045 * (b.boosting ? 2.2 : 1)); // prettier-ignore
      }
    }
  }
  /** Never through the wall. */
  private contain(b: Boat): void {
    const d = probe(this.tub.shape, b.x, b.y, b.z);
    const least = hit.film ? 1 : 0.3;
    if (d >= least) return;
    b.x += hit.x * (least - d);
    b.y += hit.y * (least - d);
    b.z += hit.z * (least - d);
    const vn = b.vx * hit.x + b.vy * hit.y + b.vz * hit.z;
    if (vn >= 0) return;
    const k = hit.film ? 1.35 : 1;
    b.vx -= hit.x * vn * k;
    b.vy -= hit.y * vn * k;
    b.vz -= hit.z * vn * k;
    if (hit.film && vn < -4) this.tell("film", b.x, b.y, b.z, -vn, b.index);
  }
  private land(b: Boat, vn: number, wall: number): void {
    const hard = -vn;
    b.whirl = 0;
    b.growing = 0;
    if (wall > 0.5) {
      b.diving = false;
      if (hard > 5) this.tell("land", b.x, b.y, b.z, hard, b.index);
      return;
    }
    if (b.diving || hard > 13) {
      const force = (b.diving ? 1.15 : 0.6) * b.kind.thump * Math.min(1.6, hard / 14);
      this.water.push(b.x, b.z, 2.6, -15 * force);
      this.water.froth(b.x, b.z, 3.6, 0.9 * force);
      this.tell("slam", b.x, this.water.at(b.x, b.z), b.z, force, b.index);
      if (b.diving) this.lift(b, 6.5, 6 * force);
      b.vx *= 0.8;
      b.vz *= 0.8;
    } else if (hard > 3) {
      this.water.push(b.x, b.z, 1.7, -hard * 0.4);
      this.water.froth(b.x, b.z, 2, hard * 0.035);
      this.tell("splash", b.x, this.water.at(b.x, b.z), b.z, hard, b.index);
    }
    b.diving = false;
  }
  /** What floats near a slam is thrown up, balls above all. */
  private lift(b: Boat, reach: number, speed: number): void {
    for (const ball of this.balls) {
      const [dx, dz] = [ball.x - b.x, ball.z - b.z];
      const d = Math.sqrt(dx * dx + dz * dz);
      if (ball.away || d > reach || ball.y > ball.radius + 1.6) continue;
      const s = 1 - d / reach;
      ball.vy += speed * (0.5 + s);
      ball.vx += (dx / (d + 0.5)) * speed * s * 0.8;
      ball.vz += (dz / (d + 0.5)) * speed * s * 0.8;
      this.touch(ball, b, 0);
      b.tally.waves++;
    }
  }

  private drive(b: Boat, steer: number, gas: number, boost: boolean, skid: boolean): void {
    const { kind, nx, ny, nz } = b;
    // Ahead and aside along what carries it.
    const d = b.fx * nx + b.fy * ny + b.fz * nz;
    let tx = b.fx - d * nx;
    let ty = b.fy - d * ny;
    let tz = b.fz - d * nz;
    const l = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
    tx *= l;
    ty *= l;
    tz *= l;
    const sx = ty * nz - tz * ny;
    const sy = tz * nx - tx * nz;
    const sz = tx * ny - ty * nx;
    const along = b.vx * tx + b.vy * ty + b.vz * tz;
    const aside = b.vx * sx + b.vy * sy + b.vz * sz;
    let a = 0;
    const top = BOAT.drive * kind.speed;
    b.boosting = boost && b.foam > 0;
    if (gas > 0.05) {
      if (along < 0) a = BOAT.brake * gas;
      else if (along < top * gas) a = BOAT.gain * kind.gain * (1.15 - along / (top * gas)) + 1.5;
      else a = -0.5 * (along - top * gas);
    } else if (gas < -0.05) {
      if (along > 0.5) a = BOAT.brake * gas;
      else if (along > BOAT.reverse * gas) a = BOAT.gain * 0.8 * gas;
    } else a = -along * 0.55;
    if (b.boosting) {
      this.burn(b);
      const most = BOAT.boost * kind.speed;
      a = along < most ? BOAT.foamGain * (1.1 - along / most) + 5 : 0;
    }
    const grip = (skid ? BOAT.skidGrip : BOAT.grip) * (1 + b.wall);
    const side = -aside * Math.min(1, grip * DT) + 0;
    b.vx += tx * a * DT + sx * side;
    b.vy += ty * a * DT + sy * side;
    b.vz += tz * a * DT + sz * side;
    // Turns when it moves; tighter when it skids, wider when it is fast.
    const s = along < 0 ? -along : along;
    const quick = Math.min(1, 0.3 + s / 6) * (1 - 0.34 * Math.min(1, s / 25));
    const want = -steer * BOAT.turn * kind.turn * quick * (skid ? 1.75 : 1) * (along < -1 ? -1 : 1);
    b.yaw += (want - b.yaw) * Math.min(1, 13 * DT);
    const t = b.yaw * DT;
    b.turn(nx * t, ny * t, nz * t);
  }
  private burn(b: Boat): void {
    if (this.setup.twist !== "suds") b.foam = Math.max(0, b.foam - BOAT.burns * DT);
  }

  private hop(b: Boat, swell: number, rising: number): void {
    const { kind } = b;
    let up = BOAT.hop * kind.hop;
    // From a crest one goes higher: it gives what it has.
    const crest = b.wall < 0.4 ? Math.min(6.5, Math.max(0, swell) * 3.6 + Math.max(0, rising) * 0.75) : 0; // prettier-ignore
    const vn = b.vx * b.nx + b.vy * b.ny + b.vz * b.nz;
    if (vn < 0) up -= vn;
    up += crest;
    b.vx += b.nx * up;
    b.vy += b.ny * up;
    b.vz += b.nz * up;
    b.held = false;
    b.off = 9;
    b.growing = BOAT.hold;
    if (crest > 2.2) {
      b.tally.crests++;
      this.tell("crest", b.x, b.y, b.z, crest, b.index);
    } else this.tell("hop", b.x, b.y, b.z, up, b.index);
  }

  private thump(b: Boat): void {
    const { kind } = b;
    b.rest = BOAT.thumpRest;
    if (b.wall > 0.55) {
      // Off the wall, into the tub.
      b.vx += b.nx * 10;
      b.vy += b.ny * 10 + 3.5;
      b.vz += b.nz * 10;
      b.held = false;
      b.off = 12;
      this.tell("kick", b.x, b.y, b.z, 1, b.index);
      return;
    }
    const l = 1 / (Math.sqrt(b.fx * b.fx + b.fz * b.fz) || 1);
    const [dx, dz] = [b.fx * l, b.fz * l];
    this.water.crescent(
      b.x + dx * 2.9,
      b.z + dz * 2.9,
      dx,
      dz,
      (1.35 + Math.min(16, b.speed) * 0.028) * kind.thump,
      4.8,
    );
    this.water.froth(b.x + dx * 2, b.z + dz * 2, 2.6, 0.55);
    b.vy -= 1.6;
    for (const ball of this.balls) {
      const [ox, oz] = [ball.x - b.x, ball.z - b.z];
      const along = ox * dx + oz * dz;
      const side = Math.abs(ox * dz - oz * dx);
      if (along > 0 && along < 12 && side < 4 && ball.y < ball.radius + 1) ball.wave = b.index;
    }
    this.tell("thump", b.x + dx * 1.6, b.y, b.z + dz * 1.6, kind.thump, b.index);
  }

  private fly(b: Boat, steer: number, gas: number, boost: boolean, skid: boolean): void {
    const { kind, input } = b;
    if (b.hopNow && !b.whirled && b.sunk === 0 && b.off < 4) {
      // Once around itself, and off to where the stick points.
      const l = 1 / (Math.sqrt(b.fx * b.fx + b.fz * b.fz) || 1);
      const [fx, fz] = [b.fx * l, b.fz * l];
      let [dx, dz] = [fx * input.y - fz * input.x, fz * input.y + fx * input.x];
      const n = Math.sqrt(dx * dx + dz * dz);
      if (n < 0.3) [dx, dz] = [fx, fz];
      else [dx, dz] = [dx / n, dz / n];
      b.vx += dx * BOAT.whirl;
      b.vz += dz * BOAT.whirl;
      if (b.vy < 0) b.vy *= 0.35;
      b.vy += 2;
      b.whirl = BOAT.whirlTicks;
      b.whirlWay = input.x > 0 ? -1 : 1;
      b.whirled = true;
      b.growing = 0;
      this.tell("whirl", b.x, b.y, b.z, 1, b.index);
    } else if (b.thumpNow && b.rest === 0 && !b.diving && b.sunk === 0) {
      b.diving = true;
      b.rest = BOAT.thumpRest;
      b.growing = 0;
      b.vy = Math.min(b.vy, 1) - BOAT.dive;
      b.vx *= 0.72;
      b.vz *= 0.72;
      this.tell("dive", b.x, b.y, b.z, 1, b.index);
    }
    b.boosting = boost && b.foam > 0 && b.whirl === 0;
    if (b.boosting) {
      this.burn(b);
      const a = BOAT.foamGain * 1.22 * DT;
      b.vx += b.fx * a;
      b.vy += b.fy * a;
      b.vz += b.fz * a;
    }
    if (b.whirl > 0) {
      b.whirl--;
      const t = (b.whirlWay * 6.283185307179586) / BOAT.whirlTicks;
      b.turn(b.ux * t, b.uy * t, b.uz * t);
      b.pitch = b.yaw = b.roll = 0;
      return;
    }
    b.pitch = towards(b.pitch, -gas * 4.3, gas === 0 ? 4 : 7);
    b.yaw = towards(b.yaw, skid ? 0 : -steer * 3.3 * kind.turn, 7);
    b.roll = towards(b.roll, skid ? steer * 5.4 : 0, 7);
    // Right is ahead x up.
    const rx = b.fy * b.uz - b.fz * b.uy;
    const ry = b.fz * b.ux - b.fx * b.uz;
    const rz = b.fx * b.uy - b.fy * b.ux;
    let wx = rx * b.pitch + b.ux * b.yaw + b.fx * b.roll;
    const wy = ry * b.pitch + b.uy * b.yaw + b.fy * b.roll;
    let wz = rz * b.pitch + b.uz * b.yaw + b.fz * b.roll;
    // Left alone it rights itself, keel down.
    const alone = (gas === 0 ? 1 : 0) * (skid && steer !== 0 ? 0 : 1) * (boost ? 0.25 : 1);
    const right = (b.diving ? 9 : 3.2) * (b.diving ? 1 : alone);
    if (right > 0 && b.air > 6) {
      wx -= b.uz * right;
      wz += b.ux * right;
    }
    b.turn(wx * DT, wy * DT, wz * DT);
  }

  /** Boats against boats. */
  private bumps(): void {
    const { boats } = this;
    const WIDE = 2.3;
    for (let i = 0; i < boats.length; i++)
      for (let k = i + 1; k < boats.length; k++) {
        const a = boats[i]!;
        const b = boats[k]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dz = b.z - a.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > WIDE * WIDE || d2 < 1e-9) continue;
        const d = Math.sqrt(d2);
        dx /= d;
        dy /= d;
        dz /= d;
        const push = (WIDE - d) / 2;
        a.x -= dx * push;
        a.z -= dz * push;
        b.x += dx * push;
        b.z += dz * push;
        a.y -= dy * push * 0.5;
        b.y += dy * push * 0.5;
        const va = a.vx * dx + a.vy * dy + a.vz * dz;
        const vb = b.vx * dx + b.vy * dy + b.vz * dz;
        const shut = va - vb;
        if (shut <= 0) continue;
        const [ma, mb] = [a.kind.push, b.kind.push];
        const j = (1.35 * shut) / (1 / ma + 1 / mb);
        a.vx -= (dx * j) / ma;
        a.vy -= (dy * j) / ma;
        a.vz -= (dz * j) / ma;
        b.vx += (dx * j) / mb;
        b.vy += (dy * j) / mb;
        b.vz += (dz * j) / mb;
        const [x, y, z] = [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2];
        // Head on with foam, or from above: the other one goes under.
        if (a.team !== b.team) {
          if (this.dunks(a, b, dx, dy, dz, va)) continue;
          if (this.dunks(b, a, -dx, -dy, -dz, -vb)) continue;
        }
        if (shut > 4) this.tell("bump", x, y, z, shut, a.index);
      }
  }
  private dunks(a: Boat, b: Boat, dx: number, dy: number, dz: number, speed: number): boolean {
    if (b.sunk > 0 || a.sunk > 0) return false;
    const ahead = a.fx * dx + a.fy * dy + a.fz * dz;
    const rams = speed > 17.5 && ahead > 0.75;
    const falls = a.diving && dy < -0.35;
    if (!rams && !falls) return false;
    b.sunk = 95;
    b.vx *= 0.4;
    b.vz *= 0.4;
    b.vy = Math.min(b.vy, 0) - 5;
    a.tally.dunks++;
    this.water.push(b.x, b.z, 2, -9);
    this.water.froth(b.x, b.z, 3, 0.8);
    this.tell("dunk", b.x, b.y, b.z, 1, a.index);
    return true;
  }

  // ---------------------------------------------------------------- ball

  private touch(ball: Ball, b: Boat, speed: number): void {
    const now = this.tick;
    const mine = b.team === 0 ? 0 : 1;
    const fresh = ball.touched[0] !== b.index || now - (ball.when[0] ?? -99) > 25;
    const threatened = ball.goes === mine && ball.goesIn < 46;
    if (fresh) {
      b.tally.touches++;
      ball.touched.unshift(b.index);
      ball.when.unshift(now);
      ball.touched.length = Math.min(ball.touched.length, 3);
      ball.when.length = ball.touched.length;
    } else ball.when[0] = now;
    if (speed > 0) ball.wave = -1;
    ball.flown = b.air > 10;
    this.foresee(ball);
    if (!fresh || this.phase !== "play") return;
    if (threatened && ball.goes !== mine) {
      b.tally.saves++;
      this.tell("save", ball.x, ball.y, ball.z, 1, b.index);
    } else if (ball.goes === 1 - mine && ball.goesIn < 50) {
      b.tally.shots++;
      this.tell("shot", ball.x, ball.y, ball.z, speed, b.index);
    }
  }

  private meet(ball: Ball, b: Boat): void {
    const [ox, oy, oz] = [ball.x - b.x, ball.y - b.y, ball.z - b.z];
    const r = ball.radius;
    const far = ox * ox + oy * oy + oz * oz;
    if (far > (r + 2) * (r + 2)) return;
    const rx = b.fy * b.uz - b.fz * b.uy;
    const ry = b.fz * b.ux - b.fx * b.uz;
    const rz = b.fx * b.uy - b.fy * b.ux;
    // Where the ball is as the boat sees it, and the hull's nearest point.
    const a = ox * b.fx + oy * b.fy + oz * b.fz;
    const u = ox * b.ux + oy * b.uy + oz * b.uz;
    const s = ox * rx + oy * ry + oz * rz;
    const grown = b.whirl > 0 ? 0.35 : 0;
    const ca = within(a, HULL[0]);
    const cu = within(u, HULL[1]);
    const cs = within(s, b.whirl > 0 ? HULL[0] : HULL[2]);
    const [da, du, ds] = [a - ca, u - cu, s - cs];
    let d = Math.sqrt(da * da + du * du + ds * ds);
    const reach = r + grown;
    if (d >= reach) return;
    let nx: number;
    let ny: number;
    let nz: number;
    if (d < 1e-4) {
      d = Math.sqrt(far) || 1;
      [nx, ny, nz] = [ox / d, oy / d, oz / d];
      d = 0;
    } else {
      nx = (b.fx * da + b.ux * du + rx * ds) / d;
      ny = (b.fy * da + b.uy * du + ry * ds) / d;
      nz = (b.fz * da + b.uz * du + rz * ds) / d;
    }
    const deep = reach - d;
    ball.x += nx * deep;
    ball.y += ny * deep;
    ball.z += nz * deep;
    const rvx = ball.vx - b.vx;
    const rvy = ball.vy - b.vy;
    const rvz = ball.vz - b.vz;
    const vn = rvx * nx + rvy * ny + rvz * nz;
    if (vn >= 0) return;
    const mk = b.kind.push;
    const j = (-1.42 * vn) / (1 / BALL.weight + 1 / mk);
    b.vx -= (nx * j) / mk;
    b.vy -= ((ny * j) / mk) * 0.6;
    b.vz -= (nz * j) / mk;
    const rel = Math.sqrt(rvx * rvx + rvy * rvy + rvz * rvz);
    struck(b, nx, ny, nz, j, rel, ox, oy, oz, b.fx, b.fy, b.fz);
    ball.vx += blow.x;
    ball.vy += blow.y;
    ball.vz += blow.z;
    if (b.diving && b.y > ball.y) ball.vy -= 5;
    if (ball.wave === b.index) ball.wave = -1;
    if (rel > 1.5) this.tell("touch", ball.x - nx * r, ball.y - ny * r, ball.z - nz * r, rel, b.index); // prettier-ignore
    this.touch(ball, b, rel);
  }

  private roll(ball: Ball): void {
    if (ball.above > 0) {
      // Down the plughole, up the pipes.
      if (--ball.above > 0) return;
      this.put(ball, 0, this.tub.shape.top - 2.6, 0);
      ball.vx = this.chance.between(-3, 3);
      ball.vz = this.chance.between(-3, 3);
      this.tell("plug", ball.x, ball.y, ball.z, 1);
    }
    if (ball.away) return;
    if (this.phase === "count") {
      ball.y = 2.2 + 0.18 * wave(this.since / 100);
      return;
    }
    for (const b of this.boats) if (b.sunk < 40) this.meet(ball, b);
    const { water } = this;
    const soap = this.setup.twist === "soap";
    if (soap && this.phase === "play" && ball.radius > 0.72) ball.radius -= 0.00028;
    ball.vy -= this.fall * DT;
    water.at(ball.x, ball.z);
    const r = ball.radius;
    const under = spot.h - (ball.y - r);
    if (under > 0 && Math.abs(ball.x) < this.tub.shape.long + PIPE.long) {
      const s = Math.min(1, under / (2 * r));
      const wet = Math.min(1, s * 5);
      const rel = ball.vy - spot.v;
      if (rel < -3.5 && s < 0.25) {
        water.push(ball.x, ball.z, r * 1.2, rel * 0.32);
        water.froth(ball.x, ball.z, r * 1.6, -rel * 0.02);
        if (rel < -5) this.tell("splash", ball.x, spot.h, ball.z, -rel);
        water.at(ball.x, ball.z);
      }
      ball.vy += (s * 60 - rel * (rel < 0 ? 3.4 : 2.6) * wet) * DT;
      // A steep wave carries it along, more than its slope alone would.
      const steep = spot.sx * spot.sx + spot.sz * spot.sz;
      const surf = (25 + 82 * Math.min(1, steep * 3)) * wet * DT;
      ball.vx -= spot.sx * surf;
      ball.vz -= spot.sz * surf;
      const slow = 1 - (soap ? 0.3 : 0.5) * wet * DT;
      ball.vx *= slow;
      ball.vz *= slow;
      if (ball.wave >= 0 && spot.h > 0.35) {
        // A wave that somebody made has it: that counts as a touch.
        const b = this.boats[ball.wave]!;
        ball.wave = -1;
        b.tally.waves++;
        this.touch(ball, b, 0);
      }
      const turn = 0.06;
      ball.wx += (ball.vz / r - ball.wx) * turn;
      ball.wz += (-ball.vx / r - ball.wz) * turn;
      ball.wy *= 0.99;
    }
    const v = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz);
    const drag = 1 - (0.06 + v * 0.0035) * DT;
    const s = v > BALL.most ? BALL.most / v : drag;
    ball.vx *= s;
    ball.vy *= s;
    ball.vz *= s;
    ball.x += ball.vx * DT;
    ball.y += ball.vy * DT;
    ball.z += ball.vz * DT;
    const d = probe(this.tub.shape, ball.x, ball.y, ball.z);
    if (d < r) {
      const { x, y, z, film } = hit;
      ball.x += x * (r - d);
      ball.y += y * (r - d);
      ball.z += z * (r - d);
      const vn = ball.vx * x + ball.vy * y + ball.vz * z;
      if (vn < 0) {
        const e = vn > -1.2 ? 1 : film ? 1.5 : 1.7;
        ball.vx -= x * vn * e;
        ball.vy -= y * vn * e;
        ball.vz -= z * vn * e;
        if (vn < -2.5) this.tell(film ? "film" : "bounce", ball.x - x * r, ball.y - y * r, ball.z - z * r, -vn); // prettier-ignore
        // It rolls along what it touches.
        ball.wx += ((y * ball.vz - z * ball.vy) / r - ball.wx) * 0.4;
        ball.wy += ((z * ball.vx - x * ball.vz) / r - ball.wy) * 0.4;
        ball.wz += ((x * ball.vy - y * ball.vx) / r - ball.wz) * 0.4;
      }
    }
    if (Math.abs(ball.x) > this.tub.shape.long + 0.7 && this.phase === "play") this.scored(ball);
  }

  private scored(ball: Ball): void {
    const team = ball.x > 0 ? 0 : 1;
    this.tell("goal", ball.x, ball.y, ball.z, team, ball.touched[0] ?? -1);
    if (this.onGoal) return this.onGoal(team, ball);
    ball.away = true;
    this.score[team]++;
    const who = ball.touched.find((i) => this.boats[i]!.team === team) ?? -1;
    const at = ball.touched.indexOf(who);
    // Whoever shot keeps the goal, though a defender brushed the ball on its way in.
    const own = who < 0 || (at > 0 && this.tick - ball.when[at]! > SHOT);
    const next = ball.touched.find((i, k) => k > at && i !== who);
    const helps = who >= 0 && !own && next !== undefined && this.boats[next]!.team === team && this.tick - ball.when[ball.touched.indexOf(next)]! < 400; // prettier-ignore
    this.last = {
      team,
      who: own ? (ball.touched[0] ?? -1) : who,
      help: helps ? next : -1,
      own: own && ball.touched.length > 0,
      speed: Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy + ball.vz * ball.vz),
    };
    if (who >= 0 && !own) {
      const { tally } = this.boats[who]!;
      tally.goals++;
      if (ball.flown) tally.air++;
    }
    if (helps) this.boats[next]!.tally.assists++;
    // The pipe coughs: everybody near is washed back.
    const px = Math.sign(ball.x) * (this.tub.shape.long - 3);
    this.water.push(px, 0, 4.5, 16);
    this.water.froth(px, 0, 8, 1);
    for (const b of this.boats) {
      const [dx, dz] = [b.x - px * 1.15, b.z];
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > 13) continue;
      const s = 1 - d / 13;
      b.vx += (dx / (d + 0.5)) * 15 * s;
      b.vz += (dz / (d + 0.5)) * 15 * s;
      b.vy += 8 * s;
      b.off = 8;
    }
    if (this.golden) return this.finish();
    // With two balls the other one stays in play.
    if (this.balls.some((o) => !o.away || o.above > 0)) {
      ball.above = 170;
      return;
    }
    this.phase = "goal";
    this.since = 0;
  }

  /** Where the ball will be if nobody touches it, over still water. */
  private foresee(ball: Ball): void {
    const { path } = ball;
    flight.x = ball.x;
    flight.y = ball.y;
    flight.z = ball.z;
    flight.vx = ball.vx;
    flight.vy = ball.vy;
    flight.vz = ball.vz;
    ball.goes = -1;
    for (let i = 0; i < PLACES; i++) {
      foreseeStep(this.tub.shape, ball.radius, this.fall);
      path[i * 3] = flight.x;
      path[i * 3 + 1] = flight.y;
      path[i * 3 + 2] = flight.z;
      if (ball.goes < 0 && Math.abs(flight.x) > this.tub.shape.long + 0.7) {
        // Towards +x lies the goal of team 1.
        ball.goes = flight.x > 0 ? 1 : 0;
        ball.goesIn = i;
      }
    }
  }
  /** How fast a ball falls. */
  get fall(): number {
    return BALL.fall * (this.setup.twist === "giant" ? 0.75 : 1);
  }

  // ---------------------------------------------------------------- foam

  private foams(): void {
    const { shape } = this.tub;
    for (const c of this.clumps) {
      if (c.wait > 0) {
        if (--c.wait > 0) continue;
        for (let i = 0; i < 20; i++) {
          c.x = this.chance.between(-shape.long + 5, shape.long - 5);
          c.z = this.chance.between(-shape.wide + 3.5, shape.wide - 3.5);
          if (probe(shape, c.x, 0.2, c.z) > 1.3 && !this.boats.some((b) => Math.abs(b.x - c.x) + Math.abs(b.z - c.z) < 6)) break; // prettier-ignore
        }
        c.size = 0.05;
        c.vx = c.vz = 0;
      }
      c.size = Math.min(1, c.size + 0.02);
      this.water.at(c.x, c.z);
      c.y = spot.h;
      c.vx = (c.vx - spot.sx * 16 * DT) * 0.985;
      c.vz = (c.vz - spot.sz * 16 * DT) * 0.985;
      const x = c.x + c.vx * DT;
      const z = c.z + c.vz * DT;
      if (probe(shape, x, 0.2, z) > 1) {
        c.x = x;
        c.z = z;
      } else {
        c.vx = hit.x;
        c.vz = hit.z;
      }
      if (this.phase === "count") continue;
      const reach = c.big ? 2.5 : 2;
      for (const b of this.boats) {
        const [dx, dy, dz] = [b.x - c.x, b.y - c.y, b.z - c.z];
        if (dx * dx + dy * dy + dz * dz > reach * reach || b.foam >= b.most || b.sunk > 0) continue;
        b.foam = Math.min(b.most, b.foam + (c.big ? 45 : 15) * c.size);
        c.size = 0;
        c.wait = c.big ? 420 : 200 + this.chance.below(120);
        this.tell("scoop", c.x, c.y, c.z, c.big ? 1 : 0, b.index);
        break;
      }
    }
    if (this.setup.twist === "suds") for (const b of this.boats) b.foam = b.most;
  }

  // ---------------------------------------------------------------- what the tub does

  private nextWeather(): void {
    const { shape, weather, every } = this.tub;
    const { chance, doing } = this;
    const often = this.setup.twist === "storm" ? 0.33 : 1;
    doing.on = false;
    doing.tick = -Math.floor(chance.between(every[0], every[1]) * often) - WARN;
    doing.way = chance.next() < 0.5 ? -1 : 1;
    if (weather === "tap") {
      doing.x = 0;
      doing.z = doing.way * (shape.wide - 5.4);
    } else
      for (let i = 0; i < 12; i++) {
        doing.x = chance.between(-shape.long + 6, shape.long - 6);
        doing.z = chance.between(-shape.wide + 4, shape.wide - 4);
        if (probe(shape, doing.x, 0, doing.z) > 1.35) break;
      }
  }
  /** Calls for balls and boats within `r` of a place. */
  private shove(x: number, z: number, r: number, out: number, up: number, low = 2.4): void {
    for (const o of [...this.balls, ...this.boats]) {
      const [dx, dz] = [o.x - x, o.z - z];
      const d2 = dx * dx + dz * dz;
      if (d2 > r * r || o.y > low) continue;
      const d = Math.sqrt(d2);
      const s = 1 - d / r;
      o.vx += (dx / (d + 0.2)) * out * s;
      o.vz += (dz / (d + 0.2)) * out * s;
      o.vy += up * (0.4 + 0.6 * s);
      if (up > 3 && o instanceof Boat) o.off = 8;
    }
  }
  private weather(): void {
    const { doing: w, water, tub } = this;
    const { shape } = tub;
    w.tick++;
    if (w.tick === -WARN) this.tell("weather", w.x, 0, w.z, 0);
    if (w.tick >= 0) {
      if (!w.on) {
        w.on = true;
        this.tell("weather", w.x, 0, w.z, 1);
      }
      const t = w.tick;
      const fade = Math.min(1, t / 30, (tub.lasts - t) / 30);
      if (tub.weather === "tap") {
        water.push(w.x, w.z, 1.9, -1.05 * fade * (1 + 0.5 * wave(t / 41)));
        water.froth(w.x, w.z, 4, 0.08 * fade);
        this.shove(w.x, w.z, 5.5, 0.5 * fade, 0, 9);
      } else if (tub.weather === "boil") {
        if (t === 1) {
          water.push(w.x, w.z, 2.8, 21);
          water.froth(w.x, w.z, 4, 1);
          this.shove(w.x, w.z, 4.2, 3, 12.5);
          this.tell("geyser", w.x, 0, w.z, 1);
        }
        water.froth(w.x, w.z, 2.5, 0.05 * fade);
      } else if (tub.weather === "jets") {
        // Along one side forth, along the other one back.
        for (const o of [...this.balls, ...this.boats]) {
          if (o.y > 1.8 + water.at(o.x, o.z)) continue;
          const side = o.z / shape.wide;
          const s = side > 0.2 ? side - 0.2 : side < -0.2 ? side + 0.2 : 0;
          o.vx += s * 13 * w.way * fade * DT * (o instanceof Boat ? 0.7 : 1);
        }
        for (const s of [-1, 1])
          water.push(-s * w.way * (shape.long - 7), s * (shape.wide - 3.2), 1.5, 0.5 * fade * wave(t / 23)); // prettier-ignore
        water.froth(-w.way * (shape.long - 7), shape.wide - 3.4, 2.2, 0.05 * fade);
        water.froth(w.way * (shape.long - 7), -shape.wide + 3.4, 2.2, 0.05 * fade);
      } else if (tub.weather === "drip") {
        if (t === 40) {
          water.push(w.x, w.z, 2.4, -17);
          water.froth(w.x, w.z, 3, 0.7);
          this.shove(w.x, w.z, 3.4, 9, 2);
          this.tell("drop", w.x, 0, w.z, 1);
        }
      } else {
        const push = 4.6 * fade * w.way * DT;
        for (const ball of this.balls) ball.vz += push;
        for (const b of this.boats) if (!b.held) b.vz += push * 0.6;
        const x = this.chance.between(-shape.long, shape.long);
        water.push(x, this.chance.between(-shape.wide, shape.wide), 1.5, -2.2 * fade);
      }
      if (t >= tub.lasts) this.nextWeather();
    }
    // Rain always falls on the pond.
    if (tub.weather === "gust" && this.tick % 7 === 0)
      water.push(this.chance.between(-shape.long, shape.long), this.chance.between(-shape.wide, shape.wide), 1, -0.9); // prettier-ignore
    if (this.setup.twist === "plug") this.drain();
  }
  private drain(): void {
    this.plug++;
    if (this.plug === -WARN) this.tell("plug", 0, 0, 0, 0);
    if (this.plug < 0) return;
    if (this.plug >= PLUG.lasts) {
      this.plug = -PLUG.every;
      return;
    }
    const fade = Math.min(1, this.plug / 60, (PLUG.lasts - this.plug) / 60);
    this.water.funnel(0, 0, 7, 1.02 * fade);
    for (const o of [...this.balls, ...this.boats]) {
      const d = Math.sqrt(o.x * o.x + o.z * o.z);
      if (d > PLUG.reach || o.y > 3) continue;
      const s = (1 - d / PLUG.reach) * fade * DT;
      const [dx, dz] = [o.x / (d + 0.3), o.z / (d + 0.3)];
      const pull = o instanceof Boat ? 12 : 16;
      o.vx -= (dx * pull + dz * 11) * s;
      o.vz -= (dz * pull - dx * 11) * s;
      if (d > 1.25 || fade < 1) continue;
      this.tell("gulp", 0, 0, 0, 1, o instanceof Boat ? o.index : -1);
      if (o instanceof Ball) {
        o.away = true;
        o.above = 70;
      } else {
        o.stand(0, 0, o.fx, o.fz);
        o.y = this.tub.shape.top - 3;
        o.held = false;
        o.vy = -2;
        o.vx = this.chance.between(-6, 6);
        o.vz = this.chance.between(-6, 6);
      }
    }
  }
}
