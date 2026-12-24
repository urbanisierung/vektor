import type { App, Container, Message, Output, Reply } from "../api";
import type { Json } from "../util/json";
import { quantity } from "../util/quantity";
import { err, OPEN, out, page, stamp } from "./lib";
import { expose, point } from "./monitoring/exposition";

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

/** Longer without a question, and a consumer counts as gone when the work is shared out. */
const PATIENCE = 12;
/** Who got the last message of each queue. */
const servedOf = (c: Container): Map<string, string> =>
  (c.memory["served"] ??= new Map()) as Map<string, string>;

/** disk_free_limit, and vm_memory_high_watermark of the memory limit. */
const DISK_LIMIT = 50_000_000;
const WATERMARK = 0.6;
/** What a waiting message takes, on disk and in memory. */
const MESSAGE = 10_240;

interface Alarms {
  disk: boolean;
  memory: boolean;
}
const alarmsOf = (c: Container): Alarms =>
  (c.memory["alarms"] ??= { disk: false, memory: false }) as Alarms;

/** In megabytes. */
function memoryLimit(c: Container): number {
  const spec = (c.pod["spec"].containers as Json[]).find((x) => x.name === c.name);
  const limit = spec?.resources?.limits?.memory;
  return limit ? quantity(limit) / 2 ** 20 : 2048;
}

const RULE = "**********************************************************";

/** Sets and clears the alarms; says so in the log. */
function watch(c: Container, used: number): void {
  const node = `rabbit@${c.env["HOSTNAME"]}`;
  const now = alarmsOf(c);
  const free = c.space(PATH)?.free ?? Infinity;
  const allowed = memoryLimit(c) * WATERMARK;
  const next = { disk: free < DISK_LIMIT, memory: used > allowed };
  for (const what of ["disk", "memory"] as const) {
    if (next[what] === now[what]) continue;
    now[what] = next[what];
    if (what === "disk")
      log(
        c,
        "info",
        `Free disk space is ${next.disk ? "insufficient" : "sufficient"}. Free bytes: ${free}. Limit: ${DISK_LIMIT}`,
      );
    else
      log(
        c,
        "info",
        `vm_memory_high_watermark ${next.memory ? "set" : "clear"}. Memory used:${Math.round(used * 2 ** 20)} allowed:${Math.round(allowed * 2 ** 20)}`,
      );
    log(
      c,
      "warning",
      `${what} resource limit alarm ${next[what] ? "set" : "cleared"} on node ${node}.`,
    );
    if (next[what])
      log(
        c,
        "warning",
        `\n${RULE}\n*** Publishers will be blocked until this alarm clears ***\n${RULE}`,
      );
  }
}

/** The reason that a blocked publisher gets; undefined while all is well. */
function blocked({ disk, memory }: Alarms): string | undefined {
  if (disk && memory) return "low on memory & disk";
  return disk ? "low on disk" : memory ? "low on memory" : undefined;
}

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
    const reason = blocked(alarmsOf(c));
    if (reason) return page(`connection blocked: ${reason}`, 503);
    (queues[path] ??= []).push(body);
    return OPEN;
  }
  if (method === "consume") {
    const queue = (queues[path] ??= []);
    let consumers = consumersOf(c).get(path);
    if (!consumers) consumersOf(c).set(path, (consumers = new Map()));
    const who = headers["consumer"] ?? user;
    consumers.set(who, c.now);
    // Consumers take turns. They ask instead of being sent to, so whoever was served last leaves one for the others.
    const others = [...consumers].some(([name, at]) => name !== who && c.now - at < PATIENCE);
    if (queue.length === 1 && others && servedOf(c).get(path) === who)
      return { status: 204, body: "" };
    const next = queue.shift();
    if (next !== undefined) servedOf(c).set(path, who);
    return next === undefined ? { status: 204, body: "" } : page(next);
  }
  return OPEN;
}

const alarms = (c: Container): string[] => {
  const node = `rabbit@${c.env["HOSTNAME"]}`;
  const { disk, memory } = alarmsOf(c);
  return [
    ...(disk ? [`Free disk space alarm on node ${node}`] : []),
    ...(memory ? [`Memory alarm on node ${node}`] : []),
  ];
};

function diagnostics(c: Container, args: readonly string[]): Output {
  const [command = ""] = args.filter((a) => !a.startsWith("-"));
  const node = `rabbit@${c.env["HOSTNAME"]}`;
  if (command === "status") return ctl(c, args);
  if (command !== "alarms")
    return err(`\nCommand '${command}' not found. \n\nTry 'rabbitmq-diagnostics help'\n`, 64);
  const found = alarms(c);
  return out(
    `Asking node ${node} to report any known resource alarms ...\n${found.length ? found.join("\n") : `Node ${node} reported no alarms, local or clusterwide`}\n`,
  );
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
    case "list_consumers": {
      const rows = Object.keys(broker.queues)
        .toSorted()
        .flatMap((queue) =>
          [...(consumersOf(c).get(queue) ?? [])]
            .filter(([, at]) => c.now - at < 30)
            .map(([tag], i) => [
              queue,
              `<rabbit@${c.env["HOSTNAME"]}.1760000000.${i}.0>`,
              tag,
              "true",
              1,
              "true",
              "[]",
            ]),
        );
      const columns =
        "queue_name channel_pid consumer_tag ack_required prefetch_count active arguments";
      return out(`Listing consumers in vhost / ...\n${TABLE(columns.split(" "), rows)}`);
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
        `Status of node ${node} ...\nRuntime\n\nRabbitMQ version: ${c.tag}\nUptime (seconds): ${c.age}\nIs under maintenance?: false\n\nAlarms\n\n${alarms(c).join("\n") || "(none)"}\n\nMemory\n\nTotal memory used: ${((c.memory["used"] as number) / 1024).toFixed(4)} gb\nMemory high watermark setting: ${WATERMARK} of available memory, computed to: ${((memoryLimit(c) * WATERMARK) / 1024).toFixed(4)} gb\n\nFree Disk Space\n\nLow free disk space watermark: ${DISK_LIMIT / 1e9} gb\nFree disk space: ${((c.space(PATH)?.free ?? 0) / 1e9).toFixed(4)} gb\n\nTotals\n\nQueue count: ${Object.keys(broker.queues).length}\n\nListeners\n\nInterface: [::], port: 5672, protocol: amqp, purpose: AMQP 0-9-1 and AMQP 1.0\n`,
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
    const used = 140 + (messages * MESSAGE) / 2 ** 20;
    c.memory["used"] = used;
    c.space(PATH)?.set(messages * MESSAGE);
    watch(c, used);
    c.use(20, used);
  },
  serve(c, port, message) {
    if (c.age < START) return null;
    // The plugin rabbitmq_prometheus.
    if (port === 15692)
      return message.protocol === "tcp"
        ? OPEN
        : expose(
            Object.entries(brokerOf(c).queues).map(([queue, messages]) =>
              point("rabbitmq_queue_messages", messages.length, { vhost: "/", queue }),
            ),
          );
    return port === 5672 ? serve(c, message) : null;
  },
  programs: { rabbitmqctl: ctl, "rabbitmq-diagnostics": diagnostics },
};
