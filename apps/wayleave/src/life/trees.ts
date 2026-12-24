/**
 * Trees: woods, meadows, avenues and gardens, grown patch by patch and anew where the sim's chunks change.
 * Two in five of a wood's trees grow broad far off and carry it alone, so that woods stay closed from 3 km up.
 */
import { type CrowdPatch, type CrowdShape, type CrowdThing, isLean } from "@vektor/engine";
import { conifer, Model, paint, treeFar, treeMid, treeNear } from "@vektor/shell/nature";
import { CHUNK, WORLD } from "@vektor/wayleave-wasm";
import type { Town } from "../city/town";
import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import type { Living } from "./part";
import { growPatch, leafTints, PATCH, PATCHES, Thing, versionOf } from "./trees_place";

/** Order of `shapes`. */
const Shape = { near: 0, mid: 1, far: 2, broad: 3, pine: 4, pineFar: 5 } as const;

/** A far shape made wider: one tree stands for two or three. */
function widened(shape: CrowdShape, by: number, capacity: number): CrowdShape {
  const vertices = shape.vertices.slice();
  for (let i = 0; i < vertices.length; i += 8) {
    vertices[i] = vertices[i]! * by;
    vertices[i + 1] = vertices[i + 1]! * 1.15;
    vertices[i + 2] = vertices[i + 2]! * by;
  }
  return { ...shape, vertices, capacity };
}

/** A conifer from far off: one pointed cone. */
function pineFar(capacity: number): CrowdShape {
  return new Model()
    .part(
      paint(0xffffff, 220, 0, 0, 255),
      (m) => {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          const b = ((k + 1) / 5) * Math.PI * 2;
          m.face(
            [
              [Math.cos(a) * 3.9, 1.4, Math.sin(a) * 3.9],
              [Math.cos(b) * 3.9, 1.4, Math.sin(b) * 3.9],
              [0, 12, 0],
            ],
            [Math.cos((a + b) / 2), 0.5, Math.sin((a + b) / 2)],
          );
        }
      },
      0,
    )
    .shape(capacity, false, "leaf");
}

const PINES = [
  [0.1, 0.2, 0.11],
  [0.13, 0.24, 0.12],
  [0.08, 0.17, 0.11],
  [0.15, 0.25, 0.1],
] as const;

export function createTrees({ engine, city }: Setup, sky: Sky, places: Town["places"]): Living {
  const lean = isLean(engine.context.quality.tier);
  const reach = lean
    ? { near: 110, mid: 520, lone: 3000, far: 5500 }
    : { near: 230, mid: 950, lone: 4500, far: 7500 };
  const room = lean
    ? { near: 700, mid: 5000, far: 14000, broad: 26000 }
    : { near: 4000, mid: 20000, far: 30000, broad: 70000 };
  const broad = (tints: CrowdThing["tints"], pine: boolean): CrowdThing => ({
    levels: pine
      ? [
          { shape: Shape.pine, to: reach.mid },
          { shape: Shape.pineFar, to: reach.far },
        ]
      : [
          { shape: Shape.near, to: reach.near },
          { shape: Shape.mid, to: reach.mid },
          { shape: Shape.broad, to: reach.far },
        ],
    tints,
  });
  let season = Math.floor(sky.yearDay / 8);
  const leaves = leafTints(season * 8);
  // As `Thing` of trees_place.ts.
  const things: CrowdThing[] = [
    broad(leaves, false),
    { levels: broad(leaves, false).levels.slice(0, 2), tints: leaves },
    {
      levels: [
        { shape: Shape.near, to: reach.near },
        { shape: Shape.mid, to: reach.mid },
        { shape: Shape.far, to: reach.lone },
      ],
      tints: leaves,
    },
    broad(PINES, true),
    { levels: [{ shape: Shape.pine, to: reach.mid }], tints: PINES },
  ];
  const crowd = engine.addCrowd({
    shapes: [
      { ...treeNear(), capacity: room.near },
      { ...treeMid(), capacity: room.mid },
      { ...treeFar(), capacity: room.far },
      widened(treeFar(), 2.3, room.broad),
      { ...conifer(), capacity: room.mid / 2 },
      pineFar(room.broad / 2),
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
        const tints = leafTints(now * 8);
        crowd.tint(Thing.wood, tints);
        crowd.tint(Thing.filler, tints);
        crowd.tint(Thing.lone, tints);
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
