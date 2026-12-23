import { expect, test } from "vite-plus/test";
import { MANIFESTS } from "../controlplane/manifests";
import { PLAYER } from "../baseline";
import { createTerminal } from "../shell";
import { baseline, kubectlProgram } from "../testing";

const STAMP = String.raw`^Mar 13 08:\d\d:\d\d node-1 `;
const line = (text: string): RegExp => new RegExp(STAMP + text, "m");

test("the journal: what the kubelet and containerd do with a pod, with its image and its probe", async () => {
  const c = baseline();
  c.advance(30);
  c.apply({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: "crumb", namespace: "default" },
    spec: {
      nodeName: "node-1",
      containers: [
        {
          name: "web",
          image: "nginx:1.29",
          readinessProbe: { httpGet: { path: "/", port: 81 }, periodSeconds: 2 },
        },
        { name: "ghost", image: "docker.io/nobody/nothing:v0" },
      ],
    },
  });
  c.advance(30);
  const host = c.host("node-1")!;
  const kubelet = host.journal("kubelet").join("\n");
  expect(kubelet).toMatch(
    line(
      String.raw`kubelet\[812\]: I0313 08:00:3\d\.\d{6} +812 kubelet\.go:\d+\] "SyncLoop ADD" source="api" pods=\["default/crumb"\]`,
    ),
  );
  expect(kubelet).toMatch(
    /"SyncLoop \(PLEG\): event for pod" pod="default\/crumb" event=\{.*"Type":"ContainerStarted"/,
  );
  expect(kubelet).toMatch(
    /"Probe failed" probeType="Readiness" pod="default\/crumb" .*containerName="web" probeResult="failure" output="Get \\"http:\/\/10\.\S+:81\/\\": dial tcp \S+:81: connect: connection refused"/,
  );
  expect(kubelet).toMatch(
    /"Error syncing pod, skipping" err="failed to \\"StartContainer\\" for \\"ghost\\" with ErrImagePull/,
  );
  expect(host.journal("containerd").join("\n")).toMatch(
    line(
      String.raw`containerd\[641\]: time="2026-03-13T08:00:3\d\.\d{9}Z" level=info msg="PullImage`,
    ),
  );
});

test("a unit that is stopped writes nothing, and containers outlive it", async () => {
  const c = baseline();
  c.advance(30);
  const terminal = createTerminal({
    cluster: c,
    kubectl: await kubectlProgram(),
    user: PLAYER,
    host: "node",
  });
  const sh = async (typed: string): Promise<string> => {
    let out = "";
    await terminal.run(typed, { write: (_, text) => (out += text) });
    return out;
  };
  await sh("systemctl stop kubelet");
  c.advance(1);
  const { length } = c.host("control-1")!.journal("kubelet");
  expect(c.host("control-1")!.journal("kubelet").at(-1)).toMatch(
    /systemd\[1\]: Stopped kubelet\.service/,
  );
  c.advance(60);
  expect(c.host("control-1")!.journal("kubelet")).toHaveLength(length);
  await sh("systemctl start kubelet");
  c.advance(1);
  expect(await sh("journalctl -u kubelet -n 20")).toContain("Started kubelet.service");
  await sh("systemctl restart kubelet");
  c.advance(1);
  expect(await sh("journalctl -u kubelet -n 40")).toMatch(
    /Started kubelet[\s\S]*Stopped kubelet[\s\S]*Started kubelet/,
  );

  // Without the API server: crictl still knows all.
  await sh(`mv ${MANIFESTS}/kube-apiserver.yaml /tmp/`);
  c.advance(30);
  expect(await sh("crictl ps --name kube-apiserver")).not.toContain("Running");
  const id = (await sh("crictl ps -q --name etcd")).trim();
  expect(id).toMatch(/^[0-9a-f]{64}$/);
  expect(await sh(`crictl logs --tail 1 ${id}`)).toMatch(/^\{"level":"info".*\}\n$/);
  await sh(`crictl stop ${id}`);
  c.advance(5);
  expect(await sh("crictl ps -a --name etcd")).toMatch(/Running +etcd +1 [\s\S]*Exited +etcd +0 /);
});

test("a journal does not grow without end", () => {
  const c = baseline();
  c.advance(30);
  c.host("control-1")!.remove(`${MANIFESTS}/kube-apiserver.yaml`);
  c.advance(6000);
  expect(c.host("node-1")!.journal("kubelet").length).toBeLessThan(2001);
});
