/** Short forms for the manifests of the baseline. */
import type { Manifest } from "../api";

/** Of the user "robot"; the truth about it is in the vault. */
export const REGISTRY_PASSWORD = "winter-crumb-26";

interface Workload {
  image: string;
  replicas?: number;
  port?: number;
  /** "secret/KEY@name", "config/KEY@name", or a plain value. */
  env?: Record<string, string>;
  args?: string[];
  /** Mount path to "config/name", "secret/name", "claim/name" or, for a StatefulSet, "volume/8Gi". */
  mounts?: Record<string, string>;
  cpu?: string;
  memory?: string;
  /** HTTP path of the readiness probe; "tcp" for a plain connection. */
  ready?: string;
  live?: string;
  account?: string;
  labels?: Record<string, string>;
  priority?: string;
  /** Tolerates every taint, so it also runs on the control plane. */
  everywhere?: boolean;
  /** Its Service goes by another name and is made apart. */
  noService?: boolean;
}

const from = (value: string): object => {
  const [, kind, key, name] = /^(secret|config)\/(.+)@(.+)$/.exec(value) ?? [];
  if (!kind) return { value };
  return { valueFrom: { [kind === "secret" ? "secretKeyRef" : "configMapKeyRef"]: { name, key } } };
};

const probe = (path: string, port: number, more: object): object => ({
  ...(path === "tcp" ? { tcpSocket: { port } } : { httpGet: { path, port } }),
  ...more,
});

export function podTemplate(name: string, w: Workload): Manifest["spec"] {
  const mounts = Object.entries(w.mounts ?? {}).map(([mountPath, source]) => {
    const [kind, of] = source.split("/") as [string, string];
    return { mountPath, kind, of, name: kind === "volume" ? "data" : of };
  });
  const port = w.port ?? 8080;
  const volumes = mounts
    .filter((m) => m.kind !== "volume")
    .map(({ kind, of, name: volume }) => ({
      name: volume,
      ...(kind === "config" && { configMap: { name: of } }),
      ...(kind === "secret" && { secret: { secretName: of } }),
      ...(kind === "claim" && { persistentVolumeClaim: { claimName: of } }),
    }));
  return {
    metadata: { labels: { app: name, ...w.labels } },
    spec: {
      serviceAccountName: w.account ?? "default",
      ...(w.priority && { priorityClassName: w.priority }),
      ...(w.everywhere && { tolerations: [{ operator: "Exists" }] }),
      containers: [
        {
          name,
          image: w.image,
          ...(w.args && { args: w.args }),
          ...(w.port && { ports: [{ containerPort: w.port }] }),
          ...(w.env && {
            env: Object.entries(w.env).map(([key, value]) => ({ name: key, ...from(value) })),
          }),
          resources: {
            requests: { cpu: w.cpu ?? "100m", memory: w.memory ?? "128Mi" },
            limits: { memory: w.memory ?? "128Mi" },
          },
          ...(w.ready && {
            readinessProbe: probe(w.ready, port, { periodSeconds: 5, failureThreshold: 3 }),
          }),
          ...(w.live && {
            livenessProbe: probe(w.live, port, { periodSeconds: 10, failureThreshold: 3 }),
          }),
          ...(mounts.length > 0 && {
            volumeMounts: mounts.map((m) => ({ name: m.name, mountPath: m.mountPath })),
          }),
        },
      ],
      ...(volumes.length > 0 && { volumes }),
    },
  };
}

/** Everything of one namespace; the methods add an object and return the namespace. */
export class Space {
  readonly manifests: Manifest[] = [];
  readonly name: string;
  constructor(name: string, labels: Record<string, string> = {}) {
    this.name = name;
    this.manifests.push({
      apiVersion: "v1",
      kind: "Namespace",
      metadata: { name, labels: { "kubernetes.io/metadata.name": name, ...labels } },
    });
  }

  add(apiVersion: string, kind: string, name: string, rest: object, labels = {}): this {
    this.manifests.push({
      apiVersion,
      kind,
      metadata: { name, namespace: this.name, labels: { app: name, ...labels } },
      ...rest,
    });
    return this;
  }

  config(name: string, data: Record<string, string>): this {
    return this.add("v1", "ConfigMap", name, { data });
  }

  secret(name: string, plain: Record<string, string>, type = "Opaque"): this {
    const data = Object.fromEntries(Object.entries(plain).map(([k, v]) => [k, btoa(v)]));
    return this.add("v1", "Secret", name, { type, data });
  }

  /** With a Service of the same name when there is a port. */
  deployment(name: string, w: Workload): this {
    this.add("apps/v1", "Deployment", name, {
      spec: {
        replicas: w.replicas ?? 1,
        selector: { matchLabels: { app: name } },
        strategy: {
          type: "RollingUpdate",
          rollingUpdate: { maxSurge: "25%", maxUnavailable: "25%" },
        },
        template: podTemplate(name, w),
      },
    });
    return w.port && !w.noService ? this.service(name, w.port) : this;
  }

  /** With a headless Service of the same name. */
  stateful(name: string, w: Workload): this {
    const size = Object.values(w.mounts ?? {}).find((m) => m.startsWith("volume/"));
    this.add("apps/v1", "StatefulSet", name, {
      spec: {
        serviceName: name,
        replicas: w.replicas ?? 1,
        selector: { matchLabels: { app: name } },
        template: podTemplate(name, w),
        ...(size && {
          volumeClaimTemplates: [
            {
              metadata: { name: "data" },
              spec: {
                accessModes: ["ReadWriteOnce"],
                storageClassName: "fast",
                resources: { requests: { storage: size.slice("volume/".length) } },
              },
            },
          ],
        }),
      },
    });
    return this.service(name, w.port ?? 8080, true);
  }

  daemon(name: string, w: Workload): this {
    return this.add("apps/v1", "DaemonSet", name, {
      spec: {
        selector: { matchLabels: { app: name } },
        template: podTemplate(name, w),
      },
    });
  }

  service(name: string, port: number, headless = false, selector: object = { app: name }): this {
    return this.add("v1", "Service", name, {
      spec: {
        ...(headless && { clusterIP: "None" }),
        type: "ClusterIP",
        selector,
        ports: [{ name: "main", port, targetPort: port, protocol: "TCP" }],
      },
    });
  }

  ingress(name: string, host: string, service: string, port: number, path = "/"): this {
    return this.add("networking.k8s.io/v1", "Ingress", name, {
      spec: {
        ingressClassName: "nginx",
        tls: [{ hosts: [host], secretName: `${name}-tls` }],
        rules: [
          {
            host,
            http: {
              paths: [
                {
                  path,
                  pathType: "Prefix",
                  backend: { service: { name: service, port: { number: port } } },
                },
              ],
            },
          },
        ],
      },
    });
  }

  cron(name: string, schedule: string, w: Workload): this {
    const template = podTemplate(name, w);
    return this.add("batch/v1", "CronJob", name, {
      spec: {
        schedule,
        concurrencyPolicy: "Forbid",
        jobTemplate: {
          spec: {
            backoffLimit: 2,
            template: { ...template, spec: { ...template.spec, restartPolicy: "Never" } },
          },
        },
      },
    });
  }

  /** A login for our own registry, taken over by all pods that run as one of these accounts. */
  pulls(): this {
    const auth = btoa(`robot:${REGISTRY_PASSWORD}`);
    const login = { username: "robot", password: REGISTRY_PASSWORD, auth };
    const config = JSON.stringify({ auths: { "registry.hyperloaf.example": login } });
    this.secret("registry-pull", { ".dockerconfigjson": config }, "kubernetes.io/dockerconfigjson");
    if (!this.manifests.some((m) => m.kind === "ServiceAccount" && m.metadata.name === "default"))
      this.manifests.push({
        apiVersion: "v1",
        kind: "ServiceAccount",
        metadata: { name: "default", namespace: this.name },
      });
    for (const m of this.manifests)
      if (m.kind === "ServiceAccount") m["imagePullSecrets"] = [{ name: "registry-pull" }];
    return this;
  }

  account(name: string): this {
    return this.add("v1", "ServiceAccount", name, {});
  }
}
