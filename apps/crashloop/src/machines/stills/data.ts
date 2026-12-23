import type { Cluster } from "@vektor/cluster";
import type { Faults } from "./workloads";

const limit = (c: Cluster, ref: string, memory: string): void => {
  const [first] = c.get(ref)!["spec"].template.spec.containers;
  c.patch(ref, {
    spec: { template: { spec: { containers: [{ ...first, resources: { limits: { memory } } }] } } },
  });
};

/** As the console does it: from one of its pods, with its password. */
const publish = (c: Cluster, queue: string, count: number): void => {
  const from = `console/pod/${c.list("pod", "console")[0]!.metadata.name}`;
  for (let i = 0; i < count; i++)
    c.dial(from, "rabbitmq.platform", 5672, {
      protocol: "amqp",
      method: "publish",
      path: queue,
      headers: { user: "console", password: "crumbs" },
      body: "1",
    });
};

export const DATA: Faults = {
  /** The console has the wrong password for its database. */
  "db-password": [
    (c) => {
      c.patch("console/secret/console-secrets", { data: { DB_PASSWORD: "SHVudGVyMg==" } });
      for (const pod of c.list("pod", "console"))
        if (!pod.metadata.name.startsWith("accounts-db"))
          c.delete(`console/pod/${pod.metadata.name}`);
    },
    3,
  ],
  /** A customer's order that cannot be built, and then nobody to build anything. */
  operator: [
    (c) => {
      c.patch("loaf/loaf-megacorp", { spec: { version: "9.9.9" } });
      c.advance(40);
      c.patch("loaf-system/deployment/loaf-operator", { spec: { replicas: 0 } });
    },
    30,
  ],
  /** Three shifts of the invoice run: one still at it, one done, one that went wrong. */
  jobs: [
    (c) => {
      const cron = c.get("console/cronjob/invoice-run")!;
      for (const [name, command] of [
        ["invoice-run-failed", ["false"]],
        ["invoice-run-done", ["true"]],
        ["invoice-run-busy", ["sleep", "3600"]],
      ] as const)
        c.apply({
          apiVersion: "batch/v1",
          kind: "Job",
          metadata: {
            name,
            namespace: "console",
            ownerReferences: [
              {
                apiVersion: "batch/v1",
                kind: "CronJob",
                name: "invoice-run",
                uid: cron.metadata["uid"],
              },
            ],
          },
          spec: {
            backoffLimit: 0,
            template: {
              spec: {
                restartPolicy: "Never",
                containers: [{ name: "a", image: "busybox", command: [...command] }],
              },
            },
          },
        });
    },
    30,
  ],
  /** Nobody will be billed tonight. */
  suspended: [(c) => c.patch("console/cronjob/invoice-run", { spec: { suspend: true } }), 10],
  /** Nobody takes the invoices, and the mails wait too. */
  queue: [
    (c) => {
      c.patch("console/deployment/billing-worker", { spec: { replicas: 0 } });
      c.patch("console/deployment/mailer", { spec: { replicas: 0 } });
      c.advance(10);
      publish(c, "invoices", 4200);
      publish(c, "mails", 37);
    },
    5,
  ],
  /** The cache is gone. */
  "cache-down": [(c) => c.patch("platform/statefulset/redis", { spec: { replicas: 0 } }), 30],
  /** The cache is nearly full. */
  "cache-full": [(c) => limit(c, "platform/statefulset/redis", "9500Ki"), 60],
};
