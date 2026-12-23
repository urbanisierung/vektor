import type { App, Container, Message, Output, Reply } from "../api";
import { err, OPEN, out, page, stamp } from "./lib";

const PATH = "/var/lib/rabbitmq";
const USERS = "/etc/rabbitmq/users";
const START = 3;

interface Broker {
  users: Record<string, string>;
  queues: Record<string, string[]>;
}
const brokerOf = (c: Container): Broker => (c.disk(PATH) ?? c.memory)["broker"] as Broker;
/** Who has asked a queue for work lately. */
const consumersOf = (c: Container): Map<string, Map<string, number>> =>
  (c.memory["consumers"] ??= new Map()) as Map<string, Map<string, number>>;

const log = (c: Container, level: string, text: string): void =>
  c.log(
    `${stamp(c).replace("T", " ").replace("Z", "000+00:00")} [${level}] <0.${600 + (c.age % 400)}.0> ${text}`,
  );

function serve(
  c: Container,
  { protocol, method, path = "", headers = {}, body = "" }: Message,
): Reply {
  if (protocol === "tcp") return OPEN;
  if (protocol !== "amqp") return { error: "reset" };
  const { users, queues } = brokerOf(c);
  const { user = "", password } = headers;
  if (users[user] === undefined || users[user] !== password) {
    log(c, "error", `PLAIN login refused: user '${user}' - invalid credentials`);
    return page(
      "ACCESS_REFUSED - Login was refused using authentication mechanism PLAIN. For details see the broker logfile.",
      403,
    );
  }
  if (method === "publish") {
    (queues[path] ??= []).push(body);
    return OPEN;
  }
  if (method === "consume") {
    const queue = (queues[path] ??= []);
    let consumers = consumersOf(c).get(path);
    if (!consumers) consumersOf(c).set(path, (consumers = new Map()));
    consumers.set(headers["consumer"] ?? user, c.now);
    const next = queue.shift();
    return next === undefined ? { status: 204, body: "" } : page(next);
  }
  return OPEN;
}

const TABLE = (columns: string[], rows: (string | number)[][]): string =>
  [columns.join("\t"), ...rows.map((r) => r.join("\t")), ""].join("\n");

function ctl(c: Container, args: readonly string[]): Output {
  const rest = args.filter((a) => !a.startsWith("-"));
  const [command = "", ...given] = rest;
  const node = `rabbit@${c.env["HOSTNAME"]}`;
  if (c.age < START)
    return err(
      `Error: unable to perform an operation on node '${node}'. Please see diagnostics information and suggestions below.\n`,
      69,
    );
  const broker = brokerOf(c);
  const [name = "", value = ""] = given;
  switch (command) {
    case "list_queues": {
      const columns = given.length ? given : ["name", "messages"];
      const rows = Object.entries(broker.queues)
        .toSorted()
        .map(([queue, messages]) => {
          const consumers = [...(consumersOf(c).get(queue)?.values() ?? [])].filter(
            (at) => c.now - at < 30,
          ).length;
          const all: Record<string, string | number> = {
            name: queue,
            messages: messages.length,
            messages_ready: messages.length,
            consumers,
            state: "running",
          };
          return columns.map((k) => all[k] ?? "");
        });
      return out(
        `Timeout: 60.0 seconds ...\nListing queues for vhost / ...\n${TABLE(columns, rows)}`,
      );
    }
    case "list_users":
      return out(
        `Listing users ...\n${TABLE(
          ["user", "tags"],
          Object.keys(broker.users)
            .toSorted()
            .map((u) => [u, u === "admin" ? "[administrator]" : "[]"]),
        )}`,
      );
    case "change_password":
    case "add_user": {
      if (!name || !value) return err(`Error (argument validation): not enough arguments.\n`, 64);
      const known = broker.users[name] !== undefined;
      if (command === "change_password" && !known)
        return err(`Error:\nUser "${name}" does not exist\n`, 67);
      if (command === "add_user" && known)
        return err(`Error:\nUser "${name}" already exists\n`, 70);
      broker.users[name] = value;
      log(
        c,
        "info",
        command === "add_user"
          ? `Created user '${name}'`
          : `Successfully changed password for user '${name}'`,
      );
      return out(
        command === "add_user"
          ? `Adding user "${name}" ...\nDone. Don't forget to grant the user permissions to some virtual hosts!\n`
          : `Changing password for user "${name}" ...\n`,
      );
    }
    case "delete_user":
      if (broker.users[name] === undefined)
        return err(`Error:\nUser "${name}" does not exist\n`, 67);
      delete broker.users[name];
      return out(`Deleting user "${name}" ...\n`);
    case "purge_queue": {
      const queue = broker.queues[name];
      if (!queue) return err(`Error:\nQueue "${name}" not found in vhost "/"\n`, 65);
      queue.length = 0;
      return out(`Purging queue '${name}' in vhost '/' ...\n`);
    }
    case "status":
      return out(
        `Status of node ${node} ...\nRuntime\n\nRabbitMQ version: ${c.tag}\nUptime (seconds): ${c.age}\nIs under maintenance?: false\n\nTotals\n\nQueue count: ${Object.keys(broker.queues).length}\n\nListeners\n\nInterface: [::], port: 5672, protocol: amqp, purpose: AMQP 0-9-1 and AMQP 1.0\n`,
      );
    default:
      return err(`\nCommand '${command}' not found. \n\nTry 'rabbitmqctl help'\n`, 64);
  }
}

export const rabbitmq: App & { tags: readonly string[] } = {
  image: "library/rabbitmq",
  tags: ["4.2.2", "4.2.1", "4.1.6", "4.2.2-management"],
  start(c) {
    const disk = c.disk(PATH) ?? c.memory;
    const broker = (disk["broker"] ??= {
      users: {},
      queues: { invoices: [], mails: [] },
    }) as Broker;
    // Users from the Secret are imported at every start, on top of those that are there.
    for (const name of ["console", "admin"]) {
      const password = c.file(`${USERS}/${name}`);
      if (password !== undefined) broker.users[name] = password;
    }
    log(c, "info", `Starting RabbitMQ ${c.tag} on Erlang 28.2 [jit]`);
  },
  tick(c) {
    if (c.age === START) {
      log(c, "info", "started TCP listener on [::]:5672");
      log(c, "info", "Server startup complete; 4 plugins started.");
    }
    const messages = Object.values(brokerOf(c).queues).reduce((n, q) => n + q.length, 0);
    c.use(20, 140 + messages / 100);
  },
  serve: (c, port, message) => (port === 5672 && c.age >= START ? serve(c, message) : null),
  programs: { rabbitmqctl: ctl },
};
