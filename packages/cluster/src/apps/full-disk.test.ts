import { expect, test } from "vite-plus/test";
import type { App, Cluster } from "../api";
import { BASELINE } from "../baseline";
import { createCluster } from "../cluster";
import { baseline, kubectl } from "../testing";
import { APPS } from ".";
import { words } from "./programs/words";

const DATA = "/var/lib/postgresql/data";
const run = (c: Cluster, ref: string, line: string) => c.exec(ref, undefined, words(line), "");
const db = "console/pod/accounts-db-0";
const psql = (c: Cluster, sql: string) =>
  c.exec(db, undefined, ["psql", "-U", "postgres", "accounts", "-Atc", sql], "");
const INSERT = "insert into invoices (customer_id, amount, status) values (1, 1, 'open')";

test("postgres on a full disk refuses writes, reads on, and recovers", async () => {
  const c = baseline();
  c.advance(60);
  expect(psql(c, "select pg_size_pretty(pg_database_size('accounts'))").stdout).toBe("7761 kB\n");
  run(c, db, `fallocate -l 19G ${DATA}/core.1`);
  expect(psql(c, INSERT).stderr).toBe(
    'ERROR:  could not extend file "base/16384/24592": No space left on device\nHINT:  Check free disk space.\n',
  );
  expect(psql(c, "update customers set plan = 'x' where id = 1").stderr).toContain(
    "could not extend file",
  );
  expect(psql(c, "select count(*) from invoices").code).toBe(0);
  expect(c.logs(db).join("\n")).toMatch(
    /ERROR: {2}could not extend file "base[^\n]*\n.*HINT: {2}Check free/,
  );
  run(c, db, `rm ${DATA}/core.1`);
  expect(psql(c, INSERT).stdout).toBe("INSERT 0 1\n");
  expect(
    psql(c, "truncate invoices; vacuum full; select pg_relation_size('invoices')").stdout,
  ).toContain("0\n");

  // Nothing at all left: the server cannot go on.
  run(c, db, `dd if=/dev/zero of=${DATA}/fill bs=1M`);
  c.advance(1);
  expect(c.logs(db, undefined, true).join("\n")).toContain("PANIC:  could not write to file");
  c.advance(30);
  const last = c.logs(db).join("\n");
  expect(last).toContain('could not write lock file "postmaster.pid": No space left on device');
  const shown = await kubectl(c, "get pod -n console accounts-db-0");
  expect(shown.out).toMatch(/0\/1 +(CrashLoopBackOff|Error)/);
  // More room, and it comes back by itself.
  expect(
    (
      await kubectl(c, [
        "patch",
        "pvc",
        "data-accounts-db-0",
        "-n",
        "console",
        "-p",
        '{"spec":{"resources":{"requests":{"storage":"30Gi"}}}}',
      ])
    ).code,
  ).toBe(0);
  c.advance(120);
  expect((await kubectl(c, "get pod -n console accounts-db-0")).out).toContain("1/1     Running");
});

/** A producer that the mailer cannot keep up with. */
const flood: App & { tags: readonly string[] } = {
  image: "test/flood",
  tags: ["1"],
  tick(c) {
    for (let i = 0; i < 2000; i++)
      if (
        c.dial("rabbitmq.platform", 5672, {
          protocol: "amqp",
          method: "publish",
          path: "flood",
          headers: { user: "console", password: "crumbs" },
          body: "x",
        }).error !== undefined
      )
        break;
  },
};

test("rabbitmq blocks publishers on a disk or memory alarm, consumers go on", () => {
  const c = createCluster({ apps: [...APPS, flood], manifests: BASELINE });
  c.advance(60);
  const mq = "platform/pod/rabbitmq-0";
  run(c, mq, "fallocate -l 9700M /var/lib/rabbitmq/core");
  c.advance(2);
  expect(run(c, mq, "rabbitmqctl status").stdout).toContain(
    "Alarms\n\nFree disk space alarm on node rabbit@rabbitmq-0\n",
  );
  expect(c.logs(mq).join("\n")).toContain("Publishers will be blocked until this alarm clears");
  c.advance(100);
  const backend = c
    .list("pod", "console")
    .find((p) => p.metadata.name.startsWith("console-backend"))!;
  expect(c.logs(`console/pod/${backend.metadata.name}`).join("\n")).toContain(
    "Connection blocked: low on disk",
  );
  run(c, mq, "rm /var/lib/rabbitmq/core");
  c.advance(2);
  expect(run(c, mq, "rabbitmq-diagnostics alarms").stdout).toContain("reported no alarms");
  c.apply({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "flood", namespace: "default" },
    spec: { containers: [{ name: "a", image: "test/flood:1" }] },
  });
  c.advance(40);
  expect(run(c, mq, "rabbitmq-diagnostics alarms").stdout).toContain(
    "Memory alarm on node rabbit@rabbitmq-0",
  );
});

test("the backup fails on a full volume", () => {
  const c = baseline();
  c.advance(10);
  const backup = (name: string): void => {
    const cron = c.get("loaf-grandma/cronjob/db-backup")!;
    c.apply({
      apiVersion: "batch/v1",
      kind: "Job",
      metadata: { name, namespace: "loaf-grandma" },
      spec: cron["spec"].jobTemplate.spec,
    });
    c.advance(30);
  };
  const logOf = (job: string): string =>
    c
      .logs(
        `loaf-grandma/pod/${c.list("pod", "loaf-grandma").find((p) => p.metadata.name.startsWith(job))!.metadata.name}`,
      )
      .join("\n");
  backup("one");
  expect(logOf("one")).toContain("backup written");
  c.apply({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "fill", namespace: "loaf-grandma" },
    spec: {
      restartPolicy: "Never",
      containers: [
        {
          name: "a",
          image: "busybox:1",
          command: ["sh", "-c", "fallocate -l 99G /backup/x; sleep 5"],
          volumeMounts: [{ name: "b", mountPath: "/backup" }],
        },
      ],
      volumes: [{ name: "b", persistentVolumeClaim: { claimName: "backup" } }],
      // The volume is attached to one node only.
      nodeName: c.list("pod", "loaf-grandma").find((p) => p.metadata.name.startsWith("one"))![
        "spec"
      ].nodeName,
    },
  });
  c.advance(20);
  backup("two");
  expect(logOf("two")).toContain(
    "pg_dump: error: could not write to output file: No space left on device",
  );
});

/** One mail every ten seconds. */
const post: App & { tags: readonly string[] } = {
  image: "test/post",
  tags: ["1"],
  tick(c) {
    if (c.age % 10 === 0)
      c.dial("rabbitmq.platform", 5672, {
        protocol: "amqp",
        method: "publish",
        path: "turns",
        headers: { user: "console", password: "crumbs" },
        body: "x",
      });
  },
};

test("consumers of one queue take turns, whoever asks first", () => {
  const c = createCluster({ apps: [...APPS, post], manifests: BASELINE });
  c.advance(60);
  const start = (name: string, image: string): void => {
    c.apply({
      apiVersion: "v1",
      kind: "Pod",
      metadata: { name, namespace: "default" },
      spec: {
        containers: [
          {
            name: "a",
            image,
            env: [
              { name: "QUEUE_HOST", value: "rabbitmq.platform" },
              { name: "QUEUE_PASSWORD", value: "crumbs" },
              { name: "QUEUE", value: "turns" },
            ],
          },
        ],
      },
    });
  };
  const mailer = "registry.hyperloaf.example/hyperloaf/mailer:1.19.6";
  start("post", "test/post:1");
  start("first", mailer);
  c.advance(2);
  start("second", mailer);
  c.advance(120);
  const sent = (name: string) =>
    c.logs(`default/pod/${name}`).filter((l) => l.includes("sent")).length;
  expect(sent("first")).toBeGreaterThan(3);
  expect(Math.abs(sent("first") - sent("second"))).toBeLessThanOrEqual(1);
  // Alone again, one of them gets all the mail.
  const before = sent("second");
  c.delete("default/pod/first");
  c.advance(120);
  expect(sent("second") - before).toBeGreaterThan(9);
});
