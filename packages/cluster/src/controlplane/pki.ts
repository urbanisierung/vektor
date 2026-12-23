/** Keys, certificates and kubeconfigs as `kubeadm init` makes them. */
import { certificatePem, readCertificate } from "../shell/programs/pem";
import { hash } from "../util/random";

export const PKI = "/etc/kubernetes/pki";
/** `kubeadm init` ran on this day; the machines live longer than their certificates. */
const MADE = "2025-10-21T09:12:44Z";
const NEXT_YEAR = "2026-10-21T09:17:44Z";
const TEN_YEARS = "2035-10-19T09:17:44Z";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** Looks like a key, and is none. */
export function keyPem(name: string, title: string, length: number): string {
  let body = "";
  for (let i = 0; i < length; i++)
    body += ALPHABET[hash(`${name}/${i}`) % 64]! + ((i + 1) % 64 === 0 ? "\n" : "");
  return `-----BEGIN ${title}-----\nMII${body.slice(3).trimEnd()}\n-----END ${title}-----\n`;
}
const privateKey = (name: string): string => keyPem(name, "RSA PRIVATE KEY", 1592);

interface Entity {
  subject: string;
  issuer: string;
  names?: string[];
}
function certificate({ subject, issuer, names = [] }: Entity): string {
  return certificatePem({
    subject,
    issuer,
    serial: `${hash(subject).toString(16)}${hash(issuer).toString(16)}`,
    notBefore: MADE,
    notAfter: subject === issuer ? TEN_YEARS : NEXT_YEAR,
    dnsNames: names,
  });
}

const authority = (name: string): Entity => ({
  subject: `CN=${name}`,
  issuer: `CN=${name}`,
  names: [name],
});

/** Path to the text, made when somebody reads it. */
export type Promised = Record<string, () => string>;

export function pki(node: string, ip: string): Promised {
  const etcd = { subject: `CN=${node}`, issuer: "CN=etcd-ca" };
  const local = [node, "localhost", ip, "127.0.0.1", "::1"];
  const all: Record<string, Entity> = {
    ca: authority("kubernetes"),
    apiserver: {
      subject: "CN=kube-apiserver",
      issuer: "CN=kubernetes",
      names: [
        "api.hyperloaf.example",
        node,
        "kubernetes",
        "kubernetes.default",
        "kubernetes.default.svc",
        "kubernetes.default.svc.cluster.local",
        "10.96.0.1",
        ip,
      ],
    },
    "apiserver-kubelet-client": {
      subject: "CN=kube-apiserver-kubelet-client",
      issuer: "CN=kubernetes",
    },
    "apiserver-etcd-client": { subject: "CN=kube-apiserver-etcd-client", issuer: "CN=etcd-ca" },
    "front-proxy-ca": authority("front-proxy-ca"),
    "front-proxy-client": { subject: "CN=front-proxy-client", issuer: "CN=front-proxy-ca" },
    "etcd/ca": authority("etcd-ca"),
    "etcd/server": { ...etcd, names: local },
    "etcd/peer": { ...etcd, names: local },
    "etcd/healthcheck-client": {
      subject: "CN=kube-etcd-healthcheck-client",
      issuer: "CN=etcd-ca",
    },
  };
  const files: Promised = {
    [`${PKI}/sa.key`]: () => privateKey("sa"),
    [`${PKI}/sa.pub`]: () => keyPem("sa.pub", "PUBLIC KEY", 392),
  };
  for (const [name, entity] of Object.entries(all)) {
    files[`${PKI}/${name}.crt`] = () => certificate(entity);
    files[`${PKI}/${name}.key`] = () => privateKey(name);
  }
  return files;
}

const config = (user: string, credentials: string): string => `apiVersion: v1
clusters:
- cluster:
    certificate-authority-data: ${btoa(certificate(authority("kubernetes")))}
    server: https://api.hyperloaf.example:6443
  name: kubernetes
contexts:
- context:
    cluster: kubernetes
    user: ${user}
  name: ${user}@kubernetes
current-context: ${user}@kubernetes
kind: Config
users:
- name: ${user}
  user:
${credentials}`;

function kubeconfig(user: string, group?: string): string {
  const subject = group ? `O=${group}, CN=${user}` : `CN=${user}`;
  return config(
    user,
    `    client-certificate-data: ${btoa(certificate({ subject, issuer: "CN=kubernetes" }))}
    client-key-data: ${btoa(privateKey(user))}
`,
  );
}

/** Of the control plane. */
export const kubeconfigs: Promised = {
  "/etc/kubernetes/admin.conf": () => kubeconfig("kubernetes-admin", "kubeadm:cluster-admins"),
  "/etc/kubernetes/super-admin.conf": () => kubeconfig("kubernetes-super-admin", "system:masters"),
  "/etc/kubernetes/controller-manager.conf": () => kubeconfig("system:kube-controller-manager"),
  "/etc/kubernetes/scheduler.conf": () => kubeconfig("system:kube-scheduler"),
};

const CURRENT = "/var/lib/kubelet/pki/kubelet-client-current.pem";

/** Of the kubelet on `node`, which renews its certificate by itself. */
export function kubeletFiles(node: string): Promised {
  const user = `system:node:${node}`;
  const own: Entity = { subject: `O=system:nodes, CN=${user}`, issuer: "CN=kubernetes" };
  return {
    [`${PKI}/ca.crt`]: () => certificate(authority("kubernetes")),
    "/etc/kubernetes/kubelet.conf": () =>
      config(user, `    client-certificate: ${CURRENT}\n    client-key: ${CURRENT}\n`),
    [CURRENT]: () => certificate(own) + keyPem(node, "EC PRIVATE KEY", 160),
  };
}

/** Instead of TLS: a client sends its certificate as a token, this word and base64 of the PEM. */
export const CERTIFICATE = "certificate.";

/** Name and groups that a client certificate stands for; undefined for one of another authority. */
export function userOfCertificate(pem: string): { name: string; groups: string[] } | undefined {
  const read = readCertificate(pem);
  if (read?.issuer !== "CN=kubernetes") return undefined;
  const parts = read.subject.split(/,\s*/);
  const all = (key: string): string[] =>
    parts.filter((p) => p.startsWith(`${key}=`)).map((p) => p.slice(key.length + 1));
  const [name] = all("CN");
  return name ? { name, groups: all("O") } : undefined;
}
