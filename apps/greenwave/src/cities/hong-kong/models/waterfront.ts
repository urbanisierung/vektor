/** At the water: the hall with the wings, the old clock, the wheel, the boats. */
import type { Engine, Rgb } from "@vektor/engine";
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { circle, type P2, rect, Shape } from "@vektor/shell/shape";
import { at, from, mid, type Stuff, wall } from "./parts";

const HALL = [309, 181] as const;
/** The water side of the hall, from the west round the north to the east, then the back. */
const SHORE = from(...HALL, [
  [236.3, 253.5],
  [252, 150],
  [270, 70],
  [293.2, 33.8],
  [309, 34.6],
  [320.6, 42.6],
  [337.5, 64.6],
  [349.9, 83.7],
  [366.5, 104.5],
  [384, 133.5],
  [395.1, 169.7],
  [397.2, 188.2],
  [394.6, 221.8],
  [387.5, 250.3],
  [371.4, 281.2],
  [352, 299.6],
  [279.3, 305.5],
]);
const ATRIUM = from(...HALL, [
  [237.6, 255.3],
  [352, 299.6],
  [387.5, 250.3],
  [384.3, 288.7],
  [369.3, 325.4],
  [373.4, 379.5],
  [257.4, 389.2],
  [242, 292.3],
]);
/** The west and east edge of the hall's plan at z. */
function across(z: number): [number, number] {
  let [west, east] = [Infinity, -Infinity];
  SHORE.forEach((a, i) => {
    const b = SHORE[(i + 1) % SHORE.length]!;
    if ((a[1] - z) * (b[1] - z) > 0 || a[1] === b[1]) return;
    const x = mid(a, b, (z - a[1]) / (b[1] - a[1]))[0];
    [west, east] = [Math.min(west, x), Math.max(east, x)];
  });
  return [west, east];
}
const edge = (f: (t: number) => V3): V3[] => Array.from({ length: 13 }, (_, i) => f(i / 12));
/** One wing of aluminium: from z `south` (at `low`) to its tip at z `north` (at `tip`), arched across, its edges turned up. */
function wing(
  kit: Kit,
  south: number,
  north: number,
  low: number,
  tip: number,
  wide: number,
): void {
  const point = (s: number, u: number): V3 => {
    // The tip reaches out further in the middle than at the sides.
    const z = south + (north - south) * s * (1 - 0.16 * u * u);
    const [west, east] = across(Math.min(296, Math.max(46, z)) - HALL[1]);
    const half = ((east - west) / 2) * wide * (1 - 0.1 * s * s);
    // Up in the middle, and the corners of the tip turned up: a gull.
    const y = low + (tip - low) * s ** 2 + 7 * (1 - u * u) * (1 - 0.7 * s) + 8 * u ** 4 * s * s;
    return [(west + east) / 2 + u * half, y, z - HALL[1]];
  };
  for (const [level, n, m] of [
    ["near", 14, 16],
    ["far", 6, 6],
  ] as const) {
    const rows = Array.from({ length: n + 1 }, (_row, i) =>
      Array.from({ length: m + 1 }, (_point, k) => point(i / n, (k / m) * 2 - 1)),
    );
    kit[level]("floodSteelWhite").grid(rows);
    kit[level]("floodCream").grid(
      rows.map((row) => row.map(([x, y, z]): V3 => [x, y - 1.6, z]).toReversed()),
    );
  }
  // Glass under the tip, warm from the hall.
  const brow = Array.from({ length: 9 }, (_, i) => point(0.96, (i / 8) * 1.8 - 0.9));
  const sill = brow.map(([x, y, z]): V3 => [x, Math.max(30, y - 11), z]);
  const head = brow.map(([x, y, z]): V3 => [x, y - 1.7, z]);
  kit.both("warmWindow").grid([sill, head]).grid([head, sill]);
  for (let i = 0; i < 9; i++) kit.near("steelDark").bar(sill[i]!, head[i]!, 0.6);
  kit.both("lineLamp").line(
    edge((t) => point(1, t * 2 - 1)),
    0.45,
  );
  for (const u of [-1, 1])
    kit.both("lineLamp").line(
      edge((t) => point(t, u)),
      0.3,
    );
  for (const u of [-0.66, -0.33, 0, 0.33, 0.66])
    kit.near("lineFloodSteel").line(
      edge((t) => point(t, u)).map(([x, y, z]): V3 => [x, y + 0.15, z]),
      0.25,
    );
}

const inset = (k: number): P2[] => SHORE.map(([x, z]): P2 => [x * k, z * k]);
/** 1997: the convention hall, layer over layer of roof like the wings of a bird that takes off over the water. */
export const harbourHall: Model = {
  id: "harbour-hall",
  marks: [6],
  at: [HALL[0], 5, HALL[1]],
  build(kit) {
    kit.both("floodGranite").walls(inset(1), { from: -6, to: 5 });
    kit.both("warmWindow").walls(inset(0.97), { from: 5, to: 30, top: false });
    kit.both("roof").flat(inset(0.97), 30);
    // The wall of glass to the water: posts and floors.
    for (let i = 0; i < SHORE.length; i++) {
      const [a, b] = [inset(0.972)[i]!, inset(0.972)[(i + 1) % SHORE.length]!];
      const w = wall(a, b);
      const n = Math.max(1, Math.round(w.long / 6));
      for (let k = 0; k < n; k++)
        kit
          .near("steelDark")
          .bar(w.at((w.long * k) / n, 5, 0.2), w.at((w.long * k) / n, 30, 0.2), 0.5);
      for (const y of [11.5, 18, 24])
        kit.near("steelDark").bar(w.at(0, y, 0.2), w.at(w.long, y, 0.2), 0.3, 0.7);
      kit.both("floodSteelWhite").bar(w.at(0, 30.4, 0.6), w.at(w.long, 30.4, 0.6), 1.4, 1.6);
    }
    wing(kit, 128, 36, 33, 57, 1.04);
    wing(kit, 208, 100, 32, 48, 1.02);
    wing(kit, 296, 180, 31, 40, 0.98);
    // The atrium behind: a glass house with its own small roof.
    kit.both("curtain").walls(ATRIUM, { from: -6, to: 24 });
    kit.both("floodSteelWhite").walls(ATRIUM, {
      from: 24,
      to: 32,
      into: ATRIUM.map((p) => mid([2, 152], p, 0.55)),
    });
    kit.near("lineLamp").line(
      [...ATRIUM, ATRIUM[0]!].map((p) => at(p, 24.4)),
      0.25,
    );
  },
};

const square = (w: number): P2[] => rect(0, 0, w, w);
/** 1915, 44 m: red brick and granite, all that is left of the old station. */
export const clockTower: Model = {
  id: "clock-tower",
  marks: [8],
  at: [-47.6, 4, -954.2],
  bearing: 311,
  build(kit) {
    const band = (y: number, w: number, high: number, stuff: Stuff = "floodStone"): void =>
      void kit.both(stuff).walls(square(w), { from: y, to: y + high, bottom: true });
    band(-4, 9.4, 8, "floodGranite");
    kit.both("floodOrangeRed").walls(square(7.2), { from: 4, to: 29 });
    for (const y of [4, 10.5, 17, 23]) band(y, 7.8, 0.6);
    band(28.6, 8.4, 0.8);
    for (let side = 0; side < 4; side++) {
      const corners = square(7.2);
      const w = wall(corners[side]!, corners[(side + 1) % 4]!);
      const pane = (
        stuff: Stuff,
        u: number,
        y: number,
        wide: number,
        high: number,
        out = 0.08,
      ): void => {
        const round = Array.from({ length: 7 }, (_, i) => {
          const a = (i / 6) * Math.PI;
          return w.at(u + (Math.cos(a) * wide) / 2, y + high + (Math.sin(a) * wide) / 2, out);
        });
        kit
          .near(stuff)
          .facing([w.at(u - wide / 2, y, out), w.at(u + wide / 2, y, out), ...round], w.out);
      };
      // Quoins of granite, and in each storey an arched window.
      for (let y = 4.6; y < 28; y += 1.1)
        for (const u of [0.55, w.long - 0.55]) {
          const long = Math.round(y / 1.1) % 2 ? 1.1 : 0.75;
          kit
            .near("floodStone")
            .bar(w.at(u - long / 2, y, 0.06), w.at(u + long / 2, y, 0.06), 0.2, 0.6);
        }
      pane("floodStone", 3.6, 4.5, 2.6, 3.4);
      pane("warmWindow", 3.6, 4.5, 1.8, 3.4, 0.14);
      for (const y of [12, 18.5, 24.3])
        for (const u of [2.5, 4.7]) {
          pane("floodStone", u, y - 0.3, 1.5, 2.6);
          pane("warmWindow", u, y, 0.9, 2.2, 0.14);
        }
    }
    // The clock stage and its four faces.
    kit.both("floodStone").walls(square(6.8), { from: 29.4, to: 34.4 });
    band(34.4, 8, 0.7, "floodWhite");
    for (let side = 0; side < 4; side++) {
      const corners = square(6.8);
      const w = wall(corners[side]!, corners[(side + 1) % 4]!);
      const dial = (r: number, out: number): V3[] =>
        Array.from({ length: 20 }, (_, i) => {
          const a = (i / 20) * Math.PI * 2;
          return w.at(3.4 + Math.cos(a) * r, 31.9 + Math.sin(a) * r, out);
        });
      kit.both("black").facing(dial(2.15, 0.08), w.out);
      kit.both("lampWarm").facing(dial(1.85, 0.14), w.out);
      kit.near("black").bar(w.at(3.4, 31.9, 0.2), w.at(3.4, 33.4, 0.2), 0.16);
      kit.near("black").bar(w.at(3.4, 31.9, 0.2), w.at(4.45, 31.3, 0.2), 0.22);
    }
    // The belfry: eight columns, the dome, the rod.
    const eight = circle(0, 0, 2.7, 8, Math.PI / 8);
    kit.both("lampWarm").walls(circle(0, 0, 1.3, 8), { from: 35.1, to: 38.4, top: false });
    for (const [x, z] of eight) kit.near("floodWhite").bar([x, 35.1, z], [x, 38.6, z], 0.5);
    kit.far("floodWhite").walls(eight, { from: 35.1, to: 38.6 });
    kit.both("floodWhite").walls(circle(0, 0, 3.1, 8, Math.PI / 8), {
      from: 38.6,
      to: 39.4,
      bottom: true,
    });
    kit.both("floodStone").lathe(
      [0, 39.4, 0],
      [
        [0, 2.7],
        [1, 2.5],
        [2, 1.9],
        [2.7, 1],
        [3, 0.35],
        [3.8, 0.35],
        [4.4, 0],
      ],
      12,
    );
    kit.both("lineGrey").line(
      [
        [0, 43.6, 0],
        [0, 45.5, 0],
      ],
      0.1,
    );
    // Light from below, on the pavement round it.
    for (const [x, z] of square(11))
      kit.near("lampWarm").walls(rect(x, z, 0.6, 0.6), { from: 0, to: 0.4 });
  },
};

const line = (): Shape => new Shape([4, 4], null, true);
const body = (low: number, high: number, w: number): Shape =>
  new Shape().walls(rect(0, 0, w, 2.4), { from: low, to: high, bottom: true });
const HUB = 32;
const RADIUS = 28;
const CABINS = 42;
const HUES: readonly (readonly Rgb[])[] = [
  [
    [6, 0.3, 2.5],
    [0.5, 1.6, 7],
  ],
  [
    [7, 3.4, 0.4],
    [6, 0.4, 0.25],
  ],
  [
    [0.3, 6, 3],
    [3, 0.6, 7],
  ],
];
const round = (i: number, n: number, r: number, z: number): V3 => {
  const a = (i / n) * Math.PI * 2;
  return [Math.cos(a) * r, HUB + Math.sin(a) * r, z];
};

/** 2014, 60 m: the wheel at the piers. It turns, and its light changes. */
export const harbourWheel: Model = {
  id: "harbour-wheel",
  marks: [9],
  at: [-855, 5, -44],
  build(kit) {
    // The platform, the legs, the hub, the two rings: all of it looks the same while the wheel turns.
    kit.both("floodGranite").walls(rect(0, 0, 40, 18), { from: -4, to: 0.8 });
    kit.near("lampWarm").walls(rect(0, 0, 40.2, 18.2), { from: 0.5, to: 0.7, top: false });
    for (const z of [-6.5, 6.5]) {
      for (const x of [-15, 15])
        kit.both("floodSteelWhite").bar([x, 0, z * 1.15], [x * 0.04, HUB, z * 0.55], 1.3, 1.3);
      kit.near("floodSteelWhite").bar([-8, HUB * 0.45, z * 0.9], [8, HUB * 0.45, z * 0.9], 0.7);
      kit.both("lineLamp").line(
        [
          [-15, 0, z * 1.3],
          [0, HUB + 0.5, z * 0.75],
          [15, 0, z * 1.3],
        ],
        0.14,
      );
    }
    kit.both("floodSteelBright").bar([0, HUB, -4.6], [0, HUB, 4.6], 2.6, 2.6, true);
    for (const z of [-1.5, 1.5]) {
      for (let i = 0; i < CABINS; i++) {
        const [a, b] = [i, i + 1].map((k) => round(k, CABINS, RADIUS, z)) as [V3, V3];
        kit.both("floodSteelWhite").bar(a, b, 0.5, 0.7);
        kit
          .near("floodSteelWhite")
          .bar(round(i, CABINS, RADIUS - 2.6, z), round(i + 1, CABINS, RADIUS - 2.6, z), 0.3);
        kit.near("lineFloodWhite").line([a, round(i + 0.5, CABINS, RADIUS - 2.6, z), b], 0.1);
      }
    }
    // The booths by the water.
    for (const x of [-13, 13]) {
      kit.near("warmWindow").walls(rect(x, 0, 8, 7), { from: 0.8, to: 4 });
      kit.near("floodSteelWhite").walls(rect(x, 0, 9.5, 8.5), { from: 4, to: 4.6, bottom: true });
    }
  },
  live(engine: Engine, place) {
    const [x, y, z] = place([0, HUB, 0]);
    const glow = (emissive: Rgb, lines = true) =>
      engine.addMaterial({
        baseColor: [0.5, 0.5, 0.5],
        roughness: 0.6,
        emissive,
        lines,
        atNight: true,
      });
    const still = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
    const turning = engine.createTransforms(1);
    turning.write(still);
    const add = (shape: Shape, material: ReturnType<Engine["addMaterial"]>) =>
      engine.addBatch({
        mesh: engine.addMesh(shape.build()),
        material,
        transforms: turning,
        instances: new Uint32Array([0]),
        castsShadow: false,
      });
    const local = (i: number, r: number, side: number): V3 => {
      const [a, b] = round(i, CABINS, r, side);
      return [a, b - HUB, side];
    };
    // White spokes, and three suits of colour of which one is worn.
    const spokes = line();
    for (let i = 0; i < CABINS; i++)
      for (const s of [-1.5, 1.5]) spokes.line([[0, 0, s * 2], local(i, RADIUS, s)], 0.07);
    add(
      spokes,
      engine.addMaterial({
        baseColor: [0.74, 0.74, 0.72],
        lines: true,
        emissive: [0.5, 0.55, 0.65],
      }),
    );
    const suits = HUES.map((colours, h) =>
      colours.map((colour, c) => {
        const shape = line();
        for (let i = c; i < CABINS; i += 2) {
          for (const s of [-1.9, 1.9]) {
            shape.line([local(i, 3, s), local(i, RADIUS - 2.8, s)], 0.1);
            shape.line([local(i, RADIUS + 0.3, s), local(i + 1, RADIUS + 0.3, s)], 0.22);
          }
        }
        const batch = add(shape, glow(colour));
        batch.visible = h === 0;
        return batch;
      }),
    );
    // The cabins hang upright: each has its own place, written anew while it goes round.
    const cabins = engine.createTransforms(CABINS);
    const matrices = new Float32Array(CABINS * 16);
    const hang = (turn: number): void => {
      for (let i = 0; i < CABINS; i++) {
        const a = (i / CABINS) * Math.PI * 2 + turn;
        const o = i * 16;
        matrices[o] = matrices[o + 5] = matrices[o + 10] = matrices[o + 15] = 1;
        matrices[o + 12] = x + Math.cos(a) * (RADIUS + 0.4);
        matrices[o + 13] = y + Math.sin(a) * (RADIUS + 0.4) - 1.4;
        matrices[o + 14] = z;
      }
      cabins.write(matrices);
    };
    hang(0);
    const instances = Uint32Array.from({ length: CABINS }, (_, i) => i);
    for (const [shape, material] of [
      [body(-1.3, -0.5, 2.3), engine.addMaterial({ baseColor: [0.7, 0.7, 0.72], roughness: 0.4 })],
      [body(-0.5, 0.6, 2.2), glow([2.6, 2.3, 1.7], false)],
      [body(0.6, 1.1, 2.3), engine.addMaterial({ baseColor: [0.7, 0.7, 0.72], roughness: 0.4 })],
    ] as const)
      engine.addBatch({
        mesh: engine.addMesh(shape.build()),
        material,
        transforms: cabins,
        instances,
        castsShadow: false,
      });
    let worn = 0;
    return {
      update(_dt, time) {
        // A round in four minutes.
        const turn = (time * Math.PI) / 120;
        still[0] = still[5] = Math.cos(turn);
        still[1] = Math.sin(turn);
        still[4] = -still[1];
        turning.write(still);
        hang(turn);
        const next = Math.floor(time / 6) % HUES.length;
        if (next === worn) return;
        for (let c = 0; c < 2; c++) {
          suits[worn]![c]!.visible = false;
          suits[next]![c]!.visible = true;
        }
        worn = next;
      },
    };
  },
};

/** A place in a boat's own axes: u along it, v up, w across, on the water. */
const boat =
  (x: number, z: number, heading: number) =>
  (u: number, v: number, w: number): V3 => [
    x + Math.cos(heading) * u - Math.sin(heading) * w,
    v,
    z + Math.sin(heading) * u + Math.cos(heading) * w,
  ];
/** Pointed at both ends. */
const HULL: readonly P2[] = [
  [-17, 0],
  [-13, -3.2],
  [-7, -4.6],
  [7, -4.6],
  [13, -3.2],
  [17, 0],
  [13, 3.2],
  [7, 4.6],
  [-7, 4.6],
  [-13, 3.2],
];
function ferry(kit: Kit, x: number, z: number, heading: number): void {
  const on = boat(x, z, heading);
  const ring = (kx: number, kz: number): P2[] =>
    HULL.map(([u, w]): P2 => {
      const [a, , b] = on(u * kx, 0, w * kz);
      return [a, b];
    });
  kit.both("seatGreen").walls(ring(0.94, 0.86), { from: -0.5, to: 2.6, into: ring(1, 1) });
  kit.near("floodSteelWhite").walls(ring(1.01, 1.03), { from: 2.6, to: 3.1 });
  kit.both("warmWindow").walls(ring(0.82, 0.82), { from: 3.1, to: 4.9, top: false });
  kit.both("floodSteelWhite").walls(ring(0.95, 0.98), { from: 4.9, to: 5.8, bottom: true });
  kit.both("warmWindow").walls(ring(0.72, 0.72), { from: 5.8, to: 7.4, top: false });
  kit.both("floodSteelWhite").walls(ring(0.82, 0.86), { from: 7.4, to: 8.1, bottom: true });
  for (let u = -12; u <= 12; u += 2.4)
    for (const w of [-4.1, 4.1]) kit.near("floodSteelWhite").bar(on(u, 3, w), on(u, 5, w), 0.35);
  for (let u = -10; u <= 10; u += 2.5)
    for (const w of [-3.4, 3.4]) kit.near("floodSteelWhite").bar(on(u, 5.8, w), on(u, 7.5, w), 0.4);
  for (const u of [-10, 10]) {
    kit.near("warmWindow").bar(on(u - 1.2, 9.2, 0), on(u + 1.2, 9.2, 0), 2.6, 1.6, true);
    kit.near("steelDark").bar(on(u - 1.5, 10.2, 0), on(u + 1.5, 10.2, 0), 3, 0.4, true);
  }
  kit.near("floodOchreDim").bar(on(0, 8, 0), on(0, 11, 0), 2, 2.4, true);
  kit.near("lineGrey").line([on(4, 8, 0), on(4, 13, 0)], 0.1);
  kit.near("lineLamp").lamp(on(4, 13, 0), 0.3);
  for (const u of [-16.5, 16.5]) kit.near("lineLampGreen").lamp(on(u, 3.6, 0), 0.25);
}
function junk(kit: Kit, x: number, z: number, heading: number): void {
  const on = boat(x, z, heading);
  const ring = (k: number): P2[] =>
    (
      [
        [-11, -2.4],
        [-6, -3.4],
        [6, -2.8],
        [12, 0],
        [6, 2.8],
        [-6, 3.4],
        [-11, 2.4],
      ] as const
    ).map(([u, w]): P2 => {
      const [a, , b] = on(u * k, 0, w * k);
      return [a, b];
    });
  kit.both("floodOchreDim").walls(ring(0.88), { from: -0.4, to: 2.4, into: ring(1) });
  // The high stern.
  kit.both("floodOchreDim").bar(on(-11, 3.2, 0), on(-6, 3, 0), 5, 2, true);
  for (const u of [-9.5, -7.5])
    kit.near("lampWarm").bar(on(u, 3, -2.6), on(u, 3, 2.6), 0.7, 0.7, true);
  // Three sails with battens, red, their upper edge a fan.
  for (const [u, high, wide] of [
    [-7, 11.5, 5.5],
    [0, 17, 9],
    [7.5, 13, 6],
  ] as const) {
    const leech: V3[] = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      leech.push(on(u - wide * (0.75 - 0.35 * t * t), 4 + (high - 4) * t * (1 - 0.06 * t), 0));
    }
    const luff = leech.map((_, k) =>
      on(u + wide * 0.25 * (1 - (k / 5) * 0.6), 4 + ((high - 4.5) * k) / 5, 0),
    );
    for (let k = 1; k <= 5; k++)
      for (const s of [-1, 1]) {
        const out: V3 = [-Math.sin(heading) * s, 0, Math.cos(heading) * s];
        kit.both("floodRed").facing([leech[k - 1]!, luff[k - 1]!, luff[k]!, leech[k]!], out);
      }
    for (let k = 0; k <= 5; k++) kit.near("lineFloodOrange").line([leech[k]!, luff[k]!], 0.14);
    kit.near("lineBrown").line([on(u, 2, 0), on(u, high + 0.4, 0)], 0.22);
    kit.near("lineLampWarm").lamp(on(u, high + 0.6, 0), 0.25);
  }
}

/** The green and white ferries on their way over, and a junk with red sails. */
export const ferries: Model = {
  id: "ferries",
  at: [-230, 0, -380],
  far: 1200,
  build(kit) {
    ferry(kit, -270, 80, 1.75);
    ferry(kit, -20, -220, 1.35);
    junk(kit, 290, 130, 0.2);
  },
};
