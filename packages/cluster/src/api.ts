/**
 * The contract of the simulated cluster. It behaves like Kubernetes 1.38 as far as a person with
 * kubectl can tell. Deterministic: time passes only in `advance`, randomness comes from a seed.
 */
import type { HttpReply, Timers } from "@vektor/kubectl";

/** Any Kubernetes object, as JSON. */
export interface Manifest {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    [field: string]: unknown;
  };
  // Objects of every kind pass through here. What reads one narrows it.
  // oxlint-disable-next-line typescript/no-explicit-any
  [field: string]: any;
}

/** `kind/name`, or `namespace/kind/name`. Kind in lower case and singular: "console/deployment/console-backend". */
export type Ref = string;

export interface Cluster {
  /** The time: seconds since `START`, the midnight before. */
  readonly now: number;
  /** Runs controllers, kubelets and apps, in steps of one second. */
  advance(seconds: number): void;

  /** An HTTP request with the user's token in `authorization`. RBAC applies. For kubectl's host. */
  request(
    method: string,
    uri: string,
    headers: Record<string, string>,
    body: string,
  ): Promise<HttpReply>;

  /** Below: the hand of the game itself. No RBAC, no admission. */
  get(ref: Ref): Manifest | undefined;
  /** `kind` in lower case and singular. All namespaces without `namespace`. */
  list(kind: string, namespace?: string): Manifest[];
  /** Creates or replaces. Keeps `status` when the manifest has none. */
  apply(manifest: Manifest): void;
  /** JSON merge patch: null deletes a field, lists are replaced. */
  patch(ref: Ref, merge: object): void;
  delete(ref: Ref): void;
  /** Rises with every change; for views. */
  readonly revision: number;
  /** Objects changed or gone since `revision`, for the 3D world. */
  changes(revision: number): { changed: Manifest[]; gone: Ref[] };

  /** Opens a connection as a pod, or from outside the cluster (null). DNS, Services, NetworkPolicy apply. */
  dial(from: Ref | null, host: string, port: number, message: Message): Reply;
  /** Connections since the last call, at most the newest `MAX_HOPS`. For the 3D world. */
  hops(): Hop[];
  /** Runs a program in a container, without a shell. The first container without `container`. */
  exec(pod: Ref, container: string | undefined, argv: readonly string[], stdin: string): Output;
  /** The log of a container; `previous` is the one before the last restart. */
  logs(pod: Ref, container?: string, previous?: boolean): string[];
  /** The machine behind a Node, as root on it sees it. Works while the API server is down. */
  host(node: string): NodeHost | undefined;
}

/** For `crictl`, `systemctl`, `journalctl` and an editor on a node. */
export interface NodeHost {
  /** Static pods are the files in /etc/kubernetes/manifests; the kubelet follows them. */
  file(path: string): string | undefined;
  write(path: string, text: string): void;
  /** False when there was none. */
  remove(path: string): boolean;
  /** Paths of all files below a directory. */
  files(directory: string): string[];
  containers(): HostContainer[];
  /** "kubelet" and "containerd". Kept in the annotation hyperloaf.example/<unit>=stopped of the Node. */
  running(unit: string): boolean;
  setRunning(unit: string, running: boolean): void;
  /** What journalctl -u shows, the oldest first. */
  journal(unit: string): string[];
  /** Kills a container, as `crictl stop`; its kubelet notices. False when it does not run. */
  stop?(id: string): boolean;
}

export interface HostContainer {
  /** 64 hex digits; crictl shows 13. */
  id: string;
  name: string;
  image: string;
  state: "Running" | "Exited";
  /** Seconds, as in `Cluster.now`. */
  startedAt: number;
  attempt: number;
  exitCode?: number;
  pod: Ref;
  podId: string;
  log: string[];
}

export interface Output {
  code: number;
  stdout: string;
  stderr: string;
}

/** A connection that somebody opened, in the order of opening. */
export interface Hop {
  /** A pod, or null for somebody outside the cluster. */
  from: Ref | null;
  host: string;
  port: number;
  protocol: string;
  /** The Service, or the Ingress for a request from outside, that it went through. */
  via: Ref | null;
  /** The pod that it reached; null when it reached none. */
  to: Ref | null;
  /** 0: opened by itself. 1: opened while the last one of depth 0 was answered, and so on. */
  depth: number;
  /** As in `Reply`, 0 without an answer. */
  status: number;
  error?: Extract<Reply, { error: string }>["error"];
}
export const MAX_HOPS = 1000;

/** What goes over a connection: HTTP, or the protocol of that system ("sql", "redis", "amqp"). */
export interface Message {
  protocol: string;
  method?: string;
  path?: string;
  /** Lower case names. */
  headers?: Record<string, string>;
  body?: string;
  /** A TLS client that checks the certificate, as curl for https. */
  tls?: boolean;
  /** `-k`: takes any certificate. */
  insecure?: boolean;
  /** `--cacert`: the authorities that it trusts, instead of the usual ones. */
  ca?: string;
}

/** `error` is what the caller's network library would say, in its short form. */
export type Reply =
  | {
      status: number;
      body: string;
      headers?: Record<string, string>;
      /** PEM that the server has presented, over TLS. */
      certificate?: string;
      error?: undefined;
    }
  | { error: "nxdomain" | "refused" | "timeout" | "reset" | "tls"; detail?: string };

/**
 * How a container image behaves. One object serves all its containers, so state lives in the context.
 * Symptoms must come out of the configuration: an app reads its env and its files, dials what it
 * needs, and logs and fails as the real one would.
 */
export interface App {
  /** Image without registry host and tag: "hyperloaf/console-backend", "library/redis". */
  image: string;
  /** Once per container start. `exit` in here is a crash at start. */
  start?(c: Container): void;
  /** Once per second while the container runs. */
  tick?(c: Container): void;
  /** A connection to `port`. Without this method, or for a null, the connection is refused. */
  serve?(c: Container, port: number, message: Message): Reply | null;
  /** A distroless image: no shell and none of the usual programs. */
  bare?: true;
  /** The certificate (PEM) that it shows on `port` over https. Without it no client checks one. */
  certificate?(c: Container, port: number): string | undefined;
  /** Programs in the container besides the usual ones (ls, cat, env, ps, …), for `exec`. */
  programs?: Record<string, (c: Container, args: readonly string[], stdin: string) => Output>;
}

export interface Container {
  readonly pod: Manifest;
  readonly name: string;
  /** The tag, "latest" without one. */
  readonly tag: string;
  readonly args: readonly string[];
  /** With `valueFrom` and `envFrom` resolved at the start, as in a real container. */
  readonly env: Readonly<Record<string, string>>;
  /** Mounted ConfigMaps, Secrets and projected files follow their source after some seconds. */
  file(path: string): string | undefined;
  /** Seconds since the start of this container. */
  readonly age: number;
  /** The time, as in `Cluster.now`. */
  readonly now: number;
  /** Seconds since the cluster was made. */
  readonly uptime: number;
  /** Lost at a restart. */
  readonly memory: Record<string, unknown>;
  /** What is on the volume that is mounted at `path`: survives with the volume. Undefined without one. */
  disk(path: string): Record<string, unknown> | undefined;
  /** How full that volume is. Undefined without one. */
  space(path: string): DiskSpace | undefined;
  log(line: string): void;
  /** Ends the container; the restart policy decides what follows. */
  exit(code: number): void;
  /** Megabytes. Above the memory limit the container is OOMKilled. */
  use(cpuMillis: number, memory: number): void;
  /** From this pod. */
  dial(host: string, port: number, message: Message): Reply;
  /** The API with the pod's service account, for operators. RBAC applies. Throws `ApiError`. */
  readonly api: Pick<Cluster, "get" | "list" | "apply" | "patch" | "delete">;
}

/** In bytes. */
export interface DiskSpace {
  readonly size: number;
  /** Everything on the disk: what the program wrote and files from a shell. */
  readonly used: number;
  /** What the program can still write: ext4 keeps 5 % for root, who may go on. */
  readonly free: number;
  /** Says how much the program has written, besides its files. */
  set(used: number): void;
}

export class ApiError extends Error {
  readonly code: number;
  /** "Forbidden", "NotFound", … */
  readonly reason: string;
  constructor(code: number, reason: string, message: string) {
    super(message);
    this.code = code;
    this.reason = reason;
  }
}

export interface ClusterOptions {
  seed?: number;
  apps: readonly App[];
  /** `Cluster.now` at the beginning: the time of day in seconds. Default 08:00. */
  start?: number;
  /** Applied in this order in the first second. */
  manifests: readonly Manifest[];
}

/**
 * A command line on a machine in the building. The checker and the game use the same one, so a
 * solution that passes the tests is what a player can type.
 */
export interface Terminal {
  /** "you@bastion:~$ " */
  readonly prompt: string;
  /** What the machine says when somebody sits down. */
  readonly motd?: string;
  /** Lines typed here and before, the oldest first: for a history search. */
  history?(): readonly string[];
  /** Runs one line, with pipes, quotes, variables, `&&`, `;`, redirections. */
  run(line: string, io?: TerminalIo): Promise<number>;
  /** Ctrl-C at the `> ` prompt: forgets the command that is not finished. */
  interrupt?(): void;
  /** Completions of the last word. */
  complete(line: string): Promise<string[]>;
}

export interface TerminalIo {
  write(fd: 1 | 2, text: string): void;
  /** Ctrl-C. */
  signal?: AbortSignal;
  /** An editor (vi, nano, `kubectl edit`): resolves with the new text, null for no change. */
  edit?(name: string, text: string): Promise<string | null>;
  /** What `sleep`, `watch` and a waiting kubectl go by. Default: the real time. */
  timers?: Timers | undefined;
}

/** Another program for the terminals: helm, vault, argocd, … */
export interface Program {
  name: string;
  run(
    args: readonly string[],
    io: {
      cluster: Cluster;
      /** User name in RBAC. */
      user: string;
      /** "" for a machine outside every pod, or the pod whose shell this is. */
      pod: Ref | "";
      cwd: string;
      env: Record<string, string>;
      stdin: string;
      file(path: string): string | null;
      writeFile(path: string, text: string): void;
      write(fd: 1 | 2, text: string): void;
      signal?: AbortSignal;
      edit?: TerminalIo["edit"];
      timers?: TerminalIo["timers"];
    },
  ): Promise<number>;
}
