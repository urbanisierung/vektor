import type { App, Container, Output } from "../api";
import { quantity } from "../util/quantity";
import { answer, err, OPEN, out } from "./lib";
import { words } from "./programs/words";

type Stored = string | string[];
interface Keys {
  data: Map<string, { value: Stored; until?: number }>;
  config: Record<string, string>;
}
/** Simple strings ("OK") are printed without quotes. */
interface Simple {
  ok: string;
}
interface Failure {
  error: string;
}
export type RedisReply = string | number | null | string[] | Simple | Failure;

const wrong = (error: string): Failure => ({ error });
const WRONGTYPE = wrong("WRONGTYPE Operation against a key holding the wrong kind of value");
const OK: Simple = { ok: "OK" };

const keysOf = (c: Container): Keys => c.memory["keys"] as Keys;

const glob = (pattern: string): RegExp =>
  new RegExp(
    `^${pattern
      .replaceAll(/[.+^${}()|\\]/g, "\\$&")
      .replaceAll("*", ".*")
      .replaceAll("?", ".")}$`,
  );

const usedBytes = ({ data }: Keys): number => {
  let sum = 1_048_576;
  for (const [k, { value }] of data)
    sum += k.length + (typeof value === "string" ? value.length : value.join("").length) + 64;
  return sum;
};

const maxBytes = (text = "0"): number =>
  quantity(text.replace(/b$/i, "").replace(/m$/i, "Mi").replace(/g$/i, "Gi").replace(/k$/i, "Ki"));

function info(c: Container, keys: Keys, section = ""): string {
  const used = usedBytes(keys);
  const all = [
    "# Server",
    `redis_version:${c.tag}`,
    `uptime_in_seconds:${c.age}`,
    "",
    "# Clients",
    "connected_clients:7",
    "",
    "# Memory",
    `used_memory:${used}`,
    `used_memory_human:${(used / 2 ** 20).toFixed(2)}M`,
    `maxmemory:${maxBytes(keys.config["maxmemory"])}`,
    `maxmemory_policy:${keys.config["maxmemory-policy"]}`,
    "",
    "# Keyspace",
    ...(keys.data.size
      ? [
          `db0:keys=${keys.data.size},expires=${[...keys.data.values()].filter((v) => v.until).length}`,
        ]
      : []),
    "",
  ].join("\r\n");
  const wanted = section.toLowerCase();
  if (/^(|all|default|everything)$/.test(wanted)) return all;
  const found = all.split("\r\n\r\n").find((s) => s.toLowerCase().startsWith(`# ${wanted}\r`));
  return found ? `${found.trimEnd()}\r\n` : "";
}

/** One command, its name in any case. */
export function redisCommand(c: Container, argv: readonly string[]): RedisReply {
  const keys = keysOf(c);
  const { data, config } = keys;
  const [name = "", ...args] = argv;
  const verb = name.toUpperCase();
  const [key = "", value = ""] = args;
  const read = (k: string): Stored | undefined => {
    const found = data.get(k);
    if (found?.until !== undefined && found.until <= c.now) {
      data.delete(k);
      return undefined;
    }
    return found?.value;
  };
  const few = wrong(`ERR wrong number of arguments for '${name.toLowerCase()}' command`);
  const full = (): boolean => {
    const most = maxBytes(config["maxmemory"]);
    return most > 0 && usedBytes(keys) > most;
  };
  if (/^(SET|LPUSH|RPUSH|INCR)$/.test(verb) && full()) {
    if (config["maxmemory-policy"] === "noeviction")
      return wrong("OOM command not allowed when used memory > 'maxmemory'.");
    while (full() && data.size) data.delete(data.keys().next().value!);
  }
  switch (verb) {
    case "PING":
      return args[0] ?? { ok: "PONG" };
    case "GET": {
      if (args.length !== 1) return few;
      const found = read(key);
      return Array.isArray(found) ? WRONGTYPE : (found ?? null);
    }
    case "SET": {
      if (args.length < 2) return few;
      const at = args.findIndex((a, i) => i > 1 && /^ex$/i.test(a));
      data.set(key, { value, ...(at > 1 && { until: c.now + Number(args[at + 1]) }) });
      return OK;
    }
    case "INCR": {
      const next = Number(read(key) ?? 0) + 1;
      if (Number.isNaN(next)) return wrong("ERR value is not an integer or out of range");
      data.set(key, { ...data.get(key), value: String(next) });
      return next;
    }
    case "DEL":
    case "UNLINK":
      return args.filter((k) => data.delete(k)).length;
    case "EXISTS":
      return args.filter((k) => read(k) !== undefined).length;
    case "KEYS":
      return [...data.keys()].filter((k) => read(k) !== undefined && glob(key).test(k));
    case "TTL": {
      if (read(key) === undefined) return -2;
      const { until } = data.get(key)!;
      return until === undefined ? -1 : until - c.now;
    }
    case "EXPIRE": {
      const found = read(key);
      if (found === undefined) return 0;
      data.set(key, { value: found, until: c.now + Number(value) });
      return 1;
    }
    case "TYPE": {
      const found = read(key);
      return { ok: found === undefined ? "none" : Array.isArray(found) ? "list" : "string" };
    }
    case "LPUSH":
    case "RPUSH":
    case "LLEN":
    case "LRANGE":
    case "LPOP":
    case "RPOP": {
      const list = read(key) ?? [];
      if (!Array.isArray(list)) return WRONGTYPE;
      if (verb === "LLEN") return list.length;
      if (verb === "LRANGE")
        return list.slice(Number(value), Number(args[2]) === -1 ? undefined : Number(args[2]) + 1);
      if (verb.endsWith("POP")) {
        const taken = verb === "LPOP" ? list.shift() : list.pop();
        if (list.length === 0) data.delete(key);
        return taken ?? null;
      }
      if (args.length < 2) return few;
      if (verb === "LPUSH") list.unshift(...args.slice(1).toReversed());
      else list.push(...args.slice(1));
      data.set(key, { ...data.get(key), value: list });
      return list.length;
    }
    case "DBSIZE":
      return data.size;
    case "FLUSHALL":
    case "FLUSHDB":
      data.clear();
      return OK;
    case "INFO":
      return { ok: info(c, keys, key) };
    case "CONFIG": {
      const option = value.toLowerCase();
      if (/^get$/i.test(key))
        return Object.keys(config)
          .filter((k) => glob(option).test(k))
          .flatMap((k) => [k, k === "maxmemory" ? String(maxBytes(config[k])) : config[k]!]);
      if (/^set$/i.test(key)) {
        if (!(option in config))
          return wrong(`ERR Unknown option or number of arguments for CONFIG SET - '${value}'`);
        config[option] = args[2] ?? "";
        return OK;
      }
      return wrong(`ERR unknown subcommand '${key}'. Try CONFIG HELP.`);
    }
    default:
      return wrong(
        `ERR unknown command '${name}', with args beginning with: ${args.map((a) => `'${a}' `).join("")}`,
      );
  }
}

/** As redis-cli prints for people. */
function print(reply: RedisReply): string {
  if (reply === null) return "(nil)";
  if (typeof reply === "number") return `(integer) ${reply}`;
  if (typeof reply === "string") return JSON.stringify(reply);
  if (Array.isArray(reply))
    return reply.length
      ? reply.map((r, i) => `${i + 1}) ${JSON.stringify(r)}`).join("\n")
      : "(empty array)";
  return "ok" in reply ? reply.ok : `(error) ${reply.error}`;
}

function cli(c: Container, args: readonly string[], stdin: string): Output {
  let host = "127.0.0.1";
  let port = 6379;
  let at = 0;
  for (; args[at]?.startsWith("-"); at++) {
    if (args[at] === "--pattern") at++;
    if (args[at] === "-h") host = args[++at] ?? host;
    else if (args[at] === "-p") port = Number(args[++at]);
    else if (/^-(a|n|u)$/.test(args[at]!)) at++;
  }
  const scan = args.indexOf("--scan");
  const pattern = args.indexOf("--pattern");
  const command =
    scan < 0 ? args.slice(at) : ["KEYS", pattern < 0 ? "*" : (args[pattern + 1] ?? "*")];
  /** `--scan` prints the bare names, one a line. */
  const shown = (reply: RedisReply): string =>
    scan >= 0 && Array.isArray(reply)
      ? reply.map((key) => `${key}\n`).join("")
      : `${print(reply)}\n`;
  const lines = command.length
    ? [command]
    : stdin
        .split("\n")
        .filter((l) => l.trim())
        .map((l) => words(l));
  let stdout = "";
  for (const line of lines) {
    if (host === "127.0.0.1" || host === "localhost") {
      if (!c.memory["keys"])
        return err(`Could not connect to Redis at ${host}:${port}: Connection refused\n`);
      stdout += shown(redisCommand(c, line));
      continue;
    }
    const reply = c.dial(host, port, {
      protocol: "redis",
      body: line.map((w) => `'${w}'`).join(" "),
    });
    if (reply.error !== undefined) {
      const why = {
        nxdomain: "Name or service not known",
        refused: "Connection refused",
        timeout: "Connection timed out",
        reset: "Connection reset by peer",
        tls: "TLS error",
      }[reply.error];
      return err(`Could not connect to Redis at ${host}:${port}: ${why}\n`);
    }
    stdout += shown(JSON.parse(reply.body));
  }
  return out(stdout);
}

export const redis: App & { tags: readonly string[] } = {
  image: "library/redis",
  tags: ["8.4.0", "8.2.3", "7.4.7", "8.4.0-alpine"],
  start(c) {
    const config: Record<string, string> = {
      maxmemory: "0",
      "maxmemory-policy": "noeviction",
      appendonly: "no",
      save: "",
      timeout: "0",
    };
    for (let i = 0; i < c.args.length; i += 2) {
      const option = c.args[i]!.replace(/^--/, "");
      if (!c.args[i]!.startsWith("--")) i--;
      else if (option in config) config[option] = c.args[i + 1] ?? "";
      else {
        c.log(
          `\n*** FATAL CONFIG FILE ERROR (Redis ${c.tag}) ***\nReading the configuration file, at line ${i / 2 + 2}\n>>> '${option} "${c.args[i + 1] ?? ""}"'\nBad directive or wrong number of arguments`,
        );
        c.exit(1);
        return;
      }
    }
    c.memory["keys"] = { data: new Map(), config } satisfies Keys;
    c.log(
      `1:C * oO0OoO0OoO0Oo Redis is starting oO0OoO0OoO0Oo\n1:C * Redis version=${c.tag}, bits=64, commit=00000000, modified=0, pid=1, just started\n1:M * Ready to accept connections tcp`,
    );
  },
  tick: (c) => c.use(6, 8 + usedBytes(keysOf(c)) / 2 ** 20),
  serve(c, port, message) {
    if (port !== 6379) return null;
    if (message.protocol === "tcp") return OPEN;
    if (message.protocol !== "redis") return { error: "reset" };
    return answer(redisCommand(c, words(message.body ?? "")));
  },
  programs: { "redis-cli": cli },
};
