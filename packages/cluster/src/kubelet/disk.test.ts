import { expect, test } from "vite-plus/test";
import type { Cluster } from "../api";
import { baseline, kubectl } from "../testing";

const DATA = "/var/lib/postgresql/data";
const inDb = (c: Cluster, line: string) =>
  kubectl(c, ["exec", "-n", "console", "accounts-db-0", "--", "sh", "-c", line]);

test("disks have a size, and programs fill and free them", async () => {
  const c = baseline();
  c.advance(60);
  expect((await inDb(c, `df -h ${DATA}`)).out).toMatch(
    /Filesystem +Size +Used Avail Use% Mounted on\n\/dev\/nvme1n1 +20G +\S+ +19G +1% \/var\/lib\/postgresql\/data\n/,
  );
  expect((await inDb(c, `fallocate -l 19G ${DATA}/core.4242`)).code).toBe(0);
  expect((await inDb(c, `df -h ${DATA}`)).out).toMatch(/20G +19G +0 100%/);
  expect((await inDb(c, `ls -lh ${DATA}`)).out).toMatch(
    /-rw-r--r-- 1 root root +19G Mar 13 \d\d:\d\d core\.4242/,
  );
  expect((await inDb(c, `du -sh ${DATA}/*`)).out).toContain(`19G\t${DATA}/core.4242\n`);
  // Root may write into the reserve, but not for ever.
  expect((await inDb(c, `fallocate -l 5G ${DATA}/more`)).out).toContain(
    "fallocate: fallocate failed: No space left on device",
  );
  const dd = await inDb(c, `dd if=/dev/zero of=${DATA}/zero bs=1M count=2048`);
  expect(dd.out).toContain(`dd: error writing '${DATA}/zero': No space left on device`);
  expect(dd.code).toBe(1);
  expect((await inDb(c, `rm ${DATA}/core.4242 ${DATA}/zero ${DATA}/more`)).code).toBe(0);
  expect((await inDb(c, `rm ${DATA}/core.4242`)).out).toContain(
    `rm: cannot remove '${DATA}/core.4242': No such file or directory`,
  );
  expect((await inDb(c, "echo; dd if=/dev/zero of=/tmp/x bs=1M count=10")).out).toContain(
    "10485760 bytes (10 MB, 10 MiB) copied",
  );
  expect((await inDb(c, "du -sh /tmp")).out).toContain("11M\t/tmp");
});
