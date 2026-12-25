/** Bridges and the mouths of tunnels. Placed anew when a road has changed; between that they cost nothing but their picture. */
import type { Batch, MeshId, MaterialId, Transforms } from "@vektor/engine";
import { isLean } from "@vektor/engine";
import { Stat } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../../game";
import { SURFACES } from "../../surfaces";
import { PARTS, placeBridges } from "./place";
import { STUFFS } from "./shapes";

export function createBridges({ engine, city }: Setup): Part {
  const reach = isLean(engine.context.quality.tier) ? 0.5 : 1;
  const pools = PARTS.map((name) => ({
    name,
    made: null as { mesh: MeshId; material: MaterialId } | null,
    batch: null as Batch | null,
    transforms: null as Transforms | null,
    data: new Float32Array(0),
    count: 0,
  }));
  let version = -1;

  const fill = (pool: (typeof pools)[number], matrices: readonly number[]): void => {
    const count = matrices.length / 16;
    if (!count && !pool.count) return;
    if (matrices.length > pool.data.length) {
      const { mesh, surface, near, far, ...stuff } = STUFFS[pool.name];
      pool.made ??= {
        mesh: engine.addMesh(mesh()),
        material: engine.addMaterial({ ...stuff, ...(surface && { layer: SURFACES[surface]! }) }),
      };
      // What was there draws nothing from now on.
      if (pool.batch) pool.batch.visible = false;
      let room = Math.max(16, pool.data.length / 16);
      while (room < count) room *= 2;
      pool.data = new Float32Array(room * 16);
      pool.transforms = engine.createTransforms(room);
      pool.batch = engine.addBatch({
        ...pool.made,
        transforms: pool.transforms,
        instances: Uint32Array.from({ length: room }, (_, i) => i),
        castsShadow: pool.name !== "farRail",
        ...(near && { near: near * reach }),
        ...(far && { far: far * reach }),
      });
    }
    pool.data.fill(0);
    pool.data.set(matrices);
    pool.transforms!.write(pool.data);
    pool.count = count;
  };

  return {
    update() {
      const roads = city.stats[Stat.roads]!;
      if (roads === version) return;
      version = roads;
      const laid = city.laid();
      // Copies: asking for a height ends the answers' life.
      const [words, nodes] = [laid.roads.words.slice(), laid.nodes.words.slice()];
      const placed = placeBridges(words, nodes, city.height);
      for (const pool of pools) fill(pool, placed[pool.name]);
    },
  };
}
