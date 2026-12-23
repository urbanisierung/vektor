import type { Message, Reply } from "../api";
import type { Json } from "../util/json";

/** How the kubelet reaches the container that it asks. */
export interface Target {
  ip: string;
  /** Straight to the pod: no DNS, no NetworkPolicy. */
  dial(port: number, message: Message): Reply;
  exec(argv: readonly string[]): { code: number; text: string };
  /** The number of a named port. */
  port(port: string | number): number;
}

/** Undefined when it is well, else the words of the kubelet. */
function ask(spec: Json, target: Target): string | undefined {
  if (spec.exec) {
    const { code, text } = target.exec(spec.exec.command);
    return code === 0 ? undefined : text.trimEnd();
  }
  const port = target.port((spec.httpGet ?? spec.tcpSocket ?? spec.grpc).port);
  const host = `${(spec.httpGet ?? spec.tcpSocket)?.host ?? target.ip}:${port}`;
  if (!spec.httpGet) {
    const reply = target.dial(port, { protocol: "tcp" });
    if (!reply.error) return undefined;
    return reply.error === "timeout"
      ? `dial tcp ${host}: i/o timeout`
      : `dial tcp ${host}: connect: connection refused`;
  }
  const { path, scheme, httpHeaders = [] } = spec.httpGet;
  const headers = Object.fromEntries(httpHeaders.map((h: Json) => [h.name.toLowerCase(), h.value]));
  const reply = target.dial(port, {
    protocol: "http",
    method: "GET",
    path,
    headers: { host, "user-agent": "kube-probe/1.38", ...headers },
  });
  if (reply.error === undefined)
    return reply.status >= 200 && reply.status < 400
      ? undefined
      : `HTTP probe failed with statuscode: ${reply.status}`;
  const url = `Get "${scheme.toLowerCase()}://${host}${path}"`;
  if (reply.error === "timeout")
    return `${url}: context deadline exceeded (Client.Timeout exceeded while awaiting headers)`;
  if (reply.error === "reset") return `${url}: read tcp ${host}: read: connection reset by peer`;
  return `${url}: dial tcp ${host}: connect: connection refused`;
}

/** One probe of one running container. */
export class Probe {
  private readonly spec: Json;
  private next: number;
  private good = 0;
  private bad = 0;
  /** Undefined until a threshold is reached for the first time. */
  result: boolean | undefined;

  constructor(spec: Json, startedAt: number) {
    this.spec = spec;
    this.next = startedAt + Math.max(1, spec.initialDelaySeconds ?? 0);
  }

  /** Asks when it is time. Returns the failure of this very second. */
  step(now: number, target: Target): string | undefined {
    if (now < this.next) return undefined;
    this.next = now + this.spec.periodSeconds;
    const failure = ask(this.spec, target);
    if (failure === undefined) {
      this.bad = 0;
      if (++this.good >= this.spec.successThreshold) this.result = true;
    } else {
      this.good = 0;
      if (++this.bad >= this.spec.failureThreshold) this.result = false;
    }
    return failure;
  }
}
