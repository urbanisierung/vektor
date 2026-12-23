import { expect, test } from "vite-plus/test";
import type { Manifest } from "../api";
import { baseline, kubectl } from "../testing";

const box = (args: string[]): object => ({
  spec: {
    restartPolicy: "Never",
    containers: [{ name: "box", image: "busybox", command: ["sh", "-c"], args }],
  },
});
const job = (name: string, spec: object, args = ["sleep 5"]): Manifest => ({
  apiVersion: "batch/v1",
  kind: "Job",
  metadata: { name, namespace: "default" },
  spec: { template: box(args), ...spec },
});

test("jobs count by index, wait when suspended and go after their time", async () => {
  const c = baseline();
  c.advance(30);
  const run = async (line: string): Promise<string> => (await kubectl(c, line)).out;
  c.apply(job("shards", { completionMode: "Indexed", completions: 3, parallelism: 2 }));
  c.apply(job("later", { suspend: true, ttlSecondsAfterFinished: 20 }));
  c.advance(5);
  expect(await run("get pods")).toMatch(/shards-0-\w{5}.*\n.*shards-1-\w{5}/);
  expect(await run("get jobs")).toMatch(/later\s+Suspended\s+0\/1/);
  c.advance(60);
  expect(await run("describe job shards")).toContain("Completed Indexes:  0-2");
  expect(await run(`patch job later -p {"spec":{"suspend":false}}`)).toContain("patched");
  c.advance(10);
  const described = await run("describe job later");
  expect(described).toMatch(/Normal\s+Suspended\s+.*Job suspended/);
  expect(described).toMatch(/Normal\s+Resumed\s+.*Job resumed/);
  c.advance(60);
  expect(await run("get job later")).toBe(
    'Error from server (NotFound): jobs.batch "later" not found\n',
  );
});

test("cronjobs follow their policy, make up for a suspension once, and know time zones", async () => {
  const c = baseline();
  const cron = (name: string, spec: object): Manifest => ({
    apiVersion: "batch/v1",
    kind: "CronJob",
    metadata: { name, namespace: "default" },
    spec: {
      schedule: "* * * * *",
      jobTemplate: { spec: { template: box(["sleep 90"]) } },
      ...spec,
    },
  });
  c.apply(cron("swap", { concurrencyPolicy: "Replace" }));
  c.apply(cron("wait", { concurrencyPolicy: "Forbid" }));
  c.apply(cron("nap", { suspend: true }));
  c.apply(cron("late", { suspend: true, schedule: "0 * * * *", startingDeadlineSeconds: 10 }));
  // Two minutes past nine in Berlin is two minutes past eight in UTC.
  c.apply(cron("berlin", { schedule: "2 9 * * *", timeZone: "Europe/Berlin" }));
  c.advance(130);
  const run = async (line: string): Promise<string> => (await kubectl(c, line)).out;
  expect(await run("describe cronjob swap")).toMatch(/SuccessfulDelete\s+.*Deleted job swap-/);
  expect(await run("describe cronjob wait")).toContain(
    "Not starting job because prior execution is running and concurrency policy is Forbid",
  );
  expect(c.list("job", "default").filter((j) => j.metadata.name.startsWith("nap"))).toEqual([]);
  c.patch("default/cronjob/nap", { spec: { suspend: false } });
  c.advance(2);
  expect(c.list("job", "default").filter((j) => j.metadata.name.startsWith("nap"))).toHaveLength(1);
  expect(await run("get cronjob berlin")).toMatch(/Europe\/Berlin\s+False\s+1\s+\d+s/);
  c.advance(3600);
  c.patch("default/cronjob/late", { spec: { suspend: false } });
  c.advance(2);
  expect(await run("describe cronjob late")).toContain(
    "Missed scheduled time to start a job: Fri, 13 Mar 2026 09:00:00 +0000",
  );
  expect(await run(`patch cronjob wait -p {"spec":{"timeZone":"Mars/Olympus"}}`)).toContain(
    'spec.timeZone: Invalid value: "Mars/Olympus": unknown time zone Mars/Olympus',
  );
});
