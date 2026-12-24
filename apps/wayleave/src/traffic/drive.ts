/**
 * Cars near the eye drive one by one: they follow each other, queue at lights, give way and turn along curves. How many
 * there are and how fast the road is comes from the sim; further off the engine's crowd stands in for them.
 */
import { hash, PROFILES, type Spine } from "./records";
import { drawn } from "./table";

/** A road, `speed` in metres a second and `share` in cars for each metre of a lane, along it and back. */
export interface Way {
  id: number;
  from: number;
  to: number;
  spine: Spine;
  speed: [number, number];
  share: [number, number];
  lorries: [boolean, boolean];
}
/** Who goes first where roads meet. */
export const Gate = { free: 0, equal: 1, major: 2, lights: 3 } as const;
export interface Meeting {
  id: number;
  gate: number;
  /** The two roads that have priority. */
  first: readonly number[];
}
export interface Car {
  key: number;
  /** Number in `THINGS`. */
  thing: number;
  long: number;
  /** Metres of its nose along its track, metres a second. */
  s: number;
  v: number;
  brakes: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  moved: number;
}
interface Driver extends Car {
  /** Where it goes at the end of its lane, and whether it may. */
  next: Track | null;
  allowed: boolean;
  /** What it came from, for its tail. */
  last: Track | null;
}
/** A lane between two junctions, or a curve across one. */
export interface Track {
  name: string;
  link: boolean;
  /** x, y, z and metres so far of each point. */
  points: number[];
  length: number;
  speed: number;
  /** Cars that should be here. */
  wanted: number;
  lorries: boolean;
  /** The front one first. */
  cars: Driver[];
  next: Track[];
  /** Of a lane its end, of a link where it lies. */
  node: Junction | null;
  /** Arms with the same number may go at the same time. */
  group: number;
  /** Nobody drives into it: cars appear at its start. */
  source: boolean;
  spine: Spine;
}
interface Junction {
  gate: number;
  /** Which group has priority. */
  first: number;
  groups: number;
  owner: number;
  inside: number;
  /** Seconds that the owner has had it; seconds until others are asked. */
  since: number;
  /** Groups that wait, as bits, of this step and the one before. */
  asked: number;
  asks: number;
}
export interface Obstacle {
  x: number;
  z: number;
  heading: number;
  half: number;
}

/** Metres a second for each second, the gap they keep standing, and seconds that they keep behind the next. */
const PULL = 1.9;
const EASY = 2.4;
const HARD = 6;
const STAND = 1.9;
const BEHIND = 1.1;
/** Seconds of green, and of red for all after it. */
const GREEN = 13;
const CLEAR = 2.5;

type Point = Spine["points"][number];

export interface Drive {
  /** The roads near the eye; those that were there keep their cars. */
  roads(ways: readonly Way[], meetings: readonly Meeting[], height: Height): void;
  /** Buses and others that drive by the sim: cars queue behind them. */
  obstacles(list: readonly Obstacle[]): void;
  step(dt: number): void;
  cars(): readonly Car[];
  tracks(): Iterable<Track>;
}
type Height = (x: number, z: number) => number;

/** A line beside the middle of a road, without its ends. */
const lineOf = (points: readonly Point[], offset: number, way: Way, cuts: number[], h: Height) => {
  const out: number[] = [];
  let sum = 0;
  const push = (x: number, y: number, z: number) => {
    const n = out.length;
    if (n) sum += Math.hypot(x - out[n - 4]!, z - out[n - 2]!);
    out.push(x, y, z, sum);
  };
  let along = 0;
  const [from, to] = [cuts[0]!, way.spine.length - cuts[1]!];
  points.forEach((p, i) => {
    const q = points[i - 1];
    const piece = q ? Math.hypot(p.x - q.x, p.z - q.z) : 0;
    const place = (t: number) => {
      const [a, b] = [q ?? p, p];
      const [dx, dz] = [a.dx + (b.dx - a.dx) * t, a.dz + (b.dz - a.dz) * t];
      const x = a.x + (b.x - a.x) * t - dz * offset;
      const z = a.z + (b.z - a.z) * t + dx * offset;
      push(x, way.spine.built ? a.y + (b.y - a.y) * t : h(x, z), z);
    };
    if (q && piece > 0) {
      // Where the cuts fall into this piece, a point of their own.
      if (along < from && along + piece > from) place((from - along) / piece);
      if (along + piece > from && along + piece < to) place(1);
      else if (along < to && along + piece >= to) place((to - along) / piece);
    } else if (from <= 0) place(1);
    along += piece;
  });
  return { points: out, length: sum };
};

/** `most`: cars at once. */
export function createDrive(most: number): Drive {
  let lanes = new Map<string, Track>();
  let links = new Map<string, Track>();
  let junctions = new Map<number, Junction>();
  let all: Driver[] = [];
  let blocks: readonly Obstacle[] = [];
  let time = 0;
  let count = 0;
  /** Chance, but the same every time. */
  const chance = (salt: number): number => hash(++count, salt, 77);

  const car = (track: Track, s: number): Driver => {
    const [thing, long] = drawn(chance(1), track.lorries, track.speed);
    return {
      key: ++count,
      thing,
      long,
      s,
      v: track.speed * 0.6,
      brakes: false,
      x: NaN,
      y: 0,
      z: 0,
      heading: 0,
      moved: 0,
      next: null,
      allowed: false,
      last: null,
    };
  };
  const choose = (track: Track): Track | null => {
    let sum = 0;
    const weight = (t: Track): number => {
      const to = t.next[0];
      return to ? Math.max(to.wanted - to.cars.length + 0.4, 0.06) : 0.06;
    };
    for (const t of track.next) sum += weight(t);
    let pick = chance(2) * sum;
    for (const t of track.next) if ((pick -= weight(t)) <= 0) return t;
    return track.next[0] ?? null;
  };
  const fill = (track: Track): void => {
    const n = Math.round(track.wanted);
    for (let i = 0; i < n && all.length + i < most; i++) {
      const s = track.length * (1 - (i + 0.2 + 0.5 * chance(3)) / Math.max(n, 1));
      const before = track.cars.at(-1);
      const one = car(track, s);
      if (s < 1 || (before && before.s - before.long - s < STAND)) continue;
      one.next = choose(track);
      track.cars.push(one);
    }
  };

  /** Which way a track goes at its start or its end. */
  const ahead = ({ points: p }: Track, end: boolean): [number, number] => {
    const i = end ? p.length - 8 : 0;
    const [x, z] = [p[i + 4]! - p[i]!, p[i + 6]! - p[i + 2]!];
    const l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  };
  const bend = (a: Track, b: Track): Pick<Track, "points" | "length" | "speed"> => {
    const [p, q] = [a.points.slice(-4), b.points.slice(0, 4)];
    const [d, e] = [ahead(a, true), ahead(b, false)];
    const wide = Math.hypot(q[0]! - p[0]!, q[2]! - p[2]!);
    const turn = Math.acos(Math.min(Math.max(d[0] * e[0] + d[1] * e[1], -1), 1));
    // The handles of a curve that is nearly a piece of a circle.
    const grip = wide * (0.34 + 0.06 * turn);
    const points: number[] = [];
    let length = 0;
    const n = Math.max(2, Math.ceil(wide / 2.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const s = 1 - t;
      const [k0, k1, k2, k3] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
      const x = k0 * p[0]! + k1 * (p[0]! + d[0] * grip) + k2 * (q[0]! - e[0] * grip) + k3 * q[0]!;
      const z = k0 * p[2]! + k1 * (p[2]! + d[1] * grip) + k2 * (q[2]! - e[1] * grip) + k3 * q[2]!;
      if (i) length += Math.hypot(x - points.at(-4)!, z - points.at(-2)!);
      points.push(x, p[1]! + (q[1]! - p[1]!) * t, z, length);
    }
    const radius = turn > 0.1 ? wide / (2 * Math.sin(turn / 2)) : 400;
    return { points, length, speed: Math.min(Math.sqrt(2.4 * radius), a.speed, b.speed) };
  };

  const roads: Drive["roads"] = (ways, meetings, height) => {
    const arms = new Map<number, { way: Way; out: Point; half: number }[]>();
    for (const way of ways) {
      const { points } = way.spine;
      const [a, b] = [points[0]!, points.at(-1)!];
      const lanesOf = PROFILES[way.spine.kind]?.lanes ?? [];
      if (!lanesOf.length) continue;
      const half = lanesOf.at(-1)! + 2.4;
      for (const [node, out] of [
        [way.from, a],
        [way.to, { ...b, dx: -b.dx, dz: -b.dz }],
      ] as const)
        arms.set(node, [...(arms.get(node) ?? []), { way, out, half }]);
    }
    const gates = new Map(meetings.map((m) => [m.id, m]));
    const fresh = new Map<number, Junction>();
    const groupsAt = new Map<number, Map<number, number>>();
    for (const [node, list] of arms) {
      if (list.length < 2) continue;
      const meeting = gates.get(node);
      const groups = new Map<number, number>();
      let n = 0;
      list.forEach(({ way, out }, i) => {
        // Who comes from the other side goes at the same time.
        const over = list.findIndex(
          (o, j) => j < i && o.out.dx * out.dx + o.out.dz * out.dz < -0.75,
        );
        groups.set(way.id, over < 0 ? n++ : groups.get(list[over]!.way.id)!);
      });
      if (meeting?.gate === Gate.major) {
        const [a, b] = meeting.first;
        if (groups.has(a!) && groups.has(b!)) groups.set(b!, groups.get(a!)!);
      }
      groupsAt.set(node, groups);
      const was = junctions.get(node);
      fresh.set(node, {
        gate: list.length < 3 ? Gate.free : (meeting?.gate ?? Gate.equal),
        first: groups.get(meeting?.first[0] ?? -1) ?? 0,
        groups: n,
        owner: was?.owner ?? 0,
        inside: 0,
        since: was?.since ?? 0,
        asked: 0,
        asks: 0,
      });
    }
    /** How far before a node a road's lanes end. */
    const cut = (node: number, way: Way): number => {
      const list = arms.get(node) ?? [];
      if (list.length < 2) return 0;
      const own = list.find((a) => a.way === way)!;
      let room = 0.5;
      for (const { way: other, out, half } of list) {
        if (other === way) continue;
        const along = own.out.dx * out.dx + own.out.dz * out.dz;
        // A road that goes straight on needs no room, one across half its width.
        const across = Math.sqrt(Math.max(1 - along * along, 0));
        room = Math.max(room, across * (half + (list.length > 2 ? 3.2 : 1.5)));
      }
      return Math.min(room, way.spine.length * 0.4);
    };

    const now = new Map<string, Track>();
    const into = new Map<number, Track[]>();
    const outOf = new Map<number, [Track, number, number][]>();
    const added: Track[] = [];
    for (const way of ways) {
      const profile = PROFILES[way.spine.kind]?.lanes ?? [];
      const cuts = [cut(way.from, way), cut(way.to, way)];
      for (const back of [0, 1] as const)
        profile.forEach((offset, i) => {
          if (back && !offset) return;
          const name = `${way.id}/${back}/${i}`;
          const points = back
            ? way.spine.points.toReversed().map((p) => ({ ...p, dx: -p.dx, dz: -p.dz }))
            : way.spine.points;
          const line = lineOf(points, offset, way, back ? cuts.toReversed() : cuts, height);
          if (line.points.length < 8) return;
          const [start, end] = back ? [way.to, way.from] : [way.from, way.to];
          const old = lanes.get(name);
          const track: Track = {
            name,
            link: false,
            ...line,
            speed: Math.max(way.speed[back], 4),
            wanted: line.length * way.share[back],
            lorries: way.lorries[back],
            cars: old?.spine === way.spine ? old.cars : [],
            next: [],
            node: fresh.get(end) ?? null,
            group: groupsAt.get(end)?.get(way.id) ?? 0,
            source: true,
            spine: way.spine,
          };
          if (old?.spine === way.spine) {
            // Its ends may have moved a little.
            for (const c of track.cars) c.s = Math.min(c.s, track.length);
          } else added.push(track);
          now.set(name, track);
          into.set(end, [...(into.get(end) ?? []), track]);
          outOf.set(start, [...(outOf.get(start) ?? []), [track, i, profile.length]]);
        });
    }
    const bridges = new Map<string, Track>();
    for (const [node, list] of into) {
      const junction = fresh.get(node);
      if (!junction) continue;
      for (const lane of list) {
        const road = lane.name.split("/")[0];
        const index = Number(lane.name.split("/")[2]);
        const last = list.filter((l) => l.name.split("/")[0] === road).length - 1;
        const others = (outOf.get(node) ?? []).filter(([t]) => t.name.split("/")[0] !== road);
        const fits = others.filter(([to, i, n]) => {
          const [d, e] = [ahead(lane, true), ahead(to, false)];
          const across = d[0] * e[1] - d[1] * e[0];
          // To the right from the outer lane to the outer one, to the left from the inner one.
          if (across > 0.5) return index === last && i === n - 1;
          if (across < -0.5) return index === 0 && i === 0;
          return i === Math.min(index, n - 1);
        });
        for (const [to] of fits.length ? fits : others.filter(([, i]) => i === 0)) {
          const name = `${lane.name}>${to.name}`;
          const old = links.get(name);
          const link: Track = {
            name,
            link: true,
            ...bend(lane, to),
            wanted: 0,
            lorries: false,
            cars: old && old.spine === lane.spine ? old.cars : [],
            next: [to],
            node: junction,
            group: lane.group,
            source: false,
            spine: lane.spine,
          };
          for (const c of link.cars) {
            c.next = to;
            c.s = Math.min(c.s, link.length);
          }
          junction.inside += link.cars.length;
          if (link.cars.length) junction.owner = link.group;
          to.source = false;
          lane.next.push(link);
          bridges.set(name, link);
        }
      }
    }
    for (const track of now.values())
      for (const c of track.cars) {
        c.next = track.next.find((t) => t.name === c.next?.name) ?? choose(track);
        c.last = null;
        c.allowed = false;
      }
    [lanes, links, junctions] = [now, bridges, fresh];
    collect();
    for (const track of added) {
      fill(track);
      all.push(...track.cars);
    }
    for (const track of tracks()) for (const c of track.cars) place(c, track, 0);
  };
  function* tracks(): Iterable<Track> {
    yield* lanes.values();
    yield* links.values();
  }
  const collect = (): void => {
    all = [];
    for (const track of tracks()) all.push(...track.cars);
  };

  /** Where `s` metres along a track are: into `spot`. */
  const spot = [0, 0, 0];
  const where = ({ points }: Track, s: number): void => {
    let i = 4;
    while (i < points.length - 4 && points[i + 3]! < s) i += 4;
    const [from, to] = [points[i - 1]!, points[i + 3]!];
    const t = (s - from) / (to - from || 1);
    for (let c = 0; c < 3; c++)
      spot[c] = points[i - 4 + c]! + (points[i + c]! - points[i - 4 + c]!) * t;
  };
  /** Both axles stand on its way, so it turns as a car does. */
  const place = (c: Driver, track: Track, by: number): void => {
    const [front, rear] = [c.s - c.long * 0.2, c.s - c.long * 0.8];
    const at = (s: number) => {
      if (s < 0 && c.last) where(c.last, c.last.length + s);
      else where(track, s);
    };
    at(front);
    const [x, y, z] = spot as [number, number, number];
    at(rear);
    c.x = (x + spot[0]!) / 2;
    c.y = (y + spot[1]!) / 2;
    c.z = (z + spot[2]!) / 2;
    c.heading = Math.atan2(z - spot[2]!, x - spot[0]!);
    c.moved = by;
  };

  /** Whether a junction lets this arm in now. */
  const open = (j: Junction, group: number): boolean => {
    j.asks |= 1 << group;
    if (j.gate === Gate.free) return true;
    if (j.gate === Gate.lights) {
      const whole = (GREEN + CLEAR) * j.groups;
      const phase = (time % whole) / (GREEN + CLEAR);
      if (Math.floor(phase) !== group || (phase % 1) * (GREEN + CLEAR) > GREEN) return false;
      return j.inside === 0 || j.owner === group;
    }
    if (j.owner === group && j.inside > 0) {
      // Not for ever, when others wait.
      const patience = j.gate === Gate.major && group === j.first ? 14 : 4;
      return j.since < patience || !(j.asked & ~(1 << group));
    }
    if (j.inside > 0) return false;
    if (j.gate === Gate.major && group !== j.first && j.asked & (1 << j.first))
      return j.owner === j.first && j.since >= 14;
    // Who had it last lets the others go first.
    return j.owner !== group || j.since < 4 || !(j.asked & ~(1 << group));
  };

  /** Metres to the nearest bus ahead in the way of a car. */
  const blocked = (c: Driver): number => {
    let best = Infinity;
    const [dx, dz] = [Math.cos(c.heading), Math.sin(c.heading)];
    for (const b of blocks) {
      const [x, z] = [b.x - c.x, b.z - c.z];
      const along = x * dx + z * dz;
      if (along < 0 || along > 45 || Math.abs(z * dx - x * dz) > 2) continue;
      best = Math.min(best, along - c.long / 2 - b.half);
    }
    return best;
  };

  const step = (dt: number): void => {
    if (dt <= 0) {
      for (const c of all) c.moved = 0;
      return;
    }
    time += dt;
    for (const j of junctions.values()) {
      j.since += dt;
      j.asked = j.asks;
      j.asks = 0;
    }
    for (const track of tracks()) {
      for (let i = 0; i < track.cars.length; i++) {
        const c = track.cars[i]!;
        const left = track.length - c.s;
        let want = track.speed;
        let gap = Infinity;
        let lead = 0;
        const front = track.cars[i - 1];
        if (front) [gap, lead] = [front.s - front.long - c.s, front.v];
        else if (c.next) {
          const last = c.next.cars.at(-1);
          const after = c.next.next[0];
          const beyond = track.link ? undefined : after?.cars.at(-1);
          if (last) [gap, lead] = [left + last.s - last.long, last.v];
          else if (beyond) [gap, lead] = [left + c.next.length + beyond.s - beyond.long, beyond.v];
          if (!track.link) {
            const reach = (c.v * c.v) / (2 * EASY) + 4 + c.v * 0.4;
            const j = track.node;
            if (!c.allowed && j && left < reach) {
              // Not into a crossing that cannot be left again.
              const full = beyond && beyond.s - beyond.long < c.long + 2 && beyond.v < 2.5;
              if (!full && open(j, track.group)) {
                c.allowed = true;
                if (j.owner !== track.group) [j.owner, j.since] = [track.group, 0];
                j.inside++;
              }
            }
            if (!c.allowed && j && left < reach + 12 && left + 0.6 < gap)
              [gap, lead] = [left + STAND - 0.6, 0];
            want = Math.min(want, Math.sqrt(c.next.speed ** 2 + 2 * EASY * Math.max(left, 0)));
          }
        }
        if (blocks.length) {
          const bus = blocked(c);
          if (bus < gap) [gap, lead] = [bus, 0];
        }
        const near =
          STAND + Math.max(0, c.v * BEHIND + (c.v * (c.v - lead)) / (2 * Math.sqrt(PULL * EASY)));
        const pull =
          PULL * (1 - (c.v / want) ** 4 - (gap < 200 ? (near / Math.max(gap, 0.1)) ** 2 : 0));
        const a = Math.max(pull, -HARD);
        const v = Math.max(c.v + a * dt, 0);
        // Behind somebody it creeps no closer than it should.
        const by = Math.min(((c.v + v) / 2) * dt, Math.max(gap - 0.4, 0));
        c.v = by < v * dt * 0.5 ? Math.min(v, by / dt) : v;
        c.s += by;
        c.brakes = a < -0.8 || c.v < 0.3;
        c.moved = by;
      }
    }
    for (const track of tracks()) {
      while (track.cars.length && track.cars[0]!.s >= track.length) {
        const c = track.cars[0]!;
        // It waits at the end until its way is there.
        track.cars.shift();
        const to = c.next;
        if (!to) continue;
        c.s -= track.length;
        c.last = track;
        if (track.link) {
          track.node!.inside--;
          c.next = choose(to);
          c.allowed = false;
        } else c.next = to.next[0] ?? null;
        to.cars.push(c);
      }
    }
    collect();
    for (const track of lanes.values()) {
      const last = track.cars.at(-1);
      if (
        track.source &&
        all.length < most &&
        track.cars.length + 0.5 < track.wanted * (0.75 + 0.5 * chance(5)) &&
        (!last || last.s - last.long > 9)
      ) {
        const c = car(track, 0);
        c.v = Math.min(c.v, last?.v ?? c.v);
        c.next = choose(track);
        track.cars.push(c);
        all.push(c);
      }
    }
    for (const track of tracks()) for (const c of track.cars) place(c, track, c.moved);
  };

  return {
    roads,
    obstacles: (list) => (blocks = list),
    step,
    cars: () => all,
    tracks,
  };
}
