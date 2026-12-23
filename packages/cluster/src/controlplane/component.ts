/** kube-scheduler and kube-controller-manager: one of each works, the one that holds the lease. */
import type { App, Container, Manifest, Message, Reply } from "../api";
import { OPEN, page } from "../apps/lib";
import type { Process } from "../kubelet/process";
import type { Json } from "../util/json";
import { hash } from "../util/random";
import { iso } from "../util/time";
import { argvOf, described, type Flags, isOn, parseFlags, usage } from "./flags";
import { MANAGER as MANAGER_FLAGS } from "./flags-manager";
import { SCHEDULER as SCHEDULER_FLAGS } from "./flags-scheduler";
import type { Plane } from "./plane";
import { give, greet, lacks, speaker, unopened } from "./voice";
import { parseYaml, YamlError } from "./yaml";

export interface Role {
  name: string;
  port: number;
  flags: string;
}
export const SCHEDULER: Role = { name: "kube-scheduler", port: 10259, flags: SCHEDULER_FLAGS };
export const MANAGER: Role = {
  name: "kube-controller-manager",
  port: 10257,
  flags: MANAGER_FLAGS,
};

/** Seconds: `--leader-elect-lease-duration`, `-renew-deadline`, `-retry-period`. */
const LEASE = 15;
const DEADLINE = 10;
const RETRY = 2;

export interface Component {
  process: Process;
  leads: boolean;
  /** `/healthz` answers. */
  serves: boolean;
  port: number;
  identity: string;
  /** Host and port of the API server in its kubeconfig. */
  server: string;
  elects: boolean;
  /** The lease of somebody else, and since when it has not moved. */
  seen?: { renewed: string; at: number };
  renewedAt: number;
}

const RESOURCE = "/apis/coordination.k8s.io/v1/namespaces/kube-system/leases";
/** The names under which the API server can be reached, and has a certificate for. */
const SERVERS =
  /^(api\.hyperloaf\.example|10\.0\.0\.10|control-1|kubernetes|10\.96\.0\.1:443)(:6443)?$/;

/** The server in the kubeconfig, or what is wrong with the files. */
function configured(c: Container, flags: Flags): { server: string } | { error: string } {
  const path = flags["kubeconfig"];
  const nothing =
    "invalid configuration: no configuration has been provided, try setting KUBERNETES_MASTER environment variable";
  if (!path) return { error: nothing };
  const text = (c as Process).file(path);
  if (text === undefined) return { error: `stat ${path}: no such file or directory` };
  for (const [flag, what] of [
    [
      "authentication-kubeconfig",
      "failed to get delegated authentication kubeconfig: failed to get delegated authentication kubeconfig",
    ],
    ["authorization-kubeconfig", "failed to get delegated authorization kubeconfig"],
  ] as const)
    if (lacks(c, flags[flag]))
      return { error: `${what}: stat ${flags[flag]}: no such file or directory` };
  if (lacks(c, flags["client-ca-file"]))
    return { error: `unable to load client CA provider: ${unopened(flags["client-ca-file"]!)}` };
  if (lacks(c, flags["requestheader-client-ca-file"]))
    return {
      error: `unable to create request header authentication config: ${unopened(flags["requestheader-client-ca-file"]!)}`,
    };
  try {
    const read: Json = parseYaml(text);
    const server: string | undefined = read?.clusters?.[0]?.cluster?.server;
    return server
      ? { server: server.replace(/^https?:\/\//, "").replace(/\/$/, "") }
      : { error: nothing };
  } catch (error) {
    if (!(error instanceof YamlError)) throw error;
    return { error: `error loading config file ${JSON.stringify(path)}: ${error.message}` };
  }
}

function serve(c: Container, port: number, { protocol, path = "/" }: Message): Reply | null {
  const component = c.memory["component"] as Component | undefined;
  if (!component?.serves || port !== component.port) return null;
  if (protocol === "tcp") return OPEN;
  if (protocol !== "http") return { error: "reset" };
  return /^\/(healthz|livez|readyz)/.test(path)
    ? page("ok")
    : page(`forbidden: User "system:anonymous" cannot get path "${path}"\n`, 403);
}

export function componentApp(plane: Plane, role: Role): App {
  const spec = described(role.flags);

  function start(c: Container): void {
    const { say, raw } = speaker(c);
    const parsed = parseFlags(role.name, spec, argvOf(c));
    if (parsed.error !== undefined) {
      c.log(`${usage(role.name, role.flags)}\nError: ${parsed.error}`);
      return c.exit(1);
    }
    const { flags } = parsed;
    say("I", "serving.go:411", "Generated self-signed cert in-memory");
    const found = configured(c, flags);
    if ("error" in found) return give(c, found.error);
    if (role === SCHEDULER)
      greet(c, "server.go:188", "server.go:190", "Starting Kubernetes Scheduler");
    else greet(c, "controllermanager.go:211", "controllermanager.go:213", "Starting");
    const process = c as Process;
    const port = Number(flags["secure-port"] ?? role.port);
    raw(
      "I",
      "secure_serving.go:220",
      `Serving securely on ${flags["bind-address"] ?? "[::]"}:${port}`,
    );
    say("I", "tlsconfig.go:243", "Starting DynamicServingCertificateController");
    const id = (n: number, length: number): string =>
      hash(`${n}/${process.pod.metadata.name}/${c.now}`)
        .toString(16)
        .padStart(8, "0")
        .slice(0, length);
    const component: Component = {
      process,
      leads: false,
      serves: true,
      port,
      identity: `${process.pod["spec"].nodeName}_${id(1, 8)}-${id(2, 4)}-4${id(3, 3)}-a${id(4, 3)}-${id(5, 8)}${id(6, 4)}`,
      server: found.server,
      elects: flags["leader-elect"] === undefined || isOn(flags["leader-elect"]),
      renewedAt: c.now,
    };
    c.memory["component"] = component;
    plane.components.set(role.name, component);
    if (c.uptime === 0) lead(c, component);
  }

  const lock = `kube-system/${role.name}`;
  const read = (): Manifest | undefined => plane.store.get("lease", "kube-system", role.name);

  function write(component: Component): void {
    const { store } = plane;
    const old = read();
    const time = iso(store.now).replace(
      "Z",
      `.${String(hash(component.identity) % 1e6).padStart(6, "0")}Z`,
    );
    const mine = old?.["spec"]?.holderIdentity === component.identity;
    store.update({
      apiVersion: "coordination.k8s.io/v1",
      kind: "Lease",
      metadata: { ...old?.metadata, name: role.name, namespace: "kube-system" },
      spec: {
        holderIdentity: component.identity,
        leaseDurationSeconds: LEASE,
        acquireTime: mine ? old!["spec"].acquireTime : time,
        renewTime: time,
        leaseTransitions: old ? (old["spec"]?.leaseTransitions ?? 0) + (mine ? 0 : 1) : 0,
      },
    });
  }

  function lead(c: Container, component: Component): void {
    const { say } = speaker(c);
    component.leads = true;
    component.renewedAt = c.now;
    if (!component.elects) return;
    if (c.uptime === 0)
      say("I", "leaderelection.go:360", "Attempting to acquire leader lease...", { lock });
    say("I", "leaderelection.go:375", "Successfully acquired lease", { lock });
    if (!plane.store.get("namespace", "", "kube-system")) return;
    write(component);
    const lease = read();
    if (lease && c.uptime > 0) plane.ground.elected(lease, `${component.identity} became leader`);
  }

  /** Why the API server does not take the lease. */
  function trouble({ server }: Component): string | undefined {
    const get = `Get "https://${server}${RESOURCE}/${role.name}?timeout=5s"`;
    const offline = SERVERS.test(server)
      ? plane.offline(server)
      : `dial tcp ${server}: connect: connection refused`;
    return offline ? `${get}: ${offline}` : plane.trouble();
  }

  function campaign(c: Container, component: Component): void {
    const { say } = speaker(c);
    const why = trouble(component);
    // The scheduler fills its caches before it asks for the lease, without a word.
    if (why && role === SCHEDULER) return;
    if (!c.memory["asked"]) {
      c.memory["asked"] = true;
      say("I", "leaderelection.go:360", "Attempting to acquire leader lease...", { lock });
    }
    if (why) {
      if (c.age % 3 === 0)
        say("E", "leaderelection.go:683", "Error retrieving lease lock", { err: why, lock });
      return;
    }
    const lease = read()?.["spec"];
    if (lease?.holderIdentity) {
      if (component.seen?.renewed !== lease.renewTime)
        component.seen = { renewed: lease.renewTime, at: c.now };
      if (c.now - component.seen!.at < (lease.leaseDurationSeconds ?? LEASE)) return;
    }
    lead(c, component);
  }

  function renew(c: Container, component: Component): void {
    const why = trouble(component);
    if (!why) {
      component.renewedAt = c.now;
      return write(component);
    }
    const { say, raw } = speaker(c);
    if (c.now - component.renewedAt < DEADLINE) {
      const exceeded = why.startsWith("etcdserver");
      say(
        "E",
        `leaderelection.go:${exceeded ? 815 : 779}`,
        exceeded ? "Failed to update lease" : "Error retrieving lease lock",
        { err: why, lock },
      );
      return;
    }
    component.leads = false;
    component.serves = false;
    say("I", "leaderelection.go:407", "Failed to renew lease", {
      lock,
      err: "context deadline exceeded",
    });
    if (role === SCHEDULER) {
      raw("I", "secure_serving.go:268", `Stopped listening on 127.0.0.1:${component.port}`);
      say("I", "server.go:285", "[graceful-termination] secure server is exiting");
      say("E", "server.go:343", "Leaderelection lost");
    } else say("E", "controllermanager.go:441", "leaderelection lost/stopped");
    c.exit(1);
  }

  function tick(c: Container): void {
    const component = c.memory["component"] as Component | undefined;
    if (!component) return;
    c.use(role === SCHEDULER ? 4 : 18, role === SCHEDULER ? 38 : 96);
    if (!component.elects) {
      if (!component.leads && !trouble(component)) lead(c, component);
    } else if (c.age % RETRY === 0)
      if (component.leads) renew(c, component);
      else campaign(c, component);
  }

  return { image: role.name, start, tick, serve };
}
