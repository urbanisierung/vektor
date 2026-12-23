/** What `etcdctl` prints once it has a connection: one function for each command. */
import type { Output } from "../../api";
import type { Json } from "../../util/json";
import { hash } from "../../util/random";
import { iso } from "../../util/time";
import { seal, STORAGE } from "./database";
import type { Setting } from "./etcdctl";
import { type Options, said, si, table, wrong } from "./format";
import { pairs, valueOf } from "./keys";
import { CLUSTER_ID, type Etcd, ETCD_VERSION, memberId, sayCompacted } from "./member";

/** 64 bits in hexadecimal as a decimal number, which JavaScript cannot hold. */
const decimal = (hex: string): string => BigInt(`0x${hex}`).toString();
const RAW = "\u0001";
/** JSON in which such numbers stand without quotes. */
const json = (value: Json): string => `${JSON.stringify(value).replace(/"\\u0001(\d+)"/g, "$1")}\n`;

export interface Asked extends Setting {
  options: Options;
  format: string;
  /** One line per connection that did not come about. */
  complaint(why: string, method: string, code?: string): string;
}

const raft = ({ database }: Etcd): number => database.revision + 34;
export const errorsOf = ({ name, database }: Etcd): string[] =>
  database.alarm ? [`memberID:${decimal(memberId(name))} alarm:NOSPACE`] : [];
const header = (etcd: Etcd): Json => ({
  cluster_id: RAW + decimal(CLUSTER_ID),
  member_id: RAW + decimal(memberId(etcd.name)),
  revision: etcd.database.revision,
  raft_term: etcd.database.term,
});

export function status(etcd: Etcd, endpoint: string, format: string): string {
  const { database, name } = etcd;
  const index = raft(etcd);
  const free = Math.floor((1 - database.used / database.size) * 100);
  if (format === "json")
    return json([
      {
        Endpoint: endpoint,
        Status: {
          header: header(etcd),
          version: ETCD_VERSION,
          dbSize: database.size,
          leader: RAW + decimal(memberId(name)),
          raftIndex: index,
          raftTerm: database.term,
          raftAppliedIndex: index,
          ...(database.alarm && { errors: errorsOf(etcd) }),
          dbSizeInUse: database.used,
          storageVersion: STORAGE,
          dbSizeQuota: database.quota,
          downgradeInfo: {},
        },
      },
    ]);
  const row = [
    endpoint,
    memberId(name),
    ETCD_VERSION,
    STORAGE,
    si(database.size),
    si(database.used),
    `${free}%`,
    si(database.quota),
    "true",
    "false",
    String(database.term),
    String(index),
    String(index),
    errorsOf(etcd).join(", "),
    "",
    "false",
  ];
  if (format !== "table") return `${row.join(", ")}\n`;
  const head =
    "ENDPOINT,ID,VERSION,STORAGE VERSION,DB SIZE,IN USE,PERCENTAGE NOT IN USE,QUOTA,IS LEADER,IS LEARNER,RAFT TERM,RAFT INDEX,RAFT APPLIED INDEX,ERRORS,DOWNGRADE TARGET VERSION,DOWNGRADE ENABLED";
  return table(head.split(","), [row]);
}

export function health(etcd: Etcd, endpoint: string, format: string): Output {
  const took = `${8 + (hash(`${etcd.process.now}`) % 9000) / 1000}ms`;
  const { alarm } = etcd.database;
  const error = alarm ? "Active Alarm(s): NOSPACE " : "";
  const bad = alarm ? "Error: unhealthy cluster\n" : "";
  if (format === "json")
    return said(
      json([{ endpoint, health: !alarm, took, ...(alarm && { error }) }]),
      bad,
      alarm ? 1 : 0,
    );
  if (format === "table")
    return said(
      table(["ENDPOINT", "HEALTH", "TOOK", "ERROR"], [[endpoint, String(!alarm), took, error]]),
      bad,
      alarm ? 1 : 0,
    );
  return alarm
    ? said("", `${endpoint} is unhealthy: failed to commit proposal: ${error}\n${bad}`, 1)
    : said(`${endpoint} is healthy: successfully committed proposal: took = ${took}\n`);
}

export function members(etcd: Etcd, format: string): string {
  const id = memberId(etcd.name);
  if (format === "json") {
    const { revision: _, ...head } = header(etcd);
    const member = {
      ID: RAW + decimal(id),
      name: etcd.name,
      peerURLs: etcd.peers.split(","),
      clientURLs: etcd.advertised.split(","),
    };
    return json({ header: head, members: [member] });
  }
  const row = [id, "started", etcd.name, etcd.peers, etcd.advertised, "false"];
  return format === "table"
    ? table(["ID", "STATUS", "NAME", "PEER ADDRS", "CLIENT ADDRS", "IS LEARNER"], [row])
    : `${row.join(", ")}\n`;
}

const matcher = (o: Options, key: string, end?: string): ((k: string) => boolean) =>
  o["prefix"]
    ? (k) => k.startsWith(key)
    : end !== undefined
      ? (k) => k >= key && k < end
      : o["from-key"]
        ? (k) => k >= key
        : (k) => k === key;

const base64 = (text: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)));

export function get({ plane, options, format }: Asked, etcd: Etcd, [key, end]: string[]): Output {
  if (key === undefined)
    return wrong(
      "get command needs one argument as key and an optional argument as range_end",
      128,
    );
  if (options["count-only"] && format !== "fields")
    return wrong("--count-only is only for `--write-out=fields`", 128);
  const fits = matcher(options, key, end);
  const own = [...etcd.database.extra].filter(([k]) => fits(k));
  const all = [
    ...own.map(([k, value]) => ({ key: k, value: () => value, at: etcd.database.revision })),
    ...pairs(plane.store, fits).map((p) => ({
      key: p.key,
      value: () => valueOf(p),
      at: Number(p.object.metadata["resourceVersion"]),
    })),
  ];
  if (options["order"] === "DESCEND") all.reverse();
  const limit = Number(options["limit"] ?? 0);
  const found = limit > 0 ? all.slice(0, limit) : all;
  if (format === "fields" && options["count-only"]) return said(`"Count" : ${all.length}\n`);
  if (format === "json") {
    return said(
      json({
        header: header(etcd),
        ...(found.length && {
          kvs: found.map(({ key: k, value, at }) => ({
            key: base64(k),
            create_revision: at,
            mod_revision: at,
            version: 1,
            ...(!options["keys-only"] && { value: base64(value()) }),
          })),
        }),
        ...(found.length < all.length && { more: true }),
        ...(all.length && { count: all.length }),
      }),
    );
  }
  return said(
    found
      .map(({ key: k, value }) =>
        options["keys-only"]
          ? `${k}\n\n`
          : options["print-value-only"]
            ? `${value()}\n`
            : `${k}\n${value()}\n`,
      )
      .join(""),
  );
}

export function del({ plane, options }: Asked, etcd: Etcd, [key, end]: string[]): Output {
  if (key === undefined)
    return wrong(
      "del command needs one argument as key and an optional argument as range_end",
      128,
    );
  const fits = matcher(options, key, end);
  const own = [...etcd.database.extra.keys()].filter(fits);
  for (const k of own) etcd.database.extra.delete(k);
  const found = pairs(plane.store, fits);
  for (const { object } of found) plane.store.remove(object);
  return said(`${own.length + found.length}\n`);
}

const EXCEEDED = "etcdserver: mvcc: database space exceeded";

export function put(asked: Asked, { database }: Etcd, [key, value]: string[]): Output {
  if (key === undefined || value === undefined)
    return wrong("put command needs 1 argument and input from stdin or 2 arguments", 128);
  if (database.alarm)
    return wrong(EXCEEDED, 1, asked.complaint(EXCEEDED, "KV/Put", "ResourceExhausted"));
  database.extra.set(key, value);
  return said("OK\n");
}

export function compact(asked: Asked, etcd: Etcd, [text]: string[]): Output {
  if (text === undefined) return wrong("compaction command needs 1 argument", 128);
  if (!/^[+-]?\d+$/.test(text))
    return wrong(`strconv.ParseInt: parsing ${JSON.stringify(text)}: invalid syntax`);
  const revision = Number(text);
  const { database } = etcd;
  const why =
    revision > database.revision
      ? "etcdserver: mvcc: required revision is a future revision"
      : revision <= database.compacted
        ? "etcdserver: mvcc: required revision has been compacted"
        : undefined;
  if (why) return wrong(why, 1, asked.complaint(why, "KV/Compact", "OutOfRange"));
  database.compact(revision);
  sayCompacted(etcd, revision);
  return said(`compacted revision ${revision}\n`);
}

export function save(
  { host, plane, now }: Asked,
  etcd: Etcd,
  endpoint: string,
  path?: string,
): Output {
  if (path === undefined) return wrong("snapshot save expects one argument <filename>", 128);
  const text = seal(plane.dump(etcd.database));
  if (path === "/dev/stdout") return said(text);
  const directory = path.replace(/\/?[^/]*$/, "");
  if (directory && host.isDirectory?.(directory) === false)
    return wrong(`could not open ${path}.part (open ${path}.part: no such file or directory)`, 5);
  host.write(path, text);
  const log = (caller: string, msg: string, more: object): string =>
    `${JSON.stringify({ level: "info", ts: iso(now).replace("Z", ".229271Z"), caller, msg, ...more })}\n`;
  return said(
    `Snapshot saved at ${path}\nServer version ${STORAGE}\n`,
    log("snapshot/v3_snapshot.go:83", "created temporary db file", { path: `${path}.part` }) +
      log("snapshot/v3_snapshot.go:96", "fetching snapshot", { endpoint }) +
      log("snapshot/v3_snapshot.go:111", "fetched snapshot", {
        endpoint,
        size: si(etcd.database.size),
        took: "29.165424ms",
        "etcd-version": STORAGE,
      }) +
      log("snapshot/v3_snapshot.go:121", "saved", { path }),
  );
}
