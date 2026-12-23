import type { Cluster } from "@vektor/cluster";
import type { Faults } from "./workloads";

const restart = (c: Cluster, ...names: string[]): void => {
  for (const pod of c.list("pod", "console"))
    if (names.some((n) => pod.metadata.name.startsWith(n)))
      c.delete(`console/pod/${pod.metadata.name}`);
};

/** A ConfigMap and a Secret are gone, and whoever needs them has tried again. */
const shelves = (c: Cluster): void => {
  c.delete("console/configmap/console-config");
  c.delete("console/secret/console-secrets");
  restart(c, "console-backend", "mailer");
};

export const PAPER: Faults = {
  shelves: [shelves, 30],
};
