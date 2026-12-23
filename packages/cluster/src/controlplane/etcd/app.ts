/** The program `etcd` 3.7: its command line, its files, its log. */
import type { App, Container, Message, Reply } from "../../api";
import { File } from "../../kubelet/disk";
import type { Process } from "../../kubelet/process";
import { OPEN, page } from "../../apps/lib";
import { argvOf, isOn, names, parseGoFlags } from "../flags";
import { ETCD } from "../flags-names";
import { onHost } from "../paths";
import type { Plane } from "../plane";
import { parseEndpoint } from "./client";
import { Database, DEFAULT_QUOTA, LiveFile, read } from "./database";
import { etcdctl } from "./etcdctl";
import { etcdutl } from "./etcdutl";
import { si } from "./format";
import { CLUSTER_ID, type Etcd, ETCD_VERSION, memberId, sayer } from "./member";
import { within } from "./within";

const SPEC = names(ETCD);
/** Seconds from the start to the first answer. */
const START = 2;
/** So long it writes into files that nobody can find any more. */
const BLIND = 8;
const WAL = "0000000000000000-0000000000000000.wal";

const list = (urls: string): string[] => urls.split(",");
const STACK =
  "go.etcd.io/etcd/server/v3/etcdmain.startEtcdOrProxyV2\n\tgo.etcd.io/etcd/server/v3/etcdmain/etcd.go:172\ngo.etcd.io/etcd/server/v3/etcdmain.Main\n\tgo.etcd.io/etcd/server/v3/etcdmain/main.go:40\nmain.main\n\tgo.etcd.io/etcd/server/v3/main.go:31\nruntime.main\n\truntime/proc.go:302";

function open(c: Container, etcd: Etcd): void {
  const say = sayer(c);
  const id = memberId(etcd.name);
  const { term } = etcd.database;
  say("info", "v3@v3.7.0/raft.go:970", `${id} became leader at term ${term}`, { logger: "raft" });
  say("info", "etcdserver/server.go:1828", "published local member to cluster through raft", {
    "local-member-id": id,
    "local-member-attributes": `{Name:${etcd.name} ClientURLs:[${etcd.advertised}]}`,
    "cluster-id": CLUSTER_ID,
    "publish-timeout": "7s",
  });
  say("info", "embed/serve.go:139", "ready to serve client requests");
  for (const { secure, host, port } of etcd.clients)
    say(
      "info",
      "embed/serve.go:288",
      secure
        ? "serving client traffic securely"
        : "serving client traffic insecurely; this is strongly discouraged!",
      { traffic: "grpc+http", address: `${host}:${port}` },
    );
  etcd.ready = true;
}

function serve(c: Container, port: number, { protocol, path = "/" }: Message): Reply | null {
  const etcd = c.memory["etcd"] as Etcd | undefined;
  if (!etcd?.ready) return null;
  const metrics = etcd.metrics.some((m) => m.port === port);
  if (!metrics && !etcd.clients.some((u) => u.port === port)) return null;
  if (protocol === "tcp") return OPEN;
  if (protocol !== "http") return { error: "reset" };
  if (!metrics) return { error: "tls" };
  if (path.startsWith("/health"))
    return etcd.database.alarm
      ? page('{"health":"false","reason":"ALARM NOSPACE"}', 503, "application/json")
      : page('{"health":"true","reason":""}', 200, "application/json");
  if (/^\/(livez|readyz)/.test(path)) return page("ok\n");
  if (path.startsWith("/metrics"))
    return page(
      `etcd_mvcc_db_total_size_in_bytes ${etcd.database.size}\netcd_mvcc_db_total_size_in_use_in_bytes ${etcd.database.used}\netcd_server_quota_backend_bytes ${etcd.database.quota}\netcd_server_has_leader 1\n`,
    );
  return page("404 page not found\n", 404);
}

function tick(c: Container): void {
  const etcd = c.memory["etcd"] as Etcd | undefined;
  if (!etcd) return;
  if (!etcd.ready) {
    if (c.age >= START) open(c, etcd);
    return;
  }
  const say = sayer(c);
  if (etcd.path !== undefined && etcd.host.entry(etcd.path) !== etcd.file) {
    etcd.goneAt ??= c.now;
    if (c.now - etcd.goneAt < BLIND) return;
    const path = etcd.path.replace(/snap\/db$/, "wal/0000000000000001-0000000000004a1c.wal");
    say("fatal", "etcdserver/raft.go:257", "failed to save Raft hard state and entries", {
      error: `open ${path}: no such file or directory`,
    });
    return c.exit(1);
  }
  c.use(28, 74);
}

export function etcdApp(plane: Plane): App {
  function start(c: Container): void {
    const process = c as Process;
    const say = sayer(c);
    const argv = argvOf(c);
    const parsed = parseGoFlags(SPEC, argv);
    if (parsed.error !== undefined) {
      c.log(
        `${parsed.error}\nUsage:\n\n  etcd [flags]\n    Start an etcd server.\n\n  etcd --version\n    Show the version of etcd.\n\n  etcd -h | --help\n    Show the help information about etcd.\n`,
      );
      return c.exit(2);
    }
    const { flags } = parsed;
    const flag = (name: string, other: string): string => flags[name] || other;
    say("info", "etcdmain/etcd.go:63", "Running: ", { args: ["etcd", ...argv] });
    const fatal = (msg: string, error: string, line = 172): void => {
      say("fatal", `etcdmain/etcd.go:${line}`, msg, { error, stacktrace: STACK });
      c.exit(1);
    };
    const name = flag("name", "default");
    const directory = flag("data-dir", `${name}.etcd`).replace(/\/$/, "");
    const clients = flag("listen-client-urls", "http://localhost:2379");
    const peers = flag("initial-advertise-peer-urls", "http://localhost:2380");
    const members = flag("initial-cluster", `${name}=${peers}`);
    if (flags["listen-client-urls"] && !flags["advertise-client-urls"])
      return fatal(
        "discovery failed",
        "--advertise-client-urls is required when --listen-client-urls is set explicitly",
        157,
      );
    const host = plane.hostOf(process);
    const address = plane.addressOf(process);
    for (const url of [
      ...list(clients),
      ...list(flag("listen-peer-urls", "http://localhost:2380")),
    ]) {
      const { host: at, port } = parseEndpoint(url);
      if (/^[\d.]+$/.test(at) && !["127.0.0.1", "0.0.0.0", address].includes(at))
        return fatal(
          "discovery failed",
          `listen tcp ${at}:${port}: bind: cannot assign requested address`,
          157,
        );
    }
    const path = `${directory}/member/snap/db`;
    const outside = onHost(process.pod, process.name, path);
    const found = outside === undefined ? undefined : host.entry(outside);
    say("info", "etcdmain/etcd.go:122", "Initialize and start etcd server", {
      "data-dir": directory,
      "dir-type": found === undefined ? "empty" : "member",
    });
    if (!members.split(",").includes(`${name}=${peers}`) && found === undefined)
      return fatal(
        "discovery failed",
        members.split(",").some((m) => m.startsWith(`${name}=`))
          ? `--initial-cluster has ${members} but missing from --initial-advertise-peer-urls=${peers} (resolved urls: "${peers}" != "${members.split("=")[1]}")`
          : `couldn't find local name "${name}" in the initial cluster configuration`,
        157,
      );
    for (const file of ["peer-cert-file", "peer-key-file", "peer-trusted-ca-file"])
      if (flags[file] && process.file(flags[file]) === undefined)
        return fatal("discovery failed", `open ${flags[file]}: no such file or directory`, 157);
    say("info", "embed/etcd.go:146", "configuring client listeners", {
      "listen-client-urls": list(clients),
    });
    say("info", "embed/etcd.go:321", "starting an etcd server", {
      "etcd-version": ETCD_VERSION,
      "git-sha": "ccb1c5cd7",
      "go-version": "go1.27.5",
      "go-os": "linux",
      "go-arch": "amd64",
      "member-initialized": found !== undefined,
      name,
      "data-dir": directory,
      "member-dir": `${directory}/member`,
      "snapshot-count": Number(flag("snapshot-count", "10000")),
      "initial-advertise-peer-urls": list(peers),
      "listen-peer-urls": list(flag("listen-peer-urls", "http://localhost:2380")),
      "advertise-client-urls": list(flag("advertise-client-urls", clients)),
      "listen-client-urls": list(clients),
      "listen-metrics-urls": flags["listen-metrics-urls"] ? list(flags["listen-metrics-urls"]) : [],
      "initial-cluster": found === undefined ? members : "",
      "quota-backend-bytes": Number(flag("quota-backend-bytes", "0")) || DEFAULT_QUOTA,
    });
    for (const file of ["cert-file", "key-file", "trusted-ca-file"])
      if (flags[file] && process.file(flags[file]) === undefined)
        return fatal("listener failed", `open ${flags[file]}: no such file or directory`);

    const database = load(found);
    if (!database) {
      say("panic", "backend/backend.go:215", "failed to open database", {
        path,
        error: "invalid database",
      });
      c.log("panic: failed to open database");
      return c.exit(2);
    }
    database.quota = Number(flag("quota-backend-bytes", "0")) || DEFAULT_QUOTA;
    if (found !== undefined) database.term++;
    const file = new LiveFile(database, c.now, () => plane.dump(database));
    const directoryOutside = outside?.replace(/\/member\/snap\/db$/, "");
    if (outside !== undefined) {
      host.put(outside, file);
      host.put(`${directoryOutside}/member/wal/${WAL}`, new File(64_000_000, c.now));
    } else process.root[path.slice(1)] = file;
    const etcd: Etcd = {
      process,
      host,
      address,
      ready: false,
      database,
      name,
      clients: list(clients).map(parseEndpoint),
      peers,
      advertised: flag("advertise-client-urls", clients),
      certificate: process.file(flags["cert-file"] ?? "") ?? "",
      authority: isOn(flags["client-cert-auth"])
        ? (process.file(flags["trusted-ca-file"] ?? "") ?? "")
        : undefined,
      metrics: list(flag("listen-metrics-urls", clients)).map(parseEndpoint),
      path: outside,
      file,
    };
    c.memory["etcd"] = etcd;
    plane.etcd = etcd;
    if (found !== undefined)
      say("info", "etcdserver/bootstrap.go:261", "recovered v3 backend", {
        "backend-size-bytes": database.size,
        "backend-size": si(database.size),
        "backend-size-in-use-bytes": database.used,
        "backend-size-in-use": si(database.used),
      });
    say("info", "mvcc/kvstore.go:419", "kvstore restored", { "current-rev": database.revision });
    say(
      "info",
      `storage/quota.go:${database.quota === DEFAULT_QUOTA ? 93 : 116}`,
      `enabled backend quota${database.quota === DEFAULT_QUOTA ? " with default value" : ""}`,
      {
        "quota-name": "v3-applier",
        "quota-size-bytes": database.quota,
        "quota-size": si(database.quota),
      },
    );
    say("info", "etcdserver/server.go:584", "starting etcd server", {
      "local-member-id": memberId(name),
      "local-server-version": ETCD_VERSION,
      "cluster-version": found === undefined ? "to_be_decided" : "3.7",
    });
    if (c.uptime === 0) open(c, etcd);
  }

  /** What the directory holds. At second 0 that is what the cluster is. */
  function load(found: unknown): Database | undefined {
    if (found instanceof LiveFile) return found.database;
    if (found instanceof File || typeof found === "string") {
      const kept = read(found instanceof File ? found.text : found);
      if (!kept || kept === "torn") return undefined;
      return new Database(kept.objects, kept.revision, kept.bump);
    }
    return plane.store.uptime === 0 ? plane.database : new Database([]);
  }

  return {
    image: "etcd",
    start,
    tick,
    serve,
    programs: {
      etcdctl: within(plane, etcdctl),
      etcdutl: within(plane, etcdutl),
      etcd: () => ({
        code: 0,
        stdout: `etcd Version: ${ETCD_VERSION}\nGit SHA: ccb1c5cd7\nGo Version: go1.27.5\nGo OS/Arch: linux/amd64\n`,
        stderr: "",
      }),
    },
  };
}
