/**
 * What a monitoring system reads that is not an object: it would come from cAdvisor, from the
 * kubelet's volume stats, from a log agent on the node and from a prober outside.
 */
import type { Manifest, Message, Reply } from "../api";
import { route } from "../network/ingress";
import { readyAddresses } from "../network/dns";
import { readCertificate } from "../shell/programs/pem";
import { isTrue } from "../store/conditions";
import type { Store } from "../store/store";
import type { Json } from "../util/json";
import { type Disk, spaceOf } from "./disk";
import type { Log } from "./logs";
import type { Worker } from "./pod";

export interface VolumeStats {
  claim: string;
  size: number;
  used: number;
  free: number;
}

export interface Telemetry {
  /** Thousandths of a processor and megabytes, of each running container. */
  usage(pod: Manifest): { name: string; cpu: number; memory: number }[];
  volumes(pod: Manifest): VolumeStats[];
  /** Of the node's own disk, in bytes. */
  nodeDisk(node: string): { size: number; used: number };
  /** The output of each running container. */
  logs(): { pod: Manifest; container: string; log: Log }[];
  /** A request from outside for this host of an Ingress, without a line in the access log. */
  probe(host: string, path: string): { status: number; expires: number | undefined };
}

interface Source {
  store: Store;
  workers(): Iterable<Worker>;
  worker(pod: Manifest): Worker | undefined;
  usage: Telemetry["usage"];
  nodeDisk: Telemetry["nodeDisk"];
  dial(from: string, host: string, port: number, message: Message): Reply;
}

function probe(source: Source, host: string, path: string): ReturnType<Telemetry["probe"]> {
  const { store } = source;
  const found = route(store, host, path);
  const nginx = store
    .list("pod", "ingress-nginx")
    .find((p) => p.metadata.labels?.["app"] === "ingress-nginx-controller" && isTrue(p, "Ready"));
  if (!nginx) return { status: 0, expires: undefined };
  const namespace = found?.ingress.metadata.namespace;
  const secretName = found?.ingress["spec"].tls?.find((t: Json) =>
    t.hosts?.includes(host),
  )?.secretName;
  const secret = secretName ? store.get("secret", namespace, secretName) : undefined;
  const pem = secret?.["data"]?.["tls.crt"];
  const read = pem ? readCertificate(atob(pem)) : null;
  // Without a Secret the controller shows a certificate of its own, which lasts a year.
  const expires = Date.parse(read?.notAfter ?? "2027-01-05T09:00:00Z") / 1000;
  if (!found) return { status: 404, expires };
  const { name, port } = found.backend.service;
  const service = store.get("service", namespace, name);
  if (!service || readyAddresses(store, service).length === 0) return { status: 503, expires };
  const number =
    port.number ?? service["spec"].ports?.find((p: Json) => p.name === port.name)?.port;
  const reply = source.dial(
    `ingress-nginx/pod/${nginx.metadata.name}`,
    `${name}.${namespace}.svc.cluster.local`,
    number,
    { protocol: "http", method: "GET", path, headers: { host } },
  );
  const status = reply.error === undefined ? reply.status : reply.error === "timeout" ? 504 : 502;
  return { status, expires };
}

export function telemetry(source: Source): Telemetry {
  return {
    usage: source.usage,
    nodeDisk: source.nodeDisk,
    probe: (host, path) => probe(source, host, path),
    volumes(pod) {
      const worker = source.worker(pod);
      return (pod["spec"].volumes ?? []).flatMap((v: Json) => {
        const claim = v.persistentVolumeClaim?.claimName;
        const disk: Disk | undefined = claim ? worker?.diskOf(v.name) : undefined;
        if (!disk) return [];
        const { size, used, free } = spaceOf(disk);
        return [{ claim, size, used, free }];
      });
    },
    logs() {
      const out: ReturnType<Telemetry["logs"]> = [];
      for (const worker of source.workers())
        for (const { spec, process } of worker.slots)
          if (process) out.push({ pod: worker.pod, container: spec.name, log: process.output });
      return out;
    },
  };
}
