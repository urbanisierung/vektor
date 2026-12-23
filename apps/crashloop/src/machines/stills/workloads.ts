import type { Cluster } from "@vektor/cluster";

/** By name: what to break, and how many seconds to wait for the symptoms. */
export type Faults = Readonly<
  Record<string, readonly [cause: (c: Cluster) => void, seconds: number]>
>;

const image = (ref: string, container: string, tag: string) => (c: Cluster) =>
  c.patch(ref, {
    spec: {
      template: {
        spec: {
          containers: [
            { ...c.get(ref)!["spec"].template.spec.containers[0], name: container, image: tag },
          ],
        },
      },
    },
  });

export const WORKLOADS: Faults = {
  /** One of each kind of broken pod in the console hall. */
  pods: [
    (c) => {
      c.patch("console/secret/console-secrets", { data: { DB_PASSWORD: "SHVudGVyMg==" } });
      for (const p of c
        .list("pod", "console")
        .filter((x) => x.metadata.name.startsWith("console-backend"))
        .slice(0, 2))
        c.delete(`console/pod/${p.metadata.name}`);
      image(
        "console/deployment/console-frontend",
        "console-frontend",
        "registry.hyperloaf.example/hyperloaf/console-frontend:5.13.0-friday",
      )(c);
      c.patch("console/deployment/mailer", {
        spec: { template: { spec: { nodeSelector: { disk: "floppy" } } } },
      });
      c.delete("console/service/accounts-db");
      c.patch("console/deployment/billing-worker", { spec: { replicas: 0 } });
    },
    45,
  ],
  /** Nobody behind the Service. */
  selector: [
    (c) =>
      c.patch("console/service/console-backend", { spec: { selector: { app: "console-backnd" } } }),
    12,
  ],
};
