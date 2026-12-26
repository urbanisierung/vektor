/** Streets and buildings: a chunk is made anew, off the main thread, when what stands there has changed. */
import type { CityBlock, StreetTile } from "@vektor/engine";
import { Building, CHUNK, CHUNKS, LaidNode, LaidRoad, Stat, WORLD } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";
import { cornerOf, type Delivery, GRID, type Order, type Places, stageOf, STEP } from "./order";
import { createQueue } from "./queue";

/** Metres from a chunk within which roads, and neighbours' buildings, are part of its order. */
const ROADS_NEAR = 100;
const BUILDINGS_NEAR = 60;

export type Town = Part & {
  settle(): Promise<void>;
  /** By chunk, for trees and parked cars drawn elsewhere; `version` rises when they change. */
  places: readonly (Places & { version: number })[];
};

const same = (a: Float32Array, b: Float32Array): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

export function createTown({ engine, city }: Setup): Town {
  const chunks = Array.from({ length: CHUNKS * CHUNKS }, () => ({
    block: null as CityBlock | null,
    /** Stands in until `block` is ready. */
    old: null as CityBlock | null,
    ground: null as StreetTile | null,
    /** Sum of the stages of its buildings. */
    stages: 0,
  }));
  const places = chunks.map(() => ({
    version: 0,
    trees: new Float32Array(0),
    cars: new Float32Array(0),
  }));
  const queue = createQueue(CHUNKS);
  /** Chunks with a building not yet done: only these are asked how far it is. */
  const raising = new Uint8Array(CHUNKS * CHUNKS);
  let asked = 0;
  let settling = false;
  const roads = { at: -1, city: -1, words: new Uint32Array(0), nodes: new Uint32Array(0) };

  const workers = Array.from({ length: navigator.hardwareConcurrency <= 2 ? 1 : 2 }, () => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const one = { worker, load: 0 };
    worker.addEventListener("message", ({ data }: MessageEvent<Delivery>) => {
      one.load--;
      receive(data);
      // Not only once a frame: a slow page would leave the workers idle.
      city.refresh();
      fill();
    });
    return one;
  });

  const receive = ({ id, block, ground, places: there }: Delivery): void => {
    const chunk = chunks[id]!;
    queue.busy[id] = 0;
    // One that never got ready was never seen: what stood in for it goes on doing so.
    if (chunk.old && chunk.block && !chunk.block.ready) chunk.block.remove();
    else {
      chunk.old?.remove();
      chunk.old = chunk.block;
    }
    chunk.block = block && engine.addCityBlock(block);
    if (!chunk.block) {
      chunk.old?.remove();
      chunk.old = null;
    }
    const street = ground && engine.addStreetTile(ground);
    chunk.ground?.remove();
    chunk.ground = street;
    const at = places[id]!;
    if (!same(at.trees, there.trees) || !same(at.cars, there.cars)) {
      at.trees = there.trees;
      at.cars = there.cars;
      at.version++;
    }
  };

  const stagesOf = (id: number): number => {
    const { words, floats } = city.buildings(id);
    let sum = 0;
    for (let at = 0; at < words.length; at += Building.words)
      sum += stageOf(floats[at + Building.builtF]!);
    return sum;
  };
  const grow = (id: number): void => {
    if (!queue.busy[id] && stagesOf(id) !== chunks[id]!.stages) queue.grown[id] = 1;
  };

  const roadsNear = (x0: number, z0: number) => {
    const version = city.stats[Stat.roads]!;
    // The far corner is no place to build: its version tells one city from the next.
    const own = city.versions[0]!;
    if (version !== roads.at || own !== roads.city) {
      const laid = city.laid();
      roads.words = laid.roads.words.slice();
      roads.nodes = laid.nodes.words.slice();
      roads.at = version;
      roads.city = own;
    }
    const all = roads.words;
    const f = new Float32Array(all.buffer);
    const out = new Uint32Array(all.length);
    let length = 0;
    for (let at = 0; at < all.length; at += LaidRoad.words) {
      const c = at + LaidRoad.curveF;
      const [ax, az, bx, bz, cx, cz] = [
        f[c]!,
        f[c + 1]!,
        f[c + 2]!,
        f[c + 3]!,
        f[c + 4]!,
        f[c + 5]!,
      ];
      if (
        Math.max(ax, bx, cx) < x0 - ROADS_NEAR ||
        Math.min(ax, bx, cx) > x0 + CHUNK + ROADS_NEAR ||
        Math.max(az, bz, cz) < z0 - ROADS_NEAR ||
        Math.min(az, bz, cz) > z0 + CHUNK + ROADS_NEAR
      )
        continue;
      out.set(all.subarray(at, at + LaidRoad.words), length);
      length += LaidRoad.words;
    }
    const spots = new Float32Array(roads.nodes.buffer);
    const nodes: number[] = [];
    for (let at = 0; at < spots.length; at += LaidNode.words) {
      const x = spots[at + LaidNode.xF]! - x0;
      const z = spots[at + LaidNode.zF]! - z0;
      if (Math.min(x, z) < -ROADS_NEAR || Math.max(x, z) > CHUNK + ROADS_NEAR) continue;
      for (let i = 0; i < LaidNode.words; i++) nodes.push(roads.nodes[at + i]!);
    }
    return { roads: out.slice(0, length), nodes: Uint32Array.from(nodes) };
  };

  /** The chunk's own buildings, then those of its neighbours that stand close. */
  const buildingsNear = (id: number, x0: number, z0: number) => {
    const column = id % CHUNKS;
    const row = Math.floor(id / CHUNKS);
    const found: number[] = [];
    let own = 0;
    let stages = 0;
    let unfinished = false;
    const take = (other: number): void => {
      const { words, floats } = city.buildings(other);
      for (let at = 0; at < words.length; at += Building.words) {
        if (other === id) {
          const done = floats[at + Building.builtF]!;
          own++;
          stages += stageOf(done);
          unfinished ||= done < 1;
        } else {
          const [x, z] = [floats[at + Building.xF]!, floats[at + Building.zF]!];
          const dx = Math.max(x0 - x, 0, x - x0 - CHUNK);
          const dz = Math.max(z0 - z, 0, z - z0 - CHUNK);
          if (Math.hypot(dx, dz) > BUILDINGS_NEAR) continue;
        }
        for (let i = 0; i < Building.words; i++) found.push(words[at + i]!);
      }
    };
    take(id);
    for (let r = Math.max(row - 1, 0); r <= Math.min(row + 1, CHUNKS - 1); r++)
      for (let c = Math.max(column - 1, 0); c <= Math.min(column + 1, CHUNKS - 1); c++)
        if (r !== row || c !== column) take(r * CHUNKS + c);
    return { buildings: Uint32Array.from(found), own, stages, unfinished };
  };

  const send = (id: number, to: (typeof workers)[number]): void => {
    const [x0, z0] = cornerOf(id, CHUNKS);
    queue.order(id, city.versions, performance.now() / 1000);
    const { buildings, own, stages, unfinished } = buildingsNear(id, x0, z0);
    queue.built[id] = buildings.length ? 1 : 0;
    raising[id] = unfinished ? 1 : 0;
    chunks[id]!.stages = stages;
    const heights = new Float32Array(GRID * GRID);
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++)
        heights[j * GRID + i] = city.height(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP);
    const order: Order = { id, ...roadsNear(x0, z0), buildings, own, heights };
    to.load++;
    to.worker.postMessage(order, [
      order.roads.buffer,
      order.nodes.buffer,
      buildings.buffer,
      heights.buffer,
    ]);
  };

  /** One order under way and one waiting for each worker, so what changes nearby never waits long. */
  const fill = (): void => {
    const { target } = engine.camera;
    for (let load = 0; load < 2; load++)
      for (const to of workers) {
        if (to.load !== load) continue;
        const id = queue.next(
          city.versions,
          (target[0]! + WORLD) / CHUNK,
          (target[2]! + WORLD) / CHUNK,
          settling ? Infinity : performance.now() / 1000,
        );
        if (id < 0) return;
        send(id, to);
      }
  };
  const idle = (): boolean => workers.every((w) => w.load === 0);

  return {
    places,
    update() {
      for (let id = 0; id < chunks.length; id++) {
        const chunk = chunks[id]!;
        if (chunk.old && chunk.block?.ready !== false) {
          chunk.old.remove();
          chunk.old = null;
        }
      }
      for (let k = 1; k <= raising.length; k++) {
        const id = (asked + k) % raising.length;
        if (!raising[id]) continue;
        grow((asked = id));
        break;
      }
      fill();
    },
    async settle() {
      city.refresh();
      for (let id = 0; id < raising.length; id++) if (raising[id]) grow(id);
      settling = true;
      for (fill(); !idle(); fill()) await new Promise((done) => setTimeout(done, 20));
      settling = false;
    },
  };
}
