/** Client libraries: what an app needs to talk to a database, a queue, a cache. */
import type { Container, Reply } from "../api";
import type { Result } from "./postgres/sql";

type Failure = Extract<Reply, { error: string }>;
/** `refused`: the other side is there, but says no. */
export type Trouble = { kind: "network"; reply: Failure } | { kind: "refused"; message: string };

export interface Login {
  host: string;
  user: string;
  password: string;
  database?: string;
}

/** A pool of connections: it logs in once and stays logged in until the server restarts. */
export class Database {
  private readonly c: Container;
  readonly login: Login;
  private session: string | undefined;
  constructor(c: Container, login: Login) {
    this.c = c;
    this.login = login;
  }

  query(sql: string): Result | Trouble {
    const { host, user, password, database = "" } = this.login;
    const ask = (headers: Record<string, string>): Reply =>
      this.c.dial(host, 5432, {
        protocol: "sql",
        headers: { database, user, ...headers },
        body: sql,
      });
    let reply = ask(this.session ? { session: this.session } : { password });
    if (this.session && (reply.error !== undefined || reply.status === 401)) {
      this.session = undefined;
      if (reply.error === undefined) reply = ask({ password });
    }
    if (reply.error !== undefined) return { kind: "network", reply };
    if (reply.status !== 200) return { kind: "refused", message: reply.body };
    this.session = reply.headers?.["session"];
    return JSON.parse(reply.body);
  }
}

export const isTrouble = (x: object): x is Trouble => "kind" in x;

export const redis = (c: Container, host: string, command: string): unknown => {
  const reply = c.dial(host, 6379, { protocol: "redis", body: command });
  return reply.error === undefined ? JSON.parse(reply.body) : { failure: reply };
};

export class Queue {
  private readonly c: Container;
  private readonly headers: Record<string, string>;
  readonly host: string;
  constructor(c: Container, host: string, user: string, password: string) {
    this.c = c;
    this.host = host;
    this.headers = {
      user,
      password,
      consumer: `${c.pod.metadata.namespace}/${c.pod.metadata.name}`,
    };
  }
  private ask(method: string, queue: string, body = ""): Reply {
    return this.c.dial(this.host, 5672, {
      protocol: "amqp",
      method,
      path: queue,
      headers: this.headers,
      body,
    });
  }
  private trouble(reply: Reply): Trouble | undefined {
    if (reply.error !== undefined) return { kind: "network", reply };
    return reply.status >= 400 ? { kind: "refused", message: reply.body } : undefined;
  }
  check(): Trouble | undefined {
    return this.trouble(this.ask("login", ""));
  }
  publish(queue: string, body: string): Trouble | undefined {
    return this.trouble(this.ask("publish", queue, body));
  }
  /** Null when the queue is empty. */
  take(queue: string): string | null | Trouble {
    const reply = this.ask("consume", queue);
    return (
      this.trouble(reply) ?? (reply.error === undefined && reply.status === 200 ? reply.body : null)
    );
  }
}
