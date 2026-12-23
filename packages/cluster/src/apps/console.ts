/** The console, where customers look at their toast: frontend and backend. */
import type { App, Container, Reply } from "../api";
import { Database, isTrouble, Queue, redis, type Trouble } from "./clients";
import { busy, handled } from "./load";
import { answer, every, get, java, javaError, node, nodeError, OPEN, page, parseUrl } from "./lib";
import { counted, requestMetrics } from "./monitoring/requests";

/** Seconds until the JVM listens, and until it gives up on a database that is not there. */
const BOOT = 4;
const PATIENCE = 60;

type Check = string | undefined;
interface State {
  db: Database;
  queue: Queue;
  up: boolean;
}
const stateOf = (c: Container): State => c.memory["state"] as State;

const say = (trouble: Trouble, host: string, port: number): string =>
  trouble.kind === "refused" ? trouble.message : javaError(trouble.reply, host, port);

const checks: Record<string, (c: Container) => Check> = {
  db(c) {
    const { db } = stateOf(c);
    const reply = db.query("select 1");
    return isTrouble(reply) ? say(reply, db.login.host, 5432) : undefined;
  },
  redis(c) {
    const host = c.env["REDIS_HOST"] ?? "localhost";
    const pong = redis(c, host, "PING") as {
      failure?: Extract<Reply, { error: string }>;
      error?: string;
    };
    if (pong.failure)
      return `org.springframework.data.redis.RedisConnectionFailureException: Unable to connect to Redis; ${javaError(pong.failure, host, 6379)}`;
    return pong.error;
  },
  rabbit(c) {
    const { queue } = stateOf(c);
    const trouble = queue.check();
    return trouble && say(trouble, queue.host, 5672);
  },
  sso(c) {
    const url = c.env["SSO_URL"] ?? "";
    const reply = get(c, url, "/realms/hyperloaf/.well-known/openid-configuration");
    const at = parseUrl(url);
    if (reply.error !== undefined)
      return at
        ? javaError(reply, at.host, at.port)
        : `java.net.MalformedURLException: no protocol: ${url}`;
    return reply.status < 400
      ? undefined
      : `Unexpected status ${reply.status} from issuer ${url}/realms/hyperloaf`;
  },
};

/** All that are down, with the reason. */
function troubles(c: Container): Record<string, string> {
  const down: Record<string, string> = {};
  for (const [name, check] of Object.entries(checks)) {
    const why = check(c);
    if (why) down[name] = why;
  }
  // Each new state once, not at every probe.
  const before = (c.memory["down"] ?? {}) as Record<string, string>;
  for (const [name, why] of Object.entries(down))
    if (before[name] !== why)
      java(
        c,
        "WARN",
        "health-1",
        "o.s.b.a.health.HealthEndpointSupport",
        `Health contributor '${name}' is DOWN: ${why}`,
      );
  for (const name of Object.keys(before))
    if (!down[name])
      java(
        c,
        "INFO",
        "health-1",
        "o.s.b.a.health.HealthEndpointSupport",
        `Health contributor '${name}' is UP again`,
      );
  c.memory["down"] = down;
  return down;
}

function connect(c: Container): void {
  const state = stateOf(c);
  const reply = state.db.query("select 1");
  const { host, user } = state.db.login;
  if (!isTrouble(reply)) {
    state.up = true;
    java(
      c,
      "INFO",
      "main",
      "com.zaxxer.hikari.HikariDataSource",
      "HikariPool-1 - Start completed.",
    );
    java(
      c,
      "INFO",
      "main",
      "o.s.b.w.embedded.tomcat.TomcatWebServer",
      "Tomcat started on port 8080 (http) with context path '/'",
    );
    java(
      c,
      "INFO",
      "main",
      "e.hyperloaf.console.ConsoleApplication",
      `Started ConsoleApplication in ${c.age}.${c.age}17 seconds (process running for ${c.age + 1}.021)`,
    );
    return;
  }
  const network = reply.kind === "network";
  if (network && c.age < PATIENCE) {
    if (c.age % 5 === BOOT)
      java(
        c,
        "WARN",
        "main",
        "com.zaxxer.hikari.pool.HikariPool",
        `HikariPool-1 - Connection to jdbc:postgresql://${host}:5432/accounts failed, retrying: ${say(reply, host, 5432)}`,
      );
    return;
  }
  java(
    c,
    "ERROR",
    "main",
    "com.zaxxer.hikari.pool.HikariPool",
    `HikariPool-1 - Exception during pool initialization.\n\norg.postgresql.util.PSQLException: ${network ? `The connection attempt failed.\n\tCaused by: ${say(reply, host, 5432)}` : reply.message.replace("FATAL:  ", "FATAL: ")}\n\tat org.postgresql.core.v3.ConnectionFactoryImpl.doAuthentication(ConnectionFactoryImpl.java:775)\n\tat org.postgresql.jdbc.PgConnection.<init>(PgConnection.java:290)\n\tat com.zaxxer.hikari.pool.PoolBase.newConnection(PoolBase.java:367)\n\tat com.zaxxer.hikari.pool.HikariPool.checkFailFast(HikariPool.java:554)`,
  );
  java(
    c,
    "ERROR",
    "main",
    "o.s.boot.SpringApplication",
    `Application run failed: could not open a connection to accounts as user '${user}'`,
  );
  c.exit(1);
}

function handle(c: Container, path: string): Reply {
  if (path === "/healthz") return answer({ status: "UP" });
  if (path === "/actuator/prometheus") return requestMetrics(c);
  const down = troubles(c);
  const status = Object.keys(down).length ? "DOWN" : "UP";
  if (path === "/ready") {
    const components = Object.fromEntries(
      Object.keys(checks).map((n) => [
        n,
        down[n] ? { status: "DOWN", details: { error: down[n] } } : { status: "UP" },
      ]),
    );
    return answer({ status, components }, status === "UP" ? 200 : 503);
  }
  if (!path.startsWith("/api")) return answer({ status: 404, error: "Not Found", path }, 404);
  handled(c);
  const [name] = Object.keys(down);
  if (name)
    return answer(
      { status: 503, error: "Service Unavailable", message: `${name}: ${down[name]}`, path },
      503,
    );
  const customers = stateOf(c).db.query(
    "select name, plan, toasters from customers where active = true",
  );
  if (isTrouble(customers))
    return answer(
      { status: 500, error: "Internal Server Error", message: say(customers, "", 0), path },
      500,
    );
  return answer({
    customers: customers.rows.map(([customer, plan, toasters]) => ({ customer, plan, toasters })),
  });
}

export const consoleBackend: App & { tags: readonly string[] } = {
  image: "hyperloaf/console-backend",
  tags: ["5.12.0", "5.11.4", "5.11.3", "5.10.0"],
  start(c) {
    const { env } = c;
    c.memory["state"] = {
      db: new Database(c, {
        host: env["DB_HOST"] ?? "localhost",
        user: env["DB_USER"] ?? "",
        password: env["DB_PASSWORD"] ?? "",
        database: "accounts",
      }),
      queue: new Queue(c, env["QUEUE_HOST"] ?? "localhost", "console", env["QUEUE_PASSWORD"] ?? ""),
      up: false,
    } satisfies State;
    c.log(
      `\n  .   ____          _            __ _ _\n /\\\\ / ___'_ __ _ _(_)_ __  __ _ \\ \\ \\ \\\n( ( )\\___ | '_ | '_| | '_ \\/ _\` | \\ \\ \\ \\\n \\\\/  ___)| |_)| | | | | || (_| |  ) ) ) )\n  '  |____| .__|_| |_|_| |_\\__, | / / / /\n =========|_|==============|___/=/_/_/_/\n\n :: Spring Boot ::                (v4.0.1)\n`,
    );
    java(
      c,
      "INFO",
      "main",
      "e.hyperloaf.console.ConsoleApplication",
      `Starting ConsoleApplication v${c.tag} using Java 25.0.1 with PID 1`,
    );
    java(c, "INFO", "main", "com.zaxxer.hikari.HikariDataSource", "HikariPool-1 - Starting...");
  },
  tick(c) {
    const state = stateOf(c);
    if (state.up) {
      c.use(35, 150);
      busy(c, 35, 25);
    } else c.use(400, 110);
    if (!state.up) {
      if (c.age >= BOOT) connect(c);
      return;
    }
    // Customers do things: an invoice now, a mail then.
    const send = (queue: string, body: string): boolean => {
      const trouble = state.queue.publish(queue, body);
      if (trouble?.kind === "refused" && trouble.message.startsWith("connection blocked"))
        java(
          c,
          "WARN",
          "AMQP Connection",
          "o.s.a.r.c.CachingConnectionFactory",
          `Connection blocked: ${trouble.message.slice("connection blocked: ".length)}; publish to '${queue}' is waiting`,
        );
      return !trouble;
    };
    if (every(c, 40) && send("mails", "toast-ready"))
      java(
        c,
        "INFO",
        "nio-8080-exec-3",
        "e.hyperloaf.console.mail.MailOutbox",
        "Queued 1 mail 'Your toast is ready'",
      );
    if (every(c, 90) && send("invoices", "1"))
      java(
        c,
        "INFO",
        "nio-8080-exec-1",
        "e.hyperloaf.console.billing.InvoiceOutbox",
        "Queued invoice for customer 1 (4.99 EUR, will pay in cash)",
      );
  },
  serve(c, port, message) {
    if (port !== 8080 || !stateOf(c).up) return null;
    if (message.protocol === "tcp") return OPEN;
    if (message.protocol !== "http") return { error: "reset" };
    const path = (message.path ?? "/").split("?")[0]!;
    return path.startsWith("/api") ? counted(c, path, handle(c, path)) : handle(c, path);
  },
};

const PAGE = `<!doctype html>\n<html lang="en">\n<head><title>Hyperloaf Console</title></head>\n<body><h1>Your toast, as a service.</h1></body>\n</html>\n`;
const sorry = (status: number): Reply =>
  page(
    `<!doctype html>\n<html lang="en">\n<head><title>Hyperloaf Console</title></head>\n<body><h1>${status}</h1><p>Something is burning. It is not your toast.</p></body>\n</html>\n`,
    status,
    "text/html",
  );

export const consoleFrontend: App & { tags: readonly string[] } = {
  image: "hyperloaf/console-frontend",
  tags: ["5.12.0", "5.11.4", "5.11.3", "5.10.0"],
  start: (c) =>
    node(
      c,
      "info",
      `console-frontend ${c.tag} listening on http://0.0.0.0:8080, backend ${c.env["BACKEND_URL"]}`,
    ),
  tick: (c) => busy(c, 9, 10),
  serve(c, port, message) {
    if (port !== 8080) return null;
    if (message.protocol === "tcp") return OPEN;
    if (message.protocol !== "http") return { error: "reset" };
    const { path = "/", method = "GET" } = message;
    if (path === "/healthz") return page("ok\n");
    handled(c);
    const url = c.env["BACKEND_URL"] ?? "";
    const api = path.startsWith("/api");
    const reply = get(c, url, api ? path : "/api/customers");
    if (reply.error !== undefined) {
      const at = parseUrl(url);
      node(
        c,
        "error",
        `${method} ${path} failed: Error: ${at ? nodeError(reply, at.host, at.port) : `Invalid URL '${url}'`}`,
      );
      return sorry(reply.error === "timeout" ? 504 : 502);
    }
    if (reply.status >= 500) {
      node(c, "error", `${method} ${path} failed: backend said ${reply.status}: ${reply.body}`);
      return sorry(502);
    }
    return api ? reply : page(PAGE, 200, "text/html");
  },
};
