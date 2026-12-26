import { expect, test } from "vite-plus/test";
import { brought, camping, FOOTPRINT, headingOf, type Item, Kind, parking } from "./field-place";
import { fieldShapes } from "./field-shapes";
import type { Field } from "./plan";

const PARK: Field = { kind: "parking", at: [330, 700], size: [200, 110], yaw: 0.26 };
const CAMP: Field = { kind: "camping", at: [60, 780], size: [230, 110], yaw: 0.26 };
const CARS: readonly number[] = [Kind.estate, Kind.hatch, Kind.van];
const SOLID: readonly number[] = [...CARS, Kind.dome, Kind.tunnel, Kind.caravan, Kind.camper];

/** Corners in the field's own axes: right and back of its middle. */
function cornersOf(field: Field, { kind, x, z, yaw }: Item): [number, number][] {
  const [w, l] = FOOTPRINT[kind]!;
  const turn = yaw - field.yaw;
  const [c, s] = [Math.cos(field.yaw), Math.sin(field.yaw)];
  const [dx, dz] = [x - field.at[0], z - field.at[1]];
  const [right, back] = [c * dx - s * dz, s * dx + c * dz];
  return [-1, 1].flatMap((i) =>
    [-1, 1].map((k): [number, number] => [
      right + (Math.cos(turn) * i * w + Math.sin(turn) * k * l) / 2,
      back + (-Math.sin(turn) * i * w + Math.cos(turn) * k * l) / 2,
    ]),
  );
}

function expectApart(field: Field, items: readonly Item[]): void {
  const boxes = items.map((item) => {
    const corners = cornersOf(field, item);
    const r = corners.map((p) => p[0]);
    const b = corners.map((p) => p[1]);
    return [Math.min(...r), Math.max(...r), Math.min(...b), Math.max(...b)] as const;
  });
  let overlaps = 0;
  let outside = 0;
  boxes.forEach(([r0, r1, b0, b1], i) => {
    const [w, d] = field.size;
    if (r0 < -w / 2 || r1 > w / 2 || b0 < -d / 2 || b1 > d / 2) outside++;
    for (const [s0, s1, c0, c1] of boxes.slice(i + 1))
      if (r0 < s1 && s0 < r1 && b0 < c1 && c0 < b1) overlaps++;
  });
  expect({ overlaps, outside }).toEqual({ overlaps: 0, outside: 0 });
}

test("a car park is nearly full, its cars apart and inside it", () => {
  const cars = parking(PARK, false, 1);
  expect(cars.every((i) => CARS.includes(i.kind))).toBe(true);
  expect(cars.length).toBeGreaterThan(700);
  expectApart(PARK, cars);
  // 88 % of the bays.
  expect(cars.length / parking(PARK, false, 1, 1).length).toBeCloseTo(0.88, 1);
  expect(parking(PARK, true, 1).length / cars.length).toBeCloseTo(0.5, 1);
});

test("a camp site has all the things of one, and nothing solid stands in another", () => {
  const items = camping(CAMP, false, 2);
  for (const kind of Object.values(Kind))
    expect(
      items.some((i) => i.kind === kind),
      `kind ${kind}`,
    ).toBe(true);
  expectApart(
    CAMP,
    items.filter((i) => SOLID.includes(i.kind)),
  );
  expect(camping(CAMP, true, 2).length / items.length).toBeCloseTo(0.5, 1);
});

test("chairs stand on their spots, parasols 0.6 m beside theirs", () => {
  const spot = { x: 10, y: 3, z: 20, yaw: Math.PI / 2 };
  const items = brought({ chairs: [spot], parasols: [spot] }, false);
  expect(items.map((i) => i.kind)).toEqual([Kind.chair, Kind.parasol]);
  expect(items[0]).toMatchObject({ x: 10, z: 20, yaw: Math.PI / 2 });
  expect(Math.hypot(items[1]!.x - 10, items[1]!.z - 20)).toBeCloseTo(0.6);
  const many = { chairs: Array.from({ length: 10 }, () => spot), parasols: [] };
  expect(brought(many, true)).toHaveLength(5);
});

test("the crowd's heading looks where the spot's yaw looks", () => {
  for (const yaw of [0, 1, Math.PI / 2, Math.PI, 5]) {
    const h = headingOf(yaw);
    // A spot looks along -z at yaw 0 and turns left; the crowd counts from +x towards +z.
    expect(Math.cos(h)).toBeCloseTo(-Math.sin(yaw));
    expect(Math.sin(h)).toBeCloseTo(-Math.cos(yaw));
  }
});

/** Triangles of the near and the far shape of each kind. */
const BUDGET: Record<keyof typeof Kind, readonly number[]> = {
  chair: [60],
  parasol: [40],
  dome: [90, 20],
  tunnel: [90, 20],
  caravan: [200, 40],
  camper: [240, 50],
  estate: [260, 60],
  hatch: [260, 60],
  van: [260, 60],
  pavilion: [80, 20],
  flag: [40],
};

test("shapes keep their triangle budgets and face outwards", () => {
  const shapes = fieldShapes();
  for (const [name, budgets] of Object.entries(BUDGET)) {
    const levels = shapes[Kind[name as keyof typeof Kind]]!;
    expect(levels.length, name).toBe(budgets.length);
    levels.forEach(({ vertices, indices }, i) => {
      expect(indices.length / 3, `${name} ${i}`).toBeLessThanOrEqual(budgets[i]!);
      // Each triangle turns the way its normal says.
      let wrong = 0;
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => {
          const at = indices[t + k]! * 8;
          return vertices.subarray(at, at + 6);
        }) as [Float32Array, Float32Array, Float32Array];
        const u = [0, 1, 2].map((k) => b[k]! - a[k]!);
        const v = [0, 1, 2].map((k) => c[k]! - a[k]!);
        const n = [
          u[1]! * v[2]! - u[2]! * v[1]!,
          u[2]! * v[0]! - u[0]! * v[2]!,
          u[0]! * v[1]! - u[1]! * v[0]!,
        ];
        if (n[0]! * a[3]! + n[1]! * a[4]! + n[2]! * a[5]! <= 0) wrong++;
      }
      expect(wrong, `${name} ${i}`).toBe(0);
    });
  }
});
