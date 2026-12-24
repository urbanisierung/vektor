/** What stands on roofs, by the roof's size and by seed. Placed in metres along the roof's longest side. */
import { CityThing } from "@vektor/engine";
import { areaOf, chance, extent, longestSide, Shape } from "./pitch";
import { Building, UNIT } from "./tile";

export interface Thing {
  kind: number;
  /** Outlines like a building's, several for legs. */
  rings: number[][];
  /** Decimetres above the sea. */
  low: number;
  high: number;
  shape: number;
  roofHeight: number;
  /** Its middle, in points. */
  mid: readonly [number, number];
  /** No roof: it is covered. */
  open?: boolean;
  /** Town things (`CityThing` from 18 on): their colour, RGB565. */
  colour?: number;
  /** Seen from as far as a stair head on a roof, not only from close by. */
  far?: boolean;
}

export interface Site {
  kind: number;
  /** The outline and its courtyards. */
  rings: number[][];
  /** The building's top in decimetres above the sea, and in metres above the ground. */
  top: number;
  above: number;
  seed: number;
  /** Of a pitched roof: its middle, way and half its length, in points. */
  ridge: { x: number; z: number; ux: number; uz: number; half: number } | null;
  /** Edges against a neighbour: ax, az, bx, bz. */
  party: number[][];
  /** Outlines of what stands higher, asked for when something is to be placed. */
  blockers: () => number[][][];
}

/** u0, v0, u1, v1. */
type Box = [number, number, number, number];

const boxAt = (u: number, v: number, w: number, d: number): Box => [
  u - w / 2,
  v - d / 2,
  u + w / 2,
  v + d / 2,
];

/** Whether a segment passes through the inside of a box. */
function crosses(ax: number, az: number, bx: number, bz: number, [u0, v0, u1, v1]: Box): boolean {
  let from = 0;
  let to = 1;
  const within = (at: number, step: number, low: number, high: number) => {
    if (!step) return at > low && at < high;
    const a = (low - at) / step;
    const b = (high - at) / step;
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
    return true;
  };
  return within(ax, bx - ax, u0, u1) && within(az, bz - az, v0, v1) && from < to;
}

function edgeIn(rings: number[][], box: Box): boolean {
  for (const r of rings)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if (crosses(r[j]!, r[j + 1]!, r[i]!, r[i + 1]!, box)) return true;
  return false;
}

function inside(rings: number[][], u: number, v: number): boolean {
  let odd = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if (r[i + 1]! > v !== r[j + 1]! > v) {
        const t = (v - r[i + 1]!) / (r[j + 1]! - r[i + 1]!);
        if (u < r[i]! + t * (r[j]! - r[i]!)) odd = !odd;
      }
  return odd;
}

/** How far inside the outline everything lies, with room for rounding. */
const EDGE = 1.1;

export function furnish(site: Site): Thing[] {
  const { kind, top, above, ridge } = site;
  const things: Thing[] = [];
  const house = kind === Building.house;
  if (house ? !ridge : ridge) return things;
  const [nx, nz] = longestSide(site.rings[0]!);
  const [ux, uz] = [-nz, nx];
  const local = (ring: readonly number[]) => {
    const out: number[] = [];
    for (let i = 0; i < ring.length; i += 2)
      out.push(
        (ring[i]! * ux + ring[i + 1]! * uz) / UNIT,
        (ring[i + 1]! * ux - ring[i]! * uz) / UNIT,
      );
    return out;
  };
  const roof = site.rings.map(local);
  let higher: { rings: number[][]; box: Box }[] | undefined;
  const around = () =>
    site.blockers().map((b) => {
      const rings = b.map(local);
      const [a0, a1] = extent(rings[0]!, 1, 0);
      const [b0, b1] = extent(rings[0]!, 0, 1);
      return { rings, box: [a0, b0, a1, b1] as Box };
    });
  const [u0, u1] = extent(roof[0]!, 1, 0);
  const [v0, v1] = extent(roof[0]!, 0, 1);
  const area = site.rings.reduce((s, r) => s + areaOf(r), 0) / 2 / UNIT / UNIT;
  const [L, W] = [u1 - u0, v1 - v0];

  let drawn = 0;
  const random = () => chance(site.seed, drawn++ + 7);
  const between = (a: number, b: number) => a + (b - a) * random();
  const taken: Box[] = [];
  function free(box: Box, margin = EDGE, but?: Box): boolean {
    const wide: Box = [box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin];
    const [u, v] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
    if (!inside(roof, u, v) || edgeIn(roof, wide)) return false;
    for (const t of taken)
      if (t !== but && box[0] < t[2] && t[0] < box[2] && box[1] < t[3] && t[1] < box[3])
        return false;
    for (const { rings, box: b } of (higher ??= around()))
      if (box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3])
        if (inside(rings, u, v) || edgeIn(rings, box)) return false;
    return true;
  }
  /** A free place for a box of w by d, or null. */
  function find(w: number, d: number, tries = 8, margin = EDGE): Box | null {
    const [w2, d2] = [w / 2 + margin, d / 2 + margin];
    if (w2 * 2 > L || d2 * 2 > W) return null;
    for (let i = 0; i < tries; i++) {
      const box = boxAt(between(u0 + w2, u1 - w2), between(v0 + d2, v1 - d2), w, d);
      if (free(box, margin)) return box;
    }
    return null;
  }
  const point = (u: number, v: number): [number, number] => [
    Math.round((u * ux - v * uz) * UNIT),
    Math.round((u * uz + v * ux) * UNIT),
  ];
  /** Adds a thing over `corners` in u and v, `from` and `to` in metres above the roof. */
  function add(
    of: number,
    corners: [number, number][][],
    from: number,
    to: number,
    middle: [number, number],
    more: Partial<Thing> = {},
  ): void {
    things.push({
      kind: of,
      rings: corners.map((ring) => ring.flatMap(([u, v]) => point(u, v))),
      low: Math.min(32767, top + Math.round(from * 10)),
      high: Math.min(32767, top + Math.round(to * 10)),
      shape: Shape.flat,
      roofHeight: 0,
      mid: point(...middle),
      ...more,
    });
  }
  const corners = ([a, b, c, d]: Box): [number, number][] => [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ];
  const middle = (b: Box): [number, number] => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  function block(of: number, box: Box, from: number, to: number, more?: Partial<Thing>): void {
    taken.push(box);
    add(of, [corners(box)], from, to, middle(box), more);
  }

  if (house) {
    const along = (random() < 0.5 ? -0.6 : 0.6) * ridge!.half;
    const beside = (random() < 0.5 ? -0.6 : 0.6) * UNIT;
    const x = ridge!.x + ridge!.ux * along - ridge!.uz * beside;
    const z = ridge!.z + ridge!.uz * along + ridge!.ux * beside;
    const [u, v] = local([x, z]) as [number, number];
    const box = boxAt(u, v, 0.9, 0.6);
    if (free(box)) block(CityThing.chimney, box, -1, 0.9);
    return things;
  }

  const towering = kind === Building.tower || kind === Building.glass;
  if (towering && above > 60 && chance(site.seed, 2) < 0.03) {
    const square = find(16, 16, 40, 0);
    if (square) {
      taken.push(square);
      const [u, v] = middle(square);
      add(CityThing.helipad, [corners(boxAt(u, v, 14, 14))], 0, 0.3, [u, v]);
    }
  }

  let bulkhead: Box | null = null;
  let room = 2.6; // the height of the one a tank can stand on
  const stairs =
    kind === Building.row ||
    kind === Building.masonry ||
    kind === Building.stone ||
    kind === Building.civic ||
    kind === Building.tower;
  if (stairs && area > 60 && above > 8 && random() < 0.96) {
    if (area > 500 && above > 35) {
      const w = Math.max(4, Math.min(20, L / 4));
      const d = Math.max(3, Math.min(12, W * 0.4));
      const height = between(3.5, 6);
      for (let i = 0; i < 8 && !bulkhead; i++) {
        const side = random() < 0.5 ? -1 : 1;
        const box = boxAt(
          (u0 + u1) / 2 + side * between(0.1, 0.25) * L,
          (v0 + v1) / 2 + between(-0.1, 0.1) * W,
          w,
          d,
        );
        if (free(box)) bulkhead = box;
      }
      bulkhead ??= find(w, d);
      if (bulkhead) block(CityThing.bulkhead, bulkhead, 0, (room = height));
    }
    if (!bulkhead) {
      const box = find(4.5, 3) ?? find(3, 4.5);
      if (box) {
        const skillion = random() < 0.3;
        block(
          CityThing.bulkhead,
          box,
          0,
          2.6,
          skillion ? { shape: Shape.skillion, roofHeight: 6 } : undefined,
        );
        if (!skillion) bulkhead = box;
      }
    }
  }

  const old = kind === Building.masonry || kind === Building.stone || kind === Building.tower;
  if (old && above >= 18 && above <= 110 && area > 180 && chance(site.seed, 3) < 0.55) {
    const tanks = random() < 0.2 ? 2 : 1;
    for (let n = 0; n < tanks; n++) {
      const r = between(1.5, 2.1);
      let box: Box | null = null;
      let base = 0;
      let lift = between(2.5, 5);
      if (bulkhead && n === 0 && random() < 0.4) {
        const over = boxAt(...middle(bulkhead), r * 2, r * 2);
        if (free(over, EDGE, bulkhead)) [box, base, lift] = [over, room, 0.8];
      }
      box ??= find(r * 2, r * 2, 12);
      if (!box) continue;
      taken.push(box);
      const [u, v] = middle(box);
      const round = Array.from({ length: 10 }, (_, i): [number, number] => [
        u + r * Math.cos((i * Math.PI) / 5),
        v + r * Math.sin((i * Math.PI) / 5),
      ]);
      const from = base + lift;
      add(CityThing.tank, [round], from, from + between(3.5, 4.5), [u, v], {
        shape: Shape.pyramidal,
        roofHeight: 10,
      });
      add(CityThing.iron, [corners(boxAt(u, v, r * 1.6, r * 1.6))], from - 0.3, from, [u, v]);
      const legs = [-1, 1].flatMap((a) =>
        [-1, 1].map((b) =>
          [0, 1, 2].map((i): [number, number] => [
            u + a * r * 0.6 + 0.144 * Math.cos((i * Math.PI * 2) / 3),
            v + b * r * 0.6 + 0.144 * Math.sin((i * Math.PI * 2) / 3),
          ]),
        ),
      );
      add(CityThing.iron, legs, base, from - 0.3, [u, v], { open: true });
    }
  }

  if (kind === Building.row) {
    let count = 0;
    for (const edge of site.party) {
      if (count === 2) break;
      if (random() >= 0.8) continue;
      const [au, av, bu, bv] = local(edge) as [number, number, number, number];
      const length = Math.hypot(bu - au, bv - av);
      if (length < 3) continue;
      // Inwards from an outline's edge.
      const [iu, iv] = [-(bv - av) / length, (bu - au) / length];
      const alongU = Math.abs(bu - au) > Math.abs(bv - av);
      let box: Box | null = null;
      for (let i = 0; i < 4 && !box; i++) {
        const t = between(0.15, 0.85);
        const at = boxAt(
          au + (bu - au) * t + iu * (EDGE + 0.5),
          av + (bv - av) * t + iv * (EDGE + 0.5),
          alongU ? 0.9 : 0.6,
          alongU ? 0.6 : 0.9,
        );
        if (free(at)) box = at;
      }
      if (!box) continue;
      block(CityThing.chimney, box, 0, 1.4);
      count++;
    }
  }

  if ((towering || kind === Building.shed) && area > 800 && random() < 0.8) {
    for (let n = area > 2000 ? 2 : 1; n > 0; n--) {
      const box = find(7, 4) ?? find(4, 7);
      if (box) block(CityThing.unit, box, 0, 3.5);
    }
  }

  let first: Box | null = null;
  let left = random() < 0.25 ? 0 : Math.max(1, Math.min(5, Math.round(area / 260)));
  const [w, d, height] = [between(1.2, 3), between(1.2, 3), between(1, 2)];
  for (let row = 0; row < 4 && left > 0; row++) {
    const start = find(w, d, 6);
    if (!start) continue;
    for (let i = 0; i < 4 && left > 0; i++, left--) {
      const u = start[0] + i * (w + 0.8);
      const box: Box = [u, start[1], u + w, start[3]];
      if (i && !free(box)) break;
      block(CityThing.unit, box, 0, height);
      first ??= box;
    }
  }
  if (first && random() < 0.5) {
    const length = between(4, 14);
    const v = (first[1] + first[3]) / 2;
    for (const side of [1, -1]) {
      const u = side > 0 ? first[2] : first[0] - length;
      const box: Box = [u, v - 0.35, u + length, v + 0.35];
      if (!free(box)) continue;
      block(CityThing.duct, box, 0, 0.7);
      break;
    }
  }

  const skylight = { shape: Shape.gabled, roofHeight: 3 };
  const low = (kind === Building.row || kind === Building.masonry) && above < 25;
  if (low && random() < 0.35) {
    for (let n = random() < 0.3 ? 2 : 1; n > 0; n--) {
      const box = find(2.4, 1.2);
      if (box) block(CityThing.skylight, box, 0, 0.5, skylight);
    }
  } else if (kind === Building.shed && random() < 0.6) {
    let count = 0;
    for (let v = v0 + 3; v < v1 - 2 && count < 16; v += 7)
      for (let u = u0 + 3; u < u1 - 2 && count < 16; u += 5) {
        const box = boxAt(u, v, 1.2, 2.4);
        if (!free(box)) continue;
        block(CityThing.skylight, box, 0, 0.5, skylight);
        count++;
      }
  }

  const green = kind === Building.tower || kind === Building.stone || kind === Building.masonry;
  if (green && area > 150 && chance(site.seed, 4) < 0.12) {
    let count = Math.round(between(3, 8));
    const ring = roof[0]!;
    for (let i = 0; i < ring.length && count > 0; i += 2) {
      const j = (i + 2) % ring.length;
      const [au, av, bu, bv] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
      const length = Math.hypot(bu - au, bv - av);
      const [iu, iv] = [-(bv - av) / length, (bu - au) / length];
      const alongU = Math.abs(bu - au) > Math.abs(bv - av);
      for (let s = 3; s < length - 3 && count > 0; s += 3.6) {
        const box = boxAt(
          au + ((bu - au) * s) / length + iu * (EDGE + 0.55),
          av + ((bv - av) * s) / length + iv * (EDGE + 0.55),
          alongU ? 3 : 1,
          alongU ? 1 : 3,
        );
        if (!free(box)) continue;
        block(CityThing.planter, box, 0, 0.6);
        count--;
      }
    }
  }
  return things;
}
