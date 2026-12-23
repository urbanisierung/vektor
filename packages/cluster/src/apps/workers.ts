/** Who works off the queues: invoices and mails. */
import type { App, Container } from "../api";
import { Database, isTrouble, Queue, type Trouble } from "./clients";
import { busy, handled } from "./load";
import { every, node, nodeError } from "./lib";

const say = (t: Trouble, host: string, port: number): string =>
  t.kind === "refused" ? t.message : nodeError(t.reply, host, port);

/** A login that is refused ends the process; a network that is not there does not. */
function stumble(c: Container, what: string, trouble: Trouble, host: string, port: number): void {
  if (trouble.kind === "network") {
    if (c.age % 10 < 5) node(c, "error", `${what}: Error: ${say(trouble, host, port)}, retrying`);
    return;
  }
  node(
    c,
    "error",
    `${what}: Error: ${trouble.message}\n    at Connection.onReply (/app/node_modules/client/lib/connection.js:142:19)\n    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)`,
  );
  c.exit(1);
}

function worker(
  image: string,
  tags: readonly string[],
  done: (c: Container, message: string) => Trouble | undefined,
): App & { tags: readonly string[] } {
  return {
    image,
    tags,
    start(c) {
      const { env } = c;
      c.memory["queue"] = new Queue(
        c,
        env["QUEUE_HOST"] ?? "localhost",
        "console",
        env["QUEUE_PASSWORD"] ?? "",
      );
      if (env["DB_HOST"])
        c.memory["db"] = new Database(c, {
          host: env["DB_HOST"],
          user: env["DB_USER"] ?? "",
          password: env["DB_PASSWORD"] ?? "",
          database: "accounts",
        });
      node(
        c,
        "info",
        `${image.split("/")[1]} ${c.tag} waiting for work on amqp://${env["QUEUE_HOST"]}:5672/${env["QUEUE"]}`,
      );
    },
    tick(c) {
      busy(c, 9, 40);
      if (c.age === 0 || c.age % 5 !== 0) return;
      const queue = c.memory["queue"] as Queue;
      const db = c.memory["db"] as Database | undefined;
      const ping = db?.query("select 1");
      if (ping && isTrouble(ping)) {
        stumble(c, "database", ping, db!.login.host, 5432);
        return;
      }
      for (let i = 0; i < 20; i++) {
        const message = queue.take(c.env["QUEUE"] ?? "");
        if (message === null) return;
        const trouble = typeof message === "string" ? done(c, message) : message;
        if (!trouble) {
          handled(c);
          continue;
        }
        stumble(c, "queue", trouble, queue.host, 5672);
        return;
      }
    },
  };
}

export const billingWorker = worker(
  "hyperloaf/billing-worker",
  ["2.8.3", "2.8.2", "2.7.0"],
  (c, message) => {
    const db = c.memory["db"] as Database | undefined;
    const reply = db?.query(
      `insert into invoices (customer_id, amount, status) values (${Number(message) || 1}, 4.99, 'open')`,
    );
    if (reply && isTrouble(reply)) {
      // A statement that fails is not a lost connection: the message goes back.
      if (reply.kind === "network" || reply.message.startsWith("FATAL")) return reply;
      const [first = ""] = reply.message.split("\n");
      node(c, "error", `invoice for customer ${message}: ${first.replace("ERROR:  ", "error: ")}`);
      (c.memory["queue"] as Queue).publish("invoices", message);
      return undefined;
    }
    node(c, "info", `invoice for customer ${message}: written`);
    return undefined;
  },
);

export const mailer = worker("hyperloaf/mailer", ["1.19.7", "1.19.6"], (c, message) => {
  node(c, "info", `mail '${message}' sent${every(c, 3) ? " (it will be in the spam folder)" : ""}`);
  return undefined;
});
