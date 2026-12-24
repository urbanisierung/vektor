/** The one member of etcd's cluster: what is known of it, and how it writes its log. */
import type { Container } from "../../api";
import type { Host } from "../../kubelet/host";
import type { Process } from "../../kubelet/process";
import { Clock } from "../../util/klog";
import { hash } from "../../util/random";
import { iso } from "../../util/time";
import type { Endpoint } from "./client";
import type { Database, LiveFile } from "./database";
import { si } from "./format";

export const ETCD_VERSION = "3.7.3";

export interface Etcd {
  process: Process;
  host: Host;
  address: string;
  /** It answers its clients. */
  ready: boolean;
  database: Database;
  name: string;
  clients: Endpoint[];
  peers: string;
  /** `--advertise-client-urls` */
  advertised: string;
  /** The texts of its own certificate, and of the authority for those of its clients, if it wants any. */
  certificate: string;
  authority: string | undefined;
  metrics: Endpoint[];
  /** The path of the database on the machine; undefined when it is lost with the container. */
  path: string | undefined;
  file: LiveFile;
  goneAt?: number;
}

export const memberId = (name: string): string =>
  `${hash(`member/${name}`).toString(16)}${hash(`id/${name}`).toString(16)}`.slice(0, 15);
export const CLUSTER_ID = "cc19a8601ce98e02";

type Level = "info" | "warn" | "fatal" | "panic";
type Say = (level: Level, caller: string, msg: string, more?: object) => void;
export const sayer =
  (c: Container): Say =>
  (level, caller, msg, more = {}) => {
    const clock = (c.memory["clock"] ??= new Clock()) as Clock;
    const ts = iso(c.now).replace("Z", `.${clock.micros(c.now, msg)}Z`);
    c.log(JSON.stringify({ level, ts, caller, msg, ...more }));
  };

/** What etcd writes when the API server asks for a compaction, every five minutes. */
export function sayCompacted(etcd: Etcd, revision: number): void {
  const { database, process } = etcd;
  const say = sayer(process);
  say("info", "mvcc/index.go:207", "compact tree index", { revision });
  say("info", "mvcc/kvstore_compaction.go:71", "finished scheduled compaction", {
    "compact-revision": revision,
    took: "6.546597ms",
    hash: hash(String(revision)),
    "current-db-size-bytes": database.size,
    "current-db-size": si(database.size),
    "current-db-size-in-use-bytes": database.used,
    "current-db-size-in-use": si(database.used),
  });
}
/** After `etcdctl defrag`. */
export function sayDefragmented({ database, process }: Etcd, before: number): void {
  const { size, used } = database;
  sayer(process)("info", "backend/backend.go:602", "finished defragmenting directory", {
    path: "/var/lib/etcd/member/snap/db",
    "current-db-size-bytes-diff": size - before,
    "current-db-size-bytes": size,
    "current-db-size": si(size),
    "current-db-size-in-use-bytes": used,
    "current-db-size-in-use": si(used),
    took: "119.840694ms",
  });
}
