import { expect, test } from "vite-plus/test";
import type { Manifest } from "../api";
import { small } from "../testing";

const on = (name: string, node: string): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name },
  spec: {
    nodeName: node,
    restartPolicy: "Never",
    containers: [
      {
        name: "a",
        image: "busybox",
        command: ["sleep", "20"],
        volumeMounts: [{ name: "v", mountPath: "/v" }],
      },
    ],
    volumes: [{ name: "v", persistentVolumeClaim: { claimName: "disk" } }],
  },
});

test("two pods on two nodes want one disk: the first gets it, then the other", () => {
  const c = small(
    {
      apiVersion: "v1",
      kind: "PersistentVolumeClaim",
      metadata: { name: "disk" },
      spec: {
        accessModes: ["ReadWriteOnce"],
        storageClassName: "fast",
        resources: { requests: { storage: "1Gi" } },
      },
    },
    on("one", "node-1"),
    on("two", "node-2"),
  );
  const phase = (name: string) => c.get(`default/pod/${name}`)!["status"].phase;
  c.advance(12);
  expect([phase("one"), phase("two")].toSorted()).toEqual(["Pending", "Running"]);
  c.advance(120);
  expect([phase("one"), phase("two")]).toEqual(["Succeeded", "Succeeded"]);
});
