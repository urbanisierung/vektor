/** The streets move: traffic as dense and as slow as the sim says, buses, trams and single vehicles where they are, and people. */
import { type CrowdPatch, isLean } from "@vektor/engine";
import {
  Building,
  CHUNK,
  CHUNKS,
  ITEMS,
  Line,
  PLOT,
  Junction,
  LaidNode,
  LaidRoad,
  Stat,
  Traffic,
  Vehicle,
  VehicleKind,
  WORLD,
} from "@vektor/wayleave-wasm";
import { CAR } from "../city/order";
import type { Town } from "../city/town";
import type { Part, Setup } from "../game";
import type { Sky } from "../view/sky";
import { type Car, createDrive, Gate, type Meeting, type Obstacle, type Way } from "./drive";
import {
  collector,
  EMPTY,
  parkedKind,
  follow,
  hash,
  KERB,
  OVER,
  PROFILES,
  roadRecords,
  type Spine,
  spineOf,
  strollers,
  type State,
} from "./records";
import { buildShapes } from "./shapes";
import { FILLS, gapAt, LANES, SPEEDS, Thing, thingsFor } from "./table";

/** Seconds between two looks at the sim's traffic. */
const LOOK = 1.5;
/** Buses, tram sections and single vehicles shown at most. */
const MOST = 700;
/** `CROWD_KEEP` of the engine, and how far around each of them. */
const KEEP = 48;
const CLEAR = 7.5;
/** Metres from what is looked at within which cars drive one by one, and how many: on large and on small devices. */
const NEAR: readonly [number, number] = [300, 170];
const DRIVERS: readonly [number, number] = [640, 260];
/** Junctions as `drive.ts` knows them, by `Junction`. */
const GATES: Readonly<Record<number, number>> = {
  [Junction.end]: Gate.free,
  [Junction.bend]: Gate.free,
  [Junction.major]: Gate.major,
  [Junction.lights]: Gate.lights,
  [Junction.round]: Gate.major,
  [Junction.merge]: Gate.major,
};
/** The crowd's clock by the speed of the game: a street at eight times its speed is only a blur. */
const PACE = [0, 1, 1.8, 2.8] as const;

interface Held {
  from: number;
  to: number;
  spine: Spine;
  chunk: number;
  state: State;
}
/** One vehicle as it is drawn: it follows the sim's place softly, so that steps of the sim do not show. */
interface Shown {
  x: number;
  y: number;
  z: number;
  heading: number;
  seen: number;
}

const chunkAt = (x: number, z: number): number =>
  Math.floor((z + WORLD) / CHUNK) * CHUNKS + Math.floor((x + WORLD) / CHUNK);
/** Morning, midday, evening, night. */
export const sliceAt = (hour: number): number =>
  hour >= 6 && hour < 9 ? 0 : hour >= 9 && hour < 16 ? 1 : hour >= 16 && hour < 20 ? 2 : 3;

export function createTraffic(
  { engine, city, still, params }: Setup,
  sky: Sky,
  town: Pick<Town, "places">,
): Part & { settle(): Promise<void>; cars(): readonly Car[] } {
  const lean = isLean(engine.context.quality.tier) ? 1 : 0;
  const crowd = engine.addCrowd({
    shapes: buildShapes(lean > 0),
    things: thingsFor(lean > 0),
    lanes: LANES,
    brakes: true,
  });
  crowd.clock = 0;
  let clock = 0;
  const roads = new Map<number, Held>();
  let meetings: Meeting[] = [];
  const drivers = createDrive(DRIVERS[lean]);
  /** Roads whose cars drive one by one. */
  let near = new Set<number>();
  let nearStale = true;
  let nearUntil = 0;
  const patches = new Map<number, CrowdPatch>();
  /** Chunks whose records are out of date. */
  const stale = new Set<number>();
  /** People at stops by chunk: place, heading, how many. */
  const stops = new Map<number, [number, number, number, number][]>();
  /** Homes, jobs and parks by chunk, counted when it is made. */
  const versions = new Uint32Array(CHUNKS * CHUNKS);
  const yards = new Uint32Array(CHUNKS * CHUNKS);
  let roadsSeen = -1;
  let landSeen = -1;
  let slice = -1;
  let until = 0;
  let scan = 0;
  const height = (x: number, z: number): number => Math.max(city.height(x, z), 0.4);

  const readRoads = (): void => {
    // Copies: `height` asks the sim, too.
    const laid = city.laid();
    const nodes = laid.nodes.words;
    meetings = [];
    for (let at = 0; at < nodes.length; at += LaidNode.words)
      meetings.push({
        id: nodes[at]!,
        gate: GATES[nodes[at + LaidNode.look]! & 0xff] ?? Gate.equal,
        first: [nodes[at + LaidNode.first]!, nodes[at + LaidNode.first + 1]!],
      });
    nearStale = true;
    const words = laid.roads.words.slice();
    const floats = new Float32Array(words.buffer);
    const there = new Set<number>();
    for (let at = 0; at < words.length; at += LaidRoad.words) {
      const id = words[at]!;
      there.add(id);
      const spine = spineOf(words, floats, at, height);
      const old = roads.get(id);
      const [from, to] = [words[at + LaidRoad.from]!, words[at + LaidRoad.to]!];
      const middle = spine.points[spine.points.length >> 1]!;
      const chunk = chunkAt(middle.x, middle.z);
      const same =
        old &&
        old.spine.length === spine.length &&
        old.spine.kind === spine.kind &&
        old.spine.built === spine.built &&
        (!spine.built || old.spine.points[1]!.y === spine.points[1]!.y) &&
        old.spine.points[0]!.x === spine.points[0]!.x &&
        old.spine.points[0]!.z === spine.points[0]!.z;
      if (same && landSeen === city.stats[Stat.land]) {
        // Its nodes may have other numbers.
        [old.from, old.to] = [from, to];
        continue;
      }
      if (old) stale.add(old.chunk);
      stale.add(chunk);
      roads.set(id, { from, to, spine, chunk, state: same ? old.state : EMPTY() });
    }
    for (const [id, road] of roads)
      if (!there.has(id)) {
        roads.delete(id);
        stale.add(road.chunk);
      }
  };
  /** `?jam=1`: every road as full as it gets, to look at. */
  const jam = Number(params.get("jam") ?? 0);
  const readTraffic = (): void => {
    const { words, floats } = city.traffic();
    if (jam > 0)
      for (let at = 0; at < words.length; at += Traffic.words) {
        floats.fill(700 * jam, at + Traffic.flowF, at + Traffic.flowF + 8);
        words.fill(0x0a0a0a0a, at + Traffic.speeds, at + Traffic.speeds + 2);
        floats.fill(6000 * jam, at + Traffic.footF, at + Traffic.cyclesF + 1);
      }
    for (let at = 0; at < words.length; at += Traffic.words) {
      const road = roads.get(words[at]!);
      if (!road || !follow(road.state, road.spine.kind, words, floats, at, slice)) continue;
      stale.add(road.chunk);
      nearStale ||= near.has(words[at]!);
    }
  };
  const readStops = (): void => {
    const { words, floats } = city.lines();
    const before = new Map([...stops].map(([chunk, list]) => [chunk, JSON.stringify(list)]));
    stops.clear();
    let at = 0;
    while (at < words.length) {
      const count = words[at + Line.stops]!;
      const full = Math.min(floats[at + Line.fullF]!, 2);
      const wait = floats[at + Line.headwayF]! / 3600;
      for (let i = 0; i < count; i++) {
        const o = at + Line.stops + 1 + 3 * i;
        const [x, z] = [floats[o]!, floats[o + 1]!];
        const riders = floats[o + 2]! * 0.12 * wait * (slice === 3 ? 0.15 : 1) * (1 + full);
        const chunk = chunkAt(x, z);
        const list = stops.get(chunk) ?? [];
        // In steps, so that not every rider more makes the street anew.
        list.push([
          x,
          z,
          Math.min(Math.round(Math.sqrt(riders) * 2), 9),
          words[at + Line.look]! & 255,
        ]);
        stops.set(chunk, list);
      }
      at += Line.stops + 1 + 3 * count;
      at += 1 + 2 * words[at]!;
    }
    for (const chunk of new Set([...before.keys(), ...stops.keys()]))
      if (before.get(chunk) !== JSON.stringify(stops.get(chunk))) stale.add(chunk);
  };

  /** Where the pavement beside a place in a road is, and the way ahead there. */
  const beside = (
    x: number,
    z: number,
  ): { x: number; z: number; dx: number; dz: number } | null => {
    let best = 40;
    let found = null;
    for (const { spine } of roads.values()) {
      const [p] = spine.points;
      if (Math.hypot(p!.x - x, p!.z - z) > spine.length + 40) continue;
      for (let i = 1; i < spine.points.length; i++) {
        const [a, b] = [spine.points[i - 1]!, spine.points[i]!];
        const [ux, uz] = [b.x - a.x, b.z - a.z];
        const t = Math.min(Math.max(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz), 0), 1);
        const [qx, qz] = [a.x + ux * t, a.z + uz * t];
        const away = Math.hypot(qx - x, qz - z);
        if (away >= best) continue;
        best = away;
        const offset = (PROFILES[spine.kind]?.walk ?? 6) - 0.2;
        const l = Math.hypot(ux, uz);
        const [dx, dz] = [ux / l, uz / l];
        found = { x: qx - dz * offset, z: qz + dx * offset, dx, dz };
      }
    }
    return found;
  };

  const make = (chunk: number): void => {
    const out = collector();
    const { words, floats } = city.buildings(chunk);
    let people = 0;
    for (let at = 0; at < words.length; at += Building.words) {
      people += (words[at + Building.people]! & 0xffff) + (words[at + Building.people]! >>> 16);
      const size = words[at + Building.size]!;
      const item = ITEMS[((size >> 16) & 0xff) - 1];
      if (!item || floats[at + Building.builtF]! < 1) continue;
      const [wide, deep] = [(size & 0xff) * PLOT, ((size >> 8) & 0xff) * PLOT];
      visitors(item, at, wide, deep);
    }
    function visitors(item: string, at: number, wide: number, deep: number): void {
      const park =
        item === "small-park" || item === "big-park" || item === "square" || item === "playground";
      if (!park || slice === 3) return;
      const [x, z] = [floats[at + Building.xF]!, floats[at + Building.zF]!];
      const [bx, bz] = [floats[at + Building.backF]!, floats[at + Building.backF + 1]!];
      const n = Math.min(Math.round((wide * deep) / 170), 14);
      for (let i = 0; i < n; i++) {
        const [u, v] = [(hash(x, z, i) - 0.5) * (wide - 14), (hash(z, x, i) - 0.5) * (deep - 14)];
        const [px, pz] = [x - bz * u + bx * v, z + bx * u + bz * v];
        const spot = [px, height(px, pz) + OVER, pz] as const;
        const seed = hash(px, pz, 5);
        const kind =
          item === "playground" ? Thing.child : i % 4 ? Thing.walkerA + (i % 2) : Thing.dogWalker;
        out.circle(kind, spot, seed, 1.5 + 5 * hash(px, pz, 6), kind === Thing.child ? 1.9 : 0.9);
      }
    }
    const { cars } = town.places[chunk]!;
    for (let at = 0; at < cars.length; at += CAR) {
      const seed = cars[at + 4]!;
      const place = [cars[at]!, cars[at + 1]! + OVER, cars[at + 2]!] as const;
      out.thing(parkedKind(seed), place, (seed * 97) % 1, cars[at + 3]!);
    }
    // Half of the kerb is taken where many live and work.
    const busy = people ? Math.min(0.12 + people / 1400, 0.72) : 0;
    for (const [id, road] of roads)
      if (road.chunk === chunk)
        roadRecords(
          out,
          road.spine,
          road.state,
          busy,
          height,
          !near.has(id),
          strollers(people, slice),
        );
    for (const [x, z, waiting] of stops.get(chunk) ?? []) {
      const place = beside(x, z);
      if (!place) continue;
      // Both sides of the road have a stop.
      for (const side of [1, -1]) {
        const [cx, cz] = side > 0 ? [place.x, place.z] : [2 * x - place.x, 2 * z - place.z];
        const heading = Math.atan2(place.dz * side, place.dx * side);
        const [dx, dz] = [place.dx * side, place.dz * side];
        const y = height(cx, cz) + OVER + KERB;
        out.thing(Thing.shelter, [cx - dz * 0.7, y, cz + dx * 0.7], 0.5, heading);
        for (let i = 0; i < waiting; i++) {
          const [along, over] = [(hash(cx, cz, i) - 0.5) * 7, (hash(cz, cx, i) - 0.4) * 1.1];
          const [px, pz] = [cx + dx * along - dz * over, cz + dz * along + dx * over];
          const kind = i % 5 === 4 ? Thing.child : Thing.walkerA + (i % 2);
          // They look for the bus.
          const turn = heading + Math.PI + (hash(px, pz, 7) - 0.5) * 1.6;
          out.thing(kind, [px, y, pz], hash(px, pz, 8), turn);
        }
      }
    }
    patches.get(chunk)?.remove();
    patches.delete(chunk);
    if (out.count) {
      const { data, min, max } = out.done();
      patches.set(chunk, crowd.add(data, min, max));
    }
  };

  /** Which roads are looked at from near by: the engine's crowd leaves their cars to `drive.ts`. */
  const choose = (): void => {
    const { position: eye, target } = engine.camera;
    const [dx, dy, dz] = [target[0]! - eye[0]!, target[1]! - eye[1]!, target[2]! - eye[2]!];
    const far = Math.hypot(dx, dy, dz) || 1;
    // Where the view meets the ground, or a little ahead of an eye that looks along it.
    const down = (eye[1]! - height(eye[0]!, eye[2]!)) / Math.max(-dy / far, 0.05);
    const ahead = Math.min(down, 160) / far;
    const [x, z] = [eye[0]! + dx * ahead, eye[2]! + dz * ahead];
    const now = new Set<number>();
    // From high up nobody can tell one car from another.
    if (down < 700)
      for (const [id, { spine }] of roads) {
        const reach = NEAR[lean] * (near.has(id) ? 1.25 : 1);
        const points = [
          spine.points[0]!,
          spine.points[spine.points.length >> 1]!,
          spine.points.at(-1)!,
        ];
        if (points.some((p) => Math.hypot(p.x - x, p.z - z) < reach)) now.add(id);
      }
    for (const id of new Set([...now, ...near]))
      if (now.has(id) !== near.has(id)) {
        nearStale = true;
        const road = roads.get(id);
        if (road) stale.add(road.chunk);
      }
    near = now;
    if (!nearStale) return;
    nearStale = false;
    const ways: Way[] = [];
    for (const id of near) {
      const { from, to, spine, state } = roads.get(id)!;
      const speed = (way: 0 | 1) => SPEEDS[Math.max(state.speed[way], 0)]!;
      const share = (way: 0 | 1) => FILLS[Math.max(state.fill[way], 0)]! / gapAt(speed(way));
      ways.push({
        id,
        from,
        to,
        spine,
        speed: [speed(0), speed(1)],
        share: [share(0), share(1)],
        lorries: state.lorries,
      });
    }
    drivers.roads(ways, meetings, height);
  };

  /** Reads what has changed in the sim; the pictures of its chunks follow one by one. */
  const look = (): void => {
    const now = sliceAt(sky.hour);
    const turned = now !== slice;
    slice = now;
    if (roadsSeen !== city.stats[Stat.roads] || landSeen !== city.stats[Stat.land]) {
      readRoads();
      roadsSeen = city.stats[Stat.roads]!;
      landSeen = city.stats[Stat.land]!;
    }
    readTraffic();
    readStops();
    if (turned) for (const chunk of patches.keys()) stale.add(chunk);
    // Buildings that came or went change the kerbs and the parks: a few chunks each time.
    for (let k = 0; k < 128; k++) {
      scan = (scan + 1) % versions.length;
      const yard = town.places[scan]!.version;
      if (versions[scan] === city.versions[scan] && yards[scan] === yard) continue;
      versions[scan] = city.versions[scan]!;
      yards[scan] = yard;
      stale.add(scan);
    }
  };

  // Everything with a place of its own lies in one patch that is written each frame.
  const records = new Float32Array(MOST * 8);
  const bits = new Uint32Array(records.buffer);
  const far = 2 * WORLD;
  const own = crowd.add(records, [-far, -100, -far], [far, 1000, far]);
  const cars = new Float32Array(DRIVERS[lean] * 8);
  const carBits = new Uint32Array(cars.buffer);
  const driven = crowd.add(cars, [-far, -100, -far], [far, 1000, far]);
  const buses: Obstacle[] = [];
  const kept = new Float32Array(KEEP * 4);
  const shown = new Map<number, Shown>();
  let frame = 0;
  const KIND: number[] = [];
  KIND[VehicleKind.bus] = Thing.bus;
  KIND[VehicleKind.tram] = Thing.tramHead;
  KIND[VehicleKind.fire] = Thing.fire;
  KIND[VehicleKind.ambulance] = Thing.ambulance;
  KIND[VehicleKind.police] = Thing.police;
  KIND[VehicleKind.refuse] = Thing.refuse;
  KIND[VehicleKind.plough] = Thing.plough;

  const drive = (dt: number): void => {
    frame++;
    const { words, floats } = city.vehicles();
    const count = Math.min(words.length / Vehicle.words, MOST);
    const [ex = 0, , ez = 0] = engine.camera.position;
    const soft = still ? 1 : 1 - Math.exp(-dt * 22);
    let keeps = 0;
    buses.length = 0;
    for (let i = 0; i < count; i++) {
      const at = i * Vehicle.words;
      const id = words[at]!;
      const flags = words[at + Vehicle.look]!;
      const x = floats[at + Vehicle.placeF]!;
      const y = Math.max(floats[at + Vehicle.placeF + 1]!, 0.4) + OVER;
      const z = floats[at + Vehicle.placeF + 2]!;
      const heading = floats[at + Vehicle.headingF]!;
      let v = shown.get(id);
      if (!v || Math.abs(v.x - x) + Math.abs(v.z - z) > 40)
        shown.set(id, (v = { x, y, z, heading, seen: frame }));
      const [px, pz] = [v.x, v.z];
      v.x += (x - v.x) * soft;
      v.y += (y - v.y) * soft;
      v.z += (z - v.z) * soft;
      const turn = heading - v.heading;
      v.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * soft;
      v.seen = frame;
      const [section, sections] = [flags >>> 24, (flags >> 16) & 255];
      let kind = KIND[flags & 255]!;
      let facing = v.heading;
      if (sections > 1) {
        if (section === sections - 1) facing += Math.PI;
        else if (section > 0) kind = Thing.tram;
      }
      const o = i * 8;
      records[o] = v.x;
      records[o + 1] = v.y;
      records[o + 2] = v.z;
      records[o + 3] = 0.5;
      records[o + 4] = facing;
      records[o + 5] = 1;
      records[o + 6] = Math.hypot(v.x - px, v.z - pz) * (facing === v.heading ? 1 : -1);
      bits[o + 7] = ((kind << 16) | (1 << 24)) >>> 0;
      buses.push({ x: v.x, z: v.z, heading: v.heading, half: sections > 1 ? 4.5 : 5.5 });
      // Cars of the crowd know nothing of these: they are left out where one stands, near the eye.
      if (keeps < KEEP && Math.abs(v.x - ex) + Math.abs(v.z - ez) < 900) {
        kept[keeps * 4] = v.x;
        kept[keeps * 4 + 1] = v.z;
        kept[keeps * 4 + 2] = sections > 1 ? CLEAR - 1.5 : CLEAR;
        keeps++;
      }
    }
    own.write(records, count);
    crowd.keep(kept, keeps);
    if (frame % 600 === 0) for (const [id, v] of shown) if (v.seen !== frame) shown.delete(id);
  };

  const queue = (dt: number): void => {
    drivers.obstacles(buses);
    // Short steps, also when a picture takes long.
    const steps = Math.min(Math.ceil(dt / 0.05), 6);
    for (let i = 0; i < steps; i++) drivers.step(Math.min(dt / steps, 0.1));
    if (!steps) drivers.step(0);
    const list = drivers.cars();
    list.forEach((c, i) => {
      const o = i * 8;
      cars[o] = c.x;
      cars[o + 1] = c.y + OVER;
      cars[o + 2] = c.z;
      cars[o + 3] = (c.key * 0.61803) % 1;
      cars[o + 4] = c.heading;
      cars[o + 5] = 1;
      cars[o + 6] = c.moved * Math.max(steps, 1);
      carBits[o + 7] = ((c.thing << 16) | (1 << 24) | (c.brakes ? 2 : 1)) >>> 0;
    });
    driven.write(cars, list.length);
  };

  return {
    update(dt) {
      const pace = PACE[city.stats[Stat.speed]! & 3]!;
      clock += dt * pace;
      crowd.clock = clock;
      crowd.night = sky.lamps;
      until -= dt;
      if (until <= 0 && !stale.size) {
        until = LOOK;
        look();
      } else if (roadsSeen !== city.stats[Stat.roads]) look();
      nearUntil -= dt;
      if (nearUntil <= 0 || nearStale) {
        nearUntil = 0.5;
        choose();
      }
      // One chunk a frame, but many when a whole city has just been loaded.
      let left = stale.size > 60 ? 4 : 1;
      for (const chunk of stale) {
        if (!left--) break;
        stale.delete(chunk);
        make(chunk);
      }
      drive(dt);
      queue(dt * pace);
    },
    /** Those near the eye that drive one by one. */
    cars: () => drivers.cars(),
    async settle() {
      city.refresh();
      for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) look();
      choose();
      // Until queues have formed.
      if (near.size) for (let k = 0; k < 500; k++) drivers.step(0.08);
      // Another view may be drawn without another step.
      drive(0);
      queue(0);
      for (const chunk of stale) make(chunk);
      stale.clear();
    },
  };
}
