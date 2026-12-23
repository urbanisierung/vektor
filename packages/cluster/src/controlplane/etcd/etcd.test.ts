import { expect, test } from "vite-plus/test";
import type { Cluster } from "../../api";
import { PLAYER } from "../../baseline";
import { snapshotOf } from "../../index";
import { createTerminal } from "../../shell";
import { baseline, kubectl, kubectlProgram } from "../../testing";
import { MANIFESTS } from "../manifests";
import { etcdctl } from "./tools";

async function world() {
  const c = baseline();
  c.advance(60);
  const program = await kubectlProgram();
  const at = (host: string) => {
    const terminal = createTerminal({ cluster: c, kubectl: program, user: PLAYER, host });
    return async (line: string) => {
      let out = "";
      const code = await terminal.run(line, { write: (_, text) => (out += text) });
      return { code, out };
    };
  };
  return { c, node: at("node"), legacy: at("legacy") };
}
const ADMIN = "kubectl --kubeconfig /etc/kubernetes/super-admin.conf";
const CERTIFICATES =
  "--endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key";
const inPod = (c: Cluster, line: string) =>
  c.exec("kube-system/pod/etcd-control-1", undefined, line.split(" "), "");

test("etcdctl: with certificates by flags or by environment, and what it says without", async () => {
  const { c, node } = await world();
  const healthy =
    /^https:\/\/127\.0\.0\.1:2379 is healthy: successfully committed proposal: took = /;
  expect((await node("etcdctl endpoint health")).out).toMatch(healthy);
  expect(inPod(c, `etcdctl ${CERTIFICATES} endpoint health`).stdout).toMatch(healthy);
  const bare = inPod(c, "etcdctl endpoint health");
  expect(bare.code).toBe(1);
  expect(bare.stderr).toMatch(
    /127\.0\.0\.1:2379 is unhealthy: failed to commit proposal: context deadline exceeded\nError: unhealthy cluster\n$/,
  );
  await node("export ETCDCTL_CERT= ETCDCTL_KEY= ETCDCTL_CACERT=");
  expect((await node("etcdctl member list")).out).toMatch(/\nError: context deadline exceeded\n$/);
  expect((await node("etcdctl --cert=/tmp/no.crt --key=/tmp/no.key member list")).out).toBe(
    "Error: open /tmp/no.crt: no such file or directory\n",
  );
  const host = c.host("control-1")!;
  const env = { ETCDCTL_ENDPOINTS: "https://127.0.0.1:2379" };
  expect(etcdctl(["member", "list"], { host, cluster: c, env }).code).toBe(1);
});

test("etcdctl reads the objects under the keys of the API server", async () => {
  const { node } = await world();
  const { out } = await node("etcdctl get /registry/services/specs/console --prefix --keys-only");
  expect(out).toContain("/registry/services/specs/console/console-backend\n\n");
  expect((await node("etcdctl get /registry/namespaces/console")).out).toContain("console");
  expect((await node("etcdctl member list -w table")).out).toMatch(
    /│ +[0-9a-f]{15,16} │ started │ control-1 │ https:\/\/10\.0\.0\.10:2380 │ https:\/\/10\.0\.0\.10:2379 │ +false │/,
  );
});

test("a full database: writes fail, reads work; compact, defragment, disarm", async () => {
  const { c, node } = await world();
  const host = c.host("control-1")!;
  const file = `${MANIFESTS}/etcd.yaml`;
  const name = "- --name=control-1";
  host.write(file, host.file(file)!.replace(name, `${name}\n    - --quota-backend-bytes=8000000`));
  c.advance(20);
  await kubectl(c, "create configmap crumbs -n console --from-literal=a=b");
  // A program that writes 100 kB each second.
  for (let i = 0; i < 70; i++) {
    c.patch("console/configmap/crumbs", { data: { a: `${i}`.repeat(50_000) } });
    c.advance(1);
  }
  const create = "create configmap more -n console --from-literal=a=b";
  expect(await kubectl(c, create)).toEqual({
    code: 1,
    out: "error: failed to create configmap: etcdserver: mvcc: database space exceeded\n",
  });
  expect((await kubectl(c, "get configmap crumbs -n console")).code).toBe(0);
  expect((await kubectl(c, "get --raw=/readyz")).out).toBe("ok");
  expect((await node("etcdctl alarm list")).out).toMatch(/^memberID:\d+ alarm:NOSPACE\n$/);
  // What is not stored needs no room.
  expect((await kubectl(c, "exec -n kube-system etcd-control-1 -- etcd --version")).code).toBe(0);
  expect((await kubectl(c, "auth can-i create pods")).out).toBe("yes\n");
  const health = await node("etcdctl endpoint health");
  expect(health.code).toBe(1);
  expect(health.out).toContain("is unhealthy: failed to commit proposal: Active Alarm(s): NOSPACE");
  expect((await node("etcdctl endpoint status -w table")).out).toContain("alarm:NOSPACE");
  c.advance(20);
  expect((await node("journalctl -u kubelet -n 5")).out).toContain(
    '"Failed to update lease" err="etcdserver: mvcc: database space exceeded"',
  );
  const size = async () =>
    Number((await node("etcdctl endpoint status -w json | jq -r '.[0].Status.dbSize'")).out);
  expect(await size()).toBeGreaterThan(8_000_000);
  await node("rev=$(etcdctl endpoint status -w json | jq -r '.[0].Status.header.revision')");
  expect((await node("etcdctl compact $rev")).out).toMatch(/^compacted revision \d+\n$/);
  expect((await node("etcdctl compact $rev")).out).toContain(
    "Error: etcdserver: mvcc: required revision has been compacted",
  );
  expect(await size()).toBeGreaterThan(8_000_000);
  // Room alone is not enough: the alarm stays until somebody takes it back.
  expect((await node("etcdctl defrag")).out).toContain("Finished defragmenting etcd member");
  expect(await size()).toBeLessThan(4_000_000);
  expect((await kubectl(c, create)).code).toBe(1);
  await node("etcdctl alarm disarm");
  expect((await kubectl(c, create)).out).toBe("configmap/more created\n");
  c.advance(60);
  expect((await kubectl(c, "get nodes --no-headers")).out.match(/ Ready /g)).toHaveLength(6);
});

test("a cut or edited snapshot is not restored", async () => {
  const { c, node } = await world();
  const host = c.host("control-1")!;
  const text = snapshotOf(c);
  host.write("/tmp/good.db", text);
  host.write("/tmp/cut.db", text.slice(0, 5000));
  host.write("/tmp/edited.db", text.replace("console", "konsole"));
  host.write("/tmp/toast.db", "toast");
  const { out } = await node("etcdutl snapshot status /tmp/good.db");
  expect(out).toMatch(/^[0-9a-f]{8}, \d+, \d+, [\d.]+ [kM]B, 3\.7\.0\n$/);
  expect((await node("etcdutl snapshot status /tmp/cut.db")).out).toContain(
    "Error: snapshot file integrity check failed",
  );
  const restore = (name: string) =>
    node(`etcdutl snapshot restore /tmp/${name}.db --data-dir /tmp/${name}`);
  expect(await restore("cut")).toMatchObject({ code: 1 });
  expect((await restore("edited")).out).toMatch(
    /Error: expected sha256 \[[\d ]+\], got \[[\d ]+\]/,
  );
  expect(await restore("toast")).toMatchObject({ code: 1 });
  expect((await restore("good")).out).toContain("restored snapshot");
  expect((await restore("good")).out).toBe(
    'Error: data-dir "/tmp/good" not empty or could not be read\n',
  );
  expect(host.files("/tmp/good/member")).toEqual([
    "/tmp/good/member/snap/db",
    "/tmp/good/member/wal/0000000000000000-0000000000000000.wal",
  ]);
});

test("the data is gone: an empty cluster, until the tape is restored", async () => {
  const { c, node, legacy } = await world();
  const host = c.host("control-1")!;
  expect(host.files("/var/lib/etcd/member")).toContain("/var/lib/etcd/member/snap/db");
  const containers = c.host("node-1")!.containers().length;
  await node("rm /var/lib/etcd/member/snap/db");
  c.advance(9);
  expect(c.host("node-1")!.containers()).toHaveLength(containers);
  c.advance(60);
  expect((await node("kubectl get nodes")).out).toContain(
    'User "you" cannot list resource "nodes"',
  );
  expect((await node(`${ADMIN} get namespaces -o name`)).out).toBe(
    "namespace/default\nnamespace/kube-node-lease\nnamespace/kube-public\nnamespace/kube-system\n",
  );
  expect((await node(`${ADMIN} get nodes --no-headers`)).out.match(/ Ready /g)).toHaveLength(6);
  expect((await node(`${ADMIN} get pods -A -o name`)).out.trim().split("\n")).toHaveLength(4);
  expect(c.host("node-1")!.containers()).toEqual([]);

  await legacy("scp /srv/tape/etcd-0300.db control-1:/tmp/etcd-0300.db");
  await node("mv /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/");
  await node("mv /etc/kubernetes/manifests/etcd.yaml /tmp/");
  c.advance(5);
  // etcdutl needs no etcd.
  expect((await node("crictl ps -q --name etcd")).out).toBe("");
  await node("rm -rf /var/lib/etcd");
  const { code, out } = await node(
    "etcdutl snapshot restore /tmp/etcd-0300.db --data-dir /var/lib/etcd --bump-revision 1000000000 --mark-compacted",
  );
  expect(code).toBe(0);
  expect(out).toMatch(
    /bumping latest revision\t\{"latest-revision": \d+, "bump-amount": 1000000000/,
  );
  await node("mv /tmp/etcd.yaml /etc/kubernetes/manifests/");
  await node("mv /tmp/kube-apiserver.yaml /etc/kubernetes/manifests/");
  c.advance(120);
  expect((await node("kubectl get namespaces -o name")).out).toContain("namespace/loaf-grandma");
  expect((await node("kubectl get pods -A --no-headers | grep -v Running")).out).toBe("");
  expect((await node("kubectl get nodes --no-headers")).out.match(/ Ready /g)).toHaveLength(6);
  const version = await node(
    "kubectl get namespace console -o jsonpath={.metadata.resourceVersion}",
  );
  expect(Number(version.out)).toBeGreaterThan(0);
  expect(c.revision).toBeGreaterThan(1_000_000_000);
  expect((await node("curl -s https://grandma.hyperloaf.example")).out).toContain("golden");
  // Without the bindings of the baseline, admin.conf would be nobody.
  expect((await node(`${ADMIN.replace("super-", "")} get nodes`)).code).toBe(0);
});

test("a snapshot of now brings back what was deleted later", async () => {
  const { c, node } = await world();
  expect((await node("etcdctl snapshot save /tmp/now.db")).out).toContain(
    "Snapshot saved at /tmp/now.db\nServer version 3.7.0\n",
  );
  expect((await node("etcdctl snapshot save /nowhere/now.db")).out).toContain(
    "no such file or directory",
  );
  await kubectl(c, "delete namespace monitoring --wait=false");
  c.advance(40);
  expect((await kubectl(c, "get namespace monitoring")).code).toBe(1);
  await node("etcdutl snapshot restore /tmp/now.db --data-dir /var/lib/etcd-new");
  const host = c.host("control-1")!;
  const file = `${MANIFESTS}/etcd.yaml`;
  host.write(file, host.file(file)!.replace("path: /var/lib/etcd\n", "path: /var/lib/etcd-new\n"));
  c.advance(150);
  expect((await kubectl(c, "get pods -n monitoring --no-headers")).out).toContain("prometheus");
  expect((await kubectl(c, "get pods -A --no-headers")).out).not.toMatch(/Pending|Error|BackOff/);
});

test("the backup of the night is older than any loss", () => {
  const c = baseline();
  c.advance(5);
  c.host("control-1")!.remove("/var/lib/etcd/member/snap/db");
  c.advance(60);
  expect(c.get("namespace/console")).toBeUndefined();
  expect(snapshotOf(c)).toContain('"name":"console"');
});
