/**
 * The crowd shapes of the trees. Each near crown is many separate clumps with sky between them, on a trunk
 * with a few limbs. A leaf vertex is black and tinted by a share: the share is how much light reaches it, so
 * the inside and the underside of a crown are darker than its top. All stand about `TALL` metres at size 1.
 */
import type { CrowdShape } from "@vektor/engine";
import { jitter, Model, type Paint, paint } from "@vektor/shell/nature";

type V3 = readonly [number, number, number];
type Mesher = Parameters<Parameters<Model["part"]>[1]>[0];

/** Height of a shape at size 1, metres. */
export const TALL = 10;
/** Where the crown of `crownMid` begins: a bush is that, set this deep into the ground. */
export const MID_FOOT = 2.6;

/** `soft`: a glow that no leaf has tells the engine to shade the crown as one round, lit through volume. */
const leafPaint = (light: number, soft = false): Paint =>
  paint(0x000000, 230, 0, soft ? 1 : 0, Math.round(255 * Math.min(1, Math.max(0.2, light))));

const ring = (sides: number, [x, y, z]: V3, r: number): V3[] =>
  Array.from({ length: sides }, (_, k): V3 => {
    const a = (-k / sides) * Math.PI * 2;
    return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  });

/** A ragged clump of 2 * `sides` triangles. */
function tuft(m: Mesher, at: V3, wide: number, high: number, sides: number, seed: number): void {
  const rim = Array.from({ length: sides }, (_, k): V3 => {
    const a = ((k + 0.7 * jitter(seed * 7 + k)) / sides) * Math.PI * 2;
    const r = wide * (0.65 + 0.7 * jitter(seed * 11 + k));
    const y = at[1] + high * 0.7 * (jitter(seed * 17 + k) - 0.5);
    return [at[0] + Math.cos(a) * r, y, at[2] + Math.sin(a) * r];
  });
  const top: V3 = [at[0], at[1] + high, at[2]];
  const bottom: V3 = [at[0], at[1] - high * 0.75, at[2]];
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % sides]!;
    const out: V3 = [p[0] + q[0] - 2 * at[0], 0, p[2] + q[2] - 2 * at[2]];
    m.face([p, q, top], [out[0], wide, out[2]]);
    m.face([p, q, bottom], [out[0], -wide, out[2]]);
  });
}

interface Crown {
  /** Middle of the crown, and its half width and half height. */
  at: number;
  wide: number;
  high: number;
  clumps: number;
  /** Half width of a clump, and its half height as a share of that. */
  clump: number;
  flat: number;
  sides: number;
  seed: number;
  /** 0 keeps the width, 1 narrows the top to a point. */
  taper?: number;
  /** Added to the light of every clump. */
  lift?: number;
  /** For the eye close by: many small clumps that shade as one crown. */
  fine?: boolean;
}

/** Puts clumps through an egg shaped room, evenly but not regularly. Returns their middles. */
function crown(model: Model, given: Crown): V3[] {
  // Many small clumps of few faces: large ones read as cut cards from the street.
  const [more, less, sides] = given.fine ? [4.2, 0.52, 3] : [1.9, 0.7, 4];
  const c =
    given.clumps < 20
      ? given
      : { ...given, clumps: Math.round(given.clumps * more), clump: given.clump * less, sides };
  const middles: V3[] = [];
  for (let i = 0; i < c.clumps; i++) {
    const n = c.seed * 31 + i;
    const h = 1 - ((i + 0.5) / c.clumps) * 2 + 0.16 * (jitter(n) - 0.5);
    const a = i * 2.39996 + jitter(n + 1);
    // Every fourth one sits inside, in the shade.
    const deep = i % 4 === 2;
    const out = deep ? 0.35 : 0.72 + 0.36 * jitter(n + 2);
    const r = Math.sqrt(Math.max(0.08, 1 - h * h)) * c.wide * out * (1 - (c.taper ?? 0) * h);
    const at: V3 = [Math.cos(a) * r, c.at + h * c.high * 0.9, Math.sin(a) * r];
    const size = c.clump * (0.7 + 0.6 * jitter(n + 3));
    const light =
      (c.fine ? 0.9 : 0.76) +
      (c.fine ? 0.14 : 0.26) * h +
      0.1 * (jitter(n + 4) - 0.5) -
      (deep ? (c.fine ? 0.12 : 0.25) : 0) +
      (c.lift ?? 0);
    middles.push(at);
    model.part(
      leafPaint(light, c.fine),
      (m) => tuft(m, at, size, size * c.flat, c.sides, n),
      0,
      // Light falls on a clump as part of the whole crown; close by wholly so.
      () => (c.fine ? [0, c.at, 0] : [at[0] * 0.45, at[1] * 0.45 + c.at * 0.55, at[2] * 0.45]),
    );
  }
  return middles;
}

/** A trunk, and limbs from it into the first few clumps. */
function wood(model: Model, bark: Paint, radius: number, top: number, ends: readonly V3[]): void {
  model.part(bark, (m) =>
    m.grid([ring(5, [0, 0, 0], radius), ring(5, [0, top, 0], radius * 0.45)], true),
  );
  ends.forEach((end, i) => {
    const from = top * (0.55 + 0.13 * (i % 3));
    model.part(bark, (m) => {
      const base = ring(3, [0, from, 0], radius * 0.45);
      base.forEach((p, k) => m.face([p, base[(k + 1) % 3]!, end], [p[0], 0.3, p[2]]));
    });
  });
}

const BARK = paint(0x4a3c2e, 240);

/** Oak and maple: broad and irregular. */
export function broadTree(capacity: number, fine = false): CrowdShape {
  const model = new Model();
  const ends = crown(model, {
    at: 6.6,
    wide: 3.7,
    high: 3.3,
    clumps: 30,
    clump: 1.25,
    flat: 0.7,
    sides: 6,
    seed: 1,
    fine,
  });
  wood(model, BARK, 0.34, 5.2, [ends[9]!, ends[13]!, ends[17]!, ends[21]!, ends[25]!]);
  return model.shape(capacity, true, "leaf");
}

/** Lime: a tall oval, denser. */
export function ovalTree(capacity: number, fine = false): CrowdShape {
  const model = new Model();
  const ends = crown(model, {
    at: 6.2,
    wide: 2.7,
    high: 4,
    clumps: 30,
    clump: 1.1,
    flat: 0.8,
    sides: 6,
    seed: 2,
    fine,
  });
  wood(model, BARK, 0.28, 5, [ends[11]!, ends[17]!, ends[23]!]);
  return model.shape(capacity, true, "leaf");
}

/** Birch: slim, airy, a pale trunk. */
export function birchTree(capacity: number, fine = false): CrowdShape {
  const model = new Model();
  const ends = crown(model, {
    at: 6.8,
    wide: 2.2,
    high: 3.3,
    clumps: 24,
    clump: 0.8,
    flat: 1,
    sides: 5,
    seed: 3,
    fine,
    taper: 0.3,
  });
  wood(model, paint(0xcfccc0, 220), 0.2, 8.4, [ends[6]!, ends[13]!, ends[17]!]);
  return model.shape(capacity, true, "leaf");
}

/** Poplar: a narrow column. */
export function poplarTree(capacity: number): CrowdShape {
  const model = new Model();
  wood(model, BARK, 0.26, 2.4, []);
  for (let i = 0; i < 13; i++) {
    const h = i / 12;
    const a = i * 2.4;
    const r = 0.45 * Math.sin(Math.PI * (0.15 + 0.7 * h));
    const at: V3 = [Math.cos(a) * r, 1.9 + h * 7.3, Math.sin(a) * r];
    const size = 1.15 * (1 - 0.5 * h * h) * (0.85 + 0.3 * jitter(i + 90));
    model.part(
      leafPaint(0.55 + 0.4 * h + 0.12 * jitter(i)),
      (m) => tuft(m, at, size, 1.15 - 0.3 * h, 5, i + 90),
      0,
      () => [0, at[1] - 0.4, 0],
    );
  }
  return model.shape(capacity, true, "leaf");
}

/** Fir and spruce: ragged skirts, one above the other. */
export function firTree(capacity: number): CrowdShape {
  const model = new Model();
  model.part(BARK, (m) => m.grid([ring(4, [0, 0, 0], 0.22), ring(4, [0, 2, 0], 0.16)], true));
  const skirts = [
    [1.3, 2.5, 4.3],
    [2.9, 2.1, 6],
    [4.7, 1.7, 7.5],
    [6.4, 1.25, 8.8],
    [7.9, 0.8, 10],
  ] as const;
  skirts.forEach(([low, radius, tip], tier) => {
    const rim = Array.from({ length: 9 }, (_, k): V3 => {
      const n = tier * 9 + k;
      const a = ((k + 0.5 * tier) / 9) * Math.PI * 2;
      const r = radius * (k % 2 ? 0.66 : 1) * (0.85 + 0.3 * jitter(n));
      return [Math.cos(a) * r, low + (k % 2) * 0.4 - 0.3 * jitter(n + 60), Math.sin(a) * r];
    });
    model.part(
      leafPaint(0.55 + 0.09 * tier),
      (m) =>
        rim.forEach((p, i) => {
          const q = rim[(i + 1) % 9]!;
          m.face([p, q, [0, tip, 0]], [p[0] + q[0], 1, p[2] + q[2]]);
        }),
      0,
      ([, y]) => [0, y - 0.9, 0],
    );
  });
  return model.shape(capacity, true, "leaf");
}

/** Every broad-leaved crown at middle distance, without a trunk; also the bushes. */
export function crownMid(capacity: number): CrowdShape {
  const model = new Model();
  crown(model, {
    at: (MID_FOOT + TALL) / 2,
    wide: 2.6,
    high: (TALL - MID_FOOT) / 2,
    clumps: 7,
    clump: 2.25,
    // Gaps and shade that are too small to see would only make it a dark speck.
    lift: 0.16,
    flat: 0.85,
    sides: 6,
    seed: 4,
  });
  return model.shape(capacity, true, "leaf");
}

/** From far off: one lumpy crown, wide, so that few trees close a wood. */
export function crownFar(capacity: number): CrowdShape {
  return new Model()
    .part(
      leafPaint(0.8),
      (m) => tuft(m, [0, 5.4, 0], 5.6, 4.4, 7, 5),
      0,
      () => [0, 4, 0],
    )
    .shape(capacity, false, "leaf");
}
