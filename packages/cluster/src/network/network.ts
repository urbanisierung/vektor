/** Connections: a name to an address, an address to a pod, and everything that can be in the way. */
import { type Hop, type Manifest, MAX_HOPS, type Message, type Ref, type Reply } from "../api";
import { targetPort } from "../control/endpoints";
import type { Kubelet } from "../kubelet/kubelet";
import { isTrue } from "../store/conditions";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { nodeAddress, PUBLIC_IP } from "./addresses";
import { candidates, lookup, readyAddresses } from "./dns";
import { route, throughNginx } from "./ingress";
import { type End, permits } from "./policy";
import { curlProblem, peerProblem, presented, subjectsOf, trustedBy } from "./tls";

const API_HOST = "api.hyperloaf.example";
const IP = /^\d+\.\d+\.\d+\.\d+$/;
/** Deeper than any chain of systems; a circle of them ends here. */
const DEPTH = 16;

export type Resolved =
  | { addresses: string[]; name?: string }
  | { error: "nxdomain" | "timeout"; detail: string };

export class Network {
  private readonly store: Store;
  private readonly kubelet: Kubelet;
  private readonly api: (message: Message) => Reply;
  private turn = 0;
  /** Those that wait for an answer, the outermost first. */
  private readonly open: Hop[] = [];
  private past: Hop[] = [];

  constructor(store: Store, kubelet: Kubelet, api: (message: Message) => Reply) {
    this.store = store;
    this.kubelet = kubelet;
    this.api = api;
  }

  private podOf(ref: Ref | null): Manifest | null {
    if (!ref) return null;
    const [namespace, , name = ""] = ref.split("/");
    return this.store.get("pod", namespace, name) ?? null;
  }

  /** Everything since the last call. */
  hops(): Hop[] {
    const { past } = this;
    this.past = [];
    return past.slice(-MAX_HOPS);
  }

  dial(from: Ref | null, host: string, port: number, message: Message): Reply {
    const depth = this.open.length;
    if (depth >= DEPTH) return { error: "timeout" };
    const { protocol } = message;
    const hop: Hop = { from, host, port, protocol, via: null, to: null, depth, status: 0 };
    this.open.push(hop);
    this.past.push(hop);
    if (this.past.length > 2 * MAX_HOPS) this.past = this.past.slice(-MAX_HOPS);
    try {
      const reply = this.answer(from, host, port, message);
      if (reply.error === undefined) hop.status = reply.status;
      else hop.error = reply.error;
      return reply;
    } finally {
      this.open.pop();
    }
  }

  private answer(from: Ref | null, host: string, port: number, message: Message): Reply {
    const pod = this.podOf(from);
    const found = this.resolve(pod, host);
    if ("error" in found) return { error: found.error, detail: found.detail };
    const { addresses, name = "" } = found;
    // A headless Service hands out the addresses of its pods and is not seen again.
    const [service, namespace] = name.split(".").slice(-5, -3);
    if (service && namespace) this.open.at(-1)!.via = `${namespace}/service/${service}`;
    const headers = {
      host: port === 80 || port === 443 ? host : `${host}:${port}`,
      ...message.headers,
    };
    return this.connect(pod, addresses[this.turn++ % addresses.length]!, port, {
      ...message,
      headers,
    });
  }

  /** `nslookup` and everybody else. From outside there is only the public name server. */
  resolve(from: Manifest | null, host: string): Resolved {
    if (IP.test(host)) return { addresses: [host] };
    if (host === API_HOST) return { addresses: [nodeAddress(0)] };
    if (host === "localhost") return { addresses: [from?.["status"]?.podIP ?? "127.0.0.1"] };
    const inside = from !== null && from["spec"].dnsPolicy !== "Default";
    if (inside) {
      const trouble = this.serverTrouble(from);
      if (trouble) return { error: "nxdomain", detail: trouble };
    }
    const names = inside ? candidates(host, from.metadata.namespace!) : [host];
    for (const name of names) {
      let found = lookup(this.store, name);
      if (!inside && name.endsWith(".cluster.local")) found = undefined;
      for (let i = 0; found && "alias" in found && i < 5; i++)
        found = lookup(this.store, found.alias);
      if (found && "addresses" in found) return { addresses: found.addresses, name };
    }
    return { error: "nxdomain", detail: "no such host" };
  }

  /** Why the pod cannot ask CoreDNS. */
  private serverTrouble(from: Manifest): string | undefined {
    const { store } = this;
    const service = store.get("service", "kube-system", "kube-dns");
    const addresses = service ? readyAddresses(store, service) : [];
    const servers = addresses.map((a) => this.kubelet.at(a.ip)).filter((w) => w !== undefined);
    if (servers.length === 0) return "server misbehaving";
    const server = servers[0]!;
    const open = ["UDP", "TCP"].some(
      (protocol) =>
        permits(store, "Egress", from, { pod: server.pod, ip: server.ip }, 53, protocol) &&
        permits(store, "Ingress", server.pod, endOf(from), 53, protocol),
    );
    if (!open) return "i/o timeout";
    const reply = this.kubelet.serve(server, 53, { protocol: "dns", path: "cluster.local" });
    return reply.error === undefined && reply.status < 400 ? undefined : "server misbehaving";
  }

  private connect(from: Manifest | null, ip: string, port: number, message: Message): Reply {
    if (ip === PUBLIC_IP) return this.fromEdge(from, port, message);
    const service = this.serviceAt(ip);
    if (!service) return this.reach(from, ip, port, message);
    const { name, namespace } = service.metadata;
    this.open.at(-1)!.via = `${namespace}/service/${name}`;
    if (namespace === "default" && name === "kubernetes") {
      return this.api(message);
    }
    const wanted = service["spec"].ports.find((p: Json) => p.port === port);
    if (!wanted) return { error: "refused" };
    const ready = readyAddresses(this.store, service);
    if (ready.length === 0) return { error: "timeout" };
    const { ip: to } = ready[this.turn++ % ready.length]!;
    const target = this.kubelet.at(to)?.pod;
    const number = target ? targetPort(wanted, target) : Number(wanted.targetPort);
    return number === undefined ? { error: "refused" } : this.reach(from, to, number, message);
  }

  private serviceAt(ip: string): Manifest | undefined {
    if (ip.startsWith("10.244.")) return undefined;
    return this.store.list("service").find((s) => s["spec"].clusterIP === ip);
  }

  /** Straight to a pod. */
  private reach(from: Manifest | null, ip: string, port: number, message: Message): Reply {
    const worker = this.kubelet.at(ip);
    if (!worker) return this.kubelet.onHost(ip, port, message) ?? { error: "timeout" };
    const self = from !== null && from.metadata["uid"] === worker.pod.metadata["uid"];
    const { store } = this;
    const open =
      self ||
      (permits(store, "Egress", from, { pod: worker.pod, ip }, port) &&
        permits(store, "Ingress", worker.pod, endOf(from), port));
    if (open)
      this.open.at(-1)!.to = `${worker.pod.metadata.namespace}/pod/${worker.pod.metadata.name}`;
    if (!open) return { error: "timeout" };
    const reply = this.kubelet.serve(worker, port, message);
    if (!message.tls || reply.error !== undefined) return reply;
    const { "x-tls-certificate": pem, ...headers } = reply.headers ?? {};
    if (pem === undefined) return reply;
    return this.handshake(from, pem, message) ?? { ...reply, headers, certificate: pem };
  }

  /** What makes the client give up, if anything. */
  private handshake(from: Manifest | null, pem: string, message: Message): Reply | undefined {
    if (message.insecure) return undefined;
    const host = (message.headers?.["host"] ?? "").replace(/:\d+$/, "");
    const trusted = message.ca ? subjectsOf(message.ca) : trustedBy(!!message.tls && !!from);
    const problem = peerProblem(pem, host, this.store.now, trusted);
    return problem && { error: "tls", detail: curlProblem(problem, host) };
  }

  /** From the internet: the load balancer, a pod of ingress-nginx, the Ingress, a Service. */
  private fromEdge(from: Manifest | null, port: number, message: Message): Reply {
    const { store } = this;
    const pods = store
      .list("pod", "ingress-nginx")
      .filter(
        (p) => p.metadata.labels?.["app"] === "ingress-nginx-controller" && isTrue(p, "Ready"),
      );
    if (pods.length === 0) return { error: "timeout" };
    const pod = pods[this.turn++ % pods.length]!;
    const process = this.kubelet.of(pod)?.running[0]?.process;
    const log = (line: string, error = false): void => {
      const stamp = iso(store.now);
      process?.log(
        error
          ? `${stamp.slice(0, 19).replace("T", " ").replaceAll("-", "/")} ${line}`
          : `198.51.100.7 - - [${stamp}] ${line}`,
      );
    };
    const secure = port === 443 || !!message.tls;
    if (message.protocol !== "http" && !secure) return { error: "reset" };
    const self = `ingress-nginx/pod/${pod.metadata.name}`;
    const hop = this.open.at(-1)!;
    hop.to = self;
    const { host = "" } = message.headers ?? {};
    const name = host.replace(/:\d+$/, "");
    const served = secure ? presented(store, name) : undefined;
    // Without a Secret only a client that looks at certificates notices anything.
    if (served && (!served.fake || message.tls)) {
      const refused = this.handshake(from, served.pem, message);
      if (refused) return refused;
    }
    const certificate = served && { certificate: served.pem };
    if (message.protocol === "tcp") return { status: 200, body: "", ...certificate };
    const found = route(store, name, (message.path ?? "/").split("?")[0]!);
    if (found)
      hop.via = `${found.ingress.metadata.namespace}/ingress/${found.ingress.metadata.name}`;
    const forward = (to: string, at: number, m: Message): Reply => {
      // Behind nginx it is plain http again.
      const { tls: _, insecure: __, ca: ___, ...plain } = m;
      return this.dial(self, to, at, plain);
    };
    const reply = throughNginx(store, message, forward, log);
    return reply.error === undefined ? { ...reply, ...certificate } : reply;
  }
}

const endOf = (pod: Manifest | null): End => ({
  pod,
  ip: pod?.["status"]?.podIP ?? "198.51.100.7",
});
