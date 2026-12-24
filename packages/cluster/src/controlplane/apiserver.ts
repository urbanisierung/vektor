/** The program `kube-apiserver`: it lives as long as its files are right and etcd answers. */
import type { App, Container, Message, Reply } from "../api";
import { OPEN, page } from "../apps/lib";
import type { Process } from "../kubelet/process";
import { type Etcd, sayCompacted } from "./etcd/member";
import { connect } from "./etcd/client";
import { argvOf, type Flags, names, parseFlags } from "./flags";
import { APISERVER } from "./flags-names";
import type { Plane } from "./plane";
import { give, greet, lacks, speaker, unopened } from "./voice";

const SPEC = names(APISERVER);
/** Seconds that it waits for etcd at its start, and then for its caches. */
const PATIENCE = 20;
const WARMUP = 4;
const COMPACT = 300;
/** Seconds after a failure at which gRPC tries again; later once a minute. */
const RETRIES = [0, 1, 3, 6, 10, 17, 30];

const PLUGINS =
  "AlwaysAdmit AlwaysDeny AlwaysPullImages AuthorizationConditionsEnforcer CertificateApproval CertificateSigning CertificateSubjectRestriction ClusterTrustBundleAttest DefaultIngressClass DefaultStorageClass DefaultTolerationSeconds DenyServiceExternalIPs EventRateLimit ExtendedResourceToleration ImagePolicyWebhook LimitPodHardAntiAffinityTopology LimitRanger MutatingAdmissionPolicy MutatingAdmissionWebhook NamespaceAutoProvision NamespaceExists NamespaceLifecycle NodeDeclaredFeatureValidator NodeRestriction OwnerReferencesPermissionEnforcement PersistentVolumeClaimResize PodGroupProtection PodNodeSelector PodResizeValidator PodSecurity PodTolerationRestriction PodTopologyLabels Priority ResourceQuota RuntimeClass ServiceAccount StorageObjectInUseProtection TaintNodesByCondition ValidatingAdmissionPolicy ValidatingAdmissionWebhook".split(
    " ",
  );
const MODES = ["AlwaysAllow", "AlwaysDeny", "ABAC", "Webhook", "RBAC", "Node"];

export interface ApiServer {
  process: Process;
  port: number;
  /** It listens and has its caches. */
  ready: boolean;
  /** Undefined while there is no connection. */
  etcd: Etcd | undefined;
  flags: Flags;
  readyAt?: number;
  lostAt?: number | undefined;
  /** Its revision at the last compaction. */
  revision: number;
}

const items = (flags: Flags, name: string): string[] =>
  (flags[name] ?? "").split(",").filter(Boolean);

/** What it has against its command line, in the order in which it looks. */
function misuse(flags: Flags): string | undefined {
  const mode = items(flags, "authorization-mode").find((m) => !MODES.includes(m));
  if (mode) return `authorization-mode ${JSON.stringify(mode)} is not a valid mode`;
  if (items(flags, "etcd-servers").length === 0) return "--etcd-servers must be specified";
  for (const flag of ["enable-admission-plugins", "disable-admission-plugins"]) {
    const plugin = items(flags, flag).find((p) => !PLUGINS.includes(p));
    if (plugin) return `${flag} plugin ${JSON.stringify(plugin)} is unknown`;
  }
  const range = items(flags, "service-cluster-ip-range").findIndex(
    (r) => !/^\d{1,3}(\.\d{1,3}){3}\/\d+$/.test(r),
  );
  if (range >= 0) return `service-cluster-ip-range[${range}] is not a valid cidr`;
  if (!flags["service-account-issuer"] || !flags["service-account-signing-key-file"])
    return `[${flags["service-account-issuer"] ? "" : "service-account-issuer is a required flag, "}--service-account-signing-key-file, --service-account-issuer, and --api-audiences should be specified together]`;
  return undefined;
}

export function apiserverApp(plane: Plane): App {
  const dialEtcd = (c: Container, flags: Flags): ReturnType<typeof connect> => {
    const process = c as Process;
    const files = {
      ca: process.file(flags["etcd-cafile"] ?? "") ?? "",
      cert: process.file(flags["etcd-certfile"] ?? "") ?? "",
    };
    const tried = items(flags, "etcd-servers").map((server) =>
      connect(plane.running, plane.addressOf(process), server, files),
    );
    return tried.find((t) => "etcd" in t) ?? tried[0]!;
  };

  function start(c: Container): void {
    const { raw } = speaker(c);
    const parsed = parseFlags("kube-apiserver", SPEC, argvOf(c));
    if (parsed.error !== undefined) {
      c.log(`Error: ${parsed.error}`);
      return c.exit(1);
    }
    const { flags } = parsed;
    const process = c as Process;
    const key = flags["service-account-signing-key-file"];
    if (key && lacks(c, key))
      return give(c, `failed to parse service-account-issuer-key-file: ${unopened(key)}`);
    const wrong = misuse(flags);
    if (wrong) return give(c, wrong);
    raw(
      "I",
      "options.go:261",
      `external host was not specified, using ${flags["advertise-address"] ?? plane.addressOf(process)}`,
    );
    greet(c, "server.go:155", "server.go:157", "Version");
    for (const [flag, before] of [
      ["tls-cert-file", ""],
      ["tls-private-key-file", ""],
      ["client-ca-file", ""],
      ["requestheader-client-ca-file", ""],
      ["etcd-cafile", "error creating storage factory: "],
      ["etcd-certfile", "error creating storage factory: "],
      ["etcd-keyfile", "error creating storage factory: "],
      ["service-account-key-file", ""],
    ] as const)
      if (lacks(c, flags[flag])) return give(c, before + unopened(flags[flag]!));
    const api: ApiServer = {
      process,
      port: Number(flags["secure-port"] ?? 6443),
      ready: false,
      etcd: undefined,
      flags,
      lostAt: c.now,
      revision: plane.store.revision,
    };
    c.memory["api"] = api;
    plane.api = api;
    if (c.uptime === 0) {
      look(c, api);
      open(c, api);
    }
  }

  /** Keeps the connection to etcd, and complains when there is none. */
  function look(c: Container, api: ApiServer): void {
    const found = dialEtcd(c, api.flags);
    if (found.why === undefined) {
      api.etcd = found.etcd;
      api.lostAt = undefined;
      return;
    }
    api.etcd = undefined;
    api.lostAt ??= c.now;
    const since = c.now - api.lostAt;
    if (!RETRIES.includes(since) && (since === 0 || since % 60 !== 0)) return;
    const [server = ""] = items(api.flags, "etcd-servers");
    const address = server.replace(/^\w+:\/\//, "");
    for (const channel of [1, 2, 5])
      speaker(c).raw(
        "W",
        "logging.go:55",
        `[core] [Channel #${channel} SubChannel #${channel + (channel === 5 ? 1 : 2)}] grpc: addrConn.createTransport failed to connect to {Addr: "${address}", ServerName: "${address}", }. Err: ${found.why}`,
      );
  }

  function open(c: Container, api: ApiServer): void {
    const { say, raw } = speaker(c);
    raw("I", "instance.go:244", "Using reconciler: lease");
    raw("I", "handler.go:303", "Adding GroupVersion  v1 to ResourceManager");
    raw("I", "handler.go:303", "Adding GroupVersion apps v1 to ResourceManager");
    say("I", "dynamic_cafile_content.go:161", "Starting controller", {
      name: `client-ca-bundle::${api.flags["client-ca-file"] ?? ""}`,
    });
    raw("I", "secure_serving.go:220", `Serving securely on [::]:${api.port}`);
    raw("I", "storage_readiness_hook.go:70", "Storage is ready for all registered resources");
    raw(
      "I",
      "storage_scheduling.go:219",
      "all system priority classes are created successfully or already exist.",
    );
    raw(
      "W",
      "lease.go:270",
      `Resetting endpoints for master service "kubernetes" to [${plane.addressOf(api.process)}]`,
    );
    api.ready = true;
  }

  function tick(c: Container): void {
    const api = c.memory["api"] as ApiServer | undefined;
    if (!api) return;
    look(c, api);
    if (!api.ready) {
      if (api.etcd) {
        api.readyAt ??= c.now + WARMUP;
        if (c.now >= api.readyAt) open(c, api);
      } else {
        delete api.readyAt;
        if (c.now - api.lostAt! >= PATIENCE)
          give(
            c,
            "error creating storage factory: etcd grpc connection not ready: context deadline exceeded",
          );
      }
      return;
    }
    c.use(74, 412);
    if (c.uptime > 0 && c.age % COMPACT === 0 && api.etcd) {
      api.etcd.database.compactOld();
      sayCompacted(api.etcd, api.revision);
      api.etcd.database.compacted = Math.max(api.etcd.database.compacted, api.revision);
      api.revision = plane.store.revision;
    }
  }

  function serve(c: Container, port: number, message: Message): Reply | null {
    const api = c.memory["api"] as ApiServer | undefined;
    if (!api?.ready || port !== api.port) return null;
    if (message.protocol === "tcp") return OPEN;
    if (message.protocol !== "http") return { error: "reset" };
    const path = message.path ?? "/";
    if (!/^\/(healthz|livez|readyz)/.test(path)) return plane.ground.handle(message);
    const { code, text } = plane.health(path);
    return page(text, code);
  }

  return { image: "kube-apiserver", start, tick, serve };
}

/** A write that etcd refused leaves two lines behind. */
export function sayRefused(api: ApiServer | undefined, why: string): void {
  if (!api || api.process.exitCode !== undefined) return;
  speaker(api.process).say("E", "status.go:71", "Unhandled Error", {
    err: `apiserver received an error that is not an metav1.Status: ${why}`,
    logger: "UnhandledError",
  });
}
