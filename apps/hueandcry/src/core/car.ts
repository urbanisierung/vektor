/** Everything on wheels: how it drives, slides, jumps, bumps. */
import type { Chance } from "./chance";
import { type City, Ground, WATER } from "./city";
import type { Way } from "./way";
import { DT, type Kind, KINDS, paint, POLICE } from "./tuning";

export const Driver = { none: 0, me: 1, traffic: 2, police: 3, script: 4, rail: 5 } as const;
/** Somebody or something that a vehicle's driver is on the way to. */
export interface Vehicle {
  id: number;
  kind: number;
  /** Its lasting colour, and that of the paint cannon over it: -1 none. `wet`: how much of that is left, 0..1. */
  base: number;
  over: number;
  wet: number;
  plate: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Where it was a step ago, for the picture. */
  px: number;
  py: number;
  pz: number;
  pyaw: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  flying: boolean;
  steer: number;
  /** What the driver does: -1..1 each, and the handbrake. */
  turn: number;
  gas: number;
  hand: boolean;
  driver: number;
  /** Coat of who drives, -1 nobody. */
  coat: number;
  /** 0 new, 1 it will not go on. */
  wear: number;
  siren: boolean;
  /** Seconds for which it hoots. */
  horn: number;
  brakes: boolean;
  /** Belongs to a job, is never tidied away. */
  kept: string | null;
  /** The one that it was taken from has reported it, or will at this step. */
  report: number;
  /** Nobody knows that it is stolen. */
  mine: boolean;
  sunk: number;
  /** Where its driver is going, and for how many seconds nothing has moved. */
  way: Way | null;
  wait: number;
  /** Stands still because of the police, or for a passenger, until this step. */
  halt: number;
  /** Already looked at by the police: until this step they let it pass. */
  cleared: number;
  slip: number;
  /** What it carries for all to see. */
  load: string;
  gone: boolean;
}
export const ahead = (v: Vehicle): number => v.vx * Math.cos(v.yaw) + v.vz * Math.sin(v.yaw);
export const speed = (v: Vehicle): number => Math.hypot(v.vx, v.vz);
export const colour = (v: Vehicle): number => (v.over >= 0 ? v.over : v.base);
export const spec = (v: Vehicle): Kind => KINDS[v.kind]!;

const LETTERS = "ABCDEFGHJKLMNPRSTVWXYZ";
export const newPlate = (chance: Chance): string =>
  `${LETTERS[chance.below(22)]}${LETTERS[chance.below(22)]}${chance.below(10)}${chance.below(10)}${chance.below(10)}`; // prettier-ignore

export function newVehicle(
  id: number,
  kind: number,
  colourIndex: number,
  x: number,
  z: number,
  yaw: number,
  y: number,
  chance: Chance,
): Vehicle {
  // prettier-ignore
  return { id, kind, base: colourIndex, over: -1, wet: 0, plate: kind === POLICE ? `P${chance.below(90) + 10}` : newPlate(chance), x, y, z, yaw, px: x, py: y, pz: z, pyaw: yaw, vx: 0, vy: 0, vz: 0, spin: 0, flying: false, steer: 0, turn: 0, gas: 0, hand: false, driver: Driver.none, coat: -1, wear: 0, siren: false, horn: 0, brakes: false, kept: null, report: -1, mine: false, sunk: 0, way: null, wait: 0, halt: 0, cleared: 0, slip: 0, load: "", gone: false }; // prettier-ignore
}
export const colourFor = (kind: number, chance: Chance): number => paint(chance.of(KINDS[kind]!.paints)); // prettier-ignore

/** Falls slower than in life: jumps are to be enjoyed. */
const FALL = 8.2;

/** One step of one vehicle, without the others. Returns how hard it hit something that stands. */
export function drive(v: Vehicle, city: City, wetness: number): number {
  const k = KINDS[v.kind]!;
  if (v.horn > 0) v.horn -= DT;
  if (v.driver === Driver.rail) return 0;
  v.px = v.x;
  v.py = v.y;
  v.pz = v.z;
  v.pyaw = v.yaw;
  if (v.sunk > 0) {
    v.sunk += DT;
    v.y -= DT * 1.1;
    v.vx *= 0.96;
    v.vz *= 0.96;
    v.x += v.vx * DT;
    v.z += v.vz * DT;
    return 0;
  }
  let c = Math.cos(v.yaw);
  let s = Math.sin(v.yaw);
  let along = v.vx * c + v.vz * s;
  let side = -v.vx * s + v.vz * c;
  const high = city.high(v.x, v.z);
  v.flying = v.y > high + 0.12;
  v.brakes = false;
  v.slip = 0;
  if (!v.flying) {
    const ground = city.groundAt(v.x, v.z);
    if (ground === Ground.water && high <= WATER + 0.01) {
      v.sunk = DT;
      return 0;
    }
    const rough = ground === Ground.grass ? 0.62 : 1;
    const grip = k.grip * rough * (1 - 0.3 * wetness) * (v.hand ? 0.42 : 1);
    const weak = v.wear > 0.98 ? 0.18 : v.wear > 0.72 ? 0.62 : 1;
    const top = k.top * weak * (ground === Ground.grass ? 0.6 : 1);
    if (v.driver === Driver.none) {
      along *= 0.94;
    } else if (v.gas > 0 && along >= -0.5) {
      along += v.gas * k.pull * weak * Math.max(0, 1 - Math.max(0, along / top) ** 2) * DT;
      if (along > top) along -= (along - top) * 1.6 * DT;
    } else if (v.gas < 0 && along > 0.4) {
      along = Math.max(0, along + v.gas * Math.min(15, grip * 1.35) * DT);
      v.brakes = true;
    } else if (v.gas < 0) {
      along = Math.max(-7 * weak, along + v.gas * k.pull * 0.8 * DT);
    } else if (v.gas > 0) {
      along += v.gas * 13 * DT;
      v.brakes = true;
    }
    if (v.hand) {
      const less = 5.5 * DT;
      along -= Math.sign(along) * Math.min(Math.abs(along), less);
    }
    along -= along * (v.gas === 0 ? 0.5 : 0.06) * DT;
    // Downhill it rolls.
    const slope = (city.land(v.x + c, v.z + s) - city.land(v.x - c, v.z - s)) / 2;
    if (v.driver !== Driver.none) along -= slope * 5 * DT;
    // Tyres hold up to their grip, then the car slides.
    const hold = grip * DT * 2.1;
    const off = Math.abs(side);
    v.slip = off;
    side -= Math.sign(side) * Math.min(off, hold);
    v.steer += Math.max(-7 * DT, Math.min(7 * DT, v.turn - v.steer));
    const bend = k.turn / (1 + (Math.abs(along) / k.calm) ** 1.7);
    const want = v.steer * bend * along * (v.hand && Math.abs(along) > 5 ? 1.55 : 1);
    v.spin += (want - v.spin) * Math.min(1, (v.hand ? 6 : 13) * DT);
  } else v.spin *= 0.995;
  v.yaw += v.spin * DT;
  c = Math.cos(v.yaw);
  s = Math.sin(v.yaw);
  v.vx = along * c - side * s;
  v.vz = along * s + side * c;
  v.x = Math.max(-336, Math.min(456, v.x + v.vx * DT));
  v.z = Math.max(-436, Math.min(434, v.z + v.vz * DT));
  // Up and down: over boards and humps it takes off.
  let now = city.high(v.x, v.z);
  // The kerb stones of a quay hold whoever is not in a hurry, above all the heavy ones.
  if (!v.flying && now <= WATER + 0.01 && Math.hypot(v.vx, v.vz) < (k.mass > 3 ? 11 : 7.5)) {
    [v.x, v.z] = [v.px, v.pz];
    [v.vx, v.vz] = [v.vx * -0.25, v.vz * -0.25];
    now = city.high(v.x, v.z);
  }
  if (v.flying) {
    v.vy -= FALL * DT;
    v.y += v.vy * DT;
    if (v.y <= now && now > WATER + 0.01) {
      v.y = now;
      v.vy = 0;
    } else if (v.y <= WATER + 0.3 && now <= WATER + 0.01) v.sunk = DT;
  } else {
    const rise = (now - v.y) / DT;
    if (rise > v.vy - FALL * DT - 0.6) {
      // A quay is no ramp: one cannot climb more than a kerb.
      v.vy = Math.min(rise, Math.hypot(v.vx, v.vz) * 0.45);
      v.y = now;
    } else {
      v.vy -= FALL * DT;
      v.y += v.vy * DT;
    }
  }
  return walls(v, k, city);
}

/** Middles of the circles that stand for a vehicle, along its length. */
const circles = (k: Kind): number => Math.max(1, Math.ceil(k.long / k.wide));
const hit = { nx: 0, nz: 0, deep: 0 };
function touch(city: City, x: number, z: number, r: number, list: readonly number[]): boolean {
  let best = 0;
  for (const i of list) {
    const o = city.solids[i]!;
    const px = x - o.x;
    const pz = z - o.z;
    if (Math.abs(px) > o.hw + o.hd + r || Math.abs(pz) > o.hw + o.hd + r) continue;
    const lx = px * o.c - pz * o.s;
    const lz = px * o.s + pz * o.c;
    const [ex, ez] = [Math.abs(lx) - o.hw, Math.abs(lz) - o.hd];
    if (ex > r || ez > r) continue;
    let nx = 0;
    let nz = 0;
    let deep = 0;
    if (ex > 0 && ez > 0) {
      const d = Math.hypot(ex, ez);
      if (d >= r) continue;
      nx = (Math.sign(lx) * ex) / d;
      nz = (Math.sign(lz) * ez) / d;
      deep = r - d;
    } else if (ex > ez) {
      nx = Math.sign(lx);
      deep = r - ex;
    } else {
      nz = Math.sign(lz);
      deep = r - ez;
    }
    if (deep <= best) continue;
    best = deep;
    hit.nx = nx * o.c + nz * o.s;
    hit.nz = -nx * o.s + nz * o.c;
    hit.deep = deep;
  }
  return best > 0;
}
/** Keeps a circle out of what stands: moves it, returns whether it touched. For people, too. */
export function keepOut(city: City, at: { x: number; z: number }, r: number): boolean {
  if (!touch(city, at.x, at.z, r, city.near(at.x, at.z))) return false;
  at.x += hit.nx * hit.deep;
  at.z += hit.nz * hit.deep;
  return true;
}
function walls(v: Vehicle, k: Kind, city: City): number {
  if (v.flying && v.y > city.land(v.x, v.z) + 4) return 0;
  const list = city.near(v.x, v.z);
  if (list.length === 0) return 0;
  const n = circles(k);
  const r = k.wide / 2;
  let hard = 0;
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : -k.long / 2 + r + ((k.long - k.wide) * i) / (n - 1);
    const ox = Math.cos(v.yaw) * off;
    const oz = Math.sin(v.yaw) * off;
    if (!touch(city, v.x + ox, v.z + oz, r, list)) continue;
    const { nx, nz, deep } = hit;
    v.x += nx * deep;
    v.z += nz * deep;
    // Speed of that end, with its turning.
    const ux = v.vx - v.spin * oz;
    const uz = v.vz + v.spin * ox;
    const into = ux * nx + uz * nz;
    if (into >= 0) continue;
    const arm = ox * nz - oz * nx;
    const inertia = (k.long * k.long + k.wide * k.wide) / 12;
    const push = (-1.25 * into) / (1 + (arm * arm) / inertia);
    v.vx += nx * push;
    v.vz += nz * push;
    v.spin += ((arm * push) / inertia) * 0.7;
    const [tx, tz] = [-nz, nx];
    const slide = v.vx * tx + v.vz * tz;
    v.vx -= tx * slide * 0.05;
    v.vz -= tz * slide * 0.05;
    hard = Math.max(hard, -into);
  }
  return hard;
}
/** Two vehicles that touch push each other. Returns how hard. */
export function collide(a: Vehicle, b: Vehicle): number {
  const [ka, kb] = [KINDS[a.kind]!, KINDS[b.kind]!];
  const reach = (ka.long + kb.long) / 2;
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  if (dx * dx + dz * dz > reach * reach || Math.abs(a.y - b.y) > 1.7) return 0;
  const [na, nb] = [circles(ka), circles(kb)];
  const [ra, rb] = [ka.wide / 2, kb.wide / 2];
  const [ca, sa, cb, sb] = [Math.cos(a.yaw), Math.sin(a.yaw), Math.cos(b.yaw), Math.sin(b.yaw)];
  let hard = 0;
  for (let i = 0; i < na; i++) {
    const oa = na === 1 ? 0 : -ka.long / 2 + ra + ((ka.long - ka.wide) * i) / (na - 1);
    for (let j = 0; j < nb; j++) {
      const ob = nb === 1 ? 0 : -kb.long / 2 + rb + ((kb.long - kb.wide) * j) / (nb - 1);
      const [ax, az, bx, bz] = [ca * oa, sa * oa, cb * ob, sb * ob];
      const px = b.x + bx - a.x - ax;
      const pz = b.z + bz - a.z - az;
      const d = Math.hypot(px, pz);
      if (d >= ra + rb || d < 1e-6) continue;
      const [nx, nz] = [px / d, pz / d];
      const deep = ra + rb - d;
      const ma = a.driver === Driver.rail ? 0 : 1 / ka.mass;
      const mb = b.driver === Driver.rail ? 0 : 1 / kb.mass;
      const all = ma + mb;
      if (all === 0) return 0;
      a.x -= (nx * deep * ma) / all;
      a.z -= (nz * deep * ma) / all;
      b.x += (nx * deep * mb) / all;
      b.z += (nz * deep * mb) / all;
      const ux = b.vx - b.spin * bz - a.vx + a.spin * az;
      const uz = b.vz + b.spin * bx - a.vz - a.spin * ax;
      const into = ux * nx + uz * nz;
      if (into >= 0) continue;
      const armA = ax * nz - az * nx;
      const armB = bx * nz - bz * nx;
      const [ia, ib] = [(ka.long ** 2 + ka.wide ** 2) / 12, (kb.long ** 2 + kb.wide ** 2) / 12];
      const push = (-1.3 * into) / (ma * (1 + armA ** 2 / ia) + mb * (1 + armB ** 2 / ib));
      a.vx -= nx * push * ma;
      a.vz -= nz * push * ma;
      a.spin -= ((armA * push * ma) / ia) * 0.7;
      b.vx += nx * push * mb;
      b.vz += nz * push * mb;
      b.spin += ((armB * push * mb) / ib) * 0.7;
      hard = Math.max(hard, -into);
    }
  }
  return hard;
}
