/** The red lamps on the corners of the high roofs, which swell and fade slowly all over the city: Tokyo's night from far away. */
import { Shape } from "@vektor/shell/shape";
import type { Part, Stage } from "../../../part";
import places from "./beacons.json";

/** Seconds for one of the two halves to burn. */
const BEAT = 1.5;

export function createBeacons({ engine }: Stage): Part {
  const place = engine.createTransforms(1);
  place.write(Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
  const material = engine.addMaterial({
    baseColor: [0.3, 0.02, 0.02],
    roughness: 0.6,
    lines: true,
    emissive: [14, 0.4, 0.2],
    atNight: true,
  });
  /** One half burns always, the others take turns. */
  const groups = [0, 1, 2].map(() => new Shape([4, 4], null, true));
  for (let i = 0; i < places.length; i += 3) {
    const house = (places[i]! >> 5) * 7 + (places[i + 2]! >> 5);
    groups[Math.abs(house) % 3]!.lamp([places[i]!, places[i + 1]!, places[i + 2]!], 0.45);
  }
  const batches = groups.map((shape) =>
    engine.addBatch({
      mesh: engine.addMesh(shape.build()),
      material,
      transforms: place,
      instances: Uint32Array.of(0),
      castsShadow: false,
    }),
  );
  return {
    update({ time }) {
      const turn = Math.floor(time / BEAT) % 2;
      batches[1]!.visible = turn === 0;
      batches[2]!.visible = turn === 1;
    },
  };
}
