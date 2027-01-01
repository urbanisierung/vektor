/**
 * The police know only the slip. An officer who sees somebody that fits it looks closer, then follows; everybody else is left alone, the
 * player too. Innocent drivers who fit are stopped, asked for their papers, and let go with an apology.
 */
import { ahead, Driver, speed, type Vehicle } from "./car";
import { clamp } from "./chance";
import { Mood, type Walker } from "./folk";
import { type Eyes, nothing, seeCar, seeWalker } from "./sight";
import { front, look, send, shore, think } from "./traffic";
import { CARS_OUT, HZ, KINDS, paint, POLICE } from "./tuning";
import { along, steer } from "./way";
import type { World } from "./world";

export type Duty = "patrol" | "answer" | "chase" | "search" | "check" | "post";
export const ME = -2;
export interface Cop {
  id: number;
  name: string;
  /** One of both. */
  car: Vehicle | null;
  walker: Walker | null;
  duty: Duty;
  /** Whom it follows: id of a vehicle, `ME`, -1 nobody. */
  target: number;
  /** Who is being looked at, and how sure it is, 0..1. */
  eyeing: number;
  sure: number;
  /** When and where the target was last seen, and where to it went. */
  seen: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  until: number;
  tries: number;
  /** Until this step it ends no more: for those at a post. */
  told: number;
}
const NAMES = ["Constable Peel", "Constable Dobbs", "Sergeant Finch", "Constable Marl", "Constable Hobb", "Sergeant Rook", "Constable Trim", "Constable Wick", "Constable Nettle", "Sergeant Bray"]; // prettier-ignore
export const newCop = (world: World, car: Vehicle | null, walker: Walker | null): Cop => {
  const cop: Cop = { id: world.nextId++, name: NAMES[world.nextId % NAMES.length]!, car, walker, duty: walker ? "post" : "patrol", target: -1, eyeing: -1, sure: 0, seen: -1e9, x: 0, z: 0, vx: 0, vz: 0, until: 0, tries: 0, told: 0 }; // prettier-ignore
  world.cops.push(cop);
  return cop;
};
const eyes: Eyes = { x: 0, z: 0, yaw: 0, wide: 2.1, lamp: true, above: false };
const seen = nothing();
const why: string[] = [];
export function eyesOf(cop: Cop, out: Eyes): Eyes {
  const o = cop.car ?? cop.walker!;
  out.x = o.x;
  out.z = o.z;
  out.yaw = o.yaw;
  out.wide = cop.car ? 2.1 : 2.4;
  out.lamp = true;
  out.above = false;
  return out;
}
/** Police cars come from where one does not see them come from. */
export function muster(world: World): void {
  const { me, city, chance, cops, stage } = world;
  const far = (c: Cop): number => Math.hypot((c.car ?? c.walker!).x - me.x, (c.car ?? c.walker!).z - me.z); // prettier-ignore
  const cars = cops.filter((c) => c.car);
  if (cars.length < CARS_OUT[stage]!) {
    for (let i = 0; i < 24; i++) {
      const e = chance.of(city.edges);
      if (e.cls === "lane" || e.long < 30 || e.tunnel || world.closed(e)) continue;
      const a = city.nodes[e.a]!;
      const s = e.long * chance.between(0.35, 0.65);
      const [x, z] = [a.x + e.dx * s - e.dz * e.half * 0.45, a.z + e.dz * s + e.dx * e.half * 0.45];
      const d = Math.hypot(x - me.x, z - me.z);
      if (d < 105 || d > (world.tick < 5 ? 300 : 190)) continue;
      if (world.vehicles.some((v) => Math.hypot(v.x - x, v.z - z) < 10)) continue;
      const v = world.addVehicle(POLICE, paint("black"), x, z, Math.atan2(e.dz, e.dx));
      v.driver = Driver.police;
      v.coat = 5;
      const cop = newCop(world, v, null);
      if (stage > 0) answer(world, cop, world.lastX, world.lastZ);
      break;
    }
  }
  for (const c of cops) {
    if (c.duty === "chase" || c.walker) continue;
    const d = far(c);
    if (
      c.car!.sunk > 6 ||
      (c.car!.wear > 0.98 && d > 60) ||
      (d > 230 && cars.length >= CARS_OUT[stage]!) ||
      (d > 110 && cars.length > CARS_OUT[stage]!)
    ) {
      // prettier-ignore
      c.car!.gone = true;
      c.duty = "patrol";
    }
  }
}
export function answer(world: World, cop: Cop, x: number, z: number): void {
  if (!cop.car) return;
  cop.duty = "answer";
  cop.target = -1;
  cop.x = x;
  cop.z = z;
  cop.until = world.tick + 40 * HZ;
  cop.tries = 0;
  send(world, cop.car, x, z);
}
function lose(world: World, cop: Cop): void {
  cop.target = -1;
  cop.sure = 0;
  cop.eyeing = -1;
  if (cop.car) {
    cop.duty = "search";
    cop.tries = 0;
    cop.until = world.tick + 26 * HZ;
    // Where it would be by now.
    send(world, cop.car, cop.x + clamp(cop.vx * 2.5, -45, 45), cop.z + clamp(cop.vz * 2.5, -45, 45)); // prettier-ignore
  } else if (cop.walker) {
    cop.duty = "post";
    cop.walker.mood = Mood.stand;
  }
}
/** Follows somebody from now on. */
export function follow(world: World, cop: Cop, target: number): void {
  const fresh = cop.target !== target;
  cop.target = target;
  cop.duty = "chase";
  cop.sure = 1;
  cop.seen = world.tick;
  if (target === ME) {
    [cop.x, cop.z] = [world.me.x, world.me.z];
    world.contactAt = world.tick;
    if (fresh) world.hunted();
  }
  if (cop.car) cop.car.way = null;
}
/** What an officer notices, some times a second. */
export function watch(world: World, cop: Cop): void {
  const { city, light, me, slip, tick } = world;
  if (cop.car && cop.car.sunk > 0) return;
  eyesOf(cop, eyes);
  if (cop.target === ME) {
    const mine = me.car;
    const sees = mine ? seeCar(seen, city, light, eyes, mine) : seeWalker(seen, city, light, eyes, me.x, me.z, me.vx, me.vz, me.coat); // prettier-ignore
    if (sees) {
      cop.seen = tick;
      cop.x = me.x;
      cop.z = me.z;
      cop.vx = mine ? mine.vx : me.vx;
      cop.vz = mine ? mine.vz : me.vz;
      world.contactAt = tick;
      if (tick - cop.told > 2.5 * HZ || (tick - cop.told > 30 && slip.fits(seen) === 0)) {
        cop.told = tick;
        world.radio(cop, seen);
      }
    } else if (tick - cop.seen > 2.6 * HZ) {
      lose(world, cop);
      world.slipped();
    }
    return;
  }
  if (cop.target >= 0 || slip.empty) return;
  // Who of all that are in sight fits best?
  let best = 0;
  let who = -1;
  const near = 80;
  for (const v of world.vehicles) {
    if (v.sunk > 0 || v.cleared > tick || v.driver === Driver.police || v.driver === Driver.rail || Math.abs(v.x - eyes.x) > near || Math.abs(v.z - eyes.z) > near) continue; // prettier-ignore
    if (v.kept === "block" || !seeCar(seen, city, light, eyes, v)) continue;
    const fit = slip.fits(seen);
    if (fit < 1.8) continue;
    const worth = fit * (1.35 - seen.far / 75) * (v.id === cop.eyeing ? 1.3 : 1);
    if (worth > best) [best, who] = [worth, v === me.car ? ME : v.id];
  }
  if (!me.car && seeWalker(seen, city, light, eyes, me.x, me.z, me.vx, me.vz, me.coat)) {
    const fit = slip.fits(seen);
    const worth = fit * (1.35 - seen.far / 75);
    if (fit >= 1.8 && worth > best) [best, who] = [worth, ME];
  }
  if (who === -1) {
    cop.sure = Math.max(0, cop.sure - 0.05);
    if (cop.sure === 0) cop.eyeing = -1;
    return;
  }
  if (who !== cop.eyeing) {
    cop.eyeing = who;
    cop.sure *= 0.3;
  }
  cop.sure += best * 0.05 * (0.7 + 0.13 * world.stage) * (who === ME && !world.wild ? 0.5 : 1) * (who === ME && me.car?.siren ? 0.4 : 1); // prettier-ignore
  if (cop.sure < 1) return;
  if (who === ME) {
    // Once more, for the reasons.
    if (me.car) seeCar(seen, city, light, eyes, me.car);
    else seeWalker(seen, city, light, eyes, me.x, me.z, me.vx, me.vz, me.coat);
    slip.fits(seen, why);
    world.found(cop, why);
  }
  follow(world, cop, who);
}
/** Beside somebody who has nothing to do with it. */
function papers(world: World, cop: Cop, v: Vehicle): void {
  const { tick, slip, chance } = world;
  if (cop.duty !== "check") {
    cop.duty = "check";
    cop.until = tick + 4 * HZ;
    world.say(v.x, v.z, v.driver ? chance.of(["Officer? I was only buying cheese.", "Is this about the parking?", "I have an aunt in a van like that.", "Papers? These are sandwiches."]) : "Empty!", 3); // prettier-ignore
  }
  if (tick < cop.until) return;
  v.cleared = tick + 80 * HZ;
  v.halt = 0;
  slip.doubt(v.driver ? 22 : 40);
  world.stats.wrong++;
  world.happen("wrong", v.x, v.z, v.driver ? 1 : 0);
  world.say(cop.car!.x, cop.car!.z, v.driver ? chance.of(["Wrong one. My apologies, madam.", "Not him. Drive on, sir.", "Another one. How many are there?", "Pardon us. Lovely car."]) : "Left behind. On foot, then!", 3); // prettier-ignore
  cop.target = -1;
  cop.sure = 0;
  cop.eyeing = -1;
  cop.duty = "patrol";
  if (cop.car) cop.car.way = null;
}
/** Behind the wheel. */
export function pursue(world: World, cop: Cop, dt: number): void {
  const v = cop.car!;
  const { me, tick, city, chance, stage } = world;
  if (v.sunk > 0 || v.driver !== Driver.police) return;
  v.siren = cop.duty === "chase" || (cop.duty === "answer" && stage > 1) || cop.duty === "check";
  if (v.halt > tick) {
    v.gas = ahead(v) > 0.4 ? -1 : 0;
    v.hand = true;
    return;
  }
  if (cop.duty === "chase" || cop.duty === "check") {
    const other = cop.target === ME ? null : world.vehicles.find((o) => o.id === cop.target && !o.gone); // prettier-ignore
    if (cop.target !== ME && (!other || other.sunk > 0 || other === me.car)) {
      // Who has changed into it meanwhile is looked at anew.
      if (other === me.car && other) follow(world, cop, ME);
      else lose(world, cop);
      return;
    }
    const seesIt = tick - cop.seen < 20 || cop.target !== ME;
    const [tx, tz, tvx, tvz] = other ? [other.x, other.z, other.vx, other.vz] : seesIt ? [me.x, me.z, me.car?.vx ?? me.vx, me.car?.vz ?? me.vz] : [cop.x, cop.z, 0, 0]; // prettier-ignore
    const d = Math.hypot(tx - v.x, tz - v.z);
    const theirs = Math.hypot(tvx, tvz);
    if (other && d < 30 && other.driver === Driver.traffic) other.halt = tick + 90;
    const wide = other ? 9 : 5;
    if (other && d < wide + 1.5) {
      steer(v, tx, tz, 0);
      if (speed(v) < 1.5) papers(world, cop, other);
      return;
    }
    const top = KINDS[v.kind]!.top * (0.8 + 0.05 * stage);
    // Straight at them where nothing stands between, else through the streets.
    if (d < 75 && city.clear(v.x, v.z, tx, tz)) {
      const lead = clamp(d / 24, 0, 0.9);
      const want = d < 9 ? theirs + 2.5 : Math.min(top, theirs + 3 + d * 0.32);
      const [ax, az] = [tx + tvx * lead, tz + tvz * lead];
      // Not through the water, whatever happens on the other side.
      const wet = city.groundAt((v.x * 2 + ax) / 3, (v.z * 2 + az) / 3) === 0 && city.high((v.x * 2 + ax) / 3, (v.z * 2 + az) / 3) < -1; // prettier-ignore
      const wetter = city.high((v.x + ax * 2) / 3, (v.z + az * 2) / 3) < -1 || city.high(ax, az) < -1; // prettier-ignore
      if (!wet && !wetter) {
        v.way = null;
        steer(v, ax, az, want);
        unstick(world, v, dt);
        return;
      }
    }
    if (!v.way || Math.hypot(v.way.forX - tx, v.way.forZ - tz) > 22 + d * 0.15) send(world, v, tx, tz); // prettier-ignore
    const [px, pz] = [v.way!.points[v.way!.i]!, v.way!.points[v.way!.i + 1]!];
    look(world, v, 14, px, pz);
    const free = front.gap < 14 && front.who !== me.car ? Math.max(3.5, front.speed + front.gap) : top; // prettier-ignore
    if (along(v, v.way!, Math.min(top, free), 5, 1.25) === 0) v.way = null;
    if (front.gap < 7 && front.who !== me.car && speed(v) > 2) v.turn = clamp(v.turn + 0.4, -1, 1);
    unstick(world, v, dt);
    return;
  }
  // On the way somewhere, or around the place where somebody was.
  if (!v.way && cop.duty !== "patrol") {
    cop.tries++;
    if (tick > cop.until || cop.tries > 5) {
      cop.duty = "patrol";
      return;
    }
    cop.duty = "search";
    const a = chance.between(0, 6.28);
    const r = chance.between(25, 70);
    send(world, v, cop.x + Math.cos(a) * r, cop.z + Math.sin(a) * r);
  }
  think(world, v, dt, cop.duty === "answer" ? 1.75 : cop.duty === "search" ? 1.3 : 0.9);
}
function unstick(world: World, v: Vehicle, dt: number): void {
  if (shore(world, v)) return;
  if (v.wait < 0) {
    v.wait += dt;
    v.gas = -1;
    v.hand = false;
    v.turn = -v.turn;
    if (v.wait >= 0) v.wait = 0;
  } else if (speed(v) < 0.7 && v.gas > 0.2) {
    v.wait += dt;
    if (v.wait > 1.1) v.wait = -0.9;
  } else v.wait = 0;
}
/** On foot: runs to whom it has recognised, if that is not hopeless. */
export function patrol(world: World, cop: Cop): void {
  const w = cop.walker!;
  if (w.mood === Mood.leap || w.mood === Mood.scold) return;
  const { me } = world;
  if (cop.duty !== "chase") {
    if (cop.target === -1 && cop.eyeing === ME) w.yaw = Math.atan2(me.z - w.z, me.x - w.x);
    return;
  }
  if (cop.target !== ME) {
    // An innocent car goes by: a nod is enough.
    cop.target = -1;
    cop.duty = "post";
    cop.sure = 0;
    return;
  }
  const [dx, dz] = [cop.x - w.x, cop.z - w.z];
  const d = Math.hypot(dx, dz);
  if (d > 45 || d < 1.1) {
    w.mood = Mood.stand;
    w.vx = w.vz = 0;
    w.yaw = Math.atan2(dz, dx);
    return;
  }
  w.mood = Mood.run;
  w.vx = (dx / d) * 5.3;
  w.vz = (dz / d) * 5.3;
}
