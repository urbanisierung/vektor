import { expect, test } from "vite-plus/test";
import { PLAYER } from "../../baseline";
import { baseline, kubectlProgram } from "../../testing";
import { createTerminal } from "..";

async function world() {
  const cluster = baseline();
  cluster.advance(90);
  const kubectl = await kubectlProgram();
  const on = (host: string) => {
    const terminal = createTerminal({ cluster, kubectl, user: PLAYER, host });
    return async (line: string) => {
      let out = "";
      const code = await terminal.run(line, { write: (_, t) => (out += t) });
      return { code, out };
    };
  };
  return { cluster, node: on("node"), legacy: on("legacy") };
}

test("the node's disk: list, edit in place, move away and back", async () => {
  const { cluster, node } = await world();
  const disk = cluster.host("control-1")!;
  disk.write("/etc/kubernetes/manifests/a.yaml", "port: 2397\nbe-quick: yes\n");
  expect((await node("ls /etc/kubernetes/manifests")).out).toContain("a.yaml");
  await node("sed -i 's/2397/2379/' /etc/kubernetes/manifests/a.yaml");
  await node("sed -i '/be-quick/d' /etc/kubernetes/manifests/a.yaml");
  expect(disk.file("/etc/kubernetes/manifests/a.yaml")).toBe("port: 2379\n");
  expect((await node("mv /etc/kubernetes/manifests/a.yaml /tmp/")).code).toBe(0);
  expect(disk.file("/tmp/a.yaml")).toBe("port: 2379\n");
  expect((await node("mv /tmp/a.yaml /etc/kubernetes/manifests/")).code).toBe(0);
  expect((await node("grep -n 2379 /etc/kubernetes/manifests/a.yaml")).out).toBe("1:port: 2379\n");
});

test("the tape goes from legacy to control-1 and is restored there", async () => {
  const { cluster, node, legacy } = await world();
  const disk = cluster.host("control-1")!;
  expect((await legacy("cat README.txt")).out).toContain("/srv/tape");
  expect((await legacy("ls -l /srv/tape")).out).toContain("etcd-0300.db");
  expect((await legacy("scp /srv/tape/etcd-0300.db control-1:/tmp/etcd-0300.db")).code).toBe(0);
  disk.write("/var/lib/etcd/member/snap/db", "old\n");
  const restore = "etcdutl snapshot restore /tmp/etcd-0300.db --data-dir /var/lib/etcd";
  expect((await node(`${restore} --mark-compacted`)).out).toContain("not empty");
  await node("rm -rf /var/lib/etcd");
  expect((await node(`${restore} --bump-revision 1000000000 --mark-compacted`)).code).toBe(0);
  expect(disk.file("/var/lib/etcd/member/snap/db")).toContain("Kevin");
});

test("etcd's status as JSON", async () => {
  const { node } = await world();
  const { out } = await node(
    "etcdctl endpoint status -w json | jq -r '.[0].Status.header.revision'",
  );
  expect(Number(out)).toBeGreaterThan(1000);
});
