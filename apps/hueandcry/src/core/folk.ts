/** Who walks in Palmouth. Nobody is ever hurt: they leap aside, scold, and remember. */
import { keepOut, type Vehicle } from "./car";
import { type Chance, turnTo } from "./chance";
import type { City } from "./city";
import { type DistrictId } from "./map";
import { COATS, DT, KINDS } from "./tuning";
import type { World } from "./world";

export interface Persona {
  name: string;
  home: DistrictId;
  /** From and to which hour they are out. */
  hours: readonly [number, number];
  coat: number;
  hat: number;
  /** When they have just leapt aside. */
  jump: string;
  /** When they see whoever it was again. */
  again: string;
}
// prettier-ignore
export const PERSONAS: readonly Persona[] = [
  { name: "Mrs. Oakum", home: "fingers", hours: [6, 19], coat: 6, hat: 2, jump: "I was mending nets before you had teeth!", again: "That one owes me an apology and a herring." },
  { name: "Postman Tully", home: "lines", hours: [7, 18], coat: 2, hat: 1, jump: "Special delivery, was it?", again: "I know that face. Return to sender." },
  { name: "Miss Quillfeather", home: "lines", hours: [9, 22], coat: 7, hat: 2, jump: "Not in these shoes!", again: "You again. These are new shoes, too." },
  { name: "Father Barnaby", home: "moon", hours: [8, 20], coat: 5, hat: 3, jump: "Forgive them, they know not how to steer!", again: "I have been praying for your brakes." },
  { name: "Doctor Lemm", home: "mount", hours: [10, 23], coat: 0, hat: 1, jump: "Do you have an appointment?", again: "Still in a hurry? That is a symptom." },
  { name: "Old Hake", home: "fingers", hours: [4, 17], coat: 3, hat: 3, jump: "Missed! Like the submarine.", again: "Ha! The submarine is back." },
  { name: "Nanny Pimm", home: "mount", hours: [8, 19], coat: 4, hat: 2, jump: "Hands on the wheel, young person!", again: "Wash your hands and drive slowly." },
  { name: "The Twins", home: "thumb", hours: [11, 23], coat: 1, hat: 0, jump: "Do that again!", again: "It's the good one! Do it again!" },
  { name: "Baker Rusk", home: "cuff", hours: [3, 14], coat: 4, hat: 3, jump: "My rolls! My beautiful rolls!", again: "Eleven rolls. I counted them." },
  { name: "Signora Bassi", home: "lines", hours: [17, 24], coat: 1, hat: 2, jump: "What tempo do you call that?", again: "Ah, the one with no rests." },
  { name: "Conductor Beal", home: "lines", hours: [6, 21], coat: 2, hat: 1, jump: "Ticket, please!", again: "You still have no ticket." },
  { name: "Mr. Winkle", home: "moon", hours: [9, 24], coat: 6, hat: 3, jump: "I nearly dropped my telescope!", again: "I saw you coming. Three streets ago." },
  { name: "Captain Sprat", home: "fingers", hours: [8, 24], coat: 5, hat: 1, jump: "Port! PORT! The other port!", again: "Steamer ahoy. Stand clear, everybody." },
  { name: "Lady Ermintrude", home: "mount", hours: [11, 21], coat: 7, hat: 2, jump: "One does not leap. One steps aside, quickly.", again: "One remembers." },
  { name: "Schoolmaster Pell", home: "cuff", hours: [7, 18], coat: 6, hat: 1, jump: "See me after class!", again: "You have had one hundred lines since Tuesday." },
  { name: "Florist Yarrow", home: "lines", hours: [8, 20], coat: 0, hat: 2, jump: "Mind the dahlias!", again: "The dahlias have not recovered." },
];
const JUMPS = ["Oi!", "Have you no eyes?", "The road is over there!", "My hat!", "Well, I never!", "Who taught you that?", "Pavement! This is a pavement!", "I felt the wind of that!", "Learn to drive!", "And they give you petrol?"]; // prettier-ignore
const GENERIC = ["a baker's boy", "a lady with a parcel", "a sailor on leave", "a clerk", "a window cleaner", "a man with a trombone", "a girl with a kite", "a retired pilot", "a fishwife", "a student", "a waiter", "a gentleman with a dog lead"]; // prettier-ignore

export const Mood = { walk: 0, leap: 1, scold: 2, look: 3, stand: 4, run: 5 } as const;
export interface Walker {
  id: number;
  /** Index in `PERSONAS`, -1: anybody. */
  who: number;
  name: string;
  constable: boolean;
  x: number;
  z: number;
  px: number;
  pz: number;
  y: number;
  hop: number;
  yaw: number;
  coat: number;
  hat: number;
  pace: number;
  mood: number;
  /** Seconds left of it. */
  left: number;
  edge: number;
  side: 1 | -1;
  dir: 1 | -1;
  s: number;
  vx: number;
  vz: number;
  /** Belongs to a job; "idle": to a spot where they stay. */
  kept: string | null;
  /** Index in `City.spots`, -1: goes about. */
  spot: number;
  sits: boolean;
  /** What was seen, on its way to the police. */
  telling: number;
  greeted: boolean;
  /** How far its legs are, for the picture. */
  step: number;
  gone: boolean;
}
export const nameOf = (chance: Chance): string => chance.of(GENERIC);

/** The line on the pavement that one walks along. */
function line(city: City, w: Walker, out: { x: number; z: number }): void {
  const e = city.edges[w.edge]!;
  const a = city.nodes[e.a]!;
  // Not all in one file.
  const off = w.side * (e.half + e.pave * (0.47 + ((w.id * 7) % 5) * 0.038));
  out.x = a.x + e.dx * w.s - e.dz * off;
  out.z = a.z + e.dz * w.s + e.dx * off;
}
const p = { x: 0, z: 0 };
/** In the place of a hat: goes on four legs. */
export const DOG = 9;
/** So many kinds of hats `people.ts` can draw. */
export const HATS = 9;
/** What people wear who are nobody in particular. */
const WORN = [0, 1, 1, 2, 2, 3, 6, 7, 7, 8] as const;
export function newWalker(world: World, id: number, edge: number, s: number): Walker {
  const { chance, city, hour } = world;
  const e = city.edges[edge]!;
  let who = -1;
  if (chance.next() < 0.35) {
    const some = chance.below(PERSONAS.length);
    const one = PERSONAS[some]!;
    if (one.home === e.district && hour >= one.hours[0] && hour < one.hours[1] && world.folk.every((f) => f.who !== some)) who = some; // prettier-ignore
  }
  const persona = PERSONAS[who];
  const w: Walker = { id, who, name: persona?.name ?? nameOf(chance), constable: false, x: 0, z: 0, px: 0, pz: 0, y: 0, hop: 0, yaw: 0, coat: persona?.coat ?? chance.below(COATS.length), hat: persona?.hat ?? chance.of(WORN), pace: chance.between(1.1, 1.7), mood: Mood.walk, left: 0, edge, side: chance.next() < 0.5 ? 1 : -1, dir: chance.next() < 0.5 ? 1 : -1, s, vx: 0, vz: 0, kept: null, spot: -1, sits: false, telling: 0, greeted: false, step: chance.next() * 6, gone: false }; // prettier-ignore
  line(city, w, p);
  w.x = w.px = p.x;
  w.z = w.pz = p.z;
  w.y = city.high(p.x, p.z);
  return w;
}
/** Out of the way of a car, to the nearer side. */
export function leap(world: World, w: Walker, v: Vehicle): void {
  const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
  const side = -(w.x - v.x) * s + (w.z - v.z) * c < 0 ? -1 : 1;
  const quick = 5.4;
  w.vx = -s * side * quick + c * 0.8;
  w.vz = c * side * quick + s * 0.8;
  w.mood = Mood.leap;
  w.sits = false;
  w.left = 0.42;
  w.hop = 0.42;
  w.yaw = Math.atan2(v.z - w.z, v.x - w.x);
  if (v.driver === 1) world.leapt(w);
}
export function walk(world: World, w: Walker): void {
  const { city, chance } = world;
  w.px = w.x;
  w.pz = w.z;
  if (w.telling > 0) w.telling -= DT;
  if (w.left > 0) w.left -= DT;
  if (w.hop > 0) w.hop -= DT;
  switch (w.mood) {
    case Mood.leap:
      w.x += w.vx * DT;
      w.z += w.vz * DT;
      if (w.left <= 0) {
        w.mood = Mood.scold;
        w.left = 1.8;
        w.vx = w.vz = 0;
      }
      break;
    case Mood.scold:
    case Mood.look:
    case Mood.stand:
      w.vx = w.vz = 0;
      if (w.left <= 0 && w.mood !== Mood.stand) {
        w.mood = w.kept === "idle" ? Mood.stand : Mood.walk;
        // Back to what they were looking at.
        const spot = city.spots[w.spot];
        if (spot && Math.hypot(spot.x - w.x, spot.z - w.z) < 0.5) w.yaw = spot.yaw;
      }
      break;
    case Mood.run:
      // Who runs is steered from elsewhere.
      w.x += w.vx * DT;
      w.z += w.vz * DT;
      w.step += Math.hypot(w.vx, w.vz) * DT * 1.7;
      if (w.vx || w.vz) w.yaw = Math.atan2(w.vz, w.vx);
      break;
    default: {
      const e = city.edges[w.edge]!;
      const fast = w.pace * (world.rain > 0.3 ? 1.35 : 1);
      w.s += w.dir * fast * DT;
      const end = w.dir > 0 ? city.nodes[e.b]! : city.nodes[e.a]!;
      if (w.dir > 0 ? w.s > e.long - end.size : w.s < end.size) {
        // Around the corner or over the street, never back unless it ends there.
        const others = end.edges.filter((i) => i !== e.id && !world.closed(city.edges[i]!));
        const next = others.length > 0 ? chance.of(others) : e.id;
        const n = city.edges[next]!;
        const forward = n.a === end.id;
        if (next !== e.id) {
          // The nearer pavement, most of the time.
          const [dx, dz] = forward ? [n.dx, n.dz] : [-n.dx, -n.dz];
          const right = (w.x - end.x) * -dz + (w.z - end.z) * dx > 0;
          const flip = chance.next() < 0.2 ? -1 : 1;
          w.side = ((right === forward ? 1 : -1) * flip) as 1 | -1;
          w.edge = next;
        }
        w.dir = forward ? 1 : -1;
        w.s = forward ? Math.min(n.long / 2, end.size + 0.5) : Math.max(n.long / 2, n.long - end.size - 0.5); // prettier-ignore
      }
      line(city, w, p);
      const [dx, dz] = [p.x - w.x, p.z - w.z];
      const far = Math.hypot(dx, dz);
      const go = Math.min(far, (far > 2.5 ? fast * 1.4 : fast * 1.15) * DT);
      // Whoever lags behind the line lets it wait.
      if (far > 3) w.s -= w.dir * fast * DT;
      if (far > 1e-3) {
        w.x += (dx / far) * go;
        w.z += (dz / far) * go;
        w.vx = (dx / far) * fast;
        w.vz = (dz / far) * fast;
        w.yaw += turnTo(w.yaw, Math.atan2(dz, dx)) * 0.14;
        w.step += go * 2.3;
      }
    }
  }
  if (w.mood === Mood.stand && w.spot >= 0) return;
  if (w.mood !== Mood.stand) keepOut(city, w, 0.3);
  w.y = city.high(w.x, w.z);
}
/** Leaps before anything can touch them. */
export function heed(world: World, w: Walker): void {
  for (const v of world.vehicles) {
    const dx = w.x - v.x;
    const dz = w.z - v.z;
    // Most are far away.
    if (dx > 16 || dx < -16 || dz > 16 || dz < -16) continue;
    const k = KINDS[v.kind]!;
    const reach = k.long / 2 + 9;
    if (dx * dx + dz * dz > reach * reach || v.sunk > 0) continue;
    const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
    const ahead = dx * c + dz * s;
    const side = -dx * s + dz * c;
    const along = v.vx * c + v.vz * s;
    const wide = k.wide / 2 + 0.45;
    // Wherever the car is and however fast: they are out of it.
    if (Math.abs(ahead) < k.long / 2 + 0.35 && Math.abs(side) < wide) {
      const out = side < 0 ? -1 : 1;
      const push = Math.min(0.3, wide - Math.abs(side));
      w.x -= s * out * push;
      w.z += c * out * push;
      if (Math.abs(along) > 1.5 && w.mood !== Mood.leap) leap(world, w, v);
      continue;
    }
    if (w.mood === Mood.leap || (w.mood === Mood.stand && w.kept !== "idle") || Math.abs(along) < 3)
      continue;
    const time = ((along > 0 ? ahead : -ahead) - k.long / 2) / Math.abs(along);
    if (time > 0 && time < 0.55 && Math.abs(side) < wide + 0.25) leap(world, w, v);
  }
}
export const jumpWords = (world: World, w: Walker): string => PERSONAS[w.who]?.jump ?? world.chance.of(JUMPS); // prettier-ignore
