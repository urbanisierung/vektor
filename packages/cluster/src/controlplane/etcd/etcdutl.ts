/** `etcdutl` 3.7: works on files, whether an etcd runs or not. */
import type { Output } from "../../api";
import { hash } from "../../util/random";
import { iso } from "../../util/time";
import { CLUSTER_ID, ETCD_VERSION, memberId } from "./member";
import { read, STORAGE, write } from "./database";
import { type Options, said, si, split, table, wrong } from "./format";
import type { Setting } from "./etcdctl";
import { UTL_HELP } from "./help";

const FLAGS = {
  "write-out": true,
  timeout: true,
  help: false,
  "data-dir": true,
  "wal-dir": true,
  name: true,
  "initial-advertise-peer-urls": true,
  "initial-cluster": true,
  "initial-cluster-token": true,
  "initial-memory-map-size": true,
  "bump-revision": true,
  "mark-compacted": false,
  "skip-hash-check": false,
};

const bytes = (hex: string): string =>
  `[${(hex.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16)).join(" ")}]`;

function status(text: string | undefined, path: string, format = "simple"): Output {
  if (text === undefined) return wrong(`stat ${path}: no such file or directory`);
  const found = read(text);
  if (!found) return wrong("invalid database");
  if (found === "torn")
    return wrong(
      "snapshot file integrity check failed. 2 errors found.\npage 79: unreachable unfreed\npage 80: multiple references (stack: [79 80])",
    );
  const { revision, bump, size, objects } = found;
  const at = revision + bump;
  const keys = objects.length;
  if (format === "json")
    return said(
      `${JSON.stringify({ hash: Number.parseInt(found.hash, 16), revision: at, totalKey: keys, totalSize: size, version: STORAGE })}\n`,
    );
  const row = [found.hash, String(at), String(keys), si(size), STORAGE];
  return said(
    format === "table"
      ? table(["HASH", "REVISION", "TOTAL KEYS", "TOTAL SIZE", "VERSION"], [row])
      : `${row.join(", ")}\n`,
  );
}

function restore({ host, now }: Setting, path: string, options: Options): Output {
  const name = options["name"] ?? "default";
  const directory = (options["data-dir"] ?? `${name}.etcd`).replace(/(.)\/$/, "$1");
  const bump = Number(options["bump-revision"] ?? 0);
  if (bump > 0 && !options["mark-compacted"])
    return wrong("--mark-compacted required if --revision-bump > 0", 128);
  if (!bump && options["mark-compacted"])
    return wrong("--mark-compacted requires --revision-bump > 0", 128);
  if (host.files(directory).length > 0)
    return wrong(`data-dir ${JSON.stringify(directory)} not empty or could not be read`);
  const text = host.file(path);
  if (text === undefined) return wrong(`open ${path}: no such file or directory`);
  let log = "";
  const say = (msg: string, more: object): void => {
    log += `${iso(now)}\tinfo\t${msg}\t${JSON.stringify(more).replace(/":/g, '": ').replace(/,"/g, ', "')}\n`;
  };
  const about = {
    path,
    "wal-dir": options["wal-dir"] ?? `${directory}/member/wal`,
    "data-dir": directory,
    "snap-dir": `${directory}/member/snap`,
    "initial-memory-map-size": 10_737_418_240,
  };
  say("snapshot/v3_snapshot.go:306\trestoring snapshot", about);
  const found = read(text);
  if (!found) return wrong(`seek ${path}: invalid argument`, 1, log);
  if (found === "torn") {
    if (!options["skip-hash-check"])
      return wrong("snapshot missing hash but --skip-hash-check=false", 1, log);
    return said("", `${log}panic: snapshot file integrity check failed. 2 errors found.\n`, 2);
  }
  if (!options["skip-hash-check"]) {
    if (!found.sealed) return wrong("snapshot missing hash but --skip-hash-check=false", 1, log);
    const [expected, got] = found.checksums;
    if (expected !== got)
      return wrong(`expected sha256 ${bytes(expected)}, got ${bytes(got)}`, 1, log);
  }
  const { objects, size } = found;
  const revision = found.revision + found.bump;
  log += `${iso(now)}\tinfo\tschema/membership.go:125\tTrimming membership information from the backend...\n`;
  if (bump) {
    say("snapshot/v3_snapshot.go:397\tbumping latest revision", {
      "latest-revision": revision,
      "bump-amount": bump,
      "new-latest-revision": revision + bump,
    });
    say("snapshot/v3_snapshot.go:414\tmarking revision compacted", { revision: revision + bump });
  }
  const peers = options["initial-advertise-peer-urls"] ?? "http://localhost:2380";
  say("membership/cluster.go:408\tadded member", {
    "cluster-id": CLUSTER_ID,
    "local-member-id": "0",
    "added-peer-id": memberId(name),
    "added-peer-peer-urls": peers.split(","),
    "added-peer-is-learner": false,
  });
  host.write(`${directory}/member/snap/db`, write(objects, { revision, size, bump }));
  host.write(
    `${directory}/member/wal/0000000000000000-0000000000000000.wal`,
    `\u0000wal ${hash(text)}\n`,
  );
  say("snapshot/v3_snapshot.go:334\trestored snapshot", about);
  return said("", log);
}

export function etcdutl(args: readonly string[], setting: Setting): Output {
  const { words, options, unknown, lacks } = split(args, FLAGS);
  if (unknown ?? lacks) return wrong((unknown ?? lacks)!);
  const [group = "", verb, ...rest] = words;
  if (group === "version")
    return said(`etcdutl version: ${ETCD_VERSION}\nAPI version: ${ETCD_VERSION.slice(0, 3)}\n`);
  if (!group || group === "help") return said(UTL_HELP[""]!);
  if (group === "defrag") {
    const directory = options["data-dir"];
    if (!directory) return wrong('required flag(s) "data-dir" not set');
    const { etcd } = setting.plane;
    if (etcd?.path?.startsWith(`${directory}/`) && etcd.process.exitCode === undefined)
      return said("", "panic: failed to open database: timeout\n", 2);
    return setting.host.file(`${directory}/member/snap/db`) === undefined
      ? wrong(`stat ${directory}/member/snap/db: no such file or directory`)
      : said("");
  }
  if (group !== "snapshot")
    return wrong(
      `unknown command ${JSON.stringify(group)} for "etcdutl"\nRun 'etcdutl --help' for usage.`,
    );
  if (options["help"] || !/^(status|restore)$/.test(verb ?? "")) return said(UTL_HELP["snapshot"]!);
  if (rest.length !== 1) return wrong(`snapshot ${verb} requires exactly one argument`, 128);
  const [path = ""] = rest;
  return verb === "status"
    ? status(setting.host.file(path), path, options["write-out"])
    : restore(setting, path, options);
}
