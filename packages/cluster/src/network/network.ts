/** Connections: a name to an address, an address to a pod, and everything that can be in the way. */
import type { Manifest, Message, Ref, Reply } from "../api";
import { targetPort } from "../control/endpoints";
import type { Kubelet } from "../kubelet/kubelet";
import type { Response } from "../server/request";
import { isTrue } from "../store/conditions";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { iso } from "../util/time";
import { PUBLIC_IP } from "./addresses";
import { candidates, lookup, readyAddresses } from "./dns";
import { throughNginx } from "./ingress";
import { type End, permits } from "./policy";

const IP = /^\d+\.\d+\.\d+\.\d+$/;
/** Deeper than any chain of systems; a circle of them ends here. */
const DEPTH = 16;

export type Resolved =
  | { addresses: string[]; name?: string }
  | { error: "nxdomain" | "timeout"; detail: string };

export class Network {
  private readonly store: Store;
  private readonly kubelet: Kubelet;
  private readonly api: (message: Message) => Response;
  private turn = 0;
  private depth = 0;

  constructor(store: Store, kubelet: Kubelet, api: (message: Message) => Response) {
    this.store = store;
    this.kubelet = kubelet;
    this.api = api;
  }

  private podOf(ref: Ref | null): Manifest | null {
    if (!ref) return null;
    const [namespace, , name = ""] = ref.split("/");
    return this.store.get("pod", namespace, name) ?? null;
  }

  dial(from: Ref | null, host: string, port: number, message: Message): Reply {
    if (this.depth >= DEPTH) return { error: "timeout" };
    this.depth++;
    try {
      const pod = this.podOf(from);
      const found = this.resolve(pod, host);
      if ("error" in found) return { error: found.error, detail: found.detail };
      const { addresses } = found;
      const headers = {
        host: port === 80 || port === 443 ? host : `${host}:${port}`,
        ...message.headers,
      };
      return this.connect(pod, addresses[this.turn++ % addresses.length]!, port, {
        ...message,
        headers,
      });
    } finally {
      this.depth--;
    }
  }

  /** `nslookup` and everybody else. From outside there is only the public name server. */
  resolve(from: Manifest | null, host: string): Resolved {
    if (IP.test(host)) return { addresses: [host] };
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
    if (ip === PUBLIC_IP) return this.fromEdge(message);
    const service = this.serviceAt(ip);
    if (!service) return this.reach(from, ip, port, message);
    const { name, namespace } = service.metadata;
    if (namespace === "default" && name === "kubernetes") {
      const { code, body } = this.api(message);
      return { status: code, body: typeof body === "string" ? body : JSON.stringify(body) };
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
    if (!worker) return { error: "timeout" };
    const self = from !== null && from.metadata["uid"] === worker.pod.metadata["uid"];
    const { store } = this;
    const open =
      self ||
      (permits(store, "Egress", from, { pod: worker.pod, ip }, port) &&
        permits(store, "Ingress", worker.pod, endOf(from), port));
    return open ? this.kubelet.serve(worker, port, message) : { error: "timeout" };
  }

  /** From the internet: the load balancer, a pod of ingress-nginx, the Ingress, a Service. */
  private fromEdge(message: Message): Reply {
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
    if (message.protocol !== "http") return { error: "reset" };
    const self = `ingress-nginx/pod/${pod.metadata.name}`;
    return throughNginx(store, message, (host, port, m) => this.dial(self, host, port, m), log);
  }
}

const endOf = (pod: Manifest | null): End => ({
  pod,
  ip: pod?.["status"]?.podIP ?? "198.51.100.7",
});
