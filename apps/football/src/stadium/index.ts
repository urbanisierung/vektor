/** The stands around the pitch. Now steps of concrete; workstream `stadium` builds the four grounds, `fans` fills them. */
import { Mesher } from "@vektor/shell";
import { linear } from "../colour";
import type { Part, Stage } from "../part";
import { SURFACES } from "../surfaces";
import { groundOf } from "./ground";

export function createStadium({ engine, fixture, places }: Stage): Part {
  const { gantry, tunnel, benches, free, top, radius } = groundOf(fixture.home);
  Object.assign(places, {
    gantry: [...gantry],
    tunnel: [...tunnel],
    benches: benches.map((b) => [...b]),
    free: { ...free },
    top,
    radius,
  });
  const one = engine.createTransforms(1);
  one.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  const steps = new Mesher();
  const seats = new Mesher();
  for (let row = 0; row < 36; row++) {
    const y = 1 + row * 0.46;
    const out = row * 0.8;
    for (const s of [-1, 1]) {
      const z = s * (44 + out);
      const x = s * (63 + out);
      steps.box([0, y / 2, z], [58, y / 2, 0.4]);
      steps.box([x, y / 2, 0], [0.4, y / 2, 40]);
      seats.box([0, y + 0.22, z + s * 0.2], [57.5, 0.22, 0.05]);
      seats.box([x + s * 0.2, y + 0.22, 0], [0.05, 0.22, 39.5]);
    }
  }
  const put = (mesher: Mesher, material: Parameters<typeof engine.addMaterial>[0]): void => {
    engine.addBatch({
      mesh: engine.addMesh(mesher.build()),
      material: engine.addMaterial(material),
      transforms: one,
      instances: new Uint32Array([0]),
    });
  };
  put(steps, {
    baseColor: [0.42, 0.42, 0.41],
    roughness: 1,
    layer: SURFACES["concrete"]!,
    tiling: 0.25,
  });
  put(seats, { baseColor: linear(fixture.home.home.shirt), roughness: 0.5 });
  return { update() {} };
}
