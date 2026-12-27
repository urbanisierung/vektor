/**
 * A road that runs through a gallery under a terrace: closed at first, open to one side between pillars further on, lit from its ceiling. All of it is
 * moulded along the road's own data. The sim keeps the road dry in there: `roof` in crates/formula/src/track.rs, the same metres.
 */
import { addLight, type Engine, isLean, LightKind, type MaterialId } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import type { V3 } from "@vektor/shell/shape";
import type { Ground } from "../part";
import { builtIn } from "../land/walks";
import { SURFACES } from "../surfaces";
import { cast, glow, Kit, paint, type Piece, STEEL, type Stuff } from "../venue/kit";
import { sign, type Side, type Spot, wallAt } from "../venue/plan";
import { sinkAt } from "./lay";

export interface Tunnel {
  /** Metres along the road from mouth to mouth. */
  readonly from: number;
  readonly to: number;
  /** From here on the side to the sea stands open between pillars. */
  readonly open: number;
  readonly sea: Side;
}

/** Metres over the road: ceiling, terrace, and how far the inner faces stand behind the barriers. */
export const CEILING = 5.7;
export const DECK = 7.1;
const BEHIND = 0.55;
const THICK = 1.3;
/** From rib to rib; every second one has a pillar. */
const RIB = 5;
/** The terrace goes on over the land to there, metres from the middle of the road. */
const TERRACE = 33;

const INNER = cast([0.55, 0.54, 0.5]);
/** The lower wall is enamelled, or the light would be lost in there. */
const PANELS = paint([0.62, 0.62, 0.58], 0.32);
const BAND = paint([0.5, 0.045, 0.03], 0.4);
const CEIL = cast([0.36, 0.355, 0.34]);
const STONE = cast([0.72, 0.63, 0.49]);
const COPING = cast([0.8, 0.75, 0.65]);
const PAVING = cast([0.62, 0.55, 0.46]);
const LAMP = glow([15, 12.6, 9.2]);
const SOS: Stuff = glow([0.4, 3.4, 1.1]);

type Place = readonly [s: number, d: number];
export interface Gallery {
  readonly tunnel: Tunnel;
  /** Rows across the road, from mouth to mouth. */
  readonly rows: readonly number[];
  /** x, y, z of a place `up` metres over the road's own height there. */
  at(place: Place, up: number): V3;
  /** From the middle of the road to the inner face on the side of the sea, and on the other. */
  sea(s: number): number;
  hill(s: number): number;
}

export function planTunnel(road: Road, tunnel: Tunnel): Gallery {
  const count = Math.round((tunnel.to - tunnel.from) / RIB);
  const step = (tunnel.to - tunnel.from) / count;
  const other: Side = tunnel.sea === "left" ? "right" : "left";
  return {
    tunnel,
    rows: Array.from({ length: count + 1 }, (_, i) => tunnel.from + i * step),
    at([s, d], up) {
      // Level across: a ceiling does not lean with the road.
      const found = road.at([s, d, s, 0]);
      return [found[0]!, found[9]! + up, found[2]!];
    },
    sea: (s) => sign(tunnel.sea) * (wallAt(road, s, tunnel.sea) + BEHIND),
    hill: (s) => sign(other) * (wallAt(road, s, other) + BEHIND),
  };
}

/** Takes the land out of it, and lays it under the terrace. */
export function carveTunnel({ rows, at, sea, hill }: Gallery, ground: Ground): void {
  const places: V3[] = [];
  for (let i = 1; i < rows.length; i++)
    for (const t of [0, 0.5]) {
      const s = rows[i - 1]! + (rows[i]! - rows[i - 1]!) * t;
      const [a, b] = [sea(s), hill(s)];
      const out = Math.sign(b);
      for (let d = Math.min(a, b) - 2; d <= Math.max(a, b) + 2; d += 1.5)
        places.push(at([s, d], -0.35));
      for (let d = Math.abs(b) + 2; d < TERRACE - 3; d += 1.5) {
        // Close behind the wall it lies low, or its slope would come through it.
        places.push(at([s, out * d], d < Math.abs(b) + 7 ? 0 : DECK - 0.4));
      }
    }
  const { walks, solid } = builtIn(ground);
  const spots: Spot[] = [];
  const toSea = -Math.sign(hill(rows[0]!));
  for (let s = rows[0]! + 1; s < rows[rows.length - 1]! - 1; s += 0.8) {
    const outer = sea(s) + toSea * THICK;
    const [p, q] = [at([s, outer - toSea * 0.55], DECK), at([s, outer], DECK)];
    spots.push({ x: p[0], y: p[1], z: p[2], yaw: Math.atan2(p[0] - q[0], p[2] - q[2]) });
    for (let d = 0; d < TERRACE + Math.abs(outer); d += 2) {
      const [x, y, z] = at([s, outer - toSea * d], DECK);
      if (Math.round(s) % 2) solid.push([x, z, y]);
    }
  }
  walks.push({ spots, crowd: 0.4 });
  for (let round = 0, found = true; found && round < 6; round++) {
    found = false;
    for (const [x, y, z] of places) if (sinkAt(ground, x, y, z)) found = true;
  }
}

export function buildTunnel(gallery: Gallery, lean: boolean): Piece[] {
  const kit = new Kit(lean);
  const { tunnel, rows, at, sea, hill } = gallery;
  const last = rows.length - 1;
  const open = (i: number): boolean => rows[i]! >= tunnel.open - 0.1;
  const toSea = sign(tunnel.sea);
  const across = (s: number): V3 => {
    const [a, b] = [at([s, 0], 0), at([s, toSea], 0)];
    return [b[0] - a[0], 0, b[2] - a[2]];
  };
  const minus = (v: V3): V3 => [-v[0], 0, -v[2]];
  /** A strip between two lines over the rows from a to b. */
  const strip = (
    stuff: Stuff,
    [a, b]: readonly [number, number],
    p: (s: number) => V3,
    q: (s: number) => V3,
    out: (s: number) => V3,
  ): void => {
    const shape = kit.of(stuff);
    for (let i = a; i < b; i++) {
      const [s, t] = [rows[i]!, rows[i + 1]!];
      shape.facing([p(s), p(t), q(t), q(s)], out((s + t) / 2));
    }
  };
  const first = Math.max(
    0,
    rows.findIndex((_, i) => open(i)),
  );
  const all = [0, last] as const;
  const up = (): V3 => [0, 1, 0];
  const down = (): V3 => [0, -1, 0];
  const outer = (s: number): number => sea(s) + toSea * THICK;
  const terrace = (s: number): number => -toSea * Math.max(TERRACE, Math.abs(hill(s)) + 4);

  // Ceiling and ribs.
  strip(
    CEIL,
    all,
    (s) => at([s, outer(s)], CEILING),
    (s) => at([s, hill(s)], CEILING),
    down,
  );
  for (let i = 0; i <= last; i += lean ? 2 : 1) {
    const s = rows[i]!;
    const mouth = i === 0 || i === last;
    kit
      .of(CEIL)
      .bar(
        at([s, outer(s)], CEILING - 0.2),
        at([s, hill(s)], CEILING - 0.2),
        mouth ? 0.9 : 0.5,
        0.42,
        mouth,
      );
  }
  // The wall to the hill, all along; the one to the sea until it opens.
  for (const [side, span] of [
    [hill, all],
    [sea, [0, first]],
  ] as const) {
    if (span[0] === span[1]) continue;
    const into = side === hill ? across : (s: number) => minus(across(s));
    const face = (y: number) => (s: number) => at([s, side(s)], y);
    strip(PANELS, span, face(-0.6), face(2.7), into);
    strip(BAND, span, face(2.7), face(2.95), into);
    strip(INNER, span, face(2.95), face(CEILING), into);
  }
  // Pillars, a beam over them.
  for (let i = first; i <= last; i++) {
    if ((last - i) % 2) continue;
    const s = rows[i]!;
    const middle = sea(s) + (toSea * THICK) / 2;
    const foot = at([s, middle], -1.2);
    kit.of(STONE).bar(foot, at([s, middle], CEILING), 1.1, 1.1);
    if (!lean)
      kit
        .of(COPING)
        .bar(at([s, middle], CEILING - 0.75), at([s, middle], CEILING - 0.35), 1.45, 1.45, true);
  }
  // From outside: the beam or the wall, a coping, the balustrade.
  const wall = (y: number) => (s: number) => at([s, outer(s)], y);
  strip(STONE, [0, first], wall(-9), wall(DECK), across);
  strip(STONE, [first, last], wall(CEILING), wall(DECK), across);
  strip(STONE, [first, last], wall(-9), wall(-0.2), across);
  strip(COPING, [first, last], wall(-0.2), (s) => at([s, sea(s)], -0.2), up);
  const lip = (y: number, off: number) => (s: number) => at([s, outer(s) + toSea * off], y);
  strip(COPING, all, lip(DECK - 0.5, 0.35), lip(DECK, 0.35), across);
  strip(COPING, all, lip(DECK - 0.5, 0.35), lip(DECK - 0.5, 0), down);
  strip(COPING, all, lip(DECK, 0.35), lip(DECK, -0.5), up);
  // Blind arches would be hidden by trees: pilasters are enough.
  for (let i = 0; i < first; i += 2) {
    const s = rows[i]!;
    kit
      .of(COPING)
      .bar(
        at([s, outer(s) + toSea * 0.12], -9),
        at([s, outer(s) + toSea * 0.12], DECK - 0.5),
        0.9,
        0.5,
      );
  }
  strip(
    PAVING,
    all,
    (s) => at([s, outer(s) - toSea * 0.5], DECK),
    (s) => at([s, terrace(s)], DECK),
    up,
  );
  const rail = kit.of(COPING);
  for (let i = 0; i < last; i++) {
    const [s, t] = [rows[i]!, rows[i + 1]!];
    rail.bar(lip(DECK + 1, 0)(s), lip(DECK + 1, 0)(t), 0.34, 0.16);
    rail.bar(lip(DECK + 0.1, 0)(s), lip(DECK + 0.1, 0)(t), 0.34, 0.2);
    rail.bar(lip(DECK, 0)(s), lip(DECK + 1.1, 0)(s), 0.42, 0.42);
    const posts = lean ? 5 : 11;
    for (let k = 1; k < posts; k++) {
      const u = s + ((t - s) * k) / posts;
      rail.bar(lip(DECK + 0.15, 0)(u), lip(DECK + 0.95, 0)(u), 0.17);
    }
  }
  // The mouths: a face over the road, with a coping, and a wall into the hill.
  for (const i of [0, last]) {
    const s = rows[i]!;
    const way = i === 0 ? -1 : 1;
    const [a, b] = [at([s, 0], 0), at([s + way, 0], 0)];
    const out: V3 = [b[0] - a[0], 0, b[2] - a[2]];
    const off = (d: number, y: number, more = 0): V3 => at([s + way * (0.46 + more), d], y);
    const face = kit.of(STONE);
    face.facing(
      [
        off(outer(s), CEILING - 0.45),
        off(terrace(s), CEILING - 0.45),
        off(terrace(s), DECK),
        off(outer(s), DECK),
      ],
      out,
    );
    face.facing(
      [
        off(hill(s), -1),
        off(terrace(s), -1),
        off(terrace(s), CEILING - 0.45),
        off(hill(s), CEILING - 0.45),
      ],
      out,
    );
    if (i === 0 || first === last)
      face.facing(
        [
          off(outer(s), -1),
          off(sea(s), -1),
          off(sea(s), CEILING - 0.45),
          off(outer(s), CEILING - 0.45),
        ],
        out,
      );
    const coping = kit.of(COPING);
    coping.bar(
      off(outer(s) + toSea * 0.3, DECK - 0.2),
      off(terrace(s), DECK - 0.2),
      0.7,
      0.5,
      true,
    );
    // Voussoirs drawn as a frame around the opening.
    coping.bar(off(sea(s), CEILING - 0.2, 0.1), off(hill(s), CEILING - 0.2, 0.1), 0.35, 0.6, true);
    coping.bar(off(hill(s), -0.5, 0.1), off(hill(s), CEILING, 0.1), 0.6, 0.35);
    rail.bar(off(outer(s), DECK + 1), off(terrace(s), DECK + 1), 0.34, 0.16);
    const long = Math.abs(terrace(s) - outer(s));
    const posts = Math.round(long / (lean ? 1.2 : 0.55));
    for (let k = 0; k <= posts; k++) {
      const d = outer(s) + ((terrace(s) - outer(s)) * k) / posts;
      rail.bar(off(d, DECK), off(d, DECK + 0.95), k % 10 ? 0.17 : 0.4);
    }
  }
  // Two rows of lamps, a cable tray, exits and telephones.
  for (let i = 0; i < last; i++) {
    const s = (rows[i]! + rows[i + 1]!) / 2;
    if (!lean || i % 2 === 0)
      for (const d of [-3.4, 3.4]) {
        const long = lean ? 2.6 : 1.3;
        const [a, b] = [at([s - long, d], CEILING - 0.12), at([s + long, d], CEILING - 0.12)];
        kit.of(LAMP).bar(a, b, 0.34, 0.12, true);
        if (!lean)
          kit
            .of(STEEL)
            .bar(at([s - long, d], CEILING - 0.03), at([s + long, d], CEILING - 0.03), 0.5, 0.08);
      }
    if (i % 12 === 5) {
      const d = hill(s) + toSea * 0.06;
      kit.of(SOS).bar(at([s - 0.4, d], 3.4), at([s + 0.4, d], 3.4), 0.06, 0.42, true);
      kit
        .of(paint([0.2, 0.22, 0.23], 0.5))
        .bar(at([s - 0.55, d], 1.1), at([s + 0.55, d], 1.1), 0.06, 2.2, true);
    }
  }
  if (!lean) {
    const tray = kit.of(STEEL);
    for (let i = 0; i < last; i++) {
      const line = (s: number): V3 => at([s, hill(s) + toSea * 0.3], CEILING - 0.6);
      tray.bar(line(rows[i]!), line(rows[i + 1]!), 0.4, 0.1);
    }
  }
  return kit.pieces();
}

/** Under each fourth pair of lamps a real one: warm, by day and night, and only as far as the walls. */
export function lampsIn({ rows, at }: Gallery): V3[] {
  const out: V3[] = [];
  for (let i = 1; i < rows.length - 1; i += 3) out.push(at([rows[i]!, 0], CEILING - 0.7));
  return out;
}

export function createTunnel(engine: Engine, gallery: Gallery): void {
  const lean = isLean(engine.context.quality.tier);
  const transforms = engine.createTransforms(1);
  transforms.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const instances = new Uint32Array([0]);
  for (const { stuff, ...mesh } of buildTunnel(gallery, lean)) {
    const { surface, repeat: _, ...as } = stuff;
    const material: MaterialId = engine.addMaterial({
      ...as,
      layer: surface ? SURFACES[surface]! : -1,
    });
    engine.addBatch({ mesh: engine.addMesh(mesh), material, transforms, instances });
  }
  for (const position of lampsIn(gallery))
    addLight(engine.lights, {
      kind: LightKind.point,
      position,
      direction: [0, -1, 0],
      color: [46, 39, 29],
      range: 19,
      noAir: true,
    });
}

/** 0..1: how far in there a place is, over some metres at the mouths. No allocation when asked. */
export function coverOf({ rows, at }: Gallery): (x: number, y: number, z: number) => number {
  const line = rows.map((s) => at([s, 0], 0));
  return (x, y, z) => {
    let best = Infinity;
    let which = -1;
    for (let i = 0; i < line.length; i++) {
      const p = line[i]!;
      const off = (p[0] - x) ** 2 + (p[2] - z) ** 2;
      if (off < best) {
        best = off;
        which = i;
      }
    }
    if (best > 100 || which <= 0 || which >= line.length - 1) return 0;
    const high = y - line[which]![1];
    return high > -1 && high < CEILING ? Math.min(1, which / 2, (line.length - 1 - which) / 2) : 0;
  };
}
