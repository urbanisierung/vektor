/** `etcdctl` 3.7: what an administrator asks a running etcd. */
import type { NodeHost, Output } from "../../api";
import { hash } from "../../util/random";
import { iso } from "../../util/time";
import type { Plane } from "../plane";
import {
  type Asked,
  compact,
  del,
  errorsOf,
  get,
  health,
  members,
  put,
  save,
  status,
} from "./answers";
import { connect } from "./client";
import { said, split, wrong } from "./format";
import { HELP } from "./help";
import { ETCD_VERSION, sayDefragmented } from "./member";

export interface Setting {
  /** Where the files are. `isDirectory` when it knows. */
  host: Pick<NodeHost, "file" | "files" | "write"> & { isDirectory?(path: string): boolean };
  plane: Plane;
  /** Of the machine that it runs on. */
  address: string;
  env: Readonly<Record<string, string>>;
  now: number;
}

const GLOBAL = {
  endpoints: true,
  cacert: true,
  cert: true,
  key: true,
  "write-out": true,
  "command-timeout": true,
  "dial-timeout": true,
  "keepalive-time": true,
  "keepalive-timeout": true,
  user: true,
  password: true,
  "discovery-srv": true,
  hex: false,
  debug: false,
  help: false,
  "insecure-skip-tls-verify": false,
  "insecure-transport": false,
  "insecure-discovery": false,
};
const LOCAL: Record<string, Record<string, boolean>> = {
  get: {
    prefix: false,
    "keys-only": false,
    "print-value-only": false,
    "count-only": false,
    limit: true,
    rev: true,
    "from-key": false,
    order: true,
    "sort-by": true,
    consistency: true,
  },
  del: { prefix: false, "from-key": false, "prev-kv": false },
  put: { lease: true, "prev-kv": false, "ignore-value": false },
  compact: { physical: false },
  compaction: { physical: false },
  defrag: { cluster: false },
  endpoint: { cluster: false },
  member: { consistency: true },
};

export function etcdctl(args: readonly string[], setting: Setting): Output {
  const [first = ""] = args.filter((a) => !a.startsWith("-"));
  const command = Object.hasOwn(LOCAL, first)
    ? first
    : (args.find((a) => Object.hasOwn(LOCAL, a)) ?? first);
  const { words, options, unknown, lacks } = split(args, { ...GLOBAL, ...LOCAL[command] });
  if (unknown ?? lacks) return wrong((unknown ?? lacks)!, 1);
  const [name = "", ...rest] = words;
  if (name === "version")
    return said(`etcdctl version: ${ETCD_VERSION}\nAPI version: ${ETCD_VERSION.slice(0, 3)}\n`);
  const verb = `${name} ${rest[0] ?? ""}`.trim();
  if (!name || name === "help" || options["help"]) return said(HELP[""]!);
  const groups = /^(endpoint|member|alarm|snapshot)$/.test(name);
  if (
    groups &&
    !/^(endpoint (health|status)|member list|alarm (list|disarm)|snapshot save)$/.test(verb)
  )
    return said(HELP[name]!);
  if (!groups && !/^(get|put|del|compact|compaction|defrag)$/.test(name))
    return wrong(
      `unknown command ${JSON.stringify(name)} for "etcdctl"\nRun 'etcdctl --help' for usage.`,
    );

  const setAs = (flag: string): string | undefined =>
    options[flag] ?? setting.env[`ETCDCTL_${flag.toUpperCase().replaceAll("-", "_")}`];
  const [ca, cert, key] = ["cacert", "cert", "key"].map(setAs);
  for (const path of [cert, key, ca])
    if (path && setting.host.file(path) === undefined)
      return wrong(`open ${path}: no such file or directory`, 128);
  if (Boolean(cert) !== Boolean(key))
    return wrong(
      `KeyFile and CertFile must both be present[key: ${key ?? ""}, cert: ${cert ?? ""}]`,
      128,
    );
  const files = {
    ca: ca ? setting.host.file(ca)! : "",
    cert: cert ? setting.host.file(cert)! : "",
  };
  const { plane, address, now } = setting;
  const all = (setAs("endpoints") ?? "127.0.0.1:2379").split(",");
  const outputs = all.map((endpoint): Output => {
    const complaint = (why: string, method: string, code = "DeadlineExceeded"): string =>
      `${JSON.stringify({
        level: "warn",
        ts: iso(now).replace("Z", ".040703Z"),
        logger: "etcd-client",
        caller: "v3@v3.7.3/retry_interceptor.go:68",
        msg: "retrying of unary invoker failed",
        target: `etcd-endpoints://0x${(hash(endpoint) >>> 4).toString(16)}000/${endpoint.replace(/^\w+:\/\//, "")}`,
        method: `/etcdserverpb.${method}`,
        attempt: 0,
        error: `rpc error: code = ${code} desc = ${why}`,
      })}\n`;
    const secured = endpoint.includes("://") || !(ca ?? cert) ? endpoint : `https://${endpoint}`;
    const found = connect(plane.running, address, secured, files);
    const lost = (method: string): string =>
      complaint(`latest balancer error: ${(found as { why: string }).why}`, method);
    if (!("etcd" in found)) {
      const late = "context deadline exceeded";
      if (verb === "endpoint health")
        return said(
          "",
          `${lost("KV/Range")}${endpoint} is unhealthy: failed to commit proposal: ${late}\nError: unhealthy cluster\n`,
          1,
        );
      if (verb === "endpoint status")
        return said(
          "",
          `${lost("Maintenance/Status")}Failed to get the status of endpoint ${endpoint} (${late})\n`,
          1,
        );
      if (name === "defrag")
        return said(
          "",
          `${lost("Maintenance/Defragment")}Failed to defragment etcd member[${endpoint}]. took 5.000s. (${late})\n`,
          1,
        );
      return wrong(late, 1, lost("KV/Range"));
    }
    const { etcd } = found;
    const format = options["write-out"] ?? "simple";
    const asked: Asked = { ...setting, options, format, complaint };
    switch (name) {
      case "endpoint":
        return rest[0] === "health"
          ? health(etcd, endpoint, format)
          : said(status(etcd, endpoint, format));
      case "member":
        return said(members(etcd, format));
      case "get":
        return get(asked, etcd, rest);
      case "put":
        return put(asked, etcd, rest);
      case "del":
        return del(asked, etcd, rest);
      case "compact":
      case "compaction":
        return compact(asked, etcd, rest);
      case "defrag": {
        const before = etcd.database.size;
        etcd.database.defrag();
        sayDefragmented(etcd, before);
        return said(`Finished defragmenting etcd member[${endpoint}]. took 140.799941ms\n`);
      }
      case "snapshot":
        return save(asked, etcd, endpoint, rest[1]);
      default: {
        const shown = errorsOf(etcd)
          .map((e) => `${e}\n`)
          .join("");
        if (rest[0] === "disarm") etcd.database.alarm = false;
        return said(shown);
      }
    }
  });
  // Only these ask every endpoint; the others are content with the first that answers.
  if (name === "endpoint" || name === "defrag")
    return said(
      outputs.map((o) => o.stdout).join(""),
      outputs.map((o) => o.stderr).join(""),
      Math.max(...outputs.map((o) => o.code)),
    );
  return outputs.find((o) => o.code === 0) ?? outputs[0]!;
}
