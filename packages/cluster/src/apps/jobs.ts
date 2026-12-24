/** What the CronJobs run: a few seconds of work, then the end. */
import type { App, Container } from "../api";
import { File } from "../kubelet/disk";
import { Database, isTrouble } from "./clients";
import { go, goError, stamp } from "./lib";

const DURATION = 4;

export const invoiceRun: App & { tags: readonly string[] } = {
  image: "hyperloaf/invoice-run",
  tags: ["2.8.3", "2.8.2"],
  start: (c) => go(c, "INFO", "invoice run started", { version: c.tag }),
  tick(c) {
    if (c.age < DURATION) return;
    for (const [host, port] of [
      [c.env["DB_HOST"] ?? "", 5432],
      [c.env["QUEUE_HOST"] ?? "", 5672],
    ] as const) {
      const reply = c.dial(host, port, { protocol: "tcp" });
      if (reply.error === undefined) continue;
      go(c, "ERROR", "invoice run failed", { err: goError(reply, host, port) });
      c.exit(1);
      return;
    }
    go(c, "INFO", "invoice run finished", { invoices: 3, lawyers_informed: 11 });
    c.exit(0);
  },
};

export const dbBackup: App & { tags: readonly string[] } = {
  image: "hyperloaf/db-backup",
  tags: ["1.2.0", "1.1.0"],
  start: (c) => c.log(`${stamp(c)} pg_dump: dumping database toast from ${c.env["DB_HOST"]}`),
  tick(c) {
    if (c.age < DURATION) return;
    const trouble = dump(c);
    c.log(`${stamp(c)} ${trouble ?? "backup written. Nobody has ever tried to restore one."}`);
    c.exit(trouble ? 1 : 0);
  },
};

function dump(c: Container): string | undefined {
  const host = c.env["DB_HOST"] ?? "";
  const db = new Database(c, {
    host,
    user: "engine",
    password: c.env["PGPASSWORD"] ?? "",
    database: "toast",
  });
  const reply = db.query("select pg_database_size('toast')");
  if (isTrouble(reply))
    return `pg_dump: error: connection to server at "${host}", port 5432 failed: ${reply.kind === "refused" ? reply.message : goError(reply.reply, host, 5432)}`;
  const disk = c.disk("/backup");
  if (!disk)
    return 'pg_dump: error: could not open output file "/backup/toast.dump": No such file or directory';
  const file = `toast-${stamp(c).slice(0, 10)}.dump`;
  // Compressed, a fifth of what the database takes.
  const size = Math.ceil(Number(reply.rows[0]![0]) / 5);
  delete disk[file];
  const room = c.space("/backup")!.free;
  disk[file] = new File(Math.min(size, room), c.now);
  return size > room
    ? "pg_dump: error: could not write to output file: No space left on device"
    : undefined;
}
