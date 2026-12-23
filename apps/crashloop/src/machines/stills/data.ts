import type { Cluster } from "@vektor/cluster";
import type { Faults } from "./workloads";

const limit = (c: Cluster, ref: string, memory: string): void => {
  const [first] = c.get(ref)!["spec"].template.spec.containers;
  c.patch(ref, {
    spec: { template: { spec: { containers: [{ ...first, resources: { limits: { memory } } }] } } },
  });
};

export const DATA: Faults = {
  /** The cache is gone. */
  "cache-down": [(c) => c.patch("platform/statefulset/redis", { spec: { replicas: 0 } }), 30],
  /** The cache is nearly full. */
  "cache-full": [(c) => limit(c, "platform/statefulset/redis", "9500Ki"), 60],
};
