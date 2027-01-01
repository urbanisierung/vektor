/** A computer player. It has the same pedals and buttons as anybody and must keep to the same rules. */
import { colour, Driver, speed, spec, type Vehicle } from "./car";
import { Chance, clamp, turnTo } from "./chance";
import { type City, Ground, type Place, WATER } from "./city";
import { type Goal } from "./job";
import { front, look, shore } from "./traffic";
import { ENGINE, HZ, KINDS, PAINTS, PRICE, RAMP_RUN } from "./tuning";
import { along, findWay, steer, type Way } from "./way";
import { type Input, noInput, type World } from "./world";

export class Bot {
  private readonly input: Input = noInput();
  private readonly chance = new Chance(9);
  way: Way | null = null;
  private wayAt = 0;
  private wayFoot = false;
  private stuck = 0;
  private back = 0;
  private side = 1;
  private reverse = -1;
  private tries = 0;
  private x = 0;
  private z = 0;
  private flee: { x: number; z: number; until: number } | null = null;
  private run = 0;
  private lastTry = 0;
  /** Where it last got on, since when it does not, and how long it walks off to try another way. */
  private anchorX = 0;
  private anchorZ = 0;
  private since = 0;
  private stroll = 0;
  private shunned = -1;
  /** A street it could not get into, and until when it goes another way. */
  private barred = -1;
  private barredTill = 0;
  /** What it is doing, for whoever watches. */
  doing = "";

  /** `wish`: a goal without a job, for lessons and tests. */
  step(w: World, wish: Goal | null = null): Input {
    const { input } = this;
    Object.assign(input, noInput());
    const { me } = w;
    if (me.wet > 0 || w.ferry.t > 0) {
      this.way = null;
      return input;
    }
    const goal = wish ?? w.run?.goal;
    if (!goal) return input;
    if (this.lost(w, goal)) return input;
    this.follow(w, goal);
    if (me.car?.kind === ENGINE && !me.car.siren && this.back === 0) input.horn = w.tick % 12 < 3;
    if (me.car) this.unstick(w, me.car);
    if (me.car && goal.how !== "sink" && this.back === 0) {
      me.car.gas = input.gas;
      if (shore(w, me.car)) input.gas = me.car.gas;
    }
    return input;
  }
  /** Forty seconds on one spot although the goal is far: out of the car, a few steps anywhere, another car. */
  private lost(w: World, g: Goal): boolean {
    const { me } = w;
    const { input } = this;
    if (this.stroll > 0) {
      this.stroll--;
      if (me.car) {
        this.shunned = me.car.id;
        input.hand = true;
        input.use = this.stroll % 30 < 5;
      } else {
        const a = Math.floor(this.stroll / 70) * 2.4 + this.anchorX;
        input.x = Math.cos(a);
        input.z = Math.sin(a);
        input.run = true;
      }
      this.way = null;
      return true;
    }
    // Where one only has to be, near is not there.
    const there = g.how === "stop" || g.how === "foot" || g.how === "coat" || g.how === "enter";
    const far = Math.hypot(g.x - me.x, g.z - me.z) > (there ? g.r + 1 : Math.max(20, g.r + 4));
    if (
      !far ||
      g.how === "lose" ||
      g.how === "look" ||
      g.how === "lead" ||
      Math.hypot(me.x - this.anchorX, me.z - this.anchorZ) > 12
    ) {
      // prettier-ignore
      this.anchorX = me.x;
      this.anchorZ = me.z;
      this.since = w.tick;
    } else if (w.tick - this.since > 40 * HZ) {
      this.stroll = 240;
      this.since = w.tick;
    }
    return false;
  }
  private press(w: World, key: "use" | "next"): void {
    // Let go in between.
    if (w.tick - this.lastTry < 8) return;
    if (w.tick - this.lastTry > 9 || !this.input[key]) {
      this.input[key] = true;
      this.lastTry = w.tick;
    }
  }
  private follow(w: World, g: Goal): void {
    const { me } = w;
    this.doing = g.how;
    const calm = w.heat > 0 && !w.inContact(1.5);
    const whole = w.run?.whole ?? -1;
    const fast =
      whole >= 0 ? (w.inContact(3) ? 13 : 9.5) : w.inContact(3) ? 25 : calm ? 11.5 : 15.5;
    // First get rid of whoever is behind, unless a clock runs.
    const patient = (w.run?.clock ?? -1) < 0 && me.car && g.how !== "follow" && g.how !== "lead" && g.how !== "sink" && g.how !== "lose"; // prettier-ignore
    if (patient && w.chased && w.inContact(1.6) && (g.how !== "enter" || Math.hypot(g.x - me.x, g.z - me.z) > 30)) return this.hide(w); // prettier-ignore
    if (
      g.how === "stop" &&
      me.car &&
      whole >= 0 &&
      w.heat > 4 &&
      w.matches() >= 1.8 &&
      me.tank >= 1
    ) {
      this.recolour(w, (c) => !(w.slip.colour & (1 << c)));
      return;
    }
    if (patient && w.heat > 12 && w.matches() >= 1.8 && me.tank >= 1 && g.how !== "spray") return this.hide(w); // prettier-ignore
    switch (g.how) {
      case "enter":
        return this.enter(w, g.car!, fast);
      case "stop":
      case "use":
        if (!me.car && (g.how === "stop" || Math.hypot(g.x - me.x, g.z - me.z) > 60)) return this.anyCar(w, g.x, g.z); // prettier-ignore
        if (
          g.colour >= 0 &&
          colour(me.car!) !== g.colour &&
          Math.hypot(g.x - me.x, g.z - me.z) < 60 &&
          (me.tank >= 1 || speed(me.car!) < 1)
        ) {
          // prettier-ignore
          this.recolour(w, (c) => c === g.colour);
          return;
        }
        if (!this.goto(w, g.x, g.z, fast, Math.min(4.5, g.r - 1.5))) return;
        // The way ends on its own side of the street; the ring may lie on the other.
        if (Math.hypot(g.x - me.x, g.z - me.z) > g.r - 1) {
          steer(me.car!, g.x, g.z, 3);
          [this.input.gas, this.input.turn, this.input.hand] = [me.car!.gas, me.car!.turn, false];
        } else if (g.how === "use" && speed(me.car!) < 1) this.press(w, "use");
        return;
      case "reach":
        if (!me.car) return this.anyCar(w, g.x, g.z);
        this.goto(w, g.x, g.z, w.run?.at.text.startsWith("Around") ? 26 : fast, 0);
        return;
      case "foot":
        return this.onFoot(w, g.x, g.z, g.r - 1.5, fast);
      case "coat": {
        const d = Math.hypot(g.x - me.x, g.z - me.z);
        if (me.car || d > 2) return this.onFoot(w, g.x, g.z, 1.5, fast);
        return this.press(w, "use");
      }
      case "spray":
        return this.spray(w, g, fast);
      case "follow": {
        const v = g.car!;
        if (!me.car) return this.anyCar(w, g.x, g.z);
        const d = Math.hypot(v.x - me.x, v.z - me.z);
        const { run } = w;
        if (run && run.meterValue > 0.35 && me.tank >= 1) {
          this.recolour(w, () => true);
          return;
        }
        this.goto(w, v.x, v.z, clamp(speed(v) + (d - 40) * 0.45, 0, 24), 30);
        return;
      }
      case "lead": {
        if (!me.car) return this.anyCar(w, me.x, me.z);
        if (g.x !== 0) {
          const dog = [...(w.run?.people.values() ?? [])][0]!;
          const far = Math.hypot(dog.x - me.x, dog.z - me.z);
          this.goto(w, g.x, g.z, far > 13 ? 2 : 6.6, 4);
          return;
        }
        // Near enough to be seen, never within reach.
        let near = 99;
        for (const c of w.cops) if (c.target === -2) near = Math.min(near, Math.hypot((c.car ?? c.walker!).x - me.x, (c.car ?? c.walker!).z - me.z)); // prettier-ignore
        this.away(w, w.chased ? clamp(27 - near * 0.3, 16, 25) : 13);
        if (me.grabbed > 0.1) this.blind(w);
        return;
      }
      case "sink":
        return this.plunge(w, g);
      case "look":
        this.input.hand = true;
        if (w.city.coverAt(me.x, me.z) > 0 && me.car && !w.inContact(2)) this.recolour(w, (c) => !(w.slip.colour & (1 << c))); // prettier-ignore
        return;
      default:
        return this.hide(w);
    }
  }
  /** Drives there; true once it stands. */
  private goto(w: World, x: number, z: number, fast: number, near: number): boolean {
    const { me, input } = this.at(w);
    const v = me.car!;
    if (
      !this.way ||
      this.wayFoot ||
      Math.hypot(this.way.forX - x, this.way.forZ - z) > 6 ||
      w.tick - this.wayAt > 9 * HZ
    ) {
      // prettier-ignore
      this.way = findWay(w.city, v.x, v.z, v.yaw, x, z, (e) => w.closed(e) || (e.id === this.barred && w.tick < this.barredTill)); // prettier-ignore
      this.wayAt = w.tick;
      this.wayFoot = false;
    }
    const { points, i } = this.way;
    const [tx, tz] = [points[i]!, points[i + 1]!];
    const now = speed(v);
    look(w, v, 10 + now * 1.1, tx, tz);
    let limit = fast;
    let swerve = 0;
    if (front.gap < 10 + now * 1.1 && Math.hypot(x - v.x, z - v.z) > front.gap) {
      if (front.speed < fast * 0.7) swerve = front.gap < 15 && front.speed < 3 ? -0.55 : 0;
      limit = Math.min(
        limit,
        Math.max(swerve ? 4 : 0, front.speed) + Math.max(0, front.gap - 3) * 0.7,
      );
    }
    const left = along(v, this.way, limit, near || 3, fast > 20 ? 1.25 : 1);
    input.gas = v.gas;
    input.turn = clamp(v.turn + swerve, -1, 1);
    input.hand = left === 0 && near > 0;
    return left === 0;
  }
  private at(w: World): { me: World["me"]; input: Input } {
    return { me: w.me, input: this.input };
  }
  /** Nobody gets anywhere by pushing: back, with the wheel one way or the other, and look anew. */
  private unstick(w: World, v: Vehicle): void {
    const { input } = this;
    if (this.back > 0) {
      this.back--;
      input.gas = this.back > 26 ? this.reverse : -this.reverse;
      input.hand = false;
      input.turn = this.side;
      if (this.back === 0) this.way = null;
      return;
    }
    if (input.hand || Math.hypot(v.x - this.x, v.z - this.z) > 7) {
      this.x = v.x;
      this.z = v.z;
      this.stuck = 0;
      this.tries = 0;
      return;
    }
    if (input.gas > 0.05 || speed(v) < 0.6) this.stuck++;
    if (this.stuck > 90) input.horn = this.stuck % 60 < 20;
    if (this.stuck < (w.inContact(2) ? 50 : front.gap < 5 ? 420 : 110)) return;
    this.back = Math.round(this.chance.between(60, 130));
    this.side = this.chance.next() < 0.5 ? -1 : 1;
    this.reverse = this.tries++ % 3 === 2 ? 1 : -1;
    if (this.tries >= 3 && this.way) {
      // The corner is too tight for this car, or something stands in it.
      const { points, i } = this.way;
      const j = Math.min(i + 3, points.length - 3);
      this.barred = w.city.streetAt(points[j]!, points[j + 1]!).edge;
      this.barredTill = w.tick + 70 * HZ;
    }
    this.stuck = 0;
  }
  private walkTo(w: World, x: number, z: number): void {
    const { me } = w;
    const { input } = this;
    let [tx, tz] = [x, z];
    if (w.tick - this.trailAt > 30 * HZ || Math.hypot(this.trailX - x, this.trailZ - z) > 5) this.trail.length = 0; // prettier-ignore
    while (this.trail.length > 0 && Math.hypot(this.trail[0]! - me.x, this.trail[1]! - me.z) < 1) this.trail.splice(0, 2); // prettier-ignore
    if (this.trail.length > 0) [tx, tz] = [this.trail[0]!, this.trail[1]!];
    else if (Math.hypot(x - me.x, z - me.z) > 16 || !w.city.clear(me.x, me.z, x, z)) {
      if (
        !this.way ||
        !this.wayFoot ||
        Math.hypot(this.way.forX - x, this.way.forZ - z) > 5 ||
        w.tick - this.wayAt > 12 * HZ
      ) {
        // prettier-ignore
        this.way = findWay(w.city, me.x, me.z, Math.atan2(z - me.z, x - me.x), x, z, w.closed);
        this.wayAt = w.tick;
        this.wayFoot = true;
      }
      const { points } = this.way;
      while (this.way.i + 3 < points.length && Math.hypot(points[this.way.i]! - me.x, points[this.way.i + 1]! - me.z) < 4) this.way.i += 3; // prettier-ignore
      [tx, tz] = [points[this.way.i]!, points[this.way.i + 1]!];
    }
    const l = Math.hypot(tx - me.x, tz - me.z) || 1;
    input.x = (tx - me.x) / l;
    input.z = (tz - me.z) / l;
    input.run = true;
    // Around what stands in the way: to one side for a while, the next time further and to the other.
    if (this.run > 0) {
      this.run--;
      [input.x, input.z] = [input.x * -0.25 - input.z * this.bend, input.z * -0.25 + input.x * this.bend]; // prettier-ignore
      return;
    }
    if (Math.hypot(me.x - me.px, me.z - me.pz) > 0.03) this.pushing = Math.max(0, this.pushing - 1);
    else this.pushing += 2;
    if (this.pushing < 24) return;
    this.pushing = 0;
    this.bend = -this.bend;
    this.bends = w.tick - this.bentAt < 8 * HZ ? Math.min(5, this.bends + 1) : 1;
    this.bentAt = w.tick;
    this.run = 40 * this.bends;
    if (this.bends < 3) return;
    // Left and right have not helped: it looks where the yard has its gate.
    this.trail = this.trail.length > 0 ? [] : wayOut(w.city, me.x, me.z, x, z);
    [this.trailAt, this.trailX, this.trailZ] = [w.tick, x, z];
    this.run = this.trail.length > 0 ? 0 : this.run;
    this.bends = 0;
  }
  /** Points to walk to one after the other, x and z by turns. */
  private trail: number[] = [];
  private trailAt = 0;
  private trailX = 0;
  private trailZ = 0;
  private pushing = 0;
  private bend = 1;
  private bends = 1;
  private bentAt = -999;
  private onFoot(w: World, x: number, z: number, near: number, fast: number): void {
    const { me } = w;
    const d = Math.hypot(x - me.x, z - me.z);
    if (me.car) {
      if (d > 16) {
        this.goto(w, x, z, fast, 9);
        if (d < 24 && speed(me.car) < 1) this.press(w, "use");
        return;
      }
      this.input.hand = true;
      if (speed(me.car) < 2) this.press(w, "use");
      return;
    }
    if (d > 130 && !w.inContact(2)) return this.anyCar(w, x, z);
    if (d > near) this.walkTo(w, x, z);
  }
  private enter(w: World, v: Vehicle, fast: number): void {
    const { me } = w;
    const d = Math.hypot(v.x - me.x, v.z - me.z);
    if (me.car && me.car !== v) return this.onFoot(w, v.x, v.z, 0, fast);
    if (d > 110) return this.anyCar(w, v.x, v.z);
    // To its side.
    const k = spec(v);
    const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
    const side = (me.x - v.x) * -s + (me.z - v.z) * c > 0 ? 1 : -1;
    const o = side * (k.wide / 2 + 0.6);
    if (w.nearest() === v) this.press(w, "use");
    else this.walkTo(w, v.x - s * o, v.z + c * o);
  }
  /** Whatever stands about and drives. */
  private anyCar(w: World, x: number, z: number): void {
    const { me } = w;
    if (Math.hypot(x - me.x, z - me.z) < 45 && x !== me.x) return this.walkTo(w, x, z);
    let best: Vehicle | null = null;
    let least = 90;
    for (const v of w.vehicles) {
      if (
        v.sunk > 0 ||
        (v.kept && v !== w.run?.cars.get("mine")) ||
        v.driver !== Driver.none ||
        v.wear > 0.7 ||
        v.id === this.shunned
      )
        continue;
      let d = Math.hypot(v.x - me.x, v.z - me.z) + (KINDS[v.kind]!.top < 12 ? 40 : 0);
      // Not under the nose of the police, if there is another one.
      if (!v.kept && !w.chased)
        for (const c of w.cops) {
          const o = c.car ?? c.walker!;
          if (Math.hypot(o.x - v.x, o.z - v.z) < 34 && w.city.clear(o.x, o.z, v.x, v.z)) d += 45;
        }
      if (d < least) [best, least] = [v, d];
    }
    if (best) this.enter(w, best, 12);
    else this.walkTo(w, x, z);
  }
  /** Another colour on one's own car, slowly, with the atomiser held. */
  private recolour(w: World, ok: (c: number) => boolean): boolean {
    const { me, input } = this.at(w);
    const v = me.car!;
    if (ok(colour(v)) && w.run?.goal?.how !== "follow") return true;
    if (!ok(me.brush) || me.brush === colour(v)) this.press(w, "next");
    else {
      if (speed(v) > 7) input.gas = -0.8;
      else input.spray = me.tank >= 1;
    }
    return false;
  }
  /** How long it has turned around something that stands still without getting its nose on it. */
  private round = 0;
  private spray(w: World, g: Goal, fast: number): void {
    const { me, input } = this.at(w);
    const v = g.car!;
    if (v === me.car) {
      if (g.colour >= 0 && me.brush !== g.colour) this.press(w, "next");
      else if (me.tank >= 1) {
        input.hand = true;
        input.spray = speed(v) < 8;
      }
      return;
    }
    if (!v) return;
    if (g.colour >= 0 ? me.brush !== g.colour : me.brush === colour(v) || PAINTS[me.brush]!.id === "grey") this.press(w, "next"); // prettier-ignore
    const d = Math.hypot(v.x - me.x, v.z - me.z);
    const yaw = me.car ? me.car.yaw : me.yaw;
    const off = Math.abs(turnTo(yaw, Math.atan2(v.z - me.z, v.x - me.x)));
    const right = g.colour < 0 || me.brush === g.colour;
    if (d < 21 && off < 0.3 && right && me.tank >= 1 && w.city.clear(me.x, me.z, v.x, v.z)) {
      input.spray = w.tick % 40 < 8;
      if (me.car) [input.gas, input.turn] = [0, 0];
      return;
    }
    if (me.car && d < 24 && v.driver !== Driver.none && speed(v) < 2) {
      // It waits beside me, and my nose points elsewhere: back a little, and turn.
      if (++this.round > 3 * HZ) {
        input.gas = -0.8;
        input.turn = -Math.sign(turnTo(yaw, Math.atan2(v.z - me.z, v.x - me.x)));
        if (this.round > 4.4 * HZ) this.round = 0;
        return;
      }
    } else if (d < 30 && v.driver === Driver.none) {
      // On foot one points at it at once.
      if (me.car && ++this.round > 8 * HZ) {
        input.hand = true;
        if (speed(me.car) < 2) this.press(w, "use");
        return;
      }
    } else this.round = 0;
    if (!me.car && d > 40) return this.anyCar(w, v.x, v.z);
    if (!me.car) return this.walkTo(w, v.x, v.z);
    if (d < 24 && w.city.clear(me.x, me.z, v.x, v.z)) {
      steer(me.car, v.x, v.z, d < 13 ? speed(v) : speed(v) + 4);
      input.gas = me.car.gas;
      input.turn = me.car.turn;
      return;
    }
    this.goto(w, v.x, v.z, Math.max(fast, speed(v) + 5), 0);
  }
  /** Off the edge, or over a board: first back for a run, then straight. */
  private runUp = false;
  private plunge(w: World, g: Goal): void {
    const { me, input } = this.at(w);
    const v = me.car;
    if (!v) return;
    const ramp = w.city.ramps.find((r) => Math.hypot(r.x - g.x, r.z - g.z) < 1);
    if (!ramp) {
      const p = w.city.place("tip");
      if (
        Math.hypot(p.roadX - v.x, p.roadZ - v.z) > 14 &&
        w.city.high(v.x, v.z) > WATER + 0.1 &&
        !this.runUp
      ) {
        this.goto(w, p.roadX, p.roadZ, 13, 0);
        return;
      }
      this.runUp = v.sunk <= 0;
      steer(v, g.x, g.z, 14);
    } else {
      const s = (v.x - ramp.x) * ramp.dx + (v.z - ramp.z) * ramp.dz;
      const o = -(v.x - ramp.x) * ramp.dz + (v.z - ramp.z) * ramp.dx;
      const facing = Math.cos(v.yaw) * ramp.dx + Math.sin(v.yaw) * ramp.dz;
      if (!this.runUp && s > -RAMP_RUN + 4) {
        this.goto(w, ramp.x - ramp.dx * RAMP_RUN, ramp.z - ramp.dz * RAMP_RUN, 12, 0);
        return;
      }
      if (s > 14 || (s > -4 && Math.abs(o) > 3) || (s > -RAMP_RUN + 12 && facing < 0))
        this.runUp = false; // prettier-ignore
      else this.runUp = true;
      const t = Math.min(4, s + 11);
      steer(v, ramp.x + ramp.dx * t, ramp.z + ramp.dz * t, facing > 0.96 ? 40 : 6);
      if (v.flying) v.turn = 0;
    }
    input.gas = v.gas;
    input.turn = v.turn;
  }
  private away(w: World, fast: number): void {
    const { me } = w;
    if (
      !this.flee ||
      this.flee.until < w.tick ||
      Math.hypot(this.flee.x - me.x, this.flee.z - me.z) < 14
    ) {
      // prettier-ignore
      let [bx, bz, best] = [0, 0, -Infinity];
      for (let i = 0; i < 14; i++) {
        const n = this.chance.of(w.city.nodes);
        if (n.x > 230 || n.edges.length < 3) continue;
        const d = Math.hypot(n.x - me.x, n.z - me.z);
        let worth = -Math.abs(d - 150);
        for (const c of w.cops) {
          const o = c.car ?? c.walker!;
          const off = Math.abs(turnTo(Math.atan2(o.z - me.z, o.x - me.x), Math.atan2(n.z - me.z, n.x - me.x))); // prettier-ignore
          if (Math.hypot(o.x - me.x, o.z - me.z) < 90 && off < 0.9) worth -= 90;
        }
        const heading = Math.abs(turnTo(me.yaw, Math.atan2(n.z - me.z, n.x - me.x)));
        worth -= heading * 30;
        if (worth > best) [bx, bz, best] = [n.x, n.z, worth];
      }
      this.flee = { x: bx, z: bz, until: w.tick + 22 * HZ };
      this.way = null;
    }
    this.goto(w, this.flee.x, this.flee.z, fast, 0);
  }
  /** Paint on the windscreen of whoever is too near. */
  private blind(w: World): void {
    const { me, input } = this.at(w);
    if (me.tank < 1 || me.ready > 0) return;
    const near = w.cops.some((c) => c.target === -2 && c.car && c.car.halt < w.tick && Math.hypot(c.car.x - me.x, c.car.z - me.z) < 11); // prettier-ignore
    if (near) input.spray = w.tick % 20 < 6;
  }
  /** Out of sight, then somebody else. */
  private hide(w: World): void {
    const { me } = w;
    if (!me.car) {
      // On foot one is slow: into something with wheels, or another coat.
      if (w.inContact(1)) return this.anyCar(w, me.x, me.z);
      if (w.slip.empty) return;
      if (w.slip.coat !== 1 << me.coat) return this.anyCar(w, me.x, me.z);
      const near = [...w.city.places.values()].find((p) => p.kind === "coat" && Math.hypot(p.doorX - me.x, p.doorZ - me.z) < 45); // prettier-ignore
      if (!near || w.money < PRICE.coat) return this.anyCar(w, me.x, me.z);
      if (Math.hypot(near.doorX - me.x, near.doorZ - me.z) > 2)
        this.walkTo(w, near.doorX, near.doorZ); // prettier-ignore
      else this.press(w, "use");
      return;
    }
    if (w.inContact(1.6)) {
      this.away(w, 26);
      this.blind(w);
      return;
    }
    if (w.slip.empty) {
      this.input.hand = true;
      return;
    }
    const seen = (1 << colour(me.car)) & w.slip.colour;
    if (seen && me.tank >= 1) {
      this.recolour(w, (c) => !(w.slip.colour & (1 << c)));
      return;
    }
    // The coat is known for certain: where there is another one, it is soon another person.
    if (w.slip.coat & (1 << me.coat) && w.slip.coat === 1 << me.coat && w.money >= PRICE.coat) {
      let [door, least] = [null as Place | null, 130];
      for (const p of w.city.places.values()) {
        if (p.kind !== "coat" || p.x > 275 || w.posts.some((q) => q.place === p.id)) continue;
        const d = Math.hypot(p.doorX - me.x, p.doorZ - me.z);
        if (d < least) [door, least] = [p, d];
      }
      if (door) {
        if (me.car || least > 2) this.onFoot(w, door.doorX, door.doorZ, 1.5, 11);
        else this.press(w, "use");
        return;
      }
    }
    // Quietly on, away from whoever is looking.
    const near = w.cops.some((c) => Math.hypot((c.car ?? c.walker!).x - me.x, (c.car ?? c.walker!).z - me.z) < 70); // prettier-ignore
    if (near || w.matches() >= 1.8) this.away(w, 11);
    else this.input.hand = true;
  }
}

/** On foot around houses: metre by metre within some fifty metres, to where it is nearest to x and z. */
function wayOut(city: City, mx: number, mz: number, x: number, z: number): number[] {
  const [R, W] = [56, 113];
  const open = (i: number): boolean => {
    const [px, pz] = [mx + (i % W) - R, mz + Math.floor(i / W) - R];
    return city.groundAt(px, pz) !== Ground.water && city.clear(px - 1.1, pz, px + 1.1, pz) && city.clear(px, pz - 1.1, px, pz + 1.1); // prettier-ignore
  };
  const from = new Int32Array(W * W).fill(-1);
  const start = R * W + R;
  from[start] = start;
  const queue = [start];
  let [best, least] = [start, Infinity];
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k]!;
    const [u, v] = [i % W, Math.floor(i / W)];
    const d = Math.hypot(mx + u - R - x, mz + v - R - z);
    if (d < least) [best, least] = [i, d];
    for (const [du, dv] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      // prettier-ignore
      if (u + du < 0 || u + du >= W || v + dv < 0 || v + dv >= W) continue;
      const j = i + du + dv * W;
      if (from[j] !== -1 || !open(j)) continue;
      from[j] = i;
      queue.push(j);
    }
  }
  const out: number[] = [];
  for (let i = best, n = 0; i !== start; i = from[i]!, n++) if (n % 3 === 0) out.unshift(mx + (i % W) - R, mz + Math.floor(i / W) - R); // prettier-ignore
  return out;
}
