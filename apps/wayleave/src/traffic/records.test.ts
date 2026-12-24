import { RoadKind, Traffic } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import { collector, EMPTY, follow, roadRecords, type Spine, spineOf } from "./records";
import { FILLS, gapAt, LANES, SPEEDS, THINGS } from "./table";

const road = (curve: number[], length: number, kind = 0) => {
  const floats = new Float32Array(10);
  const words = new Uint32Array(floats.buffer);
  words[1] = kind;
  floats.set(curve, 2);
  floats[8] = length;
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
  expect(density(550, 3)).toBeGreaterThan(5 * density(150, 11));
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
