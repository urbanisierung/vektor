import { expect, test } from "vite-plus/test";
import { baseline } from "../testing";

test("the machine behind a node: files, containers, units", () => {
  const cluster = baseline();
  cluster.advance(10);
  expect(cluster.host("node-9")).toBeUndefined();
  const host = cluster.host("control-1")!;
  host.write("/etc/motd", "hi\n");
  expect(cluster.host("control-1")!.file("/etc/motd")).toBe("hi\n");
  expect(host.files("/etc")).toContain("/etc/motd");
  const proxy = host.containers().find((c) => c.name === "kube-proxy")!;
  expect(proxy).toMatchObject({ state: "Running", attempt: 0 });
  expect(proxy.id).toMatch(/^[0-9a-f]{64}$/);
  expect(host.running("kubelet")).toBe(true);
  host.setRunning("kubelet", false);
  expect(cluster.get("node/control-1")!.metadata.annotations).toMatchObject({
    "hyperloaf.example/kubelet": "stopped",
  });
});
