import { Form, LaidRoad, ROAD_WIDTHS, RoadKind, Traffic } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import {
  collector,
  EMPTY,
  follow,
  PROFILES,
  roadRecords,
  type Spine,
  spineOf,
  strollers,
} from "./records";
import { FILLS, gapAt, LANES, SPEEDS, THINGS, WALKS } from "./table";

const road = (curve: number[], length: number, kind = 0, form = 0, heights = [0, 0, 0]) => {
  const floats = new Float32Array(LaidRoad.words);
  const words = new Uint32Array(floats.buffer);
  words[LaidRoad.look] = kind | (form << 8);
  floats.set(curve, LaidRoad.curveF);
  floats.set(heights, LaidRoad.heightsF);
  floats[LaidRoad.lengthF] = length;
  return spineOf(words, floats, 0, () => 5);
};
const traffic = (flow: number, mps: number, lorries = 0) => {
  const floats = new Float32Array(Traffic.words);
  const words = new Uint32Array(floats.buffer);
  floats.fill(flow, Traffic.flowF, Traffic.flowF + 8);
  words.fill((Math.round(mps * 4) * 0x01010101) >>> 0, Traffic.speeds, Traffic.speeds + 2);
  words[Traffic.shares] = lorries | (lorries << 8);
  return { floats, words };
};
const settle = (flow: number, mps: number, state = EMPTY()) => {
  const { floats, words } = traffic(flow, mps);
  const changed = follow(state, RoadKind.street, words, floats, 0, 1);
  return { state, changed };
};
/** Cars on a metre of one lane. */
const density = (flow: number, mps: number) => {
  const { state } = settle(flow, mps);
  return FILLS[state.fill[0]]! / gapAt(SPEEDS[state.speed[0]]!);
};

test("no more lanes and things than the engine takes, and shares that add up", () => {
  expect(LANES.length).toBeLessThanOrEqual(256);
  expect(THINGS.length).toBeLessThanOrEqual(256);
  for (const { things } of LANES) expect(things.reduce((s, t) => s + t.share, 0)).toBeCloseTo(1);
});

test("a jam is slow and dense, a quiet street quick and thin, an empty one empty", () => {
  expect(density(0, 11)).toBe(0);
  expect(density(20, 11)).toBeGreaterThan(0);
  expect(density(550, 3)).toBeGreaterThan(3 * density(150, 11));
  // Bumper to bumper: a car every ten metres.
  expect(density(700, 1.5)).toBeGreaterThan(0.08);
});

test("a little more or less changes nothing", () => {
  const { state } = settle(150, 11);
  expect(settle(165, 10.8, state).changed).toBe(false);
  expect(settle(140, 11, state).changed).toBe(false);
  expect(settle(600, 3, state).changed).toBe(true);
});

test("a straight road over even land is one piece, a bend is many", () => {
  expect(road([0, 0, 50, 0, 100, 0], 100).points.length).toBe(2);
  expect(road([0, 0, 100, 0, 100, 100], 160).points.length).toBeGreaterThan(10);
});

const recordsOf = (spine: Spine, busy = 0) => {
  const out = collector();
  roadRecords(out, spine, settle(200, 9).state, busy, () => 5);
  const { data, min, max } = out.done();
  const bits = new Uint32Array(data.buffer);
  return { data, min, max, meta: (i: number) => bits[i * 8 + 7]!, count: data.length / 8 };
};

test("everybody drives on the right, on the ground", () => {
  const { data, count, meta } = recordsOf(road([0, 0, 50, 0, 100, 0], 100));
  expect(count).toBeGreaterThan(4);
  for (let i = 0; i < count; i++) {
    if (meta(i) >>> 24 !== 0) continue;
    const [x0, y, z, , x1] = data.subarray(i * 8, i * 8 + 8);
    if (((meta(i) >> 16) & 255) < 108) expect(Math.sign(z!)).toBe(Math.sign(x1! - x0!));
    expect(y).toBeCloseTo(5.06);
  }
});

test("two roads in a line carry on the same metres", () => {
  const first = recordsOf(road([0, 0, 50, 0, 100, 0], 100));
  const second = recordsOf(road([100, 0, 150, 0, 200, 0], 100));
  const start = (r: typeof first) => {
    for (let i = 0; i < r.count; i++)
      if (r.data[i * 8]! < r.data[i * 8 + 4]!) return r.data[i * 8 + 3]!;
    return NaN;
  };
  expect(start(second)).toBeCloseTo(start(first) + 100);
});

test("cars park at the kerb, clear of the crossings, more of them where more people are", () => {
  const spine = road([0, 0, 200, 0, 400, 0], 400);
  const parked = (busy: number) => {
    const r = recordsOf(spine, busy);
    const at: number[] = [];
    for (let i = 0; i < r.count; i++) if (r.meta(i) >>> 24 === 1) at.push(r.data[i * 8]!);
    return at;
  };
  expect(parked(0.6).length).toBeGreaterThan(2 * parked(0.2).length);
  expect(Math.min(...parked(0.6))).toBeGreaterThan(15);
  expect(Math.max(...parked(0.6))).toBeLessThan(390);
});

test("a bridge carries its traffic on the deck, not on the ground below, and nobody walks beside it", () => {
  const spine = road([0, 0, 50, 0, 100, 0], 100, RoadKind.street, Form.bridge, [6, 14, 8]);
  const { data, count } = recordsOf(spine, 1);
  expect(count).toBeGreaterThan(4);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = data.subarray(i * 8);
    expect(y).toBeCloseTo(
      (1 - x! / 100) ** 2 * 6 + 2 * (x! / 100) * (1 - x! / 100) * 14 + (x! / 100) ** 2 * 8 + 0.06,
      1,
    );
    expect(Math.abs(z!)).toBeLessThan(ROAD_WIDTHS[RoadKind.street] / 2);
  }
});

/** Which ways cars go along a road from west to east. */
const waysOn = (kind: number) => {
  const { data, count, meta } = recordsOf(road([0, 0, 50, 0, 100, 0], 100, kind));
  const ways: number[] = [];
  for (let i = 0; i < count; i++)
    if (((meta(i) >> 16) & 255) < 108) ways.push(Math.sign(data[i * 8 + 4]! - data[i * 8]!));
  return new Set(ways);
};

test("cars go only one way down a one-way street, and none on paths and tracks", () => {
  expect([...waysOn(RoadKind.street)].toSorted()).toEqual([-1, 1]);
  expect([...waysOn(RoadKind.oneWay)]).toEqual([1]);
  expect(waysOn(RoadKind.path).size + waysOn(RoadKind.railway).size).toBe(0);
});

test("lanes, parked cars and cyclists fit between the kerbs of every kind of road, walkers beside them", () => {
  ROAD_WIDTHS.forEach((width, kind) => {
    const { lanes, park, ride, walk } = PROFILES[kind]!;
    for (const lane of lanes) expect(lane + 0.95).toBeLessThanOrEqual(width / 2);
    expect(park + 0.9).toBeLessThanOrEqual(width / 2 + 0.05);
    expect(ride + 0.3).toBeLessThanOrEqual(width / 2);
    if (walk && kind !== RoadKind.path) expect(walk - 0.8).toBeGreaterThanOrEqual(width / 2);
  });
});

const walkers = (feet: number, slice = 1): number => {
  const { floats, words } = traffic(100, 10);
  floats[Traffic.footF] = feet;
  const state = EMPTY();
  follow(state, RoadKind.street, words, floats, 0, slice);
  return state.walk;
};
test("a few hundred people a day are seen on the pavement, nobody is not", () => {
  expect(walkers(0)).toBe(0);
  expect(walkers(200)).toBeGreaterThan(0);
  expect(walkers(200, 3)).toBe(0);
  expect(walkers(4000)).toBeGreaterThan(walkers(200));
  expect(walkers(20000)).toBe(WALKS.length - 1);
});

test("where many live and work there are people outside, however few walk far", () => {
  expect(strollers(0, 1)).toBe(0);
  expect(strollers(60, 1)).toBeGreaterThan(0);
  expect(strollers(3000, 1)).toBeGreaterThan(strollers(60, 1));
  expect(strollers(60, 3)).toBe(0);
  expect(strollers(3000, 3)).toBeLessThan(strollers(3000, 1));
  const spine = road([0, 0, 50, 0, 100, 0], 100);
  const records = (kind: number, about: number) => {
    const out = collector();
    roadRecords(out, { ...spine, kind }, EMPTY(), 0, () => 5, true, about);
    return out.count;
  };
  expect(records(RoadKind.street, 0)).toBe(0);
  expect(records(RoadKind.street, 1)).toBeGreaterThan(0);
  expect(records(RoadKind.highway, 1)).toBe(0);
});
