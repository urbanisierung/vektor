/** What the steel suspension bridges share: tapered legs, arched portals, bracing, roadways, anchorages, what can be touched. */
import { cableAt, type Cables, type Deck, solidDeck } from "./kit/bridge";
import type { Kit } from "./kit/model";
import { type P2, rect, type Shape, type V3 } from "./kit/shape";
import type { StuffName } from "./kit/stuffs";

/** Middle x and z, width and depth of a section. */
export type Section = readonly [x: number, z: number, w: number, d: number];

/** A leg or post whose section changes from `from` to `to`. */
export function taper(shape: Shape, a: Section, b: Section, from: number, to: number): void {
  shape.walls(rect(...a), { from, to, into: rect(...b) });
}

/** A strut across the bridge with an arched underside, `half` to both sides. */
export function portal(
  shape: Shape,
  half: number,
  [spring, crown, top]: readonly [number, number, number],
  z: number,
  thick: number,
  steps = 14,
): void {
  const under = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const a = (i / steps) * Math.PI;
    return [-Math.cos(a) * half, spring + Math.sin(a) * (crown - spring)];
  });
  shape.plate([...under, [half, top], [-half, top]], [], [0, 0, z], [1, 0, 0], [0, 1, 0], thick);
}

/** X bracing and a rung per panel between two posts, each a point at a height. */
export function braces(
  shape: Shape,
  a: (y: number) => V3,
  b: (y: number) => V3,
  [from, to]: P2,
  panels: number,
  radius: number,
  rungs = true,
): void {
  for (let i = 0; i < panels; i++) {
    const [y0, y1] = [from + ((to - from) * i) / panels, from + ((to - from) * (i + 1)) / panels];
    shape.line([a(y0), b(y1)], radius);
    shape.line([b(y0), a(y1)], radius);
    if (rungs) shape.line([a(y1), b(y1)], radius);
  }
}

/** A roadway from end to end, `drop` under the deck's height. */
export function roadway(
  kit: Kit,
  deck: Deck,
  [from, to]: P2,
  x: number,
  wide: number,
  lanes: number,
  drop = 0,
): void {
  kit.near("road").road(deck.path(from, to, 14, x, 0.02 - drop), wide, lanes);
  kit.far("road").road(deck.path(from, to, 110, x, 0.02 - drop), wide, lanes);
}

/** How wide the flanks are beside a falling roadway, and how far it lies under the map's own roads there, metres. */
const FLANK = 4.6;
const UNDER = 0.35;

/**
 * The block of masonry where the cables end, reaching `long` metres beyond the station `z` (`out` is -1 or 1), with its roadway on top
 * and pilasters along its flanks. With `fall` the roadway goes down by so much on its way out, between the flanks, which stay high.
 */
export function anchorage(
  kit: Kit,
  deck: Deck,
  stuff: StuffName,
  z: number,
  out: number,
  [wide, long, road]: readonly [number, number, number],
  fall = 0,
): void {
  const y = deck.y(z);
  const mid = z + (out * long) / 2;
  const low = y - fall;
  taper(kit.both(stuff), [0, mid, wide + 3, long + 3], [0, mid, wide, long], -4, low - 2);
  kit
    .both(stuff)
    .walls(rect(0, mid, wide + 2, long + 2), { from: low - 2, to: low - 0.5, bottom: true });
  if (fall > 0)
    for (const x of [-1, 1])
      kit.both(stuff).walls(rect((x * (wide + 2 - FLANK)) / 2, mid, FLANK, long + 2), {
        from: low - 2,
        to: y - 0.5,
      });
  for (let i = 0; i <= 4; i++)
    for (const x of [-wide / 2, wide / 2])
      kit
        .near(stuff)
        .walls(rect(x, z + out * (3 + (i * (long - 6)) / 4), 2.6, 4), { from: -3, to: low - 2.6 });
  kit.near("road").road(
    [
      [0, y + (fall ? -UNDER : 0.02), z],
      [0, low + (fall ? -UNDER : 0.02), z + out * long],
    ],
    road,
    8,
  );
  kit.solid([0, y / 2 - 1, z], [0, y / 2 - 1, z + out * long], wide, y);
}

/** The deck and the cables as an aircraft touches them, in few straight bars. `at`: x of each cable or pair. */
export function touch(
  kit: Kit,
  deck: Deck,
  c: Cables,
  at: readonly number[],
  [wide, low, high]: readonly [number, number, number],
  thick = 1.5,
): void {
  const [a, b] = c.towers;
  solidDeck(kit, deck, c.ends, wide, low, high, 130);
  const y = cableAt(c);
  const zs = [
    c.ends[0],
    (c.ends[0] + a) / 2,
    ...[0, 1, 2, 3, 4, 5].map((i) => a + ((b - a) * i) / 6),
  ];
  zs.push(b, (b + c.ends[1]) / 2, c.ends[1]);
  for (const x of at)
    for (let i = 1; i < zs.length; i++)
      kit.solid([x, y(zs[i - 1]!), zs[i - 1]!], [x, y(zs[i]!), zs[i]!], thick);
}

/** Red lamp against aircraft. */
export function beacon(kit: Kit, at: V3): void {
  kit.both("lineLampRed").lamp(at, 0.5);
}

/** The lamps along the outer cables that draw the bridge by night. */
export function necklace(kit: Kit, c: Cables, gap: number): void {
  const y = cableAt(c);
  const outer = Math.max(...c.x.map(Math.abs));
  const n = Math.round((c.ends[1] - c.ends[0]) / gap);
  for (let i = 0; i <= n; i++) {
    const z = c.ends[0] + ((c.ends[1] - c.ends[0]) * i) / n;
    for (const x of [-outer, outer]) {
      const at: V3 = [x, y(z) + c.radius + 0.3, z];
      kit.near("lineLamp").lamp(at, 0.2);
      if (i % 6 === 0) kit.far("lineLamp").lamp(at, 0.2);
    }
  }
}
