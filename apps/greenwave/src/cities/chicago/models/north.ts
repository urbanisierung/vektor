/** Six landmarks beside North Michigan Avenue, from the Water Tower down to the bridge. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { arch, area, circle, type P2, rect } from "@vektor/shell/shape";

type Stuff = Parameters<Kit["near"]>[0];
type Level = "near" | "far" | "both";

/** A wall seen from outside: `s` metres along it, `y` up, `o` out of it. */
interface Side {
  long: number;
  out: V3;
  at(s: number, y: number, o?: number): V3;
}
function side(a: P2, b: P2, turned = false): Side {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const [nx, nz] = turned ? [-uz, ux] : [uz, -ux];
  return {
    long,
    out: [nx, 0, nz],
    at: (s, y, o = 0) => [a[0] + ux * s + nx * o, y, a[1] + uz * s + nz * o],
  };
}
const sides = (poly: readonly P2[]): Side[] =>
  poly.map((p, i) => side(p, poly[(i + 1) % poly.length]!, area(poly) < 0));

/** A box standing `deep` out of a wall: a pier, a band, a merlon. Its back stays open. */
function slab(
  kit: Kit,
  stuff: Stuff,
  f: Side,
  [s0, s1]: P2,
  [y0, y1]: P2,
  deep: number,
  level: Level = "near",
): void {
  const shape = kit[level](stuff);
  const p = (s: number, y: number, o: number): V3 => f.at(s, y, o);
  const along: V3 = [-f.out[2], 0, f.out[0]];
  const t = p(1, 0, 0).map((v, i) => v - p(0, 0, 0)[i]!) as unknown as V3;
  const flip = along[0] * t[0] + along[2] * t[2] < 0 ? -1 : 1;
  const left: V3 = [-along[0] * flip, 0, -along[2] * flip];
  const right: V3 = [along[0] * flip, 0, along[2] * flip];
  shape.facing([p(s0, y0, deep), p(s1, y0, deep), p(s1, y1, deep), p(s0, y1, deep)], f.out);
  shape.facing([p(s0, y0, 0), p(s0, y0, deep), p(s0, y1, deep), p(s0, y1, 0)], left);
  shape.facing([p(s1, y0, 0), p(s1, y0, deep), p(s1, y1, deep), p(s1, y1, 0)], right);
  shape.facing([p(s0, y1, 0), p(s1, y1, 0), p(s1, y1, deep), p(s0, y1, deep)], [0, 1, 0]);
}
/** Piers every `gap` metres or so on all walls of an outline, corners thicker. */
function piers(
  kit: Kit,
  stuff: Stuff,
  poly: readonly P2[],
  span: P2,
  gap: number,
  wide: number,
  deep: number,
  level: Level = "near",
): void {
  for (const f of sides(poly)) {
    const n = Math.max(1, Math.round(f.long / gap));
    for (let i = 0; i <= n; i++) {
      const w = i === 0 || i === n ? wide * 1.1 : wide / 2;
      const s = (f.long * i) / n;
      slab(
        kit,
        stuff,
        f,
        [Math.max(0, s - w), Math.min(f.long, s + w)],
        span,
        i % n === 0 ? deep * 1.4 : deep,
        level,
      );
    }
  }
}
/** A cornice or a belt round an outline. */
function belt(
  kit: Kit,
  stuff: Stuff,
  poly: readonly P2[],
  y: number,
  high: number,
  deep: number,
  level: Level = "near",
): void {
  for (const f of sides(poly))
    slab(kit, stuff, f, [-deep, f.long + deep], [y, y + high], deep, level);
}
function merlons(kit: Kit, stuff: Stuff, poly: readonly P2[], y: number, size: number): void {
  for (const f of sides(poly)) {
    const n = Math.max(1, Math.round(f.long / (size * 1.8)));
    const each = f.long / n;
    for (let i = 0; i < n; i++)
      slab(
        kit,
        stuff,
        f,
        [each * i + each * 0.2, each * i + each * 0.8],
        [y, y + size],
        0.15,
        "near",
      );
  }
}
/** A flat pointed window on a wall. */
function pointed(
  kit: Kit,
  stuff: Stuff,
  f: Side,
  s: number,
  y: number,
  w: number,
  high: number,
  o = 0.06,
): void {
  const outline = arch(s, y, w, y + high - w * 0.8, y + high, 4);
  kit.near(stuff).facing(
    outline.map(([u, v]) => f.at(u, v, o)),
    f.out,
  );
}
/** Lit shops or lobbies behind stone piers. */
function lobby(kit: Kit, stone: Stuff, poly: readonly P2[], high: number, gap: number): void {
  kit.both("warmWindow").walls(poly, { from: -3, to: high, top: false });
  piers(kit, stone, poly, [-3, high], gap, 1.3, 0.55);
  belt(kit, stone, poly, high, 1.1, 0.8, "both");
  belt(kit, "black", poly, high * 0.68, 0.35, 0.3);
  // Lamps under the cornice.
  belt(kit, "lampWarm", poly, high - 0.3, 0.2, 0.2);
  for (const f of sides(poly)) {
    const n = Math.max(1, Math.round(f.long / (gap / 3)));
    for (let i = 1; i < n; i++)
      kit
        .near("lineDark")
        .line([f.at((f.long * i) / n, 0, 0.1), f.at((f.long * i) / n, high, 0.1)], 0.07);
  }
}
const pyramidTo = (poly: readonly P2[], x: number, z: number, t = 0.04): P2[] =>
  poly.map(([a, b]) => [x + (a - x) * t, z + (b - z) * t]);

/* ---------------------------------------------------------------- Water tower */

const waterTower: Model = {
  id: "water-tower",
  marks: [1],
  at: [212.2, 3.5, -796.3],
  bearing: 359,
  far: 900,
  build(kit) {
    const stone: Stuff = "floodStoneMid";
    const bright: Stuff = "floodStone";
    /** A square tier with cornice, battlements and windows. */
    const tier = (h: number, from: number, to: number, windows: number): void => {
      const poly = rect(0, 0, h * 2, h * 2);
      kit.both(stone).walls(poly, { from, to });
      belt(kit, bright, poly, to - 0.6, 0.45, 0.35);
      belt(kit, "limestone", poly, from, 0.5, 0.2);
      merlons(kit, bright, poly, to - 0.15, 0.75);
      for (const f of sides(poly)) {
        for (let i = 0; i < windows; i++) {
          const s = (f.long * (i + 1)) / (windows + 1);
          const y = from + (to - from) * 0.22;
          const tall = (to - from) * 0.52;
          pointed(kit, bright, f, s, y - 0.2, 1.45, tall + 0.55, 0.07);
          pointed(kit, "leadedAmber", f, s, y, 0.85, tall, 0.12);
          kit.near("lineDark").line([f.at(s, y, 0.16), f.at(s, y + tall - 0.3, 0.16)], 0.05);
        }
        // Buttresses at the corners.
        for (const s of [0.35, f.long - 0.35])
          slab(kit, bright, f, [s - 0.3, s + 0.3], [from, to - 0.6], 0.3);
      }
    };
    /** An octagonal turret with a pointed cap. */
    const turret = (x: number, z: number, r: number, from: number, to: number): void => {
      const poly = circle(x, z, r, 8, Math.PI / 8);
      kit.both(stone).walls(poly, { from, to });
      kit.near(bright).walls(circle(x, z, r * 1.22, 8, Math.PI / 8), { from: to - 0.5, to });
      merlons(kit, bright, circle(x, z, r * 1.2, 8, Math.PI / 8), to, 0.4);
      kit.both(bright).walls(circle(x, z, r * 0.75, 8), {
        from: to,
        to: to + r * 2,
        into: circle(x, z, 0.08, 8),
      });
      for (const f of sides(poly).filter((_, i) => i % 2 === 0))
        pointed(kit, "black", f, f.long / 2, to - 2, 0.25, 1.1);
    };
    // Plinth and steps.
    kit.near("limestone").walls(rect(0, 0, 14, 14), { from: -3, to: 0.6 });
    tier(5.7, 0.6, 7.2, 3);
    tier(4.3, 7.2, 13.4, 2);
    tier(3.3, 13.4, 19.4, 1);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        turret(x * 6.1, z * 6.1, 1.15, 0, 9);
        turret(x * 4.3, z * 4.3, 0.75, 7.2, 15.4);
        turret(x * 3.2, z * 3.2, 0.55, 13.4, 21.6);
      }
    // The great doors, one to each side.
    for (const f of sides(rect(0, 0, 11.4, 11.4))) {
      const s = f.long / 2;
      const hole = arch(0, 0, 2.6, 3, 5, 6);
      kit.near(bright).plate(
        [
          [-2.1, 0],
          [2.1, 0],
          [2.1, 4.4],
          [0, 6.6],
          [-2.1, 4.4],
        ],
        [hole.map(([a, b]): P2 => [a, Math.max(b, 0.05)])],
        f.at(s, 0.6, 0.55),
        [-f.out[2], 0, f.out[0]],
        [0, 1, 0],
        0.5,
      );
      pointed(kit, "warmWindow", f, s, 0.6, 2.7, 5, 0.2);
      for (const d of [-0.65, 0, 0.65])
        kit.near("lineDark").line([f.at(s + d, 0.6, 0.3), f.at(s + d, 4, 0.3)], 0.06);
      // Floodlights in the ground.
      for (const d of [-3.6, 3.6])
        slab(kit, "lampWarm", f, [s + d - 0.25, s + d + 0.25], [0.6, 0.85], 0.9);
    }
    // The shaft: eight sides, slit windows, rings.
    const shaft = circle(0, 0, 2.7, 8, Math.PI / 8);
    const top = circle(0, 0, 2.4, 8, Math.PI / 8);
    kit.both(bright).walls(shaft, { from: 19.4, to: 33, into: top });
    for (const y of [23.5, 28.5])
      kit.near(stone).walls(circle(0, 0, 2.9, 8, Math.PI / 8), { from: y, to: y + 0.35 });
    for (const f of sides(shaft)) {
      for (const y of [20.4, 25, 29.8]) pointed(kit, "leadedAmber", f, f.long / 2, y, 0.5, 2, 0.04);
      slab(kit, stone, f, [-0.18, 0.18], [19.4, 31.6], 0.12);
    }
    // Gallery.
    const gallery = circle(0, 0, 3.15, 8, Math.PI / 8);
    kit.both(stone).walls(shaft, { from: 32, to: 33.6, into: gallery });
    merlons(kit, bright, gallery, 33.6, 0.7);
    for (const [x, z] of gallery) turret(x * 0.96, z * 0.96, 0.28, 32.2, 34.6);
    // The iron cupola and the green dome.
    const lantern = circle(0, 0, 1.9, 8, Math.PI / 8);
    kit.both(bright).walls(lantern, { from: 33.6, to: 38.4 });
    for (const f of sides(lantern)) pointed(kit, "warmWindow", f, f.long / 2, 34.6, 0.85, 3);
    belt(kit, "floodCopper", lantern, 38.4, 0.5, 0.3, "both");
    kit.both("floodCopper").lathe(
      [0, 0, 0],
      [
        [38.9, 2.15],
        [40.2, 2.05],
        [41.6, 1.6],
        [42.7, 0.95],
        [43.3, 0.4],
      ],
      16,
    );
    for (const [x, z] of circle(0, 0, 1, 8, Math.PI / 8))
      kit.near("lineDark").line(
        [
          [x * 2.2, 38.9, z * 2.2],
          [x * 2.1, 40.2, z * 2.1],
          [x * 1.65, 41.6, z * 1.65],
          [x * 0.45, 43.3, z * 0.45],
        ],
        0.06,
      );
    kit.both("floodCopper").walls(circle(0, 0, 0.45, 8), { from: 43.3, to: 44.8 });
    kit
      .both("floodCopper")
      .walls(circle(0, 0, 0.6, 8), { from: 44.8, to: 46, into: circle(0, 0, 0.05, 8) });
    kit.near("lineDark").line(
      [
        [0, 46, 0],
        [0, 48, 0],
      ],
      0.08,
    );
  },
};

/* ---------------------------------------------------------------- Crossed tower */

const crossedTower: Model = {
  id: "crossed-tower",
  marks: [2],
  at: [323.6, 3.4, -979.5],
  bearing: 359,
  far: 1100,
  build(kit) {
    const H = 337;
    const hx = (y: number): number => 41.5 - (17 * y) / H;
    const hz = (y: number): number => 26 - (10.5 * y) / H;
    const at = (y: number, o = 0): P2[] => rect(0, 0, (hx(y) + o) * 2, (hz(y) + o) * 2);
    /** Belts where the braces cross the corners: the storeys grow lower as the tower grows slender. */
    const belts = [11, 85, 153, 217, 276, 326];
    const stops = [11, 85, 153, 217, 276, 326, H];
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1]!, stops[i]!];
      kit.both("curtainDark").walls(at(a), { from: a, to: b, into: at(b), top: false });
    }
    // The broad sides and the narrow ones: corner columns, braces, belts, mullions.
    for (const turn of [0, 1, 2, 3]) {
      const broad = turn % 2 === 0;
      const s = turn < 2 ? 1 : -1;
      const p = (u: number, y: number, o = 0.5): V3 =>
        broad ? [u * hx(y) * s, y, s * (hz(y) + o)] : [s * (hx(y) + o), y, -u * hz(y) * s];
      for (let i = 1; i < belts.length; i++) {
        const [a, b] = [belts[i - 1]!, belts[i]!];
        kit.both("steelDark").bar(p(-1, a), p(1, b), 1.3, 2.8);
        kit.both("steelDark").bar(p(1, a), p(-1, b), 1.3, 2.8);
      }
      for (const y of belts) kit.both("steelDark").bar(p(-1.02, y), p(1.02, y), 1.3, 2.6);
      kit.both("steelDark").bar(p(1, -3), p(1, H), 2, 2);
      const n = broad ? 6 : 4;
      for (let i = 1; i < n; i++) {
        const u = (i / n) * 2 - 1;
        kit.near("steelDark").bar(p(u, -3, 0.2), p(u, H, 0.2), 0.5, 0.5);
      }
      for (let i = 0; i < n * 3; i++) {
        const u = ((i + 0.5) / (n * 3)) * 2 - 1;
        kit.near("lineDark").line([p(u, 11, 0.12), p(u, H, 0.12)], 0.09, 6);
      }
    }
    // Black louvred floors.
    for (const [a, b] of [
      [58, 64],
      [150, 156],
      [327, 336],
    ] as const) {
      kit.both("black").walls(at(a, 0.15), { from: a, to: b, into: at(b, 0.15), top: false });
      for (let y = a + 1; y < b; y += 1.2) belt(kit, "steelDark", at(y, 0.15), y, 0.2, 0.25);
    }
    // The crown of white light, the roof.
    kit.both("lampWhite").walls(at(H, 0.9), { from: H - 0.4, to: H + 2.6, top: false });
    kit.both("black").walls(at(H + 2.6, 0.2), { from: H + 2.6, to: 344 });
    kit.near("steelDark").walls(rect(-3, 0, 24, 13), { from: 344, to: 348 });
    // The two antennas, white and red.
    for (const [x, z] of [
      [-15.8, 0.3],
      [15.6, -0.6],
    ] as const) {
      const heights = [344, 366, 385, 402, 418, 433, 446, 457];
      const radii = [2, 1.8, 1.45, 1.15, 0.9, 0.7, 0.5, 0.3];
      for (let i = 0; i < 7; i++)
        kit.both(i % 2 ? "floodOrangeRed" : "floodSteelWhite").walls(circle(x, z, radii[i]!, 8), {
          from: heights[i]!,
          to: heights[i + 1]!,
          into: circle(x, z, radii[i + 1]!, 8),
        });
      for (const y of [366, 402, 433])
        kit.near("steelWhite").walls(circle(x, z, 2.4, 8), { from: y, to: y + 0.5, bottom: true });
      kit
        .both("lineLampRed")
        .lamp([x, 458, z], 0.8)
        .lamp([x, 402, z + 2], 0.5);
    }
    // The lit lobby behind the feet of the columns.
    lobby(kit, "steelDark", at(0, -1), 9.5, 8.3);
    belt(kit, "floodStoneDim", at(9.5, 0), 9.6, 1.4, 0.2);
  },
};

/* ---------------------------------------------------------------- White tower */

/** From the map's metres to those of the white tower. */
const local = (list: readonly P2[]): P2[] => list.map(([x, z]) => [x - 180, z - 30]);

const whiteTower: Model = {
  id: "white-tower",
  marks: [3],
  at: [180, 3.7, 30],
  far: 800,
  build(kit) {
    /** A tier of the white front: windows between floodlit piers. */
    const tier = (poly: readonly P2[], from: number, to: number, stone: Stuff): void => {
      kit.both("decoWhite").walls(poly, { from, to, bay: 1.6 });
      piers(kit, stone, poly, [from, to], 3.3, 1.1, 0.45);
      piers(kit, stone, poly, [from, to], 13, 2, 0.6, "far");
      belt(kit, stone, poly, to - 1.4, 1.4, 0.8, "both");
      belt(kit, stone, poly, to - 4.6, 0.5, 0.6);
      for (const f of sides(poly)) {
        const n = Math.max(1, Math.round(f.long / 3.3));
        for (let i = 0; i <= n; i++) {
          const s = (f.long * i) / n;
          slab(kit, stone, f, [s - 0.25, s + 0.25], [to, to + (i % 3 ? 1.1 : 2.4)], 0.5);
        }
      }
    };
    const shop = (poly: readonly P2[]): void => {
      lobby(kit, "floodCream", poly, 6, 5);
      belt(kit, "floodCream", poly, 13.5, 0.8, 0.7);
    };
    // The north wing.
    const north = local([
      [216, -3.8],
      [217, -1.8],
      [208.3, 21.3],
      [149.5, 35.3],
      [148.4, -1.8],
    ]);
    shop(north);
    tier(north, 7, 70, "floodWhite");
    tier(
      local([
        [209, 0],
        [203, 18],
        [156, 29],
        [155, 2],
      ]),
      70,
      84,
      "floodWhite",
    );
    tier(rect(-1, -17, 22, 14), 84, 89.6, "floodCream");
    // The south wing on the river and its tower, turned to the bend of the river.
    const south = local([
      [182, 63.8],
      [173.8, 75.9],
      [150.9, 79.1],
      [150, 52],
      [195.9, 41],
      [196.8, 41.9],
      [188.9, 53.6],
      [172, 57],
    ]);
    shop(south);
    tier(south, 7, 59.4, "floodWhite");
    const [cx, cz] = [0.45, 25.3];
    const turn = Math.atan2(6.8, 10);
    const square = (r: number): P2[] => circle(cx, cz, r * Math.SQRT2, 4, turn + Math.PI / 4);
    tier(square(6.4), 56, 85, "floodWhite");
    // The clock stage.
    const clock = square(6.2);
    kit.both("floodWhite").walls(clock, { from: 85, to: 99 });
    belt(kit, "floodCream", clock, 85, 1, 0.9, "both");
    belt(kit, "floodCream", clock, 97.6, 1.4, 1, "both");
    merlons(kit, "floodWhite", clock, 99, 1);
    for (const f of sides(clock)) {
      const s = f.long / 2;
      const y = 91.4;
      const disc = (r: number, o: number): V3[] =>
        circle(0, 0, r, 24).map(([u, v]) => f.at(s + u, y + v, o));
      kit.both("black").facing(disc(5, 0.25), f.out);
      kit.both("lampWarm").facing(disc(4.3, 0.35), f.out);
      const mark = (a: number, from: number, to: number, w: number): void => {
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const p = (r: number, k: number): V3 => f.at(s + c * r - d * k, y + d * r + c * k, 0.5);
        kit.near("black").facing([p(from, -w), p(to, -w * 0.6), p(to, w * 0.6), p(from, w)], f.out);
      };
      for (let i = 0; i < 12; i++) mark((i / 12) * Math.PI * 2, 3.3, 4.1, 0.16);
      // Ten past ten.
      mark((Math.PI * 5) / 6, -0.6, 2.5, 0.28);
      mark(Math.PI / 6, -0.8, 3.7, 0.18);
      for (const d of [1, f.long - 1])
        slab(kit, "floodCream", f, [d - 0.8, d + 0.8], [86, 97.6], 0.8);
    }
    // The pierced crown: open arcades with light inside, ever smaller.
    const pinnacle = (x: number, z: number, y: number, high: number): void => {
      kit.both("floodWhite").walls(circle(x, z, 0.65, 4), { from: y, to: y + high * 0.45 });
      kit.both("floodWhite").walls(circle(x, z, 0.8, 4), {
        from: y + high * 0.45,
        to: y + high,
        into: circle(x, z, 0.05, 4),
      });
    };
    for (const [x, z] of square(5.8)) pinnacle(x, z, 99, 9);
    const arcade = (ring: readonly P2[], from: number, to: number): void => {
      kit.both("floodCream").walls(pyramidTo(ring, cx, cz, 0.55), { from, to });
      for (const f of sides(ring)) {
        const hole = arch(0, 0.6, f.long * 0.6, (to - from) * 0.6, (to - from) * 0.82, 5);
        const w = f.long / 2;
        const t = f.at(1, 0).map((v, i) => v - f.at(0, 0)[i]!) as unknown as V3;
        kit.near("floodWhite").plate(
          [
            [-w, 0],
            [w, 0],
            [w, to - from],
            [-w, to - from],
          ],
          [hole],
          f.at(w, from, -0.3),
          t,
          [0, 1, 0],
          0.6,
        );
      }
      piers(kit, "floodWhite", ring, [from, to], 30, 0.45, 0.25, "both");
      belt(kit, "floodCream", ring, to, 0.9, 0.6, "both");
    };
    arcade(square(4.6), 99, 111);
    for (const [x, z] of square(4.4)) pinnacle(x, z, 111.9, 6);
    arcade(circle(cx, cz, 3.8, 8, turn), 111.9, 120.5);
    for (const [x, z] of circle(cx, cz, 3.7, 8, turn)) pinnacle(x, z, 121.4, 3.2);
    arcade(circle(cx, cz, 2.3, 8, turn), 121.4, 126.5);
    kit.both("floodWhite").lathe(
      [cx, 0, cz],
      [
        [127.4, 2.2],
        [128.6, 1.8],
        [129.6, 0.9],
        [130.2, 0.35],
        [131.5, 0.3],
        [133.5, 0.04],
      ],
      12,
    );
    // The footbridge at the third floor, and the screen on the avenue below it.
    const bridge = side([13, -10.5], [13, 14.5]);
    for (const d of [-1.6, 1.6]) {
      const x = 13 + d;
      const f = side([x, -10.5], [x, 14.5], d < 0);
      slab(kit, "floodWhite", f, [0, f.long], [9.4, 10.3], 0.2);
      slab(kit, "floodWhite", f, [0, f.long], [13.2, 14], 0.2);
      for (let i = 0; i <= 8; i++)
        slab(
          kit,
          "floodCream",
          f,
          [(f.long * i) / 8 - 0.2, (f.long * i) / 8 + 0.2],
          [10.3, 13.2],
          0.2,
        );
    }
    kit.both("warmWindow").walls(rect(13, 2, 2.9, 25), { from: 10, to: 13.4, bottom: true });
    kit.both("floodCream").walls(rect(13, 2, 3.8, 25), { from: 14, to: 14.4 });
    kit.near("lineDark").line([bridge.at(0, 11.2, 1.7), bridge.at(25, 11.2, 1.7)], 0.08);
  },
};

/* ---------------------------------------------------------------- Gothic tower */

const eight = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);

const gothicTower: Model = {
  id: "gothic-tower",
  marks: [4],
  at: [273.7, 3.7, -42.6],
  bearing: 359,
  far: 800,
  build(kit) {
    const shaft = rect(0, 0, 29.6, 30.6);
    // Shaft: deep piers from the ground to their pinnacles.
    lobby(kit, "floodStoneMid", rect(1.5, 0, 26.6, 30), 7, 6);
    kit.both("deco").walls(shaft, { from: 8, to: 101, bay: 1.6 });
    piers(kit, "floodStoneDim", shaft, [8, 82], 5, 1.3, 0.8);
    piers(kit, "floodStoneMid", shaft, [82, 101], 5, 1.3, 0.8);
    piers(kit, "floodStoneDim", shaft, [8, 101], 10, 1.8, 0.8, "far");
    for (const f of sides(shaft)) {
      for (let i = 0; i < 6; i++) {
        const s = (f.long * (i + 0.5)) / 6;
        for (const d of [-0.8, 0.8])
          kit.near("lineDark").line([f.at(s + d, 8, 0.2), f.at(s + d, 92, 0.2)], 0.06, 3);
        pointed(kit, "floodStone", f, s, 93, 3.9, 8, 0.15);
        pointed(kit, "warmWindow", f, s, 93.4, 2.4, 6.2, 0.25);
      }
      for (let i = 0; i <= 6; i++) {
        const s = Math.min(f.long - 0.6, Math.max(0.6, (f.long * i) / 6));
        slab(kit, "floodStone", f, [s - 0.6, s + 0.6], [101, 104], 0.8);
        kit.near("floodStone").walls(circle(f.at(s, 0, 0.4)[0], f.at(s, 0, 0.4)[2], 0.7, 4), {
          from: 104,
          to: 108,
          into: circle(f.at(s, 0, 0.4)[0], f.at(s, 0, 0.4)[2], 0.05, 4),
        });
      }
    }
    belt(kit, "floodStoneMid", shaft, 100, 1.5, 1.1, "both");
    // The crown: an eight-sided tower inside eight buttresses that stand free.
    kit.both("floodStoneMid").walls(eight(12.6), { from: 101, to: 105 });
    kit.both("floodStone").walls(eight(8.4), { from: 105, to: 132 });
    for (const f of sides(eight(8.4))) {
      pointed(kit, "floodStoneDim", f, f.long / 2, 107, 4.6, 22, 0.1);
      pointed(kit, "warmWindow", f, f.long / 2, 108, 3.2, 20, 0.2);
      kit.near("lineDark").line([f.at(f.long / 2, 108, 0.3), f.at(f.long / 2, 126, 0.3)], 0.18);
      for (const y of [113, 119]) slab(kit, "floodStone", f, [1, f.long - 1], [y, y + 0.6], 0.4);
    }
    piers(kit, "floodStone", eight(8.4), [105, 133], 20, 0.55, 0.6, "both");
    for (const [x, z] of circle(0, 0, 1, 8, Math.PI / 8)) {
      const p = (r: number, y: number): V3 => [x * r, y, z * r];
      kit.both("floodStone").bar(p(13.6, 101), p(13.6, 122), 1.3, 1.3);
      kit.both("floodStone").walls(circle(x * 13.6, z * 13.6, 1.1, 4), {
        from: 122,
        to: 130,
        into: circle(x * 13.6, z * 13.6, 0.05, 4),
      });
      // The flying arch and the straight back over it.
      kit.both("floodStone").bar(p(13.4, 120.5), p(8.4, 128), 0.8, 0.9);
      kit
        .near("floodStone")
        .bars([p(13.2, 111), p(12.4, 116), p(10.8, 119.5), p(8.4, 121.5)], 0.7, 0.8);
    }
    // The top: a second small crown.
    kit.both("floodStoneMid").walls(eight(9), { from: 132, to: 133.2 });
    merlons(kit, "floodStone", eight(9), 133.2, 1.2);
    kit.both("floodStone").walls(eight(5.4), { from: 133.2, to: 138.6 });
    for (const f of sides(eight(5.4))) pointed(kit, "warmWindow", f, f.long / 2, 134, 1.6, 3.8);
    merlons(kit, "floodStone", eight(5.6), 138.6, 0.9);
    for (const [x, z] of eight(8.8))
      kit
        .near("floodStone")
        .walls(circle(x, z, 0.65, 4), { from: 133, to: 138.5, into: circle(x, z, 0.04, 4) });
    for (const [x, z] of eight(5.4))
      kit
        .both("floodStone")
        .walls(circle(x, z, 0.55, 4), { from: 138, to: 141.5, into: circle(x, z, 0.04, 4) });
    // The great portal on the avenue.
    const west = side([-14.8, -15.3], [-14.8, 15.3], true);
    const mid = west.long / 2;
    const t: V3 = [0, 0, 1];
    for (const [w, spring, top, o, stuff] of [
      [11.5, 11, 19, 1.5, "floodStoneMid"],
      [9, 10.2, 16.8, 1.05, "floodStone"],
      [6.8, 9.4, 14.6, 0.65, "floodStoneDim"],
    ] as const)
      kit
        .near(stuff)
        .plate(
          [
            [-7.5, 0],
            ...arch(0, 0, w, spring, top, 8).toReversed(),
            [7.5, 0],
            [7.5, 20.5],
            [-7.5, 20.5],
          ],
          [],
          west.at(mid, 0, o),
          t,
          [0, 1, 0],
          0.45,
        );
    pointed(kit, "leadedAmber", west, mid, 0, 6.8, 14.6, 0.25);
    for (const d of [-2.2, -1.1, 0, 1.1, 2.2])
      kit
        .near("lineDark")
        .line([west.at(mid + d, 0, 0.4), west.at(mid + d, 12.2 - Math.abs(d), 0.4)], 0.08);
    for (const y of [4.6, 9.4])
      slab(kit, "floodStoneMid", west, [mid - 3.4, mid + 3.4], [y, y + 0.35], 0.5);
    for (const d of [-7.5, 7.5])
      slab(kit, "floodStone", west, [mid + d - 0.7, mid + d + 0.7], [0, 23], 2.1);
    // The low annexes behind and beside.
    const annexes: readonly (readonly P2[])[] = [
      [
        [-15.4, -50.7],
        [74.9, -52.7],
        [75.6, -28.4],
        [-15, -28.6],
      ],
      [
        [15, -28.4],
        [75.6, -28.4],
        [77, 13.8],
        [15, 14.8],
      ],
    ];
    for (const poly of annexes) {
      lobby(kit, "floodStoneDim", poly, 5.5, 5);
      kit.both("deco").walls(poly, { from: 6, to: 20, bay: 1.6 });
      piers(kit, "limestone", poly, [6, 20], 5, 1, 0.4);
      belt(kit, "floodStoneDim", poly, 19.2, 1, 0.5, "both");
      merlons(kit, "floodStoneDim", poly, 20.2, 1);
    }
  },
};

/* ---------------------------------------------------------------- Beacon tower */

const beaconTower: Model = {
  id: "beacon-tower",
  marks: [14],
  at: [289.4, 3.5, -1085],
  bearing: 359,
  far: 800,
  build(kit) {
    lobby(kit, "floodStoneMid", rect(0, 0, 69, 31), 7.5, 5.6);
    /** A block with bays between piers, its edge lit at the top. */
    const block = (w: number, d: number, from: number, to: number, stone: Stuff, x = 0): void => {
      const poly = rect(x, 0, w, d);
      kit.both("deco").walls(poly, { from, to, bay: 1.6 });
      piers(kit, stone, poly, [from, to + 1], 4.8, 1.4, 0.55);
      piers(kit, stone, poly, [from, to + 1], 16, 2.2, 0.55, "far");
      belt(kit, "floodStone", poly, to - 0.6, 1.1, 0.7, "both");
      belt(kit, "floodStoneDim", poly, to - 4.4, 0.4, 0.3);
    };
    // Every setback is the same on both ends.
    block(69.4, 31.4, 8.6, 24, "floodStoneDim");
    for (const x of [-27, 27]) block(14, 28, 24, 56, "floodStoneDim", x);
    block(48, 29, 24, 68, "floodStoneDim");
    for (const x of [-22.5, 22.5]) block(9, 24, 56, 80, "floodStoneMid", x);
    block(40, 26, 68, 96, "floodStoneDim");
    for (const x of [-18, 18]) block(8, 22, 92, 107, "floodStoneMid", x);
    block(30, 23, 96, 120, "floodStoneMid");
    block(23, 19, 120, 134, "floodStoneMid");
    block(16, 14, 134, 146, "floodStone");
    for (const [w, d, y] of [
      [30, 23, 120.5],
      [23, 19, 134.5],
      [16, 14, 146.5],
    ] as const)
      for (const [x, z] of rect(0, 0, w - 1, d - 1))
        kit
          .both("floodStone")
          .walls(rect(x, z, 1.6, 1.6), { from: y, to: y + 3.2, into: rect(x, z, 0.3, 0.3) });
    // The beacon: a drum, the mast, the white lamp.
    kit.both("floodStone").walls(circle(0, 0, 4, 8, Math.PI / 8), { from: 146, to: 150 });
    kit.both("floodCopper").walls(circle(0, 0, 4, 8, Math.PI / 8), {
      from: 150,
      to: 153.5,
      into: circle(0, 0, 1.2, 8, Math.PI / 8),
    });
    kit
      .both("floodSteelWhite")
      .walls(circle(0, 0, 0.9, 8), { from: 153.5, to: 168, into: circle(0, 0, 0.4, 8) });
    for (const y of [157, 162])
      kit.near("steelWhite").walls(circle(0, 0, 1.5, 8), { from: y, to: y + 0.3, bottom: true });
    kit.both("lampWhite").walls(circle(0, 0, 1.3, 8), { from: 168, to: 170.6, bottom: true });
    kit.both("lineLamp").lamp([0, 172, 0], 1.4);
  },
};

/* ---------------------------------------------------------------- Four lanterns */

const fourLanterns: Model = {
  id: "four-lanterns",
  marks: [20],
  at: [163, 3.6, -1066],
  bearing: 359,
  far: 800,
  build(kit) {
    // Eight floors of shops on the avenue.
    const front = rect(30.4, -0.5, 49, 65.5);
    lobby(kit, "floodStoneMid", front, 9, 6.6);
    kit.both("deco").walls(front, { from: 10, to: 37, bay: 1.65 });
    piers(kit, "floodStoneDim", front, [10, 37], 6.6, 1.6, 0.5);
    for (const y of [19, 33]) belt(kit, "floodStoneMid", front, y, 0.9, 0.6);
    belt(kit, "floodStone", front, 36, 1.4, 0.9, "both");
    // Tall arched windows over the doors, on the avenue.
    const avenue = side([54.9, -33.2], [54.9, 32.2]);
    for (let i = 0; i < 5; i++) {
      const s = (avenue.long * (i + 0.5)) / 5;
      pointed(kit, "floodStone", avenue, s, 20.5, 7.6, 12, 0.6);
      pointed(kit, "warmWindow", avenue, s, 21, 6.2, 10.8, 0.65);
      for (const d of [-1.5, 0, 1.5])
        kit.near("lineDark").line([avenue.at(s + d, 21, 0.75), avenue.at(s + d, 29, 0.75)], 0.08);
    }
    // The wide low block behind.
    const back = rect(-84, -0.5, 153, 63);
    lobby(kit, "floodStoneDim", back, 6, 9);
    kit.both("deco").walls(back, { from: 7, to: 20, bay: 1.8 });
    belt(kit, "limestone", back, 19, 1.2, 0.5, "both");
    // The tower.
    const tier = (w: number, d: number, from: number, to: number): void => {
      const poly = rect(12.5, -0.5, w, d);
      kit.both("curtainBlue").walls(poly, { from, to, bay: 1.5 });
      piers(kit, "limestone", poly, [from, to], 6.3, 1.5, 0.45);
      // Lit stone at the corners.
      for (const f of sides(poly))
        for (const s of [1.3, f.long - 1.3])
          slab(kit, "floodStoneDim", f, [s - 1.3, s + 1.3], [from, to], 0.7, "both");
      belt(kit, "floodStone", poly, to - 1.2, 1.4, 0.9, "both");
      for (let y = from + 29; y < to - 10; y += 29) belt(kit, "limestone", poly, y, 1, 0.6);
    };
    tier(38, 65, 37, 176);
    tier(35, 58, 176, 210);
    tier(30, 50, 210, 232);
    kit.both("deco").walls(rect(12.5, -0.5, 20, 32), { from: 232, to: 242 });
    belt(kit, "floodStone", rect(12.5, -0.5, 20, 32), 241, 1.2, 0.6, "both");
    // The four lanterns.
    for (const dx of [-10.5, 10.5])
      for (const dz of [-20.5, 20.5]) {
        const [x, z] = [12.5 + dx, -0.5 + dz];
        const room = rect(x, z, 9.6, 9.6);
        kit.both("floodCream").walls(room, { from: 232, to: 236 });
        kit.both("lampWarm").walls(rect(x, z, 7.6, 7.6), { from: 236, to: 249, top: false });
        piers(kit, "floodCream", rect(x, z, 8.2, 8.2), [236, 249], 2.7, 0.65, 0.3);
        piers(kit, "floodCream", rect(x, z, 8.2, 8.2), [236, 249], 9, 0.9, 0.3, "far");
        belt(kit, "floodCream", room, 242, 0.6, 0.1);
        belt(kit, "floodCream", room, 249, 1.6, 0.4, "both");
        const roof = rect(x, z, 9.6, 9.6);
        kit.both("floodCopper").walls(roof, { from: 250.6, to: 263, into: pyramidTo(roof, x, z) });
        for (const [a, b] of roof)
          kit
            .near("floodStone")
            .walls(rect(a, b, 1, 1), { from: 249, to: 255, into: rect(a, b, 0.1, 0.1) });
        kit.both("lineLampWarm").lamp([x, 264.5, z], 0.7);
      }
  },
};

export const NORTH: readonly Model[] = [
  waterTower,
  crossedTower,
  whiteTower,
  gothicTower,
  beaconTower,
  fourLanterns,
];
