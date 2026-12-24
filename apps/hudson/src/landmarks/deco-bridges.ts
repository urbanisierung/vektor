/**
 * The slender suspension bridges of the thirties and of 1961, each tower two smooth steel legs under an arched strut, two cables.
 * Whitestone (1939): a shallow deck with wind fairings, a round portal. Throgs Neck (1961): a deep stiffening truss.
 */
import { cables, type Cables, type Deck, deckOf, truss } from "./kit/bridge";
import type { Kit, Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";
import { anchorage, beacon, necklace, portal, roadway, taper, touch } from "./steel-bridge";

interface Tower {
  /** Its top over the sea, and the middle of a leg left and right. */
  top: number;
  x: number;
  /** Width and depth of a leg at the foot and at the top. */
  foot: P2;
  head: P2;
  /** Springing, crown and upper edge of the struts, the top one first. */
  struts: readonly (readonly [number, number, number])[];
  /** The crowns of the legs: steps of width, depth and height. */
  cap: readonly (readonly [number, number, number])[];
}

function tower(kit: Kit, z: number, t: Tower): void {
  const stone = kit.both("concrete");
  const [w, d] = t.foot;
  taper(stone, [0, z, 2 * t.x + w + 9, d + 10], [0, z, 2 * t.x + w + 6, d + 7], -8, 6);
  stone.walls(rect(0, z, 2 * t.x + w + 7, d + 8), { from: 6, to: 7.6, bottom: true });
  const top = t.top - t.cap.reduce((sum, c) => sum + c[2], 0);
  const at = (y: number, i: 0 | 1): number => t.foot[i] + ((t.head[i] - t.foot[i]) * y) / top;
  for (const x of [-t.x, t.x]) {
    taper(
      kit.both("steelPale"),
      [x, z, at(7.6, 0), at(7.6, 1)],
      [x, z, at(top, 0), at(top, 1)],
      7.6,
      top,
    );
    // Flutes down the broad faces.
    for (const side of [-1, 1])
      for (const dx of [-0.22, 0.22])
        kit.near("linePale").line(
          [
            [x + dx * at(8, 0), 8, z + side * (at(8, 1) / 2 + 0.15)],
            [x + dx * at(top, 0), top - 1, z + side * (at(top, 1) / 2 + 0.15)],
          ],
          0.14,
        );
    let y = top;
    t.cap.forEach(([cw, cd, high], i) => {
      (i === 0 ? kit.both("steelPale") : kit.near("steelPale")).walls(rect(x, z, cw, cd), {
        from: y,
        to: y + high,
      });
      y += high;
    });
    beacon(kit, [x, t.top + 0.8, z]);
    kit.solid([x, -5, z], [x, t.top, z], w, d);
  }
  const inner = t.x - t.head[0] / 2 + 0.2;
  const thick = t.head[1] - 1;
  for (const [spring, crown, high] of t.struts) {
    portal(kit.near("steelPale"), inner, [spring, crown, high], z, thick, 16);
    portal(kit.far("steelPale"), inner, [spring, crown, high], z, thick, 4);
    kit.near("steelPale").box([0, high + 0.2, z], [2 * inner - 0.6, 0.7, thick + 0.8]);
    kit.solid([-inner, (crown + high) / 2, z], [inner, (crown + high) / 2, z], thick, high - crown);
  }
}

function suspended(
  name: string,
  spec: { x: number; low: number; gap: number; sag: number; radius: number; road: number },
  make: (deck: Deck) => Tower,
  floor: (kit: Kit, deck: Deck, ends: P2) => void,
  depth: number,
): Model {
  const deck = deckOf(name);
  const [a, tower0, , tower1, b] = deck.stations as [number, number, number, number, number];
  const t = make(deck);
  const c: Cables = {
    towers: [tower0, tower1],
    ends: [a, b],
    top: t.top - 2,
    low: deck.y(0) + spec.low,
    foot: deck.y(a) + 1,
    x: [-spec.x, spec.x],
    radius: spec.radius,
    gap: spec.gap,
    reach: 0.3,
    hanger: 0.06,
    stuff: "linePale",
    sag: spec.sag,
    touch: false,
  };
  return {
    id: name,
    marks: [deck.mark],
    at: deck.at,
    bearing: deck.bearing,
    far: Math.max(900, 1.5 * (tower1 - tower0)),
    build(kit) {
      cables(kit, deck, c);
      necklace(kit, c, 14);
      for (const z of c.towers) tower(kit, z, t);
      for (const x of [-spec.road / 4, spec.road / 4])
        roadway(kit, deck, c.ends, x, spec.road / 2 - 0.6, 3);
      floor(kit, deck, c.ends);
      for (const [z, out] of [
        [a, -1],
        [b, 1],
      ] as const)
        anchorage(kit, deck, "concrete", z, out, [2 * spec.x + 12, 44, spec.road]);
      touch(kit, deck, c, c.x, [32, depth, 1.5]);
    },
  };
}

/** A deep lattice under the roadway at both sides, with floor beams. */
function stiffened(x: number, deep: number): (kit: Kit, deck: Deck, ends: P2) => void {
  return (kit, deck, [a, b]) => {
    kit.near("steelPale").bars(deck.path(a, b, 24, 0, -0.45), 2 * x + 1, 0.55);
    kit.far("steelPale").bars(deck.path(a, b, 130, 0, -0.7), 2 * x + 1, 0.8);
    for (const [, y, z] of deck.path(a, b, 9)) {
      kit.near("steelPale").box([0, y - 1.2, z], [2 * x + 0.4, 0.9, 0.4]);
      kit.near("steelPale").box([0, y - deep, z], [2 * x, 0.5, 0.4]);
    }
    for (const side of [-x, x]) {
      truss(kit, "linePale", (z): V3 => [side, deck.y(z) - deep, z], [a, b], {
        up: deep - 0.2,
        panel: 9,
        bar: 0.2,
        chord: 0.45,
        crossed: false,
        far: false,
      });
      kit.far("steelPale").bars(deck.path(a, b, 170, side, -deep), 0.7, 1.2);
    }
  };
}

export const throgsNeck: Model = suspended(
  "throgs-neck",
  { x: 13.6, low: 3, gap: 12, sag: 5, radius: 0.3, road: 24 },
  (deck) => {
    const y = deck.y(deck.stations[1]!);
    return {
      top: 110,
      x: 13.6,
      foot: [5.2, 10],
      head: [3.8, 6.6],
      struts: [
        [92, 98, 104],
        [y - 22, y - 15, y - 10],
      ],
      cap: [
        [4.6, 7.4, 1.2],
        [3.4, 5.6, 1.6],
        [2.2, 3.6, 1.6],
      ],
    };
  },
  stiffened(12, 8.5),
  9,
);

/** Plate girders at both sides of the roadway and the pointed fairings that keep the wind off them. */
function faired(kit: Kit, deck: Deck, [a, b]: P2): void {
  // Sections across one side, clockwise seen from the far end: girder below, fairing out to its edge, top.
  const section: readonly P2[] = [
    [11.4, -3.5],
    [12.6, -3.5],
    [16, -1.8],
    [12.6, -0.15],
    [11.4, -0.15],
  ];
  for (const side of [-1, 1])
    for (const [shape, step] of [
      [kit.near("steelPale"), 20],
      [kit.far("steelPale"), 130],
    ] as const) {
      const path = deck.path(a, b, step);
      for (let i = 1; i < path.length; i++)
        section.forEach((p, k) => {
          const q = section[(k + 1) % section.length]!;
          const at = ([x, y]: P2, [, h, z]: V3): V3 => [side * x, h + y, z];
          const out: V3 = [side * (q[1] - p[1]), p[0] - q[0], 0];
          shape.facing(
            [at(p, path[i - 1]!), at(q, path[i - 1]!), at(q, path[i]!), at(p, path[i]!)],
            out,
          );
        });
    }
  for (const [, y, z] of deck.path(a, b, 12))
    kit.near("steelPale").box([0, y - 1.1, z], [23.4, 1, 0.5]);
}

export const whitestone: Model = suspended(
  "whitestone",
  { x: 11.6, low: 2.4, gap: 15, sag: 7, radius: 0.29, road: 22 },
  (deck) => {
    const y = deck.y(deck.stations[1]!);
    return {
      top: 115,
      x: 13.2,
      foot: [5, 9.6],
      head: [3.8, 6.6],
      // The round portal, and a strut under the deck.
      struts: [
        [97, 108, 111],
        [y - 17, y - 12, y - 7],
      ],
      cap: [
        [3.8, 6.6, 1],
        [3, 5.2, 1.4],
        [2, 3.4, 1.6],
      ],
    };
  },
  faired,
  4,
);

/** The Robert F. Kennedy Bridge's span over the East River, 1936: square-shouldered towers with stepped saddle houses. */
export const triborough: Model = suspended(
  "triborough",
  { x: 14.6, low: 3, gap: 11, sag: 6, radius: 0.3, road: 26 },
  (deck) => {
    const y = deck.y(deck.stations[1]!);
    return {
      top: 96,
      x: 14.6,
      foot: [5.4, 9],
      head: [4.2, 6.4],
      // A strut with a flat arch on top, one halfway up, one under the deck.
      struts: [
        [77, 81, 87],
        [y + 19, y + 21.5, y + 24.5],
        [y - 17, y - 13, y - 8],
      ],
      // The saddle's house, stepped.
      cap: [
        [6, 8.6, 1.6],
        [5, 7.2, 1.8],
        [3.8, 5.8, 1.8],
        [2.4, 4, 1.6],
      ],
    };
  },
  stiffened(12.8, 6),
  7,
);
