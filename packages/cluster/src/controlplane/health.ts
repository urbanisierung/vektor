/** What `/livez`, `/readyz` and `/healthz` of the API server say about itself. */
const HOOKS = `start-apiserver-admission-initializer generic-apiserver-start-informers
priority-and-fairness-config-consumer priority-and-fairness-filter storage-object-count-tracker-hook
start-apiextensions-informers start-apiextensions-controllers crd-informer-synced
start-system-namespaces-controller peer-endpoint-reconciler-controller
start-cluster-authentication-info-controller start-kube-apiserver-identity-lease-controller
start-kube-apiserver-identity-lease-garbage-collector storage-readiness
start-legacy-token-tracking-controller start-service-ip-repair-controllers rbac/bootstrap-roles
scheduling/bootstrap-system-priority-classes priority-and-fairness-config-producer
bootstrap-controller start-kubernetes-service-cidr-controller aggregator-reload-proxy-client-cert
start-kube-aggregator-informers apiservice-status-local-available-controller
apiservice-status-remote-available-controller apiservice-registration-controller
apiservice-discovery-controller kube-apiserver-autoregistration`.split(/\s+/);

const LATE = [
  "autoregister-completion",
  "poststarthook/apiservice-openapi-controller",
  "poststarthook/apiservice-openapiv3-controller",
];
const HOOKED = [...HOOKS.map((h) => `poststarthook/${h}`), ...LATE];
const CHECKS: Record<string, readonly string[]> = {
  livez: ["ping", "log", "loopback-serving-certificate", "etcd", ...HOOKED],
  healthz: ["ping", "log", "etcd", ...HOOKED],
  readyz: ["ping", "log", "etcd", "etcd-readiness", "informer-sync", ...HOOKED, "shutdown"],
};

/** `path` with its query. */
export function health(path: string, etcd: boolean): { code: number; text: string } {
  const [route = "", query] = path.split("?");
  const [, which = "", one] = /^\/(\w+)(?:\/(.+))?$/.exec(route) ?? [];
  const checks = CHECKS[which];
  const asked = new URLSearchParams(query);
  if (!checks || (one !== undefined && !checks.includes(one)))
    return { code: 404, text: "404 page not found\n" };
  const left = asked.getAll("exclude");
  const lines: string[] = [];
  let bad = false;
  for (const check of one === undefined ? checks : [one]) {
    const broken = !etcd && check.startsWith("etcd");
    if (left.includes(check)) lines.push(`[+]${check} excluded: ok`);
    else if (broken) lines.push(`[-]${check} failed: reason withheld`);
    else lines.push(`[+]${check} ok`);
    bad ||= broken && !left.includes(check);
  }
  if (one !== undefined)
    return bad
      ? { code: 500, text: "internal server error: etcd failed: reason withheld\n" }
      : { code: 200, text: "ok" };
  if (!bad && !asked.has("verbose")) return { code: 200, text: "ok" };
  return {
    code: bad ? 500 : 200,
    text: `${lines.join("\n")}\n${which} check ${bad ? "failed" : "passed"}\n`,
  };
}
