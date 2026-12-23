/** The six lamp posts of the street: an arm, a lantern, and a flame as soon as Tam has hung one there. */
import type { Engine } from "@vektor/engine";
import { Flag, flag } from "@vektor/longshadow-wasm";
import { add, type Sim, type V3 } from "@vektor/shell";
import type { Part } from "../../game";
import { material, Site, type Stuff } from "../kit";
import { type Block, timber } from "../kit/ruin";
import { Stock } from "../kit/stock";

export function createLamps(
  engine: Engine,
  sim: Sim,
  posts: readonly Block[],
  stuffs: Readonly<Record<string, Stuff>>,
): Part {
  const site = new Site(engine, posts[2]!.at, stuffs, 160);
  const flames = new Stock();
  flames.box([0, 0, 0], [0.17, 0.24, 0.17], 1, 0.03);
  const transforms = engine.createTransforms(posts.length);
  const matrices = new Float32Array(posts.length * 16);
  const lit = new Uint8Array(posts.length).fill(2);
  const at = posts.map((post): V3 => add(post.at, [0, post.half[1] - 0.2, 0]));
  posts.forEach((post, i) => {
    timber(site.stock("timber"), post, post.half, [0, 0, 0], 1.2);
    const iron = site.stock("iron").stand(at[i]!, 0);
    // The lantern sits around the head of the post.
    for (const x of [-1, 1])
      for (const z of [-1, 1]) iron.box([x * 0.12, 0.1, z * 0.12], [0.02, 0.4, 0.02], 0.5, 0.003);
    iron.box([0, -0.1, 0], [0.28, 0.03, 0.28], 0.5, 0.005);
    iron.lathe(
      [0, 0.3, 0],
      [
        [0, 0.001],
        [0, 0.21],
        [0.03, 0.2],
        [0.14, 0.06],
        [0.2, 0.05],
        [0.21, 0.001],
      ],
      8,
      0.5,
    );
  });
  site.finish();
  engine.addBatch({
    mesh: engine.addMesh(flames.build()),
    material: material(engine, "sallow flame", {
      baseColor: [0.9, 0.7, 0.4],
      emissive: [9, 4.6, 1.5],
      roughness: 0.4,
    }),
    transforms,
    instances: Uint32Array.from(posts, (_, i) => i),
    castsShadow: false,
  });
  return {
    update() {
      let changed = false;
      for (let i = 0; i < posts.length; i++) {
        const on = Number(flag(sim, Flag.LAMP_POSTS + i));
        if (on === lit[i]) continue;
        lit[i] = on;
        changed = true;
        matrices.fill(0, i * 16, i * 16 + 16);
        matrices[i * 16] = matrices[i * 16 + 5] = matrices[i * 16 + 10] = on;
        for (let c = 0; c < 3; c++) matrices[i * 16 + 12 + c] = at[i]![c]! + (c === 1 ? 0.08 : 0);
        matrices[i * 16 + 15] = 1;
      }
      if (changed) transforms.write(matrices);
    },
  };
}
