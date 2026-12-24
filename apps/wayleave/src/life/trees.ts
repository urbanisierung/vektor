/**
 * Trees: woods, meadows, avenues and gardens, grown patch by patch and anew where the sim's chunks change.
 * Two in five of a wood's trees grow broad far off and carry it alone, so that woods stay closed from 3 km up.
 */
import { type CrowdPatch, type CrowdThing, isLean } from "@vektor/engine";
import { CHUNK, WORLD } from "@vektor/wayleave-wasm";
import type { Town } from "../city/town";
import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import type { Living } from "./part";
import { growPatch, Kind, leafTints, PATCH, PATCHES, Thing, versionOf } from "./trees_place";
import {
  birchTree,
  broadTree,
  crownFar,
  crownMid,
  firTree,
  ovalTree,
  poplarTree,
} from "./trees_shapes";

/** Order of `shapes`: seven draws for all trees. */
const Shape = { broad: 0, oval: 1, birch: 2, poplar: 3, fir: 4, mid: 5, far: 6 } as const;

const PINES = [
  [0.19, 0.27, 0.18],
  [0.23, 0.31, 0.18],
  [0.16, 0.24, 0.18],
  [0.26, 0.32, 0.17],
] as const;

/** The colours of the leaves of every kind, in the order of `Kind`. */
const tintsOf = (day: number) => Object.values(Kind).map((kind) => leafTints(day, kind));

export function createTrees({ engine, city }: Setup, sky: Sky, places: Town["places"]): Living {
  const lean = isLean(engine.context.quality.tier);
  const reach = lean
    ? { near: 110, mid: 520, lone: 3000, far: 5500 }
    : { near: 150, mid: 950, lone: 4500, far: 7500 };
  const room = lean
    ? { broad: 400, oval: 200, birch: 150, poplar: 700, fir: 2500, mid: 6000, far: 30000 }
    : { broad: 2400, oval: 1400, birch: 1100, poplar: 4000, fir: 10000, mid: 24000, far: 90000 };
  type Levels = CrowdThing["levels"];
  /** Near its own shape, then the common crown; `far`: how far the lump carries it, if at all. */
  const leafy = (shape: number, far?: number): Levels => [
    { shape, to: reach.near },
    { shape: Shape.mid, to: reach.mid },
    ...(far ? [{ shape: Shape.far, to: far }] : []),
  ];
  const narrow = (shape: number, far?: number): Levels => [
    { shape, to: reach.mid },
    ...(far ? [{ shape: Shape.far, to: far }] : []),
  ];
  let season = Math.floor(sky.yearDay / 8);
  const [oak, maple, lime, birch, poplar, fruit] = tintsOf(season * 8);
  // In the order of `Thing` of trees_place.ts.
  const things: CrowdThing[] = [
    { levels: leafy(Shape.broad, reach.lone), tints: oak! },
    { levels: leafy(Shape.broad, reach.lone), tints: maple! },
    { levels: leafy(Shape.oval, reach.lone), tints: lime! },
    { levels: leafy(Shape.birch, reach.lone), tints: birch! },
    { levels: narrow(Shape.poplar, reach.lone), tints: poplar! },
    { levels: leafy(Shape.broad), tints: fruit! },
    { levels: [{ shape: Shape.mid, to: reach.near * 2 }], tints: oak! },
    { levels: narrow(Shape.fir, reach.lone), tints: PINES },
    { levels: leafy(Shape.broad, reach.far), tints: oak! },
    { levels: leafy(Shape.oval, reach.far), tints: lime! },
    { levels: leafy(Shape.birch, reach.far), tints: birch! },
    { levels: leafy(Shape.broad), tints: oak! },
    { levels: leafy(Shape.oval), tints: lime! },
    { levels: leafy(Shape.birch), tints: birch! },
    { levels: narrow(Shape.fir, reach.far), tints: PINES },
    { levels: narrow(Shape.fir), tints: PINES },
  ];
  /** The things whose leaves turn, and the kind each takes its colour from. */
  const turning: readonly (readonly [number, number])[] = [
    ...Object.values(Kind).map((kind) => [kind, kind] as const),
    [Thing.bush, Kind.oak],
    [Thing.woodOak, Kind.oak],
    [Thing.woodLime, Kind.lime],
    [Thing.woodBirch, Kind.birch],
    [Thing.fillOak, Kind.oak],
    [Thing.fillLime, Kind.lime],
    [Thing.fillBirch, Kind.birch],
  ];
  const crowd = engine.addCrowd({
    shapes: [
      broadTree(room.broad, !lean),
      ovalTree(room.oval, !lean),
      birchTree(room.birch, !lean),
      poplarTree(room.poplar),
      firTree(room.fir),
      crownMid(room.mid),
      crownFar(room.far),
    ],
    things,
    // Nothing moves; the engine wants one lane nevertheless.
    lanes: [{ speed: 0, gap: 1, density: 0, stop: 0, things: [{ thing: 0, share: 1 }] }],
  });

  const cover = city.cover();
  const ground = { cover, height: city.height };
  const patches = Array.from({ length: PATCHES * PATCHES }, () => ({
    seen: -1,
    patch: null as CrowdPatch | null,
  }));
  const middle = (id: number): number =>
    Math.hypot(
      ((id % PATCHES) + 0.5) * PATCH - WORLD - engine.camera.position[0]!,
      (Math.floor(id / PATCHES) + 0.5) * PATCH - WORLD - engine.camera.position[2]!,
    );
  /** Nearest first, so that a game shows its woods from the eye outwards. */
  const order = patches.map((_, id) => id).toSorted((a, b) => middle(a) - middle(b));
  let cursor = 0;

  /** Grows one patch anew if the sim's chunks have changed. Returns whether it did. */
  const look = (id: number): boolean => {
    const held = patches[id]!;
    const per = PATCH / CHUNK;
    const chunks = per * PATCHES;
    const column = id % PATCHES;
    const row = Math.floor(id / PATCHES);
    let seen = versionOf(city.versions, id);
    for (let j = row * per; j < (row + 1) * per; j++)
      for (let i = column * per; i < (column + 1) * per; i++)
        seen += places[j * chunks + i]!.version;
    if (seen === held.seen) return false;
    held.seen = seen;
    const given: number[] = [];
    for (let j = row * per; j < (row + 1) * per; j++)
      for (let i = column * per; i < (column + 1) * per; i++)
        for (const v of places[j * chunks + i]!.trees) given.push(v);
    const lists: Uint32Array[] = [];
    for (let j = row * per - 1; j <= (row + 1) * per; j++) {
      for (let i = column * per - 1; i <= (column + 1) * per; i++) {
        if (i < 0 || j < 0 || i >= chunks || j >= chunks) continue;
        const { words } = city.buildings(j * chunks + i);
        if (words.length) lists.push(words.slice());
      }
    }
    const buildings = new Uint32Array(lists.reduce((sum, l) => sum + l.length, 0));
    let at = 0;
    for (const list of lists) {
      buildings.set(list, at);
      at += list.length;
    }
    const roads = city.laid().roads.words.slice();
    const data = growPatch(column, row, ground, roads, buildings, Float32Array.from(given), lean);
    held.patch?.remove();
    const x = column * PATCH - WORLD;
    const z = row * PATCH - WORLD;
    let low = Infinity;
    let high = 0;
    for (let i = 1; i < data.length; i += 8) {
      low = Math.min(low, data[i]!);
      high = Math.max(high, data[i]!);
    }
    held.patch = data.length
      ? crowd.add(data, [x - 8, low, z - 8], [x + PATCH + 8, high + 22, z + PATCH + 8])
      : null;
    return true;
  };

  const fill = (): void => {
    for (const id of order) look(id);
  };

  return {
    update() {
      const now = Math.floor(sky.yearDay / 8);
      if (now !== season) {
        season = now;
        const tints = tintsOf(now * 8);
        for (const [thing, kind] of turning) crowd.tint(thing, tints[kind]!);
      }
      // A few a frame, and at most one grown: a game's woods are all there within seconds, the nearest first.
      for (let k = 0; k < 8; k++) {
        cursor = (cursor + 1) % order.length;
        if (look(order[cursor]!)) break;
      }
    },
    async settle() {
      city.refresh();
      fill();
    },
  };
}
