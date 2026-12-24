/** A customer's cluster: gateway, engine, archiver. */
import type { App, Container, Reply } from "../api";
import { Database, isTrouble, type Trouble } from "./clients";
import { busy, handled } from "./load";
import { answer, every, get, go, goError, java, javaError, OPEN, page, parseUrl } from "./lib";

type Tagged = App & { tags: readonly string[] };
const ENGINE = "hyperloaf/toast-engine";
const BOOT = 3;

const open = (c: Container): Database =>
  new Database(c, {
    host: c.env["DB_HOST"] ?? "localhost",
    user: c.env["DB_USER"] ?? "",
    password: c.env["DB_PASSWORD"] ?? "",
    database: "toast",
  });
const inJava = (t: Trouble, host: string): string =>
  t.kind === "refused" ? t.message : javaError(t.reply, host, 5432);
const inGo = (t: Trouble, host: string): string =>
  t.kind === "refused"
    ? `pq: ${t.message.split("\n")[0]!.replace(/(FATAL|ERROR):  /, "")}`
    : goError(t.reply, host, 5432);

export const toastEngine: Tagged = {
  image: ENGINE,
  tags: ["3.4.1", "3.4.0", "3.3.9", "3.3.8", "3.5.0-rc1"],
  start(c) {
    c.memory["db"] = open(c);
    java(
      c,
      "INFO",
      "main",
      "e.h.toast.engine.Broker",
      `Broker ${c.env["HOSTNAME"]?.split("-").at(-1)} of ${c.pod.metadata.namespace} starts, version ${c.tag}, browning ${c.file("/etc/engine/BROWNING_DEFAULT") ?? "4"}`,
    );
  },
  tick(c) {
    c.use(60, 260);
    if (c.age < BOOT || (c.memory["up"] && c.age % 15 !== 0)) return;
    const db = c.memory["db"] as Database;
    const reply = db.query("select count(*) from toasts");
    if (!isTrouble(reply)) {
      if (!c.memory["up"])
        java(
          c,
          "INFO",
          "main",
          "e.h.toast.engine.Broker",
          "Partition 1 healthy, ready to toast on port 26500",
        );
      c.memory["up"] = true;
      const disk = c.disk("/data");
      if (disk) disk["position"] = c.now;
      return;
    }
    c.memory["up"] = false;
    java(
      c,
      "ERROR",
      "exporter-1",
      "e.h.toast.engine.Exporter",
      `Cannot reach the toast database ${db.login.host}: ${inJava(reply, db.login.host)}`,
    );
    if (reply.kind === "refused") c.exit(1);
  },
  serve(c, port, message) {
    if (port !== 26500 || c.age < BOOT) return null;
    if (message.protocol === "tcp") return OPEN;
    if (message.path === "/healthz") return answer({ status: "UP" });
    if (!c.memory["up"])
      return answer({ status: "DOWN", reason: "toast database not reachable" }, 503);
    return answer({ status: "UP", broker: c.env["HOSTNAME"], version: c.tag });
  },
};

/** The state of the engine behind ENGINE_URL, in the words of Go. */
function askEngine(c: Container, path: string): { reply?: Reply; trouble?: string } {
  const url = c.env["ENGINE_URL"] ?? "";
  const reply = get(c, url, path);
  const at = parseUrl(url);
  if (reply.error !== undefined)
    return {
      trouble: `Get "${url}${path}": ${at ? goError(reply, at.host, at.port) : "unsupported protocol scheme"}`,
    };
  return reply.status >= 500
    ? { trouble: `engine returned ${reply.status}: ${reply.body}` }
    : { reply };
}

export const toasterGateway: Tagged = {
  image: "hyperloaf/toaster-gateway",
  tags: ["1.44.0", "1.43.2", "1.43.1"],
  start: (c) =>
    go(c, "INFO", "toaster-gateway listening", {
      addr: ":8080",
      version: c.tag,
      engine: c.env["ENGINE_URL"],
    }),
  tick: (c) => busy(c, 9, 10),
  serve(c, port, message) {
    if (port !== 8080) return null;
    if (message.protocol === "tcp") return OPEN;
    const { path = "/" } = message;
    if (path === "/healthz") return page("ok\n");
    if (path !== "/ready") handled(c);
    const { reply, trouble } = askEngine(c, "/ready");
    if (trouble && c.memory["trouble"] !== trouble)
      go(c, "ERROR", "engine unavailable", { err: trouble });
    c.memory["trouble"] = trouble;
    if (!reply) return answer({ error: "engine unavailable" }, path === "/ready" ? 503 : 502);
    return path === "/ready"
      ? page("ok\n")
      : answer({ toast: "golden", customer: c.pod.metadata.namespace });
  },
};

export const archiver: Tagged = {
  image: "hyperloaf/archiver",
  tags: ["1.7.2", "1.7.1"],
  start(c) {
    c.memory["db"] = open(c);
    go(c, "INFO", "archiver started", { version: c.tag });
  },
  tick(c) {
    if (c.age < 5 || !every(c, 15)) return;
    const { trouble } = askEngine(c, "/ready");
    if (trouble) {
      go(c, "ERROR", "cannot read from the engine", { err: trouble });
      return;
    }
    const db = c.memory["db"] as Database;
    // Confirms what is there; new rows come only from people.
    let reply = db.query("update toasts set result = 'golden' where browning = 4");
    if (!isTrouble(reply)) reply = db.query("select count(*) from toasts");
    if (!isTrouble(reply)) {
      if (every(c, 60)) go(c, "INFO", "archived", { toasts: reply.rows[0]![0] });
      return;
    }
    go(c, "ERROR", "cannot write to the database", { err: inGo(reply, db.login.host) });
    // A refused login ends it; a statement that fails does not.
    if (reply.kind === "refused" && reply.message.startsWith("FATAL")) c.exit(1);
  },
};
