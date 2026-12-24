/**
 * What runs while "As Seen on TV" is on: the page of the offer, workers that care about what is in a
 * message, the tool that Ute bought to save money, and Botty's mailbox.
 */
import type { App, Container, Reply } from "@vektor/cluster";
import { change, failed, go, node, said, type Tagged, usual } from "./lib";

const DB = "accounts-db";
const REDIS = "redis.platform";
const QUEUE = "rabbitmq.platform";
const REGISTRY = "docker.io/hyperloaf";

const amqp = (
  c: Container,
  method: "publish" | "consume",
  queue: string,
  body = "",
  user = "console",
): Reply =>
  c.dial(c.env["QUEUE_HOST"] ?? QUEUE, 5672, {
    protocol: "amqp",
    method,
    path: queue,
    headers: { user, password: c.env["QUEUE_PASSWORD"] ?? "" },
    body,
  });

/** Up to `most` messages; a string when the queue does not talk to us. */
function take(c: Container, queue: string, most: number): string[] | string {
  const got: string[] = [];
  while (got.length < most) {
    const reply = amqp(c, "consume", queue);
    if (reply.error !== undefined)
      return `connect ${reply.error.toUpperCase()} ${c.env["QUEUE_HOST"]}:5672`;
    if (reply.status >= 400) return reply.body;
    if (reply.status !== 200) break;
    got.push(reply.body);
  }
  return got;
}
const give = (c: Container, queue: string, all: readonly string[]): void => {
  for (const message of all) amqp(c, "publish", queue, message);
};

/** The free toast of the TV spot. Orders are "customer" or "customer:amount". */
const tvPromo: Tagged = {
  image: "hyperloaf/tv-promo",
  tags: ["1.0.0"],
  start: (c) =>
    node(c, "info", `tv-promo ${c.tag}: AS SEEN ON TV! listening on :8080, sessions in ${REDIS}`),
  tick(c) {
    c.use(15, 50);
    // The offer is on the air: whoever orders for free, orders for free.
    if (c.age % 20 === 10 && c.file("/etc/promo/price")?.trim() === "free")
      amqp(c, "publish", "invoices", "2:free");
    if (c.age % 5 !== 0) return;
    if (c.file("/etc/promo/sessions")?.trim() !== "on") {
      c.memory["down"] = false;
      return;
    }
    for (let i = 0; i < 6; i++) {
      const key = `tv:session:${c.now}-${i}`;
      const reply = c.dial(REDIS, 6379, {
        protocol: "redis",
        body: `SET ${key} ${"toast".repeat(20_000)}`,
      });
      const error =
        reply.error !== undefined
          ? `connect ${reply.error.toUpperCase()} ${REDIS}:6379`
          : (JSON.parse(reply.body) as { error?: string }).error;
      c.memory["down"] = Boolean(error);
      if (!error) continue;
      node(c, "error", `cannot store ${key} (no expiry): ReplyError: ${error}`);
      return;
    }
  },
  serve(c, port, message) {
    if (port !== 8080) return null;
    if (message.protocol === "tcp") return { status: 200, body: "" };
    if (c.memory["down"]) return { status: 503, body: "Too much love. Please try again.\n" };
    return { status: 200, body: "FREE TOAST FOR EVERYBODY! As seen on TV.\n" };
  },
  programs: {
    promo(c, [what, count]) {
      const n = Number(count);
      if (what === "orders") {
        give(
          c,
          "invoices",
          Array.from({ length: n }, (_, i) => String(1 + (i % 3))),
        );
        return said(`${n} orders\n`);
      }
      if (what === "free-orders") {
        give(
          c,
          "invoices",
          Array.from({ length: n }, (_, i) => (i % 40 === 7 ? "2:free" : String(1 + (i % 3)))),
        );
        return said(`${n} orders, some for free\n`);
      }
      if (what === "mails") {
        give(
          c,
          "mails",
          Array.from({ length: n }, (_, i) => `Your free toast no. ${i + 1} is waiting`),
        );
        return said(`${n} mails\n`);
      }
      return failed("usage: promo orders|free-orders|mails <count>\n");
    },
  },
};

const BATCH = 100;

const oldWorker = usual("hyperloaf/billing-worker");
/** Writes 100 invoices at a time. A message that it does not understand ends the process. */
const billingWorker: Tagged = {
  ...oldWorker,
  tick(c) {
    c.use(30, 60);
    if (c.age === 0 || c.age % 5 !== 0) return;
    const orders = take(c, "invoices", BATCH);
    if (typeof orders === "string") {
      node(c, "error", `queue: Error: ${orders}, retrying`);
      return;
    }
    const dead = c.env["DEAD_LETTER_QUEUE"];
    const bad = orders.filter((o) => o.includes(":") && Number.isNaN(Number(o.split(":")[1])));
    if (bad.length > 0 && !dead) {
      const [customer, amount] = bad[0]!.split(":");
      node(
        c,
        "error",
        `invoice for customer ${customer}: TypeError: amount.toFixed is not a function (amount = ${JSON.stringify(amount)})\n    at writeInvoice (/app/src/invoice.js:41:30)\n    message goes back to the queue 'invoices' (DEAD_LETTER_QUEUE is not set)`,
      );
      give(c, "invoices", orders);
      c.exit(1);
      return;
    }
    if (dead && bad.length > 0) {
      give(c, dead, bad);
      node(c, "warn", `${bad.length} messages that nobody understands moved to '${dead}'`);
    }
    const good = orders.filter((o) => !bad.includes(o));
    if (good.length === 0) return;
    const rows = good.map((o) => `(${Number(o.split(":")[0]) || 1}, 4.99, 'open')`).join(", ");
    const reply = c.dial(c.env["DB_HOST"] ?? DB, 5432, {
      protocol: "sql",
      headers: {
        database: "accounts",
        user: c.env["DB_USER"] ?? "",
        password: c.env["DB_PASSWORD"] ?? "",
      },
      body: `insert into invoices (customer_id, amount, status) values ${rows}`,
    });
    if (reply.error === undefined && reply.status === 200) {
      node(c, "info", `${good.length} invoices written`);
      return;
    }
    give(c, "invoices", good);
    node(
      c,
      "error",
      `database: Error: ${reply.error === undefined ? reply.body : `connect ${reply.error.toUpperCase()} ${DB}:5432`}, retrying`,
    );
  },
};

/** "botty|3|Out of office": the third answer in a row to our own robot. */
const TO_BOTTY = /^botty\|(\d+)\|/;
const oldMailer = usual("hyperloaf/mailer");
const MAIL_MB = 0.04;
const mailer: Tagged = {
  ...oldMailer,
  start(c) {
    oldMailer.start?.(c);
    const prefetch = c.env["PREFETCH"] ?? "200";
    node(c, "info", `prefetch: ${prefetch}${prefetch === "0" ? " (unlimited, faster!)" : ""}`);
  },
  tick(c) {
    c.use(10, 45);
    if (c.age === 0 || c.age % 5 !== 0) {
      c.use(c.memory["busy"] ? 450 : 10, Number(c.memory["heap"] ?? 45));
      return;
    }
    const prefetch = Number(c.env["PREFETCH"] ?? 200);
    const got = take(c, "mails", prefetch > 0 ? Math.min(prefetch, 200) : Infinity);
    if (typeof got === "string") {
      node(c, "error", `queue: Error: ${got}, retrying`);
      return;
    }
    const heap = Math.round(45 + got.length * MAIL_MB);
    c.memory["heap"] = heap;
    const mails = got.slice(0, 200);
    c.memory["busy"] = mails.length > 50;
    c.use(mails.length > 50 ? 450 : 10, heap);
    if (prefetch === 0 && got.length > 200) {
      node(c, "info", `${got.length} unacknowledged mails in memory, heap ${heap} MB`);
      // Whoever dies with mails in the hands gives them back.
      const limit = Number(/^(\d+)Mi$/.exec(limitOf(c))?.[1] ?? Infinity);
      give(c, "mails", heap > limit ? got : got.slice(200));
      if (heap > limit) return;
    }
    if (mails.length === 0) return;
    node(c, "info", `batch of ${mails.length} mails sent, last one: '${mails.at(-1)}'`);
    const loops = mails.filter((m) => TO_BOTTY.test(m));
    if (loops.length === 0) return;
    const depth = Math.max(...loops.map((m) => Number(TO_BOTTY.exec(m)![1])));
    node(
      c,
      "info",
      `${loops.length} of them from botty@hyperloaf.example to botty@hyperloaf.example, subject '${"Re: ".repeat(Math.min(depth, 9))}Out of office'`,
    );
    give(c, "botty-inbox", loops);
  },
};
const limitOf = (c: Container): string =>
  c.pod["spec"].containers[0].resources?.limits?.memory ?? "";

const LOOP = 900;
const botty: Tagged = {
  image: "hyperloaf/botty",
  tags: ["14.0.0"],
  start: (c) =>
    node(
      c,
      "info",
      `Botty ${c.tag} is here for you! REPLY_TO_ROBOTS=${c.env["REPLY_TO_ROBOTS"]}, out of office: "I am out of office until I stop replying."`,
    ),
  tick(c) {
    c.use(8, 40);
    if (c.age === 0 || c.age % 5 !== 0) return;
    const inbox = take(c, "botty-inbox", 200);
    if (typeof inbox === "string" || inbox.length === 0) return;
    if (c.env["REPLY_TO_ROBOTS"] !== "true") {
      node(c, "info", `${inbox.length} mails from a robot ignored. It was me. I am a bit hurt.`);
      return;
    }
    // One answer, and one note that nobody is there: two for one, up to what the mail server takes.
    const answers = inbox.slice(0, LOOP / 9).flatMap((m) => {
      const next = `botty|${Number(TO_BOTTY.exec(m)?.[1] ?? 0) + 1}|Out of office`;
      return [next, next];
    });
    give(c, "mails", answers);
    node(
      c,
      "info",
      `${inbox.length} mails received, ${answers.length} answered! Customer satisfaction: 100 % (all customers are me)`,
    );
  },
  programs: {
    hello(c) {
      give(
        c,
        "mails",
        Array.from({ length: 60 }, () => "botty|1|Out of office"),
      );
      return said("sent\n");
    },
  },
};

const NOTE = "cost-cutter/saved";
const BILLING = "console/deployment/billing-worker";

/** Each saving is a command, so that the incident decides when. It uses its own rights. */
const SAVINGS: Record<string, { text: string; euro: string; run(c: Container): void }> = {
  idle: {
    text: "billing-worker was idle at 03:00 on Sunday. switched off",
    euro: "8.20",
    run: (c) => c.api.patch(BILLING, { spec: { replicas: 0 } }),
  },
  cache: {
    text: "redis used 1 MB of 200 MB. reduced to 6 MB, eviction switched off (sounds rude)",
    euro: "2.10",
    run: (c) =>
      change(c, "platform/statefulset/redis", NOTE, () => ({
        args: ["--maxmemory", "6mb", "--maxmemory-policy", "noeviction"],
      })),
  },
  requests: {
    text: "mailer: resource requests removed. they are requests, not needs",
    euro: "5.40",
    run: (c) =>
      change(c, "console/deployment/mailer", NOTE, ({ resources }) => ({
        resources: { limits: resources?.limits ?? {}, requests: { memory: "64Mi" } },
      })),
  },
  budget: {
    text: "console: budget of 9 pods agreed with finance. 3 console-backend pods returned",
    euro: "41.20",
    run(c) {
      c.api.apply({
        apiVersion: "v1",
        kind: "ResourceQuota",
        metadata: {
          name: "budget",
          namespace: "console",
          annotations: { "approved-by": "ute", "questions-to": "ute" },
        },
        spec: { hard: { pods: "9" } },
      });
      for (const pod of c.api.list("pod", "console"))
        if (pod.metadata.labels?.["app"] === "console-backend")
          c.api.delete(`console/pod/${pod.metadata.name}`);
    },
  },
};

const costCutter: Tagged = {
  image: "hyperloaf/cost-cutter",
  tags: ["3000"],
  start: (c) =>
    go(c, "INFO", "Cost Cutter 3000 ready. Every pod is a small invoice.", {
      price_of_cost_cutter_per_month: "€499.00",
    }),
  tick: (c) => c.use(3, 20),
  programs: {
    cut(c, [name = ""]) {
      const saving = SAVINGS[name];
      if (!saving) return failed(`usage: cut ${Object.keys(SAVINGS).join("|")}\n`);
      go(c, "INFO", saving.text, { saved_per_month: `€${saving.euro}` });
      saving.run(c);
      return said("saved\n");
    },
  },
};

/** Reminds everybody of the free toast, ten minutes long, every minute. */
const reminder: Tagged = {
  image: "hyperloaf/promo-reminder",
  tags: ["1.0.0"],
  start: (c) =>
    node(c, "info", "reminding all customers of their free toast, this takes about 10 minutes"),
  tick(c) {
    c.use(20, 50);
    if (c.age % 10 === 5) {
      give(
        c,
        "mails",
        Array.from({ length: 5 }, () => "REMINDER: your free toast is still free"),
      );
      node(c, "info", `customer ${Math.ceil(c.age / 10)} of 60 reminded, 5 times to be sure`);
    }
    if (c.age >= 600) c.exit(0);
  },
};

export const TRAFFIC_APPS: readonly App[] = [
  tvPromo,
  billingWorker,
  mailer,
  botty,
  costCutter,
  reminder,
];
export const image = (name: string, tag: string): string => `${REGISTRY}/${name}:${tag}`;
