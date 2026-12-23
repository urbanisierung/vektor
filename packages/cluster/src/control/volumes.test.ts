import { expect, test } from "vite-plus/test";
import type { Cluster, Manifest } from "../api";
import { baseline, kubectl, small } from "../testing";

const patch = (c: Cluster, what: string[], p: object) =>
  kubectl(c, ["patch", ...what, "-p", JSON.stringify(p)]);
const request = (storage: string) => ({ spec: { resources: { requests: { storage } } } });
const said = (c: Cluster, namespace: string, name: string): string[] =>
  c
    .list("event", namespace)
    .filter((e) => e["involvedObject"].name === name)
    .map((e) => `${e["reason"]}: ${e["message"]}`);

test("a claim grows while its pod runs, where the class allows it", async () => {
  const c = baseline();
  c.advance(60);
  const claim = ["pvc", "data-accounts-db-0", "-n", "console"];
  expect((await patch(c, ["pvc", "backup", "-n", "loaf-grandma"], request("200Gi"))).out).toBe(
    'Error from server (Forbidden): persistentvolumeclaims "backup" is forbidden: only dynamically provisioned pvc can be resized and the storageclass that provisions the pvc must support resize\n',
  );
  expect((await patch(c, claim, request("10Gi"))).out).toContain(
    'The PersistentVolumeClaim "data-accounts-db-0" is invalid: spec.resources.requests.storage: Forbidden: field can not be less than status.capacity',
  );
  expect(
    (
      await patch(c, ["statefulset", "accounts-db", "-n", "console"], {
        spec: { volumeClaimTemplates: [] },
      })
    ).out,
  ).toContain("Forbidden: updates to statefulset spec for fields other than");
  await patch(c, claim, request("30Gi"));
  c.advance(1);
  expect((await kubectl(c, ["describe", ...claim])).out).toMatch(/Resizing +True/);
  c.advance(5);
  expect((await kubectl(c, ["describe", ...claim])).out).toMatch(
    /FileSystemResizePending +True[\s\S]*Waiting for user to \(re-\)start a pod/,
  );
  expect((await kubectl(c, ["get", ...claim])).out).toContain("20Gi");
  c.advance(10);
  expect((await kubectl(c, ["get", ...claim])).out).toContain("30Gi");
  expect((await kubectl(c, ["describe", ...claim])).out).not.toContain("Pending   True");
  const events = said(c, "console", "data-accounts-db-0");
  expect(events.map((e) => e.split(":")[0]).filter((r) => /Resiz|Expand/.test(r!))).toEqual([
    "ExternalExpanding",
    "Resizing",
    "FileSystemResizeRequired",
    "FileSystemResizeSuccessful",
  ]);
  const df = await kubectl(c, "exec -n console accounts-db-0 -- df -h /var/lib/postgresql/data");
  expect(df.out).toMatch(/nvme1n1 +30G /);
}, 30_000);

const claim = (name: string, spec: object = {}): Manifest => ({
  apiVersion: "v1",
  kind: "PersistentVolumeClaim",
  metadata: { name, namespace: "default" },
  spec: { accessModes: ["ReadWriteOnce"], resources: { requests: { storage: "1Gi" } }, ...spec },
});
const user = (name: string, claimName: string): Manifest => ({
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name, namespace: "default" },
  spec: {
    containers: [
      {
        name: "a",
        image: "busybox:1",
        command: ["sleep", "infinity"],
        volumeMounts: [{ name: "v", mountPath: "/data" }],
      },
    ],
    volumes: [{ name: "v", persistentVolumeClaim: { claimName } }],
  },
});

test("classes, a retained volume and its second life, one pod only", async () => {
  const c = small(claim("plain"), claim("odd", { storageClassName: "gold" }));
  c.advance(30);
  expect(said(c, "default", "plain")[0]).toContain(
    "no persistent volumes available for this claim and no storage class is set",
  );
  expect(said(c, "default", "odd")).toContain(
    'ProvisioningFailed: storageclass.storage.k8s.io "gold" not found',
  );
  await kubectl(c, [
    "annotate",
    "storageclass",
    "fast",
    "storageclass.kubernetes.io/is-default-class=true",
  ]);
  expect((await kubectl(c, "get storageclass")).out).toContain("fast (default)");
  c.advance(30);
  expect(c.get("default/persistentvolumeclaim/plain")!["status"].phase).toBe("Bound");

  c.apply(claim("kept", { storageClassName: "fast", accessModes: ["ReadWriteOncePod"] }));
  c.apply(user("first", "kept"));
  c.advance(20);
  c.apply(user("second", "kept"));
  c.advance(10);
  expect(said(c, "default", "second").join("\n")).toContain(
    "volume uses the ReadWriteOncePod access mode and is already in use by another pod",
  );
  await kubectl(c, "exec first -- fallocate -l 100M /data/precious");
  const volume = c.get("default/persistentvolumeclaim/kept")!["spec"].volumeName;
  await patch(c, ["pv", volume], { spec: { persistentVolumeReclaimPolicy: "Retain" } });
  for (const pod of ["first", "second"]) c.delete(`default/pod/${pod}`);
  c.advance(10);
  c.delete("default/persistentvolumeclaim/kept");
  c.advance(10);
  expect((await kubectl(c, `get pv ${volume}`)).out).toContain("Released");
  c.apply(claim("again", { storageClassName: "fast", volumeName: volume }));
  c.advance(10);
  expect(said(c, "default", "again").join("\n")).toContain("already bound to a different claim");
  await patch(c, ["pv", volume], { spec: { claimRef: null } });
  c.advance(20);
  expect(c.get("default/persistentvolumeclaim/again")!["status"].phase).toBe("Bound");
  c.apply(user("third", "again"));
  c.advance(20);
  expect((await kubectl(c, "exec third -- ls -lh /data")).out).toContain("100M");
  // Reserved by name for a claim that comes back.
  c.delete("default/pod/third");
  c.advance(5);
  c.delete("default/persistentvolumeclaim/again");
  c.advance(10);
  await patch(c, ["pv", volume], { spec: { claimRef: { uid: null } } });
  c.advance(5);
  expect(c.get(`persistentvolume/${volume}`)!["status"].phase).toBe("Available");
  c.apply(claim("again", { storageClassName: "fast", volumeName: volume }));
  c.advance(10);
  expect(c.get("default/persistentvolumeclaim/again")!["status"].phase).toBe("Bound");
}, 30_000);
