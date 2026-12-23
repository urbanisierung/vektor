/** Puts the parts together. */
import type { Cluster, ClusterOptions, Manifest } from "./api";
import { furnish } from "./controlplane/machine";
import { ETCD_IMAGE, VERSION } from "./controlplane/manifests";
import { controllers } from "./control";
import { Recorder } from "./control/events";
import { Loop } from "./control/loop";
import { Kubelet } from "./kubelet/kubelet";
import { API_ADDRESS } from "./network/addresses";
import { Network } from "./network/network";
import { mergePatch } from "./patch";
import { BOOTSTRAP_RBAC } from "./rbac/roles";
import { accountApi, parseRef } from "./server/account";
import { complete } from "./server/complete";
import { notFound } from "./server/errors";
import { Objects } from "./server/objects";
import { Server } from "./server/server";
import { customKind } from "./store/kinds";
import { remove } from "./store/deletion";
import { Store } from "./store/store";
import { clone } from "./util/json";
import { Random } from "./util/random";
import { iso } from "./util/time";

const space = (name: string): Manifest => ({
  apiVersion: "v1",
  kind: "Namespace",
  metadata: { name },
});

const CONTROL = "node-role.kubernetes.io/control-plane";

/** Of every cluster, before its first manifest. */
const BOOTSTRAP: readonly Manifest[] = [
  ...["default", "kube-system", "kube-public", "kube-node-lease"].map(space),
  ...BOOTSTRAP_RBAC,
  {
    apiVersion: "v1",
    kind: "Service",
    metadata: {
      name: "kubernetes",
      namespace: "default",
      labels: { component: "apiserver", provider: "kubernetes" },
    },
    spec: { clusterIP: API_ADDRESS, ports: [{ name: "https", port: 443, targetPort: 6443 }] },
  },
  {
    apiVersion: "v1",
    kind: "Endpoints",
    metadata: { name: "kubernetes", namespace: "default" },
    subsets: [
      { addresses: [{ ip: "10.0.0.10" }], ports: [{ name: "https", port: 6443, protocol: "TCP" }] },
    ],
  },
];

/** A CustomResourceDefinition brings a kind, and takes it along when it goes. */
function followDefinitions(store: Store): void {
  store.listen(({ type, kind, object }) => {
    if (kind.singular !== "customresourcedefinition") return;
    const custom = customKind(object);
    if (type === "DELETED") {
      for (const o of store.list(custom.singular)) store.remove(o);
      store.kinds.remove(custom);
      return;
    }
    store.kinds.add(custom);
    if (object["status"]?.acceptedNames) return;
    const met = (name: string, reason: string, message: string): object => ({
      type: name,
      status: "True",
      reason,
      message,
      lastTransitionTime: iso(store.now),
    });
    store.status(object, {
      acceptedNames: object["spec"].names,
      storedVersions: [custom.version],
      conditions: [
        met("NamesAccepted", "NoConflicts", "no conflicts found"),
        met("Established", "InitialNamesAccepted", "the initial names have been accepted"),
      ],
    });
  });
}

export function createCluster({ seed = 1, apps, manifests }: ClusterOptions): Cluster {
  const store = new Store(new Random(seed));
  const events = new Recorder(store);
  const objects = new Objects(store);
  // The kubelet, the network and the API server need one another; the calls come later.
  const kubelet: Kubelet = new Kubelet(store, events, apps, {
    dial: (from, host, port, message) => network.dial(from, host, port, message),
    resolve: (from, host) => network.resolve(from, host),
    account: (namespace, name) => accountApi(objects, namespace, name),
    trouble: () => undefined,
    furnish: (host, address, node) =>
      furnish(host, address, CONTROL in (node.metadata.labels ?? {})),
  });
  const server = new Server({ store, objects, kubelet });
  const network = new Network(
    store,
    kubelet,
    ({ method = "GET", path = "/", headers = {}, body = "" }) =>
      server.handle(method, path, headers, body),
  );
  followDefinitions(store);
  const loop = new Loop(
    store,
    controllers({ store, objects, events, usage: (pod) => kubelet.usage(pod) }),
  );

  const cluster: Cluster = {
    get now() {
      return store.now;
    },
    get revision() {
      return store.revision;
    },
    advance(seconds) {
      for (let i = 0; i < Math.floor(seconds); i++) {
        store.now++;
        loop.run();
        kubelet.step();
        loop.run();
        events.sweep();
      }
    },
    request: (method, uri, headers, body) => server.request(method, uri, headers, body),

    get(ref) {
      const { kind, namespace, name } = parseRef(objects, ref);
      return store.get(kind.singular, namespace, name);
    },
    list: (kind, namespace) => store.list(kind, namespace),
    apply(manifest) {
      const kind = store.kindOf(manifest);
      const given = { ...manifest, metadata: { ...manifest.metadata } };
      if (kind.namespaced) given.metadata.namespace ??= "default";
      const { namespace, name } = given.metadata;
      const old = store.get(kind.singular, namespace, name);
      const next = complete(store, given, old);
      if (manifest["status"] === undefined && old?.["status"] !== undefined)
        next["status"] = old["status"];
      if (old) store.update(next);
      else store.create(next);
    },
    patch(ref, merge) {
      const { kind, namespace, name } = parseRef(objects, ref);
      const old = store.get(kind.singular, namespace, name);
      if (!old) throw notFound(kind, name);
      store.update(mergePatch(clone(old), merge));
    },
    delete(ref) {
      const { kind, namespace, name } = parseRef(objects, ref);
      const old = store.get(kind.singular, namespace, name);
      if (old) remove(store, old);
    },
    changes: (revision) => store.changed(revision),

    dial: (from, host, port, message) => network.dial(from, host, port, message),
    hops: () => network.hops(),
    exec(pod, container, argv, stdin) {
      const { kind, namespace, name } = parseRef(objects, pod);
      const found = store.get(kind.singular, namespace, name);
      if (!found)
        return {
          code: 1,
          stdout: "",
          stderr: `Error from server (NotFound): pods "${name}" not found\n`,
        };
      return kubelet.exec(found, container, argv, stdin);
    },
    logs(pod, container, previous = false) {
      const { kind, namespace, name } = parseRef(objects, pod);
      const found = objects.read(kind, namespace, name);
      return kubelet.logOf(found, container, previous).lines.map((l) => l.text);
    },
    host: (node) => (kubelet.knows(node) ? kubelet.host(node) : undefined),
  };
  for (const manifest of [...BOOTSTRAP, ...manifests]) cluster.apply(manifest);
  for (const name of ["kube-apiserver", "kube-controller-manager", "kube-scheduler"])
    kubelet.images.add(`registry.k8s.io/${name}:${VERSION}`);
  kubelet.images.add(ETCD_IMAGE);
  kubelet.warm();
  return cluster;
}
