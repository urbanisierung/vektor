/** The four files that `kubeadm init` 1.38 writes into /etc/kubernetes/manifests, letter for letter. */

export const MANIFESTS = "/etc/kubernetes/manifests";
export const VERSION = "v1.38.0";
export const ETCD_IMAGE = "registry.k8s.io/etcd:3.7.3-0";
const PKI = "/etc/kubernetes/pki";

interface Component {
  name: string;
  image: string;
  annotation?: string;
  flags: string[];
  port: number;
  /** What the probes ask: kube-controller-manager has no readiness probe. */
  probes: { host: string; scheme: string; live: string; start: string; ready?: string };
  cpu: string;
  memory?: string;
  /** Volume name to path; a "!" in front makes the mount writable, a "=" makes it a file. */
  volumes: Record<string, string>;
}

const probe = (
  c: Component,
  name: string,
  path: string,
  [failures, delay, period]: [number, number, number],
): string => `    ${name}:
      failureThreshold: ${failures}
      httpGet:
        host: ${c.probes.host}
        path: ${path}
        port: probe-port
        scheme: ${c.probes.scheme}
${delay ? `      initialDelaySeconds: ${delay}\n` : ""}      periodSeconds: ${period}
      timeoutSeconds: 15
`;

const mount = ([name, spec]: [string, string]): string => {
  const path = spec.replace(/^[!=]/, "");
  return `    - mountPath: ${path}
      name: ${name}
${spec.startsWith("!") ? "" : "      readOnly: true\n"}`;
};

const volume = ([name, spec]: [string, string]): string => `  - hostPath:
      path: ${spec.replace(/^[!=]/, "")}
      type: ${spec.startsWith("=") ? "FileOrCreate" : "DirectoryOrCreate"}
    name: ${name}
`;

function text(c: Component): string {
  const volumes = Object.entries(c.volumes);
  const sorted = volumes.toSorted(([a], [b]) => (a < b ? -1 : 1));
  return `apiVersion: v1
kind: Pod
metadata:
${c.annotation ? `  annotations:\n    kubeadm.kubernetes.io/${c.annotation}\n` : ""}  labels:
    component: ${c.name}
    tier: control-plane
  name: ${c.name}
  namespace: kube-system
spec:
  containers:
  - command:
    - ${c.name}
${c.flags.map((f) => `    - --${f}\n`).join("")}    image: ${c.image}
    imagePullPolicy: IfNotPresent
${probe(c, "livenessProbe", c.probes.live, [8, 10, 10])}    name: ${c.name}
    ports:
    - containerPort: ${c.port}
      name: probe-port
      protocol: TCP
${c.probes.ready ? probe(c, "readinessProbe", c.probes.ready, [3, 0, 1]) : ""}    resources:
      requests:
        cpu: ${c.cpu}
${c.memory ? `        memory: ${c.memory}\n` : ""}${probe(c, "startupProbe", c.probes.start, [24, 10, 10])}    volumeMounts:
${volumes.map(mount).join("")}  hostNetwork: true
  priority: 2000001000
  priorityClassName: system-node-critical
  securityContext:
    seccompProfile:
      type: RuntimeDefault
  volumes:
${sorted.map(volume).join("")}status: {}
`;
}

const CERTIFICATES = {
  "ca-certs": "/etc/ssl/certs",
  "etc-ca-certificates": "/etc/ca-certificates",
  "k8s-certs": PKI,
};
const MORE_CERTIFICATES = {
  "usr-local-share-ca-certificates": "/usr/local/share/ca-certificates",
  "usr-share-ca-certificates": "/usr/share/ca-certificates",
};

const etcd = (node: string, ip: string): Component => ({
  name: "etcd",
  image: ETCD_IMAGE,
  annotation: `etcd.advertise-client-urls: https://${ip}:2379`,
  flags: [
    `advertise-client-urls=https://${ip}:2379`,
    `cert-file=${PKI}/etcd/server.crt`,
    "client-cert-auth=true",
    "data-dir=/var/lib/etcd",
    "feature-gates=InitialCorruptCheck=true",
    `initial-advertise-peer-urls=https://${ip}:2380`,
    `initial-cluster=${node}=https://${ip}:2380`,
    `key-file=${PKI}/etcd/server.key`,
    `listen-client-urls=https://127.0.0.1:2379,https://${ip}:2379`,
    "listen-metrics-urls=http://127.0.0.1:2381",
    `listen-peer-urls=https://${ip}:2380`,
    `name=${node}`,
    `peer-cert-file=${PKI}/etcd/peer.crt`,
    "peer-client-cert-auth=true",
    `peer-key-file=${PKI}/etcd/peer.key`,
    `peer-trusted-ca-file=${PKI}/etcd/ca.crt`,
    "snapshot-count=10000",
    `trusted-ca-file=${PKI}/etcd/ca.crt`,
    "watch-progress-notify-interval=5s",
  ],
  port: 2381,
  probes: { host: "127.0.0.1", scheme: "HTTP", live: "/livez", start: "/readyz", ready: "/readyz" },
  cpu: "100m",
  memory: "100Mi",
  volumes: { "etcd-data": "!/var/lib/etcd", "etcd-certs": `!${PKI}/etcd` },
});

const apiserver = (ip: string): Component => ({
  name: "kube-apiserver",
  image: `registry.k8s.io/kube-apiserver:${VERSION}`,
  annotation: `kube-apiserver.advertise-address.endpoint: ${ip}:6443`,
  flags: [
    `advertise-address=${ip}`,
    "allow-privileged=true",
    "authorization-mode=Node,RBAC",
    `client-ca-file=${PKI}/ca.crt`,
    "enable-admission-plugins=NodeRestriction",
    "enable-bootstrap-token-auth=true",
    `etcd-cafile=${PKI}/etcd/ca.crt`,
    `etcd-certfile=${PKI}/apiserver-etcd-client.crt`,
    `etcd-keyfile=${PKI}/apiserver-etcd-client.key`,
    "etcd-servers=https://127.0.0.1:2379",
    `kubelet-client-certificate=${PKI}/apiserver-kubelet-client.crt`,
    `kubelet-client-key=${PKI}/apiserver-kubelet-client.key`,
    "kubelet-preferred-address-types=InternalIP,ExternalIP,Hostname",
    `proxy-client-cert-file=${PKI}/front-proxy-client.crt`,
    `proxy-client-key-file=${PKI}/front-proxy-client.key`,
    "requestheader-allowed-names=front-proxy-client",
    `requestheader-client-ca-file=${PKI}/front-proxy-ca.crt`,
    "requestheader-extra-headers-prefix=X-Remote-Extra-",
    "requestheader-group-headers=X-Remote-Group",
    "requestheader-username-headers=X-Remote-User",
    "secure-port=6443",
    "service-account-issuer=https://kubernetes.default.svc.cluster.local",
    `service-account-key-file=${PKI}/sa.pub`,
    `service-account-signing-key-file=${PKI}/sa.key`,
    "service-cluster-ip-range=10.96.0.0/12",
    `tls-cert-file=${PKI}/apiserver.crt`,
    `tls-private-key-file=${PKI}/apiserver.key`,
  ],
  port: 6443,
  probes: { host: ip, scheme: "HTTPS", live: "/livez", start: "/livez", ready: "/readyz" },
  cpu: "250m",
  volumes: { ...CERTIFICATES, ...MORE_CERTIFICATES },
});

const MANAGER = "/etc/kubernetes/controller-manager.conf";
const manager: Component = {
  name: "kube-controller-manager",
  image: `registry.k8s.io/kube-controller-manager:${VERSION}`,
  flags: [
    "allocate-node-cidrs=true",
    `authentication-kubeconfig=${MANAGER}`,
    `authorization-kubeconfig=${MANAGER}`,
    "bind-address=127.0.0.1",
    `client-ca-file=${PKI}/ca.crt`,
    "cluster-cidr=10.244.0.0/16",
    "cluster-name=kubernetes",
    `cluster-signing-cert-file=${PKI}/ca.crt`,
    `cluster-signing-key-file=${PKI}/ca.key`,
    "controllers=*,bootstrapsigner,tokencleaner",
    `kubeconfig=${MANAGER}`,
    "leader-elect=true",
    `requestheader-client-ca-file=${PKI}/front-proxy-ca.crt`,
    `root-ca-file=${PKI}/ca.crt`,
    `service-account-private-key-file=${PKI}/sa.key`,
    "service-cluster-ip-range=10.96.0.0/12",
    "use-service-account-credentials=true",
  ],
  port: 10257,
  probes: { host: "127.0.0.1", scheme: "HTTPS", live: "/healthz", start: "/healthz" },
  cpu: "200m",
  volumes: { ...CERTIFICATES, kubeconfig: `=${MANAGER}`, ...MORE_CERTIFICATES },
};

const SCHEDULER = "/etc/kubernetes/scheduler.conf";
const scheduler: Component = {
  name: "kube-scheduler",
  image: `registry.k8s.io/kube-scheduler:${VERSION}`,
  flags: [
    `authentication-kubeconfig=${SCHEDULER}`,
    `authorization-kubeconfig=${SCHEDULER}`,
    "bind-address=127.0.0.1",
    `kubeconfig=${SCHEDULER}`,
    "leader-elect=true",
  ],
  port: 10259,
  probes: { host: "127.0.0.1", scheme: "HTTPS", live: "/livez", start: "/livez", ready: "/readyz" },
  cpu: "100m",
  volumes: { kubeconfig: `=${SCHEDULER}` },
};

/** File name to content, for the control plane machine `node` with the address `ip`. */
export const manifestsFor = (node: string, ip: string): Record<string, string> =>
  Object.fromEntries(
    [etcd(node, ip), apiserver(ip), manager, scheduler].map((c) => [`${c.name}.yaml`, text(c)]),
  );
