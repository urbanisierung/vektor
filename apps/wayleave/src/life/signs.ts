/** Traffic lights, road signs and the rails of highways, standing where the roads are. */
import { type CrowdPatch, isLean, type Rgb } from "@vektor/engine";
import { Stat } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";
import type { Sky } from "../view/sky";
import type { Living } from "./part";
import { lightAt, type Placed, placeSigns, SHAPE } from "./signs_place";
import { lensMeshes, railMeshes, signMeshes, tiltOf } from "./signs_shapes";

/** `CROWD_RECORD_FLOATS` of the engine. */
const RECORD = 8;
/** Metres one sees them to; the lean tiers half as far. */
const SEEN = 320;
const SEEN_LARGE = 900;
/** Which lens: of `lensMeshes`, then the light of its group that it shows. */
const LENSES = [
  { shape: SHAPE.head, lens: 0, state: 0 },
  { shape: SHAPE.head, lens: 1, state: 1 },
  { shape: SHAPE.head, lens: 2, state: 2 },
  // Who walks may while the cars stand.
  { shape: SHAPE.walk, lens: 3, state: -1 },
  { shape: SHAPE.walk, lens: 4, state: 0 },
] as const;

export function createSigns({ engine, city }: Setup, _sky: Sky): Living {
  const lean = isLean(engine.context.quality.tier);
  const half = lean ? 0.5 : 1;
  const meshes = signMeshes();
  const lenses = lensMeshes();
  const shapes = [...meshes, ...lenses, ...railMeshes()];
  const rails = meshes.length + lenses.length;
  // Most ground is nearly level.
  const level = rails + tiltOf(0);
  const capacity = (i: number) => (i === level ? 16384 : i === SHAPE.gantry ? 256 : 4096) * half;
  const crowd = engine.addCrowd({
    shapes: shapes.map((mesh, i) => ({ ...mesh, capacity: capacity(i) })),
    things: shapes.map((_, i) => ({
      levels: [{ shape: i, to: (i === SHAPE.gantry ? SEEN_LARGE : SEEN) * half }],
      tints: [[1, 1, 1] as Rgb],
    })),
    // Nothing drives here, but the engine cannot bind an empty table.
    lanes: [{ speed: 0, gap: 1, density: 0, stop: 0, things: [{ thing: 0, share: 1 }] }],
  });

  const patches: CrowdPatch[] = [];
  /** By `group`, then as `LENSES`. */
  const lit: (CrowdPatch | null)[] = Array.from({ length: 2 * LENSES.length }, () => null);
  let version = -1;

  const add = (list: readonly Placed[], thing: (p: Placed) => number): CrowdPatch | null => {
    if (!list.length) return null;
    const data = new Float32Array(list.length * RECORD);
    const bits = new Uint32Array(data.buffer);
    const min: [number, number, number] = [Infinity, Infinity, Infinity];
    const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (const [i, p] of list.entries()) {
      data.set([p.x, p.y, p.z, 0, p.heading, 1], i * RECORD);
      bits[i * RECORD + 7] = ((thing(p) << 16) | (1 << 24)) >>> 0;
      min[0] = Math.min(min[0], p.x - 12);
      min[1] = Math.min(min[1], p.y);
      min[2] = Math.min(min[2], p.z - 12);
      max[0] = Math.max(max[0], p.x + 12);
      max[1] = Math.max(max[1], p.y + 8);
      max[2] = Math.max(max[2], p.z + 12);
    }
    const patch = crowd.add(data, min, max);
    patches.push(patch);
    return patch;
  };

  const build = (): void => {
    for (const patch of patches) patch.remove();
    patches.length = 0;
    // Copies: asking for a height ends the answer's life.
    const laid = city.laid();
    const roads = laid.roads.words.slice();
    const all = placeSigns(roads, laid.nodes.words.slice(), city.height);
    add(all, (p) => (p.shape === SHAPE.rail ? rails + tiltOf(p.rise) : p.shape));
    for (let group = 0; group < 2; group++)
      for (const [i, { shape, lens }] of LENSES.entries())
        lit[group * LENSES.length + i] = add(
          all.filter((p) => p.shape === shape && p.group === group),
          () => meshes.length + lens,
        );
  };

  const light = (time: number): void => {
    for (let group = 0; group < 2; group++) {
      const now = lightAt(time, group);
      for (let i = 0; i < LENSES.length; i++) {
        const patch = lit[group * LENSES.length + i];
        if (!patch) continue;
        const { state } = LENSES[i]!;
        patch.visible = state < 0 ? now === 0 : i < 3 ? now === state : now !== 0;
      }
    }
  };

  const update = (_dt: number, time: number): void => {
    const roads = city.stats[Stat.roads]!;
    if (roads !== version) {
      version = roads;
      build();
    }
    light(time);
  };

  return {
    update,
    async settle() {
      city.refresh();
      update(0, 0);
    },
  };
}
