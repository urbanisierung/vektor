/** The pods in the building: placeholder boxes, one colour per state. */
import type { Engine, Material, Transforms } from "@vektor/engine";
import { Flat } from "@vektor/shell";
import type { ClusterView } from "../cluster/view";
import { MAX_PODS, PodFloor } from "./floor";
import { POD_STATES, PodState } from "./state";

const WIDTH = 0.7;
const HEIGHT = 0.9;

const LOOKS: Readonly<Record<number, Material>> = {
  [PodState.running]: { baseColor: [0.03, 0.3, 0.12], emissive: [0.01, 0.16, 0.05] },
  [PodState.pending]: { baseColor: [0.45, 0.33, 0.03], emissive: [0.2, 0.13, 0] },
  [PodState.crash]: { baseColor: [0.5, 0.02, 0.02], emissive: [0.6, 0.02, 0.01] },
  [PodState.terminating]: { baseColor: [0.2, 0.2, 0.22] },
  [PodState.done]: { baseColor: [0.05, 0.12, 0.3] },
};

export interface Pods {
  readonly floor: PodFloor;
  /** Once per frame. */
  update(dt: number): void;
}

export function createPods(engine: Engine, view: ClusterView): Pods {
  const floor = new PodFloor();
  view.onChange((changed, gone) => floor.take(changed, gone));
  const box = new Flat();
  box.box([0, HEIGHT / 2, 0], [WIDTH / 2, HEIGHT / 2, WIDTH / 2]);
  const mesh = engine.addMesh(box.build());
  const instances = Uint32Array.from({ length: MAX_PODS }, (_, i) => i);
  // Every state has all pods; those of another state have size 0 there.
  const sets: { data: Float32Array<ArrayBuffer>; transforms: Transforms }[] = [];
  for (let state = 0; state < POD_STATES; state++) {
    const transforms = engine.createTransforms(MAX_PODS);
    const data = new Float32Array(MAX_PODS * 16);
    transforms.write(data);
    engine.addBatch({
      mesh,
      material: engine.addMaterial(LOOKS[state]!),
      transforms,
      instances,
    });
    sets.push({ data, transforms });
  }
  return {
    floor,
    update(dt) {
      floor.update(dt);
      if (!floor.dirty) return;
      floor.dirty = false;
      for (let state = 0; state < POD_STATES; state++) {
        const { data, transforms } = sets[state]!;
        data.fill(0);
        for (let i = 0; i < MAX_PODS; i++) {
          const pod = floor.pods[i];
          if (!pod || pod.state !== state || pod.size === 0) continue;
          const m = i * 16;
          data[m] = data[m + 5] = data[m + 10] = pod.size;
          data[m + 12] = pod.at[0]!;
          data[m + 13] = pod.at[1]!;
          data[m + 14] = pod.at[2]!;
          data[m + 15] = 1;
        }
        transforms.write(data);
      }
    },
  };
}
