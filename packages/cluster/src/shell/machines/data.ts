/** The clients of the data stores: they run in the store's own pod. */
import { enter } from "../session";
import type { Builtin, Context } from "../types";

type Found = { ref: string } | { why: "Name or service not known" | "Connection refused" };

/** The pod behind a Service name of a store, as `name[.namespace[.svc[.cluster.local]]]`. */
function find({ cluster }: Context, host: string, image: string, namespace: string): Found {
  const parts = host.replace(/(\.svc(\.cluster\.local)?)?\.?$/, "").split(".");
  const pod = parts.length === 3 ? parts.shift() : undefined;
  const [service = "", space = namespace] = parts;
  const set = cluster.get(`${space}/statefulset/${service}`);
  if (
    parts.length > 2 ||
    !cluster.get(`${space}/service/${service}`) ||
    !set?.["spec"].template.spec.containers[0].image.includes(image)
  )
    return { why: "Name or service not known" };
  const ref = `${space}/pod/${pod ?? `${service}-0`}`;
  return cluster.get(ref) ? { ref } : { why: "Connection refused" };
}

/** Takes the flags with a value out of `args`: `-h x`, `-hx`, `--host=x`. */
function take(args: readonly string[], letter: string, long: string) {
  const rest: string[] = [];
  let value: string | undefined;
  const short = new RegExp(`^-([AtlqXwW]*)${letter}(.*)$`);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const found = short.exec(arg);
    if (arg === `--${long}`) value = args[++i] ?? "";
    else if (arg.startsWith(`--${long}=`)) value = arg.slice(long.length + 3);
    else if (found) {
      if (found[1]) rest.push(`-${found[1]}`);
      value = found[2] || (args[++i] ?? "");
    } else rest.push(arg);
  }
  return { value, rest };
}

const unreachable = (stderr: string): boolean => /^(error:|Error from server)/.test(stderr);

export const psql: Builtin = (args, context) => {
  const host = take(args, "h", "host");
  const port = take(host.rest, "p", "port");
  const file = take(port.rest, "f", "file");
  const name = host.value ?? "accounts-db";
  const asked = port.value ?? "5432";
  const fail = (why: string) => {
    context.write(
      2,
      why === "Name or service not known"
        ? `psql: error: could not translate host name "${name}" to address: ${why}\n`
        : `psql: error: connection to server at "${name}", port ${asked} failed: ${why}\n\tIs the server running on that host and accepting TCP/IP connections?\n`,
    );
    return 2;
  };
  let stdin = context.stdin;
  if (file.value !== undefined) {
    const text = context.file(file.value);
    if (text === null) {
      context.write(2, `psql: error: ${file.value}: No such file or directory\n`);
      return 1;
    }
    stdin = text;
  }
  const near = name === "localhost" || name === "127.0.0.1";
  const found = find(context, near ? "accounts-db" : name, "postgres", "console");
  if ("why" in found) return fail(found.why);
  if (asked !== "5432") return fail("Connection refused");

  // What the flags do not say: the superuser, and the database that the server was made for.
  const argv = ["psql", ...file.rest];
  const has = (pattern: RegExp) => file.rest.some((a) => pattern.test(a));
  const positional = file.rest.some(
    (a, i) =>
      !a.startsWith("-") &&
      !/^(-[AtlqXwW]*[Udc]|--(username|dbname|command))$/.test(file.rest[i - 1] ?? ""),
  );
  if (!has(/^(-[AtlqXwW]*U|--username)/)) argv.splice(1, 0, "-U", "postgres");
  if (!positional && !has(/^(-[AtlqXwW]*d|--dbname)/)) {
    const env: { name: string; value?: string }[] =
      context.cluster.get(found.ref)!["spec"].containers[0].env ?? [];
    const database = env.find((e) => e.name === "POSTGRES_DB")?.value ?? "postgres";
    argv.splice(1, 0, "-d", database);
  }
  const interactive =
    !context.piped && file.value === undefined && !has(/^(-[AtqXwW]*[cl]|--(command|list))/);
  const reply = context.cluster.exec(found.ref, undefined, argv, stdin);
  if (unreachable(reply.stderr)) return fail("Connection refused");
  if (interactive && reply.code === 0) {
    // Without input the reply is only a probe.
    context.write(1, 'psql (18.1)\nType "help" for help.\n\n');
    enter(context.shell, { ref: found.ref, container: undefined }, argv);
    return 0;
  }
  if (reply.stdout) context.write(1, reply.stdout);
  if (reply.stderr) context.write(2, reply.stderr);
  return reply.code;
};

export const redisCli: Builtin = (args, context) => {
  let name = "redis";
  let port = "6379";
  let at = 0;
  // Only the flags before the command are redis-cli's own.
  const argv = ["redis-cli"];
  for (; args[at]?.startsWith("-"); at++) {
    if (args[at] === "-h") name = args[++at] ?? name;
    else if (args[at] === "-p") port = args[++at] ?? port;
    else if (args[at] === "-a" || args[at] === "-n") argv.push(args[at]!, args[++at] ?? "");
    else {
      context.write(2, `Unrecognized option or bad number of args for: '${args[at]}'\n`);
      return 1;
    }
  }
  const command = args.slice(at);
  const near = name === "localhost" || name === "127.0.0.1";
  const found = find(context, near ? "redis" : name, "redis", "platform");
  const fail = (why: string) => {
    context.write(2, `Could not connect to Redis at ${name}:${port}: ${why}\n`);
    return 1;
  };
  if ("why" in found) return fail(found.why);
  if (port !== "6379") return fail("Connection refused");
  const reply = context.cluster.exec(found.ref, undefined, [...argv, ...command], context.stdin);
  if (unreachable(reply.stderr)) return fail("Connection refused");
  if (reply.stdout) context.write(1, reply.stdout);
  if (reply.stderr) context.write(2, reply.stderr);
  if (command.length === 0 && !context.piped && reply.code === 0)
    enter(context.shell, { ref: found.ref, container: undefined }, argv);
  return reply.code;
};

export const rabbitmqctl: Builtin = (args, context) => {
  const found = find(context, "rabbitmq", "rabbitmq", "platform");
  const reply =
    "ref" in found
      ? context.cluster.exec(found.ref, undefined, ["rabbitmqctl", ...args], context.stdin)
      : null;
  if (!reply || unreachable(reply.stderr)) {
    context.write(2, "Error: unable to perform an operation on node 'rabbit@rabbitmq-0'.\n");
    return 69;
  }
  if (reply.stdout) context.write(1, reply.stdout);
  if (reply.stderr) context.write(2, reply.stderr);
  return reply.code;
};
