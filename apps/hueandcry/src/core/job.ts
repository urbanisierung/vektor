/** What jobs are made of: steps, each with a goal that arrow, map and computer player read, and what makes it done or lost. */
import { type Cop, follow, ME } from "./police";
import { colour, Driver, speed, spec, type Vehicle } from "./car";
import { type P2, spread } from "./map";
import { coat, COATS, DT, HZ, type KindId, kindOf, KINDS, paint, type PaintId, STAGES } from "./tuning"; // prettier-ignore
import { Mood, newWalker, type Walker } from "./folk";
import { send, think } from "./traffic";
import { nothing, seeCar, seeWalker } from "./sight";
import type { World } from "./world";

export type Giver = "ottilie" | "bruno" | "quill";
export type Line = readonly [Giver | "me" | "vane" | "someone", string];
/** A place, or metres on the map as in `map.ts`. */
export type Spot = string | P2;
export type How = "reach" | "stop" | "enter" | "foot" | "spray" | "follow" | "lose" | "lead" | "use" | "coat" | "look" | "sink"; // prettier-ignore
export interface Goal {
  how: How;
  x: number;
  z: number;
  r: number;
  car: Vehicle | null;
  /** Colour that is asked for, -1 any. */
  colour: number;
}
export interface Step {
  /** What to do, in one short line. */
  text: string;
  lines?: readonly Line[];
  /** Metres and seconds, for the display: how far something has come, 0..1, and what it is. */
  meter?: (r: Run, w: World) => readonly [string, number] | null;
  on?: (r: Run, w: World) => void;
  tick?: (r: Run, w: World) => void;
  goal: (r: Run, w: World) => Goal | null;
  done: (r: Run, w: World) => boolean;
  lost?: (r: Run, w: World) => string | null;
  use?: (r: Run, w: World) => boolean;
  /** The alarm does not fade meanwhile. */
  holds?: boolean;
}
export interface Stroke {
  text: string;
  test: (r: Run, w: World) => boolean;
}
export interface Job {
  id: string;
  title: string;
  giver: Giver;
  /** What the voice on the telephone says. */
  call: readonly Line[];
  /** Where the telephone rings; also where one stands when it begins. */
  phone: string;
  hour?: number;
  rain?: number;
  pay: number;
  set?: (r: Run, w: World) => void;
  steps: readonly Step[];
  /** Work that comes with a vehicle: nothing is moved for it, and it just ends. */
  side?: true;
  /** Too long to do all over: whoever is caught goes on from there, and cars come back out of the harbour. */
  stubborn?: true;
  /** Two marks of skill beside that of having done it. */
  strokes: readonly [Stroke, Stroke];
  after: readonly Line[];
}
export interface Script {
  car: Vehicle;
  route: readonly Spot[];
  at: number;
  loop: boolean;
  hurry: number;
  arrived: boolean;
  /** Waits for this step. */
  until: number;
  /** Steps for which it has not come on. */
  still: number;
  /** Where it last got on. */
  x: number;
  z: number;
}

export const where = (
  w: World,
  spot: Spot,
  inside = true,
): { x: number; z: number; yaw: number } => {
  // prettier-ignore
  if (typeof spot !== "string") {
    const [x, z] = spread(spot);
    return { x, z, yaw: 0 };
  }
  const p = w.city.place(spot);
  const e = w.city.edges[p.edge]!;
  const side = (p.roadX - w.city.nodes[e.a]!.x) * -e.dz + (p.roadZ - w.city.nodes[e.a]!.z) * e.dx;
  const yaw = Math.atan2(e.dz, e.dx) + (side > 0 ? 0 : Math.PI);
  return inside && p.cover ? { x: p.x, z: p.z, yaw } : { x: p.roadX, z: p.roadZ, yaw };
};

export class Run {
  i = 0;
  readonly cars = new Map<string, Vehicle>();
  readonly people = new Map<string, Walker>();
  readonly scripts: Script[] = [];
  /** Steps since the job and since this step of it began. */
  time = 0;
  since = 0;
  state: "on" | "done" | "failed" = "on";
  reason = "";
  /** Seconds left, -1: no clock. */
  clock = -1;
  /** 1 whole, 0 broken: something that must not be shaken. -1 nothing. */
  whole = -1;
  /** What is said when nothing is left of it. */
  broken = "It has gone out of tune, and into pieces.";
  fragile = "";
  /** How much of a jolt it feels. */
  frail = 1;
  private readonly homes = new Map<Vehicle, { x: number; z: number; yaw: number }>();
  /** Free to use by the steps. */
  n = 0;
  meterValue = 0;
  readonly marks: Record<string, number> = {};
  statements = 0;
  private readonly atStart: number;
  worst = 0;
  strokes: [boolean, boolean, boolean] = [false, false, false];
  goal: Goal | null = null;
  private lastV = [0, 0];
  constructor(
    readonly job: Job,
    w: World,
  ) {
    this.atStart = w.stats.seen;
    w.run = this;
  }
  /** `there`: where one is, as things are. */
  begin(w: World, there = false): void {
    const { job } = this;
    if (there) {
      job.set?.(this, w);
      this.enter(w);
      return;
    }
    w.calm();
    for (const v of w.vehicles) if (v.kept && v.kept !== "tram") v.gone = true;
    for (const f of w.folk) if (f.kept && f.kept !== "police") f.gone = true;
    if (job.hour !== undefined) w.hour = job.hour;
    if (job.rain !== undefined) {
      w.rain = w.rainTo = job.rain;
      w.wet = job.rain > 0 ? 1 : w.wet;
      w.holdRain = true;
    }
    const p = w.city.place(job.phone);
    w.put(p.doorX, p.doorZ, p.yaw);
    job.set?.(this, w);
    w.happen("job", p.doorX, p.doorZ, 0, job.title);
    this.enter(w);
  }
  get at(): Step {
    return this.job.steps[this.i]!;
  }
  get holds(): boolean {
    return this.state === "on" && this.at.holds === true;
  }
  private enter(w: World): void {
    this.since = 0;
    this.n = 0;
    this.meterValue = 0;
    this.at.on?.(this, w);
    this.goal = this.at.goal(this, w);
    w.happen("step", w.me.x, w.me.z, this.i, this.at.text);
  }
  use(w: World): boolean {
    return this.state === "on" && (this.at.use?.(this, w) ?? false);
  }
  step(w: World): void {
    if (this.state !== "on") return;
    this.time++;
    this.since++;
    this.statements = w.stats.seen - this.atStart;
    const { me } = w;
    if (me.car) this.worst = Math.max(this.worst, me.car.wear);
    // A jolt is a sudden change of speed: bumps, kerbs taken fast, landings.
    if (this.whole >= 0 && me.car && me.car === this.cars.get(this.fragile)) {
      const jolt = Math.hypot(me.car.vx - this.lastV[0]!, me.car.vz - this.lastV[1]!);
      if (jolt > 1.1) {
        this.whole = Math.max(
          0,
          this.whole - ((jolt - 0.6) * 0.075 * this.frail) / (1 + 0.3 * w.mercy),
        );
        if (jolt > 2) w.say(me.x, me.z, "♪ plonk ♪", 1.4, me.car);
      }
      this.lastV = [me.car.vx, me.car.vz];
      if (this.whole <= 0) return this.fail(w, this.broken);
    } else this.lastV = [me.car?.vx ?? 0, me.car?.vz ?? 0];
    if (this.clock > 0) {
      this.clock -= DT;
      if (this.clock <= 0) {
        this.clock = 0;
        return this.fail(w, "Too late, by a whisker.");
      }
    }
    // A car that the job needs and that lies in the harbour ends it.
    for (const [key, v] of this.cars) {
      if (v.sunk < 1 || key.startsWith("sink")) continue;
      if (!this.job.stubborn) return this.fail(w, `The ${spec(v).says} is in the harbour. It does not float.`); // prettier-ignore
      if (v.sunk < 3 || w.me.car === v || w.me.wet > 0) continue;
      // Somebody with a crane and no questions has put it back.
      const at = this.homes.get(v)!;
      Object.assign(v, { ...at, px: at.x, pz: at.z, pyaw: at.yaw, y: w.city.high(at.x, at.z), vx: 0, vz: 0, vy: 0, spin: 0, sunk: 0, wear: 0, driver: Driver.none, hand: true }); // prettier-ignore
      v.py = v.y;
    }
    // They do not send every car there is for a cat on a nail: that comes with the later acts, and not after many tries.
    const early = w.done.size < 9 || (w.done.size < 18 && w.mercy > 1);
    w.heat = Math.min(w.heat, early ? STAGES[2] - 2 : w.done.size < 18 || w.mercy > 2 ? STAGES[3] - 2 : 130); // prettier-ignore
    const step = this.at;
    step.tick?.(this, w);
    const lost = step.lost?.(this, w);
    if (lost) return this.fail(w, lost);
    this.goal = step.goal(this, w);
    if (!step.done(this, w)) return;
    if (this.i + 1 < this.job.steps.length) {
      this.i++;
      this.enter(w);
      return;
    }
    this.state = "done";
    this.goal = null;
    this.strokes = [true, this.job.strokes[0].test(this, w), this.job.strokes[1].test(this, w)];
    w.pay(this.job.pay * (1 + 0.25 * (Number(this.strokes[1]) + Number(this.strokes[2]))));
    w.happen("done", me.x, me.z, 0, this.job.title);
    this.end(w);
  }
  fail(w: World, reason: string): void {
    if (this.state !== "on") return;
    this.state = "failed";
    this.reason = reason;
    this.goal = null;
    w.happen("fail", w.me.x, w.me.z, 0, reason);
    this.end(w);
  }
  /** Lets go of everybody who belonged to it. */
  end(w: World): void {
    w.holdRain = false;
    for (const v of this.cars.values()) {
      v.kept = null;
      if (v.driver === Driver.script) v.driver = Driver.traffic;
      v.way = null;
      v.halt = 0;
    }
    for (const p of this.people.values()) {
      p.kept = null;
      p.mood = Mood.walk;
    }
    this.scripts.length = 0;
  }
  // ---------------------------------------------------------------- what steps use

  car(w: World, key: string, kind: KindId, c: PaintId, at: Spot, off = 0): Vehicle {
    const { x, z, yaw } = where(w, at);
    // Parked at the kerb: whatever stands there makes room.
    const k = kindOf(kind);
    const along = typeof at === "string" && w.city.place(at).cover === 0 ? 1 : 0;
    const side = along * 1.4;
    const [px, pz] = [x + Math.cos(yaw) * off - Math.sin(yaw) * side, z + Math.sin(yaw) * off + Math.cos(yaw) * side]; // prettier-ignore
    for (const v of w.vehicles) if (!v.kept && v !== w.me.car && Math.hypot(v.x - px, v.z - pz) < (KINDS[k]!.long + spec(v).long) / 2 + 1) v.gone = true; // prettier-ignore
    const v = w.addVehicle(k, paint(c), px, pz, yaw);
    v.kept = this.job.id;
    v.mine = true;
    v.hand = true;
    this.cars.set(key, v);
    this.homes.set(v, { x: px, z: pz, yaw });
    return v;
  }
  /** A car of the job that drives by itself. */
  drive(key: string, route: readonly Spot[], hurry = 1, loop = false): Script {
    const car = this.cars.get(key)!;
    car.driver = Driver.script;
    car.hand = false;
    if (car.coat < 0) car.coat = 5;
    car.way = null;
    car.halt = 0;
    const old = this.scripts.findIndex((s) => s.car === car);
    if (old >= 0) this.scripts.splice(old, 1);
    const s: Script = {
      car,
      route,
      at: 0,
      loop,
      hurry,
      arrived: false,
      until: 0,
      still: 0,
      x: car.x,
      z: car.z,
    };
    this.scripts.push(s);
    return s;
  }
  script(key: string): Script | undefined {
    const car = this.cars.get(key);
    return this.scripts.find((s) => s.car === car);
  }
  drivers(w: World): void {
    for (const s of this.scripts) {
      const v = s.car;
      if (v.driver !== Driver.script || (w.tick + v.id) % 6) continue;
      if (s.until > w.tick) {
        v.gas = speed(v) > 0.4 ? -0.8 : 0;
        v.hand = v.gas === 0;
        continue;
      }
      if (!v.way) {
        if (s.at >= s.route.length) {
          if (!s.loop) {
            s.arrived = true;
            v.gas = speed(v) > 0.4 ? -0.8 : 0;
            v.hand = v.gas === 0;
            continue;
          }
          s.at = 0;
        }
        const p = where(w, s.route[s.at++]!, false);
        send(w, v, p.x, p.z);
      }
      v.hand = false;
      think(w, v, 0.1, s.hurry);
      this.unstick(w, s);
    }
  }
  /** Nobody waits for ever behind a car that stands badly: out of my sight it is cleared away, or passed. */
  private unstick(w: World, s: Script): void {
    const v = s.car;
    // Whoever only rocks to and fro does not get on either.
    s.still += 6;
    if (Math.hypot(v.x - s.x, v.z - s.z) > 5) [s.x, s.z, s.still] = [v.x, v.z, 0];
    // Before my eyes it takes longer, but a parade must never stand for ever.
    const wait = Math.hypot(v.x - w.me.x, v.z - w.me.z) < 48 ? 22 * HZ : 8 * HZ;
    if (s.still < wait) return;
    for (const o of w.vehicles) if (!o.kept && o !== w.me.car && Math.hypot(o.x - v.x, o.z - v.z) < 12) o.gone = true; // prettier-ignore
    if (s.still < wait + 8 * HZ || !v.way) return;
    const { points, i } = v.way;
    if (i + 1 >= points.length) return;
    [v.x, v.z] = [points[i]!, points[i + 1]!];
    Object.assign(v, { px: v.x, pz: v.z, y: w.city.high(v.x, v.z), vx: 0, vz: 0 });
    s.still = wait + 2 * HZ;
  }
  person(
    w: World,
    key: string,
    name: string,
    coatId: (typeof COATS)[number]["id"],
    at: Spot,
    hat = 1,
    off = 2,
  ): Walker {
    // prettier-ignore
    let [x, z] = [0, 0];
    if (typeof at === "string") {
      const p = w.city.place(at);
      [x, z] = [p.doorX + off * Math.cos(p.yaw), p.doorZ - off * Math.sin(p.yaw)];
    } else [x, z] = spread(at);
    const { edge, s } = w.city.streetAt(x, z);
    const f = newWalker(w, w.nextId++, edge, s);
    Object.assign(f, { who: -1, name, coat: coat(coatId), hat, x, z, px: x, pz: z, y: w.city.high(x, z), kept: this.job.id, mood: Mood.stand }); // prettier-ignore
    w.folk.push(f);
    this.people.set(key, f);
    return f;
  }
  /** Somebody of the job raises the alarm, with what they could see. What nobody saw they cannot tell. */
  alarm(w: World, key: string, heat: number): void {
    const f = this.people.get(key);
    const { me } = w;
    const seen = nothing();
    const eyes = { x: f?.x ?? me.x + 500, z: f?.z ?? 0, yaw: 0, wide: Math.PI, lamp: false, above: false }; // prettier-ignore
    const saw = f !== undefined && (me.car ? seeCar(seen, w.city, w.light, eyes, me.car) : seeWalker(seen, w.city, w.light, eyes, me.x, me.z, me.vx, me.vz, me.coat)); // prettier-ignore
    const says = saw ? seen : { ...nothing(), foot: !me.car };
    w.telling.push({ due: w.tick + (saw ? 90 : 360), by: f ?? null, who: f?.name ?? "Somebody", from: "walker", street: w.city.nameAt(me.x, me.z), x: me.x, z: me.z, deed: "job", seen: says, heat: saw ? heat : heat * 0.6 }); // prettier-ignore
    if (f) f.telling = 1.5;
  }
  /** The nearest officers are on my heels at once. */
  chase(w: World, n: number): void {
    const cops: Cop[] = w.cops.filter((c) => c.car && !c.car.gone);
    cops.sort((a, b) => Math.hypot(a.car!.x - w.me.x, a.car!.z - w.me.z) - Math.hypot(b.car!.x - w.me.x, b.car!.z - w.me.z)); // prettier-ignore
    for (const c of cops.slice(0, n)) follow(w, c, ME);
  }
}

// -------------------------------------------------------------------- kinds of steps

const goal = (how: How, x: number, z: number, r: number, car: Vehicle | null = null, c = -1): Goal => ({ how, x, z, r, car, colour: c }); // prettier-ignore
const near = (w: World, x: number, z: number, r: number): boolean => Math.hypot(w.me.x - x, w.me.z - z) < r; // prettier-ignore
const slow = (w: World): boolean => !w.me.car || (speed(w.me.car) < 1.2 && !w.me.car.flying);
type More = Partial<Omit<Step, "text" | "goal" | "done">>;

/** Get into a car of the job. */
export const ride = (key: string, text: string, more: More = {}): Step => ({
  text,
  goal: (r) => {
    const v = r.cars.get(key)!;
    return goal("enter", v.x, v.z, 3, v);
  },
  done: (r, w) => w.me.car === r.cars.get(key),
  ...more,
});
/** Any vehicle that passes `test`. */
export const rideAny = (kind: KindId | null, text: string, more: More = {}): Step => ({
  text,
  goal: (r, w) => {
    let best: Vehicle | null = null;
    let least = Infinity;
    for (const v of w.vehicles) {
      if (v.sunk > 0 || (kind ? v.kind !== kindOf(kind) : v.kind === kindOf("police"))) continue;
      const d = Math.hypot(v.x - w.me.x, v.z - w.me.z) + (v.driver === Driver.none ? 0 : 60);
      if (d < least) [best, least] = [v, d];
    }
    void r;
    return best && goal("enter", best.x, best.z, 3, best);
  },
  done: (_, w) => w.me.car !== null && (!kind || w.me.car.kind === kindOf(kind)),
  ...more,
});
/** Drive a car of the job somewhere and stop. Without it one is sent back to it. `key` "" is any car, "foot" none. */
export const bring = (key: string, to: Spot, text: string, more: More = {}): Step => ({
  text,
  goal: (r, w) => {
    const p = where(w, to);
    const v = key && key !== "foot" ? r.cars.get(key)! : null;
    if (v && w.me.car !== v) return goal("enter", v.x, v.z, 3, v);
    return goal(key === "foot" ? "foot" : "stop", p.x, p.z, 7, v);
  },
  done: (r, w) => {
    const p = where(w, to);
    const v = key && key !== "foot" ? r.cars.get(key)! : null;
    if (key === "foot") {
      const q = typeof to === "string" ? w.city.place(to) : null;
      return !w.me.car && near(w, q?.doorX ?? p.x, q?.doorZ ?? p.z, 5);
    }
    return near(w, p.x, p.z, 7) && slow(w) && (key === "" || w.me.car === v);
  },
  ...more,
});
/** Come by, at any speed. */
export const pass = (key: string, to: Spot, text: string, more: More = {}): Step => ({
  ...bring(key, to, text),
  goal: (r, w) => {
    const g = bring(key, to, text).goal(r, w);
    return g && { ...g, how: g.how === "enter" ? "enter" : "reach", r: 10 };
  },
  done: (r, w) => {
    const p = where(w, to, false);
    return near(w, p.x, p.z, 11) && (key === "" || w.me.car === r.cars.get(key));
  },
  ...more,
});
/** On foot to a door. */
export const foot = (to: Spot, text: string, more: More = {}): Step => ({
  ...bring("foot", to, text),
  goal: (_, w) => {
    const q = typeof to === "string" ? w.city.place(to) : null;
    const p = where(w, to);
    return goal("foot", q?.doorX ?? p.x, q?.doorZ ?? p.z, 4);
  },
  ...more,
});
/** Until nobody looks for anybody. `key`: with that car still whole. */
export const lose = (text = "Get rid of the police", more: More = {}): Step => ({
  text,
  goal: () => goal("lose", 0, 0, 0),
  done: (r, w) => r.since > 60 && w.heat === 0 && !w.chased && w.telling.length === 0,
  ...more,
});
/** Colour a car of the job, in one colour or in any. */
export const tint = (key: string, c: PaintId | null, text: string, more: More = {}): Step => ({
  text,
  goal: (r) => {
    const v = r.cars.get(key)!;
    return goal("spray", v.x, v.z, 16, v, c ? paint(c) : -1);
  },
  done: (r) => {
    const v = r.cars.get(key)!;
    return c ? colour(v) === paint(c) : colour(v) !== v.base;
  },
  ...more,
});
/** The car that I sit in has to have a colour. */
export const wear = (c: PaintId, text: string, more: More = {}): Step => ({
  text,
  goal: (_, w) => (w.me.car ? goal("spray", w.me.x, w.me.z, 99, w.me.car, paint(c)) : null),
  done: (_, w) => w.me.car !== null && colour(w.me.car) === paint(c),
  ...more,
});
export const dress = (c: (typeof COATS)[number]["id"], text: string, more: More = {}): Step => ({
  text,
  goal: (_, w) => {
    let [best, least] = [w.city.place("coat-tailor"), Infinity];
    for (const p of w.city.places.values()) {
      if ((p.kind !== "coat" && p.kind !== "home") || (!w.thumb && p.x > 275)) continue;
      const d = Math.hypot(p.doorX - w.me.x, p.doorZ - w.me.z);
      if (d < least) [best, least] = [p, d];
    }
    return goal("coat", best.doorX, best.doorZ, 3, null, coat(c));
  },
  done: (_, w) => w.me.coat === coat(c),
  ...more,
});
/** After somebody, neither lost nor noticed. A new colour makes one a stranger again. */
export const tail = (key: string, route: readonly Spot[], text: string, more: More = {}): Step => {
  let last = -1;
  return {
    text,
    on: (r) => {
      r.drive(key, route, 0.95);
      last = -1;
    },
    goal: (r) => {
      const v = r.cars.get(key)!;
      return goal("follow", v.x, v.z, 30, v);
    },
    meter: (r) => ["They have noticed you", r.meterValue],
    tick: (r, w) => {
      const v = r.cars.get(key)!;
      const d = Math.hypot(v.x - w.me.x, v.z - w.me.z);
      // Whoever drives ahead looks at shop windows when nobody keeps up. Nobody is lost by one wrong turning.
      r.script(key)!.hurry = d > 92 ? 0.1 : d > 78 ? 0.35 : d > 52 ? 0.65 : 0.95;
      const looks = w.me.car ? colour(w.me.car) * 20 + w.me.car.kind : -1;
      if (looks !== last) {
        if (last >= 0) r.meterValue *= 0.15;
        last = looks;
      }
      // They look back while they drive, not at a red light, and not in the first moments.
      const calm = (r.since < 9 * HZ || speed(v) < 1 ? 0.25 : 1) / (1 + 0.3 * w.mercy);
      const sees = d < 24 && w.city.clear(v.x, v.z, w.me.x, w.me.z);
      r.meterValue = Math.max(
        0,
        r.meterValue + (sees ? (d < 12 ? 0.16 : 0.045) * calm : -0.06) * DT,
      );
    },
    done: (r) => r.script(key)!.arrived,
    lost: (r, w) => {
      const v = r.cars.get(key)!;
      if (r.meterValue >= 1) return "They have looked in the mirror once too often.";
      return Math.hypot(v.x - w.me.x, v.z - w.me.z) > 140 ? "They are gone." : null;
    },
    ...more,
  };
};
/** Places one after the other. `rivals` drive the same way. */
export const course = (
  key: string,
  spots: readonly Spot[],
  text: string,
  rivals: readonly string[] = [],
  more: More = {},
): Step => ({
  // prettier-ignore
  text,
  on: (r) => {
    for (const [i, k] of rivals.entries()) r.drive(k, spots, 1.62 - i * 0.1);
  },
  goal: (r, w) => {
    const v = key ? r.cars.get(key)! : null;
    if (v && w.me.car !== v) return goal("enter", v.x, v.z, 3, v);
    const p = where(w, spots[Math.min(r.n, spots.length - 1)]!, false);
    return goal("reach", p.x, p.z, 11, v);
  },
  tick: (r, w) => {
    if (r.n >= spots.length) return;
    const p = where(w, spots[r.n]!, false);
    if ((!key || w.me.car === r.cars.get(key)) && near(w, p.x, p.z, 12)) {
      r.n++;
      w.happen("step", p.x, p.z, -1, "");
    }
  },
  meter: (r) => [rivals.length ? "Way" : "Stops", r.n / spots.length],
  done: (r) => r.n >= spots.length,
  lost: (r) => (rivals.some((k) => r.script(k)?.arrived) ? "Second is what one calls the first loser. Not I. But one." : null), // prettier-ignore
  ...more,
});
/** Stops where something is handed over: slow at each. */
export const rounds = (
  key: string,
  spots: readonly Spot[],
  text: string,
  more: More = {},
): Step => ({
  text,
  goal: (r, w) => {
    const v = r.cars.get(key)!;
    if (w.me.car !== v) return goal("enter", v.x, v.z, 3, v);
    const p = where(w, spots[Math.min(r.n, spots.length - 1)]!, false);
    return goal("stop", p.x, p.z, 7, v);
  },
  tick: (r, w) => {
    if (r.n >= spots.length || w.me.car !== r.cars.get(key)) return;
    const p = where(w, spots[r.n]!, false);
    if (!near(w, p.x, p.z, 8) || !slow(w)) return;
    r.n++;
    w.happen("step", p.x, p.z, -1, "");
  },
  meter: (r) => ["Stops", r.n / spots.length],
  done: (r) => r.n >= spots.length,
  ...more,
});
/** Keep them busy: only seconds with somebody behind count. */
export const lead = (seconds: number, text: string, more: More = {}): Step => ({
  text,
  holds: true,
  goal: () => goal("lead", 0, 0, 0),
  tick: (r, w) => {
    if (w.chased) r.n += DT / seconds;
    // They must not lose heart: somebody always rings.
    else if (w.tick - w.contactAt > 7 * HZ && r.since % (7 * HZ) === 0) {
      const seen = nothing();
      if (w.me.car) [seen.colour, seen.kind] = [1 << colour(w.me.car), 1 << w.me.car.kind];
      seen.foot = !w.me.car;
      w.telling.push({ due: w.tick + 1, by: null, who: "A voice through a handkerchief", from: "call", street: w.city.nameAt(w.me.x, w.me.z), x: w.me.x, z: w.me.z, deed: "job", seen, heat: 6 }); // prettier-ignore
    }
  },
  meter: (r) => ["They are busy", r.n],
  done: (r) => r.n >= 1,
  ...more,
});
/** Where one stops for somebody on the pavement: on the lane at their side. */
const lane = (w: World, p: Walker): { x: number; z: number } => {
  const at = w.city.streetAt(p.x, p.z);
  const e = w.city.edges[at.edge]!;
  const a = w.city.nodes[e.a]!;
  const side = Math.sign(at.side) * e.half * 0.5;
  return { x: a.x + e.dx * at.s - e.dz * side, z: a.z + e.dz * at.s + e.dx * side };
};
/** Seconds that somebody tries to reach the door before they climb in over whatever stands between. */
const PATIENT = 5;
/** Somebody gets in. They come from wherever in the ring one stops. */
export const fetch = (key: string, person: string, text: string, more: More = {}): Step => ({
  text,
  goal: (r, w) => {
    const v = key ? r.cars.get(key)! : null;
    if (v && w.me.car !== v) return goal("enter", v.x, v.z, 3, v);
    const { x, z } = lane(w, r.people.get(person)!);
    return goal("stop", x, z, 7, v);
  },
  tick: (r, w) => {
    const p = r.people.get(person)!;
    const { me } = w;
    const wanted = me.car && (!key || me.car === r.cars.get(key)) && speed(me.car) <= 1.5;
    // Who is already on the way does not turn round because the ring moves with them.
    const here = p.mood === Mood.run ? near(w, p.x, p.z, 16) : near(w, p.x, p.z, 11) || near(w, lane(w, p).x, lane(w, p).z, 7); // prettier-ignore
    if (!me.car || !wanted || !here) {
      // Nor do they stroll off after a leap aside.
      if (p.mood === Mood.run || p.mood === Mood.walk) [p.mood, p.vx, p.vz] = [Mood.stand, 0, 0];
      return;
    }
    const [dx, dz] = [me.x - p.x, me.z - p.z];
    const d = Math.hypot(dx, dz);
    if (p.mood !== Mood.run) [p.mood, p.left] = [Mood.run, PATIENT];
    p.vx = (dx / d) * 3.4;
    p.vz = (dz / d) * 3.4;
    if (d > spec(me.car).long / 2 + 0.9 && p.left > 0) return;
    p.gone = true;
    r.n = 1;
  },
  done: (r) => r.n === 1,
  ...more,
});
export const pause = (seconds: number, text: string, more: More = {}): Step => ({
  text,
  goal: (_, w) => goal("look", w.me.x, w.me.z, 9),
  meter: (r) => ["", r.since / HZ / seconds],
  done: (r) => r.since > seconds * HZ,
  ...more,
});
/** A stroke for speed, one for being seen by nobody, one for a car without a scratch. */
export const brisk = (seconds: number): Stroke => ({ text: `Within ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`, test: (r) => r.time < seconds * HZ }); // prettier-ignore
export const unseen = (n = 0): Stroke => ({ text: n ? `No more than ${n} statements` : "Nobody has seen a thing", test: (r) => r.statements <= n }); // prettier-ignore
export const spotless = (text = "Not a scratch on the car"): Stroke => ({ text, test: (r) => r.worst < 0.06 }); // prettier-ignore
export const intact = (share: number, text: string): Stroke => ({ text, test: (r) => r.whole >= share }); // prettier-ignore
export { near, slow, goal };
