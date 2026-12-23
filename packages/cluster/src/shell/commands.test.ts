/** The rest of the everyday commands, against the baseline. */
import { expect, test } from "vite-plus/test";
import { baseline, kubectl } from "../testing";

const inConsole = { namespace: "console" };

test("drain evicts; proxy says that it cannot; can-i --list has the rows of everybody", async () => {
  const cluster = baseline();
  cluster.advance(60);
  const drain = await kubectl(cluster, "drain node-3 --ignore-daemonsets --delete-emptydir-data", {
    flow: true,
  });
  expect(drain.code).toBe(0);
  expect(drain.out).toContain("evicting pod platform/vault-0\n");
  expect(drain.out).toContain("pod/vault-0 evicted\n");
  expect(drain.out).toContain("node/node-3 drained\n");
  expect((await kubectl(cluster, "proxy")).out).toBe(
    "error: kubectl proxy does not work on this terminal: nothing here could connect to it\n",
  );
  const rules = await kubectl(cluster, "auth can-i --list", inConsole);
  expect(rules.out).toContain("*.*                                             []");
  expect(rules.out).toContain("selfsubjectreviews.authentication.k8s.io        []");
}, 60_000);

test("rollout, wait, set and label on a deployment", async () => {
  const cluster = baseline();
  cluster.advance(60);
  const run = async (line: string) => (await kubectl(cluster, line, inConsole)).out;
  expect(await run("set env deploy/console-backend FOO=bar")).toBe(
    "deployment.apps/console-backend env updated\n",
  );
  const rolled = await kubectl(cluster, "rollout status deploy/console-backend", {
    ...inConsole,
    flow: true,
  });
  expect(rolled.out).toContain('deployment "console-backend" successfully rolled out');
  expect(await run("rollout history deploy/console-backend")).toContain("2         <none>");
  expect(await run("rollout undo deploy/console-backend")).toBe(
    "deployment.apps/console-backend rolled back\n",
  );
  const waited = await kubectl(cluster, "wait --for=condition=Available deploy/console-backend", {
    ...inConsole,
    flow: true,
  });
  expect(waited.out).toBe("deployment.apps/console-backend condition met\n");
  await run("label deploy console-backend team=toast");
  expect(await run("label deploy console-backend team=jam")).toBe(
    "error: 'team' already has a value (toast), and --overwrite is false\n",
  );
  expect(await run("events --for=deploy/console-backend")).toContain("ScalingReplicaSet");
}, 60_000);
