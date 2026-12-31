/** Everybody else on the road: they keep to their lane, stop at red, wait for each other and have somewhere to be. */
import { colourFor, Driver, spec, type Vehicle } from "./car";
import { type City, WATER } from "./city";
import { COATS, KIND_COUNT, KINDS, paint, TAXI } from "./tuning";
import { along, findWay } from "./way";
import type { World } from "./world";

/** Ticks of a whole turn of the lights, and of green in it. */
export const ROUND = 1080;
export const GREEN = 440;
/** 0 red, 1 amber, 2 green. */
export function lights(city: City, tick: number, node: number, phase: number): 0 | 1 | 2 {
  const t = (tick + city.nodes[node]!.offset + (phase ? ROUND / 2 : 0)) % ROUND;
  return t < GREEN ? 2 : t < GREEN + 70 ? 1 : 0;
}
const OFTEN = KINDS.reduce((n, k) => n + k.often, 0);
export function someKind(world: World): number {
  let n = world.chance.next() * OFTEN;
  for (let i = 0; i < KIND_COUNT; i++) if ((n -= KINDS[i]!.often) < 0) return i;
  return 2;
}
/** Metres that are free in front of a vehicle, and how fast what is there moves the same way. */
export const front = { gap: 0, speed: 0, who: null as Vehicle | null };
export function look(world: World, v: Vehicle, far: number, tx: number, tz: number): void {
  const k = spec(v);
  front.gap = far;
  front.speed = 99;
  front.who = null;
  // Half where it points, half where it wants to go.
  let [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
  const l = Math.hypot(tx - v.x, tz - v.z);
  if (l > 3) {
    c += (tx - v.x) / l;
    s += (tz - v.z) / l;
    const n = Math.hypot(c, s) || 1;
    c /= n;
    s /= n;
  }
  for (const o of world.vehicles) {
    if (o === v || o.sunk > 0) continue;
    const [dx, dz] = [o.x - v.x, o.z - v.z];
    const ko = KINDS[o.kind]!;
    const reach = far + (ko.long + k.long) / 2;
    if (dx * dx + dz * dz > reach * reach) continue;
    const ahead = dx * c + dz * s;
    if (ahead <= 0) continue;
    const side = Math.abs(-dx * s + dz * c);
    // The other one lies across or along.
    const across = Math.abs(Math.sin(o.yaw) * c - Math.cos(o.yaw) * s);
    if (side > k.wide / 2 + 0.3 + (across * ko.long + (1 - across) * ko.wide) / 2) continue;
    const gap = ahead - k.long / 2 - ((1 - across) * ko.long + across * ko.wide) / 2;
    if (gap < front.gap) {
      front.gap = Math.max(0, gap);
      front.speed = o.vx * c + o.vz * s;
      front.who = o;
    }
  }
  const { me } = world;
  const people = me.car ? 0 : 1;
  for (let i = -people; i < world.folk.length; i++) {
    const w = i < 0 ? me : world.folk[i]!;
    const [dx, dz] = [w.x - v.x, w.z - v.z];
    if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
    const ahead = dx * c + dz * s - k.long / 2;
    if (ahead < 0 || ahead > Math.min(front.gap, 9) || Math.abs(-dx * s + dz * c) > k.wide / 2 + 0.5) continue; // prettier-ignore
    front.gap = ahead;
    front.speed = 0;
    front.who = null;
  }
}
/** Whoever has no wish to swim brakes before a quay. Returns true if it had to. */
export function shore(world: World, v: Vehicle): boolean {
  const { city } = world;
  const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
  const now = v.vx * c + v.vz * s;
  const far = Math.sign(now || 1) * (spec(v).long / 2 + 0.8) + now * 0.62;
  if (Math.abs(now) < 0.3 && v.gas === 0) return false;
  if (city.high(v.x + c * far, v.z + s * far) > WATER + 0.01) return false;
  v.gas = now > 0.5 ? -1 : now < -0.5 ? 1 : v.gas > 0 ? -0.8 : 0.8;
  if (Math.abs(now) <= 0.5) v.wait = v.gas < 0 ? 0 : -1.6;
  return true;
}
const farPlace = (world: World): { x: number; z: number } => {
  const { city, chance } = world;
  for (let i = 0; i < 20; i++) {
    const e = chance.of(city.edges);
    if (e.cls === "lane" || world.closed(e)) continue;
    const a = city.nodes[e.a]!;
    const s = e.long * chance.between(0.3, 0.7);
    return { x: a.x + e.dx * s, z: a.z + e.dz * s };
  }
  return { x: 0, z: 0 };
};
export const send = (world: World, v: Vehicle, x: number, z: number): void => {
  v.way = findWay(
    world.city,
    v.x,
    v.z,
    v.yaw,
    x,
    z,
    world.closed,
    v.driver === Driver.traffic || v.driver === Driver.script ? 900 : 34,
  );
};
/** One thought of a driver, some times a second. `dt`: since the last one. */
export function think(world: World, v: Vehicle, dt: number, hurry = 1): void {
  const { city, tick } = world;
  if (v.halt > tick) {
    v.gas = Math.hypot(v.vx, v.vz) > 0.5 ? -0.8 : 0;
    v.hand = v.gas === 0;
    v.turn = 0;
    return;
  }
  if (!v.way) {
    const { x, z } = farPlace(world);
    send(world, v, x, z);
  }
  const way = v.way!;
  const k = Math.floor(way.i / 3);
  const now = Math.hypot(v.vx, v.vz);
  let fast = way.pace[k]! * hurry * (world.rain > 0.4 ? 0.88 : 1);
  // Reversing out of where it has got stuck.
  if (v.wait < 0) {
    v.wait += dt;
    v.gas = -0.7;
    v.hand = false;
    v.turn = v.id % 2 ? 0.8 : -0.8;
    shore(world, v);
    if (v.wait >= 0) {
      v.wait = 0;
      send(world, v, way.forX, way.forZ);
    }
    return;
  }
  const [tx, tz] = [way.points[way.i]!, way.points[way.i + 1]!];
  look(world, v, 9 + now * 1.5, tx, tz);
  const siren = front.who?.siren === true;
  // Past a car that somebody has parked badly, with a little swing, and if need be with a little noise.
  let round = 0;
  if (
    front.who &&
    front.who.driver === Driver.none &&
    now < 4 &&
    (v.wait > 2 || way.round > tick)
  ) {
    if (way.round <= tick) way.round = tick + 150;
    front.gap = 99;
    round = -0.35;
  }
  if (front.gap < 9 + now * 1.5) {
    const room = front.gap - (siren ? 6 : 2.6);
    fast = Math.min(fast, room <= 0 ? 0 : Math.max(0, front.speed) + Math.sqrt(2 * 5 * room) * 0.8);
  }
  const gate = way.gates[k]!;
  let red = false;
  if (gate > 0 && !v.siren) {
    const d = Math.hypot(tx - v.x, tz - v.z) - spec(v).long / 2;
    const light = lights(city, tick, (gate - 1) >> 1, (gate - 1) & 1);
    if (light === 0 || (light === 1 && d > now * 0.8)) {
      red = d < 5;
      fast = Math.min(fast, d < 1 ? 0 : Math.sqrt(2 * 5 * Math.max(0, d - 1)));
    }
  }
  // Room for a siren behind: to the side and slowly.
  let aside = false;
  for (const o of world.vehicles) {
    if (!o.siren || o === v || Math.abs(o.x - v.x) > 26 || Math.abs(o.z - v.z) > 26) continue;
    const back = (o.x - v.x) * Math.cos(v.yaw) + (o.z - v.z) * Math.sin(v.yaw);
    if (back < 0 && Math.hypot(o.vx, o.vz) > 6) aside = true;
  }
  if (aside) fast = Math.min(fast, 3.5);
  const left = along(v, way, fast, 5, hurry > 1.2 ? 1.2 : 0.88);
  if (aside && now > 2) v.turn = Math.min(1, v.turn + 0.12);
  if (round && now < 3.5) v.turn = Math.max(-1, v.turn + round);
  if (left === 0) v.way = null;
  if (shore(world, v)) return;
  if (now < 0.6 && !red) {
    v.wait += dt;
    if (v.wait > 5 && !siren) v.horn = Math.max(v.horn, 0);
    if (v.wait > 5 && v.wait < 5.3) v.horn = 0.5;
    if (v.wait > 9) v.wait = -1.5;
  } else if (now > 2) v.wait = 0;
}
const ring = (world: World, x: number, z: number): number => Math.hypot(x - world.me.x, z - world.me.z); // prettier-ignore
const clearOf = (world: World, x: number, z: number, far: number): boolean =>
  world.vehicles.every((v) => Math.abs(v.x - x) > far || Math.abs(v.z - z) > far);

/** A new one somewhere out of sight, on its lane. */
export function addTraffic(world: World, near: number, far: number): boolean {
  const { city, chance } = world;
  const e = chance.of(city.edges);
  if (e.cls === "lane" || e.long < 26 || world.closed(e)) return false;
  const a = city.nodes[e.a]!;
  const s = chance.between(12, e.long - 12);
  const forward = chance.next() < 0.5;
  const off = (forward ? 1 : -1) * e.half * 0.45;
  const [x, z] = [a.x + e.dx * s - e.dz * off, a.z + e.dz * s + e.dx * off];
  const d = ring(world, x, z);
  if (d < near || d > far || !clearOf(world, x, z, 11)) return false;
  const kind = someKind(world);
  const yaw = Math.atan2(forward ? e.dz : -e.dz, forward ? e.dx : -e.dx);
  const v = world.addVehicle(kind, colourFor(kind, chance), x, z, yaw);
  v.driver = Driver.traffic;
  v.coat = chance.below(COATS.length);
  v.vx = Math.cos(yaw) * 6;
  v.vz = Math.sin(yaw) * 6;
  return true;
}
/** Cars that stand along the streets around the player: the same ones whenever one comes back. */
export function park(world: World): void {
  const { city } = world;
  for (let n = 0; n < 60; n++) {
    const i = world.bay++ % city.bays.length;
    const b = city.bays[i]!;
    if (!b.taken || world.bays.has(i)) continue;
    const d = ring(world, b.x, b.z);
    if (d > (world.tick < 5 ? 125 : 130) || (d < 78 && world.tick > 60 && !world.fresh) || !clearOf(world, b.x, b.z, 4.6)) continue; // prettier-ignore
    const own = i * 7919 + Math.floor(world.day) * 31;
    const pick = b.rank ? TAXI : [1, 2, 1, 4, 2, 0, 1, 8, 2, 6, 1, 2, 4][own % 13]!;
    const { paints } = KINDS[pick]!;
    const c = paint(paints[(own >> 3) % paints.length]!);
    const v = world.addVehicle(pick, c, b.x, b.z, b.yaw);
    world.bays.set(i, v.id);
  }
}
export function tidy(world: World): void {
  const { me } = world;
  for (const v of world.vehicles) {
    if (v.kept || v === me.car || v === me.last || v.driver === Driver.police) continue;
    const d = ring(world, v.x, v.z);
    if (d > 175 || (v.sunk > 7 && d > 40) || v.sunk > 12) v.gone = true;
    // Stuck for good, out of sight.
    if (v.driver === Driver.traffic && d > 95 && v.wait > 7) v.gone = true;
  }
  if (me.last && me.last !== me.car && ring(world, me.last.x, me.last.z) > 230 && !me.last.kept)
    me.last = null;
}
