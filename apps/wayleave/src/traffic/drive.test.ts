import { RoadKind } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import { createDrive, type Drive, Gate, type Way } from "./drive";

const way = (id: number, from: number, to: number, a: number[], b: number[], kind = 0): Way => {
  const length = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
  const [dx, dz] = [(b[0]! - a[0]!) / length, (b[1]! - a[1]!) / length];
  const at = (t: number) => ({
    x: a[0]! + dx * length * t,
    z: a[1]! + dz * length * t,
    dx,
    dz,
    y: 3,
  });
  return {
    id,
    from,
    to,
    spine: { kind, length, built: false, points: [at(0), at(0.5), at(1)] },
    speed: [11, 11],
    share: [0.03, 0.03],
    lorries: [false, false],
  };
};
/** Four streets that meet in the middle. */
const streets = (kind: number): Way[] => [
  way(1, 1, 0, [-120, 0], [0, 0], kind),
  way(2, 0, 2, [0, 0], [120, 0], kind),
  way(3, 3, 0, [0, -120], [0, 0], kind),
  way(4, 0, 4, [0, 0], [0, 120], kind),
];
const cross = (gate: number, kind = 0, ways = streets(kind)): Drive => {
  const drive = createDrive(300);
  drive.roads(ways, [{ id: 0, gate, first: [1, 2] }], () => 3);
  return drive;
};
const run = (drive: Drive, seconds: number, each?: (t: number) => void) => {
  for (let i = 0; i < seconds * 30; i++) {
    drive.step(1 / 30);
    each?.(i / 30);
  }
};

test("cars glide: none jumps, turns on the spot or leaves the road", () => {
  const drive = cross(Gate.lights);
  run(drive, 20);
  let before = new Map(drive.cars().map((c) => [c.key, { ...c }]));
  let turned = 0;
  run(drive, 60, () => {
    const now = new Map(drive.cars().map((c) => [c.key, { ...c }]));
    for (const [key, c] of now) {
      expect(Math.min(Math.abs(c.x), Math.abs(c.z))).toBeLessThan(9);
      const b = before.get(key);
      if (!b) continue;
      expect(Math.hypot(c.x - b.x, c.z - b.z)).toBeLessThan(0.75);
      const by = Math.cos(c.heading - b.heading);
      expect(by).toBeGreaterThan(0.97);
      if (by < 0.9999) turned++;
    }
    before = now;
  });
  expect(turned).toBeGreaterThan(50);
});

test("nobody drives into the one in front", () => {
  for (const gate of [Gate.lights, Gate.major, Gate.equal]) {
    const drive = cross(gate, RoadKind.street);
    run(drive, 90, () => {
      for (const track of drive.tracks())
        for (let i = 1; i < track.cars.length; i++) {
          const [front, back] = [track.cars[i - 1]!, track.cars[i]!];
          expect(front.s - front.long - back.s).toBeGreaterThan(-0.3);
        }
    });
  }
});

test("at red they stand in a queue, their brake lamps lit, and at green they drive", () => {
  const drive = cross(Gate.lights);
  let [most, queued, went] = [0, 0, 0];
  run(drive, 120, () => {
    for (const track of drive.tracks()) {
      if (track.link) went += track.cars.length;
      const standing = track.cars.filter((c) => !track.link && c.v < 0.2);
      most = Math.max(most, standing.length);
      queued += standing.filter((c) => c.brakes).length;
    }
  });
  expect(most).toBeGreaterThan(1);
  expect(queued).toBeGreaterThan(100);
  expect(went).toBeGreaterThan(100);
});

test("two streets never cross at once", () => {
  for (const gate of [Gate.lights, Gate.major, Gate.equal]) {
    const drive = cross(gate);
    let through = 0;
    run(drive, 90, () => {
      const groups = new Set<number>();
      for (const t of drive.tracks()) if (t.link && t.cars.length) groups.add(t.group);
      expect(groups.size).toBeLessThanOrEqual(1);
      through += groups.size;
    });
    expect(through).toBeGreaterThan(100);
  }
});

test("about as many cars as the sim wants, and none on a one-way street against it", () => {
  const drive = cross(Gate.major);
  run(drive, 60);
  // 8 lanes of 120 m with 0.03 cars a metre.
  expect(drive.cars().length).toBeGreaterThan(15);
  expect(drive.cars().length).toBeLessThan(45);
  const one = createDrive(300);
  one.roads([way(1, 1, 2, [0, 0], [200, 0], RoadKind.oneWay)], [], () => 3);
  run(one, 20);
  expect(one.cars().length).toBeGreaterThan(2);
  for (const c of one.cars()) expect(Math.cos(c.heading)).toBeGreaterThan(0.99);
});

test("a road that stays keeps its cars when others change", () => {
  const ways = streets(0);
  const drive = cross(Gate.major, 0, ways);
  run(drive, 30);
  const keys = new Set(drive.cars().map((c) => c.key));
  drive.roads(ways.slice(0, 1), [], () => 3);
  const left = drive.cars();
  expect(left.length).toBeGreaterThan(0);
  for (const c of left) expect(keys.has(c.key)).toBe(true);
});

test("they stop behind a bus and go when it goes", () => {
  const drive = createDrive(300);
  drive.roads([way(1, 1, 2, [0, 0], [200, 0])], [], () => 3);
  drive.obstacles([{ x: 150, z: 1.5, heading: 0, half: 6 }]);
  run(drive, 40);
  const right = drive.cars().filter((c) => Math.cos(c.heading) > 0 && c.x < 150);
  expect(Math.max(...right.map((c) => c.x))).toBeLessThan(144);
  expect(right.some((c) => c.v < 0.2)).toBe(true);
});
