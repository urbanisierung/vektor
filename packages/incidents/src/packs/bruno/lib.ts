/** Small helpers for the images that only Bruno's incidents have. */
import { type App, APPS, type Container, type Output, type Ref, START } from "@vektor/cluster";
import type { Change } from "../../format";

export type Tagged = App & { tags?: readonly string[] };

/** The usual behaviour of an image, to build another version on. */
export function usual(image: string): Tagged {
  const found = APPS.find((a) => a.image === image);
  if (!found) throw new Error(`no app for ${image}`);
  return found;
}

const stamp = (c: Container): string => new Date(START + c.now * 1000).toISOString();

export type Level = "INFO" | "WARN" | "ERROR";
/** slog's JSON, as the other Go programs of the company write it. */
export const go = (c: Container, level: Level, msg: string, more: object = {}): void =>
  c.log(JSON.stringify({ time: stamp(c), level, msg, ...more }));
/** pino's readable form. */
export const node = (c: Container, level: "info" | "warn" | "error", text: string): void =>
  c.log(`${stamp(c)} ${level}: ${text}`);
/** Spring Boot's. */
export const java = (c: Container, level: Level, logger: string, text: string): void =>
  c.log(`${stamp(c)} ${level.padStart(5)} 1 --- [           main] ${logger.padEnd(40)} : ${text}`);

export const said = (stdout: string): Output => ({ code: 0, stdout, stderr: "" });
export const failed = (stderr: string): Output => ({ code: 1, stdout: "", stderr });

export const base64 = (text: string): string => btoa(text);

export interface Box {
  name: string;
  image: string;
  args?: string[];
  env?: { name: string; value?: string }[];
  resources?: { requests?: Record<string, string>; limits?: Record<string, string> };
}

/** Changes the first container of a workload and leaves everything else as people have made it. */
export function change(
  c: Container,
  ref: Ref,
  note: string,
  to: (box: Box) => object,
  spec: object = {},
): void {
  const found = c.api.get(ref);
  if (!found) return;
  const [first, ...others] = found["spec"].template.spec.containers as Box[];
  c.api.patch(ref, {
    spec: {
      ...spec,
      template: {
        metadata: { annotations: { [note]: `${c.now}` } },
        spec: { containers: [{ ...first!, ...to(first!) }, ...others] },
      },
    },
  });
}

export const RBAC = "rbac.authorization.k8s.io";

/** An edit right for the service account of one of our programs. */
export const right = (account: string, home: string, namespace: string, role = "edit"): Change => ({
  apply: {
    apiVersion: `${RBAC}/v1`,
    kind: "RoleBinding",
    metadata: { name: `${account}-${role}`, namespace },
    roleRef: { apiGroup: RBAC, kind: "ClusterRole", name: role },
    subjects: [{ kind: "ServiceAccount", name: account, namespace: home }],
  },
});

interface Small {
  image: string;
  account?: string;
  labels?: Record<string, string>;
  env?: Record<string, string>;
  /** Key of a Secret or a ConfigMap: "secret/KEY@name". */
  from?: Record<string, string>;
  /** Mount path to the name of a ConfigMap. */
  files?: Record<string, string>;
  port?: number;
  memory?: string;
}

const envOf = ({ env = {}, from = {} }: Small): object[] => [
  ...Object.entries(from).map(([name, source]) => {
    const [, kind, key, of] = /^(secret|config)\/(.+)@(.+)$/.exec(source)!;
    return {
      name,
      valueFrom: { [kind === "secret" ? "secretKeyRef" : "configMapKeyRef"]: { name: of, key } },
    };
  }),
  ...Object.entries(env).map(([name, value]) => ({ name, value })),
];

export const podOf = (name: string, w: Small): object => ({
  metadata: { labels: { app: name, ...w.labels } },
  spec: {
    serviceAccountName: w.account ?? "default",
    containers: [
      {
        name,
        image: w.image,
        env: envOf(w),
        resources: {
          requests: { cpu: "20m", memory: "32Mi" },
          limits: { memory: w.memory ?? "128Mi" },
        },
        ...(w.port && {
          ports: [{ containerPort: w.port }],
          readinessProbe: {
            httpGet: { path: "/ready", port: w.port },
            periodSeconds: 5,
            failureThreshold: 2,
          },
        }),
        ...(w.files && {
          volumeMounts: Object.entries(w.files).map(([mountPath, of]) => ({ name: of, mountPath })),
        }),
      },
    ],
    volumes: Object.values(w.files ?? {}).map((of) => ({ name: of, configMap: { name: of } })),
  },
});

/** A small Deployment, with a Service and a service account where it needs them. */
export function deploy(namespace: string, name: string, w: Small): Change[] {
  const metadata = { name, namespace, labels: { app: name, ...w.labels } };
  return [
    ...(w.account
      ? [
          {
            apply: {
              apiVersion: "v1",
              kind: "ServiceAccount",
              metadata: { name: w.account, namespace },
            },
          },
        ]
      : []),
    {
      apply: {
        apiVersion: "apps/v1",
        kind: "Deployment",
        metadata,
        spec: {
          replicas: 1,
          selector: { matchLabels: { app: name } },
          template: podOf(name, w),
        },
      },
    },
    ...(w.port
      ? [
          {
            apply: {
              apiVersion: "v1",
              kind: "Service",
              metadata,
              spec: {
                selector: { app: name },
                ports: [{ name: "main", port: w.port, targetPort: w.port, protocol: "TCP" }],
              },
            },
          },
        ]
      : []),
  ];
}

export const configMap = (
  namespace: string,
  name: string,
  data: Record<string, string>,
  annotations: Record<string, string> = {},
): Change => ({
  apply: { apiVersion: "v1", kind: "ConfigMap", metadata: { name, namespace, annotations }, data },
});
