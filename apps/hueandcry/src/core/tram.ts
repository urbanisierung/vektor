/** Trams go up and down in the middle of the avenues, where nobody else has any business. They stop for everybody, but not for ever. */
import { Driver, type Vehicle } from "./car";
import type { City } from "./city";
import { DT, HZ, KINDS, paint, TRAM } from "./tuning";
import type { World } from "./world";

/** Streets of each line, one after the other, and metres that stay free at both ends. */
const LINES: readonly { streets: readonly string[]; ends: readonly [number, number] }[] = [
  { streets: ["Heart Line", "Life Line"], ends: [14, 16] },
  { streets: ["Fate Line"], ends: [12, 12] },
  { streets: ["Head Line"], ends: [34, 12] },
];
export interface Track {
  /** x, z of its corners and the metres to each. */
  readonly points: readonly number[];
  readonly far: readonly number[];
  readonly long: number;
  readonly ends: readonly [number, number];
}
let laid: Track[] | null = null;
/** In the order of `LINES`; the picture lays its rails there, too. */
export function tracks(city: City): readonly Track[] {
  return (laid ??= LINES.map(({ streets, ends }) => {
    const points: number[] = [];
    for (const name of streets)
      for (const e of city.edges) {
        if (e.name !== name) continue;
        const [a, b] = [city.nodes[e.a]!, city.nodes[e.b]!];
        const n = points.length;
        if (n === 0) points.push(a.x, a.z);
        else if (Math.hypot(points[n - 2]! - a.x, points[n - 1]! - a.z) > 0.5) throw new Error(`${name} has a gap`); // prettier-ignore
        points.push(b.x, b.z);
      }
    const far = [0];
    for (let i = 2; i < points.length; i += 2) far.push(far.at(-1)! + Math.hypot(points[i]! - points[i - 2]!, points[i + 1]! - points[i - 1]!)); // prettier-ignore
    return { points, far, long: far.at(-1)!, ends };
  }));
}
/** The point so many metres along a track. */
export function on(track: Track, s: number, out: { x: number; z: number }): void {
  const { far, points } = track;
  let i = 0;
  while (i < far.length - 2 && far[i + 1]! < s) i++;
  const t = (s - far[i]!) / (far[i + 1]! - far[i]!);
  out.x = points[i * 2]! + (points[i * 2 + 2]! - points[i * 2]!) * t;
  out.z = points[i * 2 + 1]! + (points[i * 2 + 3]! - points[i * 2 + 1]!) * t;
}
/** Metres along a track at which its trams stop, the same both ways. */
export function stopsOf(track: Track): number[] {
  const out: number[] = [];
  for (let s = track.ends[0] + HALF; s < track.long - track.ends[1] - HALF; s += STOPS) out.push(s); // prettier-ignore
  return out;
}
interface Tram {
  car: Vehicle;
  track: Track;
  s: number;
  way: 1 | -1;
  now: number;
  /** Seconds that it stands at a stop, and that something has been in its way. */
  rest: number;
  held: number;
  /** Where it halts next. */
  next: number;
}
const STOPS = 118;
const [HALF, WIDE] = [KINDS[TRAM]!.long / 2, KINDS[TRAM]!.wide / 2];
const [front, back] = [
  { x: 0, z: 0 },
  { x: 0, z: 0 },
];

/** The next stop on the way; beyond the last one the end of the track comes first. */
function after(track: Track, s: number, way: 1 | -1): number {
  const first = track.ends[0] + HALF;
  const k = (s - first) / STOPS;
  return first + STOPS * (way > 0 ? Math.floor(k + 0.02) + 1 : Math.ceil(k - 0.02) - 1);
}
export class Trams {
  readonly all: Tram[] = [];
  constructor(world: World) {
    for (const [i, track] of tracks(world.city).entries()) {
      const car = world.addVehicle(TRAM, paint("orange"), 0, 0, 0);
      car.driver = Driver.rail;
      car.kept = "tram";
      const s = track.long * (0.2 + 0.23 * i);
      const tram: Tram = {
        car,
        track,
        s,
        way: 1,
        now: 0,
        rest: 0,
        held: 0,
        next: after(track, s, 1),
      };
      this.pose(world, tram);
      Object.assign(car, { px: car.x, py: car.y, pz: car.z, pyaw: car.yaw });
      this.all.push(tram);
    }
  }
  private pose(world: World, t: Tram): void {
    on(t.track, t.s + 4.4, front);
    on(t.track, t.s - 4.4, back);
    const { car } = t;
    [car.px, car.py, car.pz, car.pyaw] = [car.x, car.y, car.z, car.yaw];
    car.x = (front.x + back.x) / 2;
    car.z = (front.z + back.z) / 2;
    car.y = world.city.high(car.x, car.z);
    car.yaw = Math.atan2(front.z - back.z, front.x - back.x);
    car.vx = Math.cos(car.yaw) * t.now * t.way;
    car.vz = Math.sin(car.yaw) * t.now * t.way;
  }
  /** Metres that are free before its nose. */
  private room(world: World, t: Tram): number {
    const { car, way } = t;
    const [c, s] = [Math.cos(car.yaw) * way, Math.sin(car.yaw) * way];
    let gap = 14;
    for (const o of world.vehicles) {
      if (o === car || o.sunk > 0) continue;
      const [dx, dz] = [o.x - car.x, o.z - car.z];
      if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
      const k = KINDS[o.kind]!;
      const across = Math.abs(Math.sin(o.yaw) * c - Math.cos(o.yaw) * s);
      const ahead = dx * c + dz * s;
      if (ahead < 0 || Math.abs(-dx * s + dz * c) > WIDE + (across * k.long + (1 - across) * k.wide) / 2) continue; // prettier-ignore
      gap = Math.min(gap, ahead - HALF - ((1 - across) * k.long + across * k.wide) / 2);
    }
    const { me } = world;
    if (!me.car && me.wet <= 0) {
      const [dx, dz] = [me.x - car.x, me.z - car.z];
      if (dx * c + dz * s > 0 && Math.abs(-dx * s + dz * c) < WIDE + 0.6) gap = Math.min(gap, dx * c + dz * s - HALF - 0.5); // prettier-ignore
    }
    return gap;
  }
  step(world: World): void {
    for (const t of this.all) {
      const { car, track } = t;
      let want = 8.4;
      if (t.rest > 0) {
        t.rest -= DT;
        want = 0;
      } else {
        const [from, to] = [track.ends[0] + HALF, track.long - track.ends[1] - HALF];
        const left = Math.max(0, Math.min((t.next - t.s) * t.way, t.way > 0 ? to - t.s : t.s - from)); // prettier-ignore
        want = Math.min(want, Math.sqrt(2 * 1.5 * left) + 0.25);
        if (left < 0.3) {
          t.rest = 4.5;
          if (t.way > 0 ? t.s > to - 1 : t.s < from + 1) {
            t.way = t.way > 0 ? -1 : 1;
            t.rest = 9;
          }
          t.next = after(track, t.s, t.way);
        }
        const room = this.room(world, t);
        if (room < 9 && t.held < 7) {
          want = Math.min(want, room < 1.6 ? 0 : Math.sqrt(2 * 2.4 * (room - 1.6)));
          t.held += t.now < 0.3 ? DT : 0;
          if (t.now < 0.3 && Math.floor(t.held * HZ) % 150 === 100) car.horn = 0.5;
        } else if (room > 11) t.held = 0;
      }
      t.now += Math.max(-2.6 * DT, Math.min(1.3 * DT, want - t.now));
      if (t.now < 0.01) t.now = 0;
      t.s += t.now * t.way * DT;
      this.pose(world, t);
    }
  }
}
